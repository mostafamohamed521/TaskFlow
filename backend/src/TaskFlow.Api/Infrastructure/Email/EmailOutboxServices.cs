using System.Threading.Channels;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Infrastructure.Email;

/// <summary>Signals the background outbox dispatcher immediately when a new message is queued.</summary>
public sealed class EmailOutboxChannel
{
    private readonly Channel<Guid> _channel = Channel.CreateBounded<Guid>(new BoundedChannelOptions(4096)
    {
        FullMode = BoundedChannelFullMode.DropOldest,
        SingleReader = true,
        SingleWriter = false
    });

    public void Notify(Guid id) => _channel.Writer.TryWrite(id);

    public IAsyncEnumerable<Guid> ReadAllAsync(CancellationToken ct) => _channel.Reader.ReadAllAsync(ct);

    public bool TryRead(out Guid id) => _channel.Reader.TryRead(out id);

    public ValueTask<bool> WaitToReadAsync(CancellationToken ct) => _channel.Reader.WaitToReadAsync(ct);
}

/// <summary>
/// Persists outbound e-mails into the outbox table and wakes the background worker so HTTP requests never block on SMTP.
/// </summary>
public sealed class OutboxEmailService(
    IServiceScopeFactory scopeFactory,
    EmailOutboxChannel channel,
    IOptions<EmailSettings> options,
    TimeProvider clock,
    ILogger<OutboxEmailService> logger) : IEmailService
{
    public async Task SendAsync(EmailMessage message, CancellationToken ct)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var maxAttempts = Math.Clamp(options.Value.Smtp.MaxRetries, 1, 10);

        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TaskFlowDbContext>();

        if (!string.IsNullOrWhiteSpace(message.IdempotencyKey))
        {
            var exists = await db.EmailOutboxMessages.AsNoTracking()
                .AnyAsync(m => m.IdempotencyKey == message.IdempotencyKey && m.Status != EmailOutboxStatus.DeadLetter, ct);
            if (exists)
            {
                logger.LogInformation("Skipped duplicate outbox e-mail template={Template} to={Recipient} key={Key}",
                    message.TemplateName, TextNormalizer.MaskEmail(message.To), message.IdempotencyKey);
                return;
            }
        }

        var row = new EmailOutboxMessage
        {
            Id = Guid.CreateVersion7(),
            IdempotencyKey = TextNormalizer.CleanOptional(message.IdempotencyKey),
            TemplateName = string.IsNullOrWhiteSpace(message.TemplateName) ? "General" : message.TemplateName.Trim(),
            ToEmail = message.To.Trim(),
            Subject = message.Subject,
            HtmlBody = message.HtmlBody,
            TextBody = message.TextBody,
            Status = EmailOutboxStatus.Pending,
            AttemptCount = 0,
            MaxAttempts = maxAttempts,
            NextAttemptAt = now,
            CreatedAt = now
        };

        db.EmailOutboxMessages.Add(row);
        await db.SaveChangesAsync(ct);

        channel.Notify(row.Id);
        logger.LogInformation("Queued outbox e-mail template={Template} to={Recipient} outcome=Queued",
            row.TemplateName, TextNormalizer.MaskEmail(row.ToEmail));
    }
}

