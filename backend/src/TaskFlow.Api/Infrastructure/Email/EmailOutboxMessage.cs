using TaskFlow.Api.Common.Interfaces;

namespace TaskFlow.Api.Infrastructure.Email;

public enum EmailOutboxStatus
{
    Pending = 0,
    Processing = 1,
    Sent = 2,
    DeadLetter = 3
}

/// <summary>Persistent transactional e-mail outbox entry with retry and dead-letter support.</summary>
public sealed class EmailOutboxMessage
{
    public Guid Id { get; set; }
    public string? IdempotencyKey { get; set; }
    public string TemplateName { get; set; } = "General";
    public string ToEmail { get; set; } = string.Empty;
    public string Subject { get; set; } = string.Empty;
    public string HtmlBody { get; set; } = string.Empty;
    public string TextBody { get; set; } = string.Empty;
    public EmailOutboxStatus Status { get; set; } = EmailOutboxStatus.Pending;
    public int AttemptCount { get; set; }
    public int MaxAttempts { get; set; } = 5;
    public DateTime NextAttemptAt { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? SentAt { get; set; }
    public string? LastError { get; set; }
}
