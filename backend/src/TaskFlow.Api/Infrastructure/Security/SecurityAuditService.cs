using System.Net;
using System.Net.Sockets;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Infrastructure.Security;

/// <summary>Persistent security audit log for authentication, authorization, and privacy events.</summary>
public sealed class SecurityAuditLog
{
    public Guid Id { get; set; }
    public Guid? WorkspaceId { get; set; }
    public Guid? ActorUserId { get; set; }
    public Guid? TargetUserId { get; set; }
    public string EventType { get; set; } = string.Empty;
    public string Outcome { get; set; } = "Success";
    public string? MaskedEmail { get; set; }
    public string? IpPrefix { get; set; }
    public string? UserAgent { get; set; }
    public string? Details { get; set; }
    public string? TraceId { get; set; }
    public DateTime CreatedAt { get; set; }
}

public interface ISecurityAuditService
{
    Task RecordAsync(
        string eventType,
        string outcome = "Success",
        Guid? workspaceId = null,
        Guid? actorUserId = null,
        Guid? targetUserId = null,
        string? email = null,
        object? details = null,
        CancellationToken ct = default);

    Task<int> PurgeExpiredAsync(CancellationToken ct = default);
}

public sealed class SecurityAuditService(
    IServiceScopeFactory scopeFactory,
    IHttpContextAccessor httpContextAccessor,
    IOptions<SecuritySettings> securityOptions,
    TimeProvider clock,
    ILogger<SecurityAuditService> logger) : ISecurityAuditService
{
    public async Task RecordAsync(
        string eventType,
        string outcome = "Success",
        Guid? workspaceId = null,
        Guid? actorUserId = null,
        Guid? targetUserId = null,
        string? email = null,
        object? details = null,
        CancellationToken ct = default)
    {
        var http = httpContextAccessor.HttpContext;
        var ipPrefix = ClientContextHelper.GetIpPrefix(http);
        var ua = ClientContextHelper.GetUserAgentSummary(http);
        var traceId = http?.TraceIdentifier;
        var masked = string.IsNullOrWhiteSpace(email) ? null : TextNormalizer.MaskEmail(email);

        string? json = null;
        if (details is not null)
        {
            json = JsonSerializer.Serialize(details);
            if (json.Length > 1000) json = json[..1000];
        }

        try
        {
            using var scope = scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<TaskFlowDbContext>();
            db.SecurityAuditLogs.Add(new SecurityAuditLog
            {
                Id = Guid.CreateVersion7(),
                WorkspaceId = workspaceId,
                ActorUserId = actorUserId,
                TargetUserId = targetUserId,
                EventType = eventType,
                Outcome = outcome,
                MaskedEmail = masked,
                IpPrefix = ipPrefix,
                UserAgent = ua,
                Details = json,
                TraceId = traceId?.Length > 64 ? traceId[..64] : traceId,
                CreatedAt = clock.GetUtcNow().UtcDateTime
            });
            await db.SaveChangesAsync(ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning("Failed to persist security audit log event={EventType}: {ErrorType}", eventType, ex.GetType().Name);
        }
    }

    public async Task<int> PurgeExpiredAsync(CancellationToken ct = default)
    {
        var retentionDays = Math.Max(1, securityOptions.Value.AuditLogRetentionDays);
        var cutoff = clock.GetUtcNow().UtcDateTime.AddDays(-retentionDays);
        using var scope = scopeFactory.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<TaskFlowDbContext>();
        return await db.SecurityAuditLogs.Where(a => a.CreatedAt < cutoff).ExecuteDeleteAsync(ct);
    }
}

public static class ClientContextHelper
{
    public static string? GetIpPrefix(HttpContext? ctx)
    {
        var ip = ctx?.Connection.RemoteIpAddress;
        if (ip is null) return null;
        if (ip.IsIPv4MappedToIPv6) ip = ip.MapToIPv4();
        var bytes = ip.GetAddressBytes();
        if (ip.AddressFamily == AddressFamily.InterNetwork && bytes.Length == 4)
            return $"{bytes[0]}.{bytes[1]}.{bytes[2]}.0/24";
        if (ip.AddressFamily == AddressFamily.InterNetworkV6 && bytes.Length == 16)
            return $"{bytes[0]:x2}{bytes[1]:x2}:{bytes[2]:x2}{bytes[3]:x2}:{bytes[4]:x2}{bytes[5]:x2}::/48";
        return ip.ToString();
    }

    public static string? GetUserAgentSummary(HttpContext? ctx)
    {
        var raw = ctx?.Request.Headers.UserAgent.ToString();
        if (string.IsNullOrWhiteSpace(raw)) return null;
        var cleaned = new string(raw.Where(c => !char.IsControl(c)).ToArray()).Trim();
        return cleaned.Length > 300 ? cleaned[..300] : cleaned;
    }
}