/// <summary>Processes due outbox messages using <see cref="IEmailTransport"/> with exponential backoff and dead-lettering.</summary>
public sealed class EmailOutboxProcessor(
    IServiceScopeFactory scopeFactory,
    IEmailTransport transport,
    TimeProvider clock,
    ILogger<EmailOutboxProcessor> logger)
{
    public static TimeSpan BackoffForAttempt(int attemptCount) => attemptCount switch
    {
        <= 1 => TimeSpan.FromSeconds(5),
        2 => TimeSpan.FromSeconds(30),
        3 => TimeSpan.FromMinutes(2),
        4 => TimeSpan.FromMinutes(10),
        _ => TimeSpan.FromMinutes(30)
    };

    public async Task<int> ProcessDueAsync(int batchSize = 20, CancellationToken ct = default)
    {
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TaskFlowDbContext>();
        var now = clock.GetUtcNow().UtcDateTime;

        var due = await db.EmailOutboxMessages
            .Where(m => m.Status == EmailOutboxStatus.Pending && m.NextAttemptAt <= now)
            .OrderBy(m => m.NextAttemptAt)
            .ThenBy(m => m.CreatedAt)
            .Take(batchSize)
            .ToListAsync(ct);

        if (due.Count == 0) return 0;

        foreach (var row in due)
        {
            row.Status = EmailOutboxStatus.Processing;
        }
        await db.SaveChangesAsync(ct);

        var processed = 0;
        foreach (var row in due)
        {
            ct.ThrowIfCancellationRequested();
            processed++;
            var msg = new EmailMessage(row.ToEmail, row.Subject, row.HtmlBody, row.TextBody, row.TemplateName, row.IdempotencyKey);
            try
            {
                await transport.SendImmediateAsync(msg, ct);
                row.Status = EmailOutboxStatus.Sent;
                row.SentAt = clock.GetUtcNow().UtcDateTime;
                row.LastError = null;
                logger.LogInformation("Outbox delivered template={Template} to={Recipient} outcome=Sent attempt={Attempt}",
                    row.TemplateName, TextNormalizer.MaskEmail(row.ToEmail), row.AttemptCount + 1);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                row.AttemptCount++;
                row.LastError = MailKitSmtpTransport.SanitizeSmtpError($"{ex.GetType().Name}: {ex.Message}");
                if (row.AttemptCount >= row.MaxAttempts)
                {
                    row.Status = EmailOutboxStatus.DeadLetter;
                    logger.LogError("Outbox moved to dead-letter template={Template} to={Recipient} outcome=DeadLetter attempts={Attempts}",
                        row.TemplateName, TextNormalizer.MaskEmail(row.ToEmail), row.AttemptCount);
                }
                else
                {
                    row.Status = EmailOutboxStatus.Pending;
                    row.NextAttemptAt = clock.GetUtcNow().UtcDateTime.Add(BackoffForAttempt(row.AttemptCount));
                    logger.LogWarning("Outbox delivery failed template={Template} to={Recipient} outcome=RetryScheduled attempt={Attempt} nextAt={NextAt}",
                        row.TemplateName, TextNormalizer.MaskEmail(row.ToEmail), row.AttemptCount, row.NextAttemptAt);
                }
            }
            await db.SaveChangesAsync(ct);
        }

        return processed;
    }
}

/// <summary>Hosted background worker that drains <see cref="EmailOutboxChannel"/> and polls periodically for retries.</summary>
public sealed class EmailOutboxHostedService(
    EmailOutboxChannel channel,
    EmailOutboxProcessor processor,
    ILogger<EmailOutboxHostedService> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        // Drain anything left pending from a previous run once startup completes.
        await Task.Delay(TimeSpan.FromMilliseconds(250), stoppingToken);

        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                while (await processor.ProcessDueAsync(20, stoppingToken) > 0) { }
            }
            catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
            {
                break;
            }
            catch (Exception ex)
            {
                logger.LogWarning("Email outbox cycle encountered an error ({ErrorType}): {Message}", ex.GetType().Name, ex.Message);
            }

            // Wait either for a new message notification or a 15s retry poll interval.
            try
            {
                using var delayCts = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
                delayCts.CancelAfter(TimeSpan.FromSeconds(15));
                if (await channel.WaitToReadAsync(delayCts.Token))
                {
                    while (channel.TryRead(out _)) { }
                }
            }
            catch (OperationCanceledException) when (!stoppingToken.IsCancellationRequested)
            {
                // 15-second poll timeout elapsed; loop again.
            }
            catch (OperationCanceledException)
            {
                break;
            }
        }
    }
}
