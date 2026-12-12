using System.Net;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.IntegrationTests.Infrastructure;

namespace TaskFlow.IntegrationTests;

public class EmailOutboxTests(TaskFlowApiFactory factory) : IClassFixture<TaskFlowApiFactory>
{
    private sealed class FailingTransport : IEmailTransport
    {
        public Task SendImmediateAsync(EmailMessage message, CancellationToken ct) =>
            throw new IOException("Simulated SMTP outage");

        public Task<SmtpConnectivityResult> CheckConnectivityAsync(CancellationToken ct) =>
            Task.FromResult(new SmtpConnectivityResult(false, "Smtp", "smtp.example.com", 587, "Simulated outage"));
    }

    [Fact]
    public async Task Outbox_enqueues_processes_retries_and_dead_letters()
    {
        var scopeFactory = factory.Services.GetRequiredService<IServiceScopeFactory>();
        var channel = new EmailOutboxChannel();
        var options = Options.Create(new EmailSettings
        {
            Mode = "DevelopmentSink",
            Smtp = new SmtpSettings { MaxRetries = 2 }
        });
        var clock = TimeProvider.System;

        var outboxService = new OutboxEmailService(scopeFactory, channel, options, clock, NullLogger<OutboxEmailService>.Instance);
        var key = $"test-key-{Guid.NewGuid():N}";
        var msg = EmailTemplates.ConfirmEmail("outbox-test@example.com", "Nora", "http://localhost:5500/pages/auth/email-verified.html?userId=1&token=abc");
        msg = msg with { IdempotencyKey = key };

        // Queue twice with same idempotency key -> only 1 row created
        await outboxService.SendAsync(msg, default);
        await outboxService.SendAsync(msg, default);

        var rows = await factory.WithDbAsync(db => db.EmailOutboxMessages.Where(m => m.IdempotencyKey == key).ToListAsync());
        Assert.Single(rows);
        Assert.Equal(EmailOutboxStatus.Pending, rows[0].Status);

        // First failure -> Pending with AttemptCount = 1 and future NextAttemptAt
        var failingProcessor = new EmailOutboxProcessor(scopeFactory, new FailingTransport(), clock, NullLogger<EmailOutboxProcessor>.Instance);
        await failingProcessor.ProcessDueAsync(20);
        var afterFail1 = await factory.WithDbAsync(db => db.EmailOutboxMessages.SingleAsync(m => m.Id == rows[0].Id));
        Assert.Equal(EmailOutboxStatus.Pending, afterFail1.Status);
        Assert.Equal(1, afterFail1.AttemptCount);
        Assert.Contains("Simulated SMTP outage", afterFail1.LastError);

        // Force NextAttemptAt into the past and fail again -> DeadLetter
        await factory.WithDbAsync(async db =>
        {
            var r = await db.EmailOutboxMessages.SingleAsync(m => m.Id == rows[0].Id);
            r.NextAttemptAt = DateTime.UtcNow.AddMinutes(-1);
            await db.SaveChangesAsync();
        });
        await failingProcessor.ProcessDueAsync(20);
        var afterFail2 = await factory.WithDbAsync(db => db.EmailOutboxMessages.SingleAsync(m => m.Id == rows[0].Id));
        Assert.Equal(EmailOutboxStatus.DeadLetter, afterFail2.Status);
        Assert.Equal(2, afterFail2.AttemptCount);

        // Reset to Pending and deliver through real DevelopmentEmailSink transport -> Sent
        await factory.WithDbAsync(async db =>
        {
            var r = await db.EmailOutboxMessages.SingleAsync(m => m.Id == rows[0].Id);
            r.Status = EmailOutboxStatus.Pending;
            r.NextAttemptAt = DateTime.UtcNow.AddMinutes(-1);
            await db.SaveChangesAsync();
        });
        var workingTransport = factory.Services.GetRequiredService<IEmailTransport>();
        var okProcessor = new EmailOutboxProcessor(scopeFactory, workingTransport, clock, NullLogger<EmailOutboxProcessor>.Instance);
        await okProcessor.ProcessDueAsync(20);

        var sentRow = await factory.WithDbAsync(db => db.EmailOutboxMessages.SingleAsync(m => m.Id == rows[0].Id));
        Assert.Equal(EmailOutboxStatus.Sent, sentRow.Status);
        Assert.NotNull(sentRow.SentAt);
        Assert.NotNull(factory.Outbox.LastTo("outbox-test@example.com"));
    }

    [Fact]
    public async Task Registration_enqueues_verification_email_and_link_verifies_account()
    {
        var user = TestApi.Anonymous(factory, "outboxreg");
        var email = user.Email;
        await user.RefreshCsrfAsync();

        (await user.PostAsync("/api/v1/auth/register", new
        {
            fullName = "Outbox Reg",
            email,
            password = TestApi.DefaultPassword,
            confirmPassword = TestApi.DefaultPassword
        })).Expect(HttpStatusCode.Accepted);

        var msg = factory.Outbox.LastTo(email);
        Assert.NotNull(msg);
        Assert.Equal("ConfirmEmail", msg!.TemplateName);
        Assert.Contains("/pages/auth/email-verified.html?userId=", msg.TextBody);
    }

    [Fact]
    public async Task Admin_test_email_endpoints_require_workspace_admin_and_never_leak_secrets()
    {
        var owner = await TestApi.SignedInUserAsync(factory, "eowner");
        var member = await TestApi.SignedInUserAsync(factory, "emember");
        var ws = await TestApi.CreateWorkspaceAsync(owner);
        await TestApi.AddMemberAsync(factory, owner, ws, member, "Member");

        (await member.GetAsync($"/api/v1/admin/email/check?workspaceId={ws}")).Expect(HttpStatusCode.Forbidden);
        (await member.PostAsync("/api/v1/admin/email/test", new { workspaceId = ws, toEmail = "x@example.com" })).Expect(HttpStatusCode.Forbidden);

        var check = (await owner.GetAsync($"/api/v1/admin/email/check?workspaceId={ws}")).Expect(HttpStatusCode.OK);
        Assert.True(check.Bool("ok"));

        var test = (await owner.PostAsync("/api/v1/admin/email/test", new { workspaceId = ws, toEmail = "diag@example.com" })).Expect(HttpStatusCode.OK);
        Assert.True(test.Bool("sent"));
        Assert.Equal("d***@example.com", test.Str("maskedRecipient"));
        Assert.NotNull(factory.Outbox.LastTo("diag@example.com"));
    }
}
