using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Infrastructure.Security;

namespace TaskFlow.Api.Data.Configurations;

public sealed class EmailOutboxMessageConfiguration : IEntityTypeConfiguration<EmailOutboxMessage>
{
    public void Configure(EntityTypeBuilder<EmailOutboxMessage> b)
    {
        b.ToTable("EmailOutboxMessages");
        b.HasKey(m => m.Id);
        b.Property(m => m.IdempotencyKey).HasMaxLength(128);
        b.HasIndex(m => m.IdempotencyKey).IsUnique().HasFilter("[IdempotencyKey] IS NOT NULL AND [Status] <> 3")
            .HasDatabaseName("UX_EmailOutboxMessages_Idempotency");
        b.Property(m => m.TemplateName).HasMaxLength(64).IsRequired();
        b.Property(m => m.ToEmail).HasMaxLength(Lengths.Email).IsRequired();
        b.Property(m => m.Subject).HasMaxLength(300).IsRequired();
        b.Property(m => m.HtmlBody).IsRequired();
        b.Property(m => m.TextBody).IsRequired();
        b.Property(m => m.Status).HasConversion<int>();
        b.Property(m => m.LastError).HasMaxLength(1000);
        b.HasIndex(m => new { m.Status, m.NextAttemptAt });
    }
}

public sealed class UserSessionConfiguration : IEntityTypeConfiguration<UserSession>
{
    public void Configure(EntityTypeBuilder<UserSession> b)
    {
        b.ToTable("UserSessions");
        b.HasKey(s => s.Id);
        b.Property(s => s.UserAgent).HasMaxLength(300);
        b.Property(s => s.IpPrefix).HasMaxLength(64);
        b.HasOne<ApplicationUser>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Cascade);
        b.HasIndex(s => new { s.UserId, s.IsRevoked, s.ExpiresAt });
    }
}

public sealed class SecurityAuditLogConfiguration : IEntityTypeConfiguration<SecurityAuditLog>
{
    public void Configure(EntityTypeBuilder<SecurityAuditLog> b)
    {
        b.ToTable("SecurityAuditLogs");
        b.HasKey(a => a.Id);
        b.Property(a => a.EventType).HasMaxLength(64).IsRequired();
        b.Property(a => a.Outcome).HasMaxLength(32).IsRequired();
        b.Property(a => a.MaskedEmail).HasMaxLength(Lengths.Email);
        b.Property(a => a.IpPrefix).HasMaxLength(64);
        b.Property(a => a.UserAgent).HasMaxLength(300);
        b.Property(a => a.Details).HasMaxLength(1000);
        b.Property(a => a.TraceId).HasMaxLength(64);
        b.HasIndex(a => a.CreatedAt);
        b.HasIndex(a => new { a.WorkspaceId, a.CreatedAt });
        b.HasIndex(a => new { a.ActorUserId, a.CreatedAt });
        b.HasIndex(a => new { a.EventType, a.CreatedAt });
    }
}
