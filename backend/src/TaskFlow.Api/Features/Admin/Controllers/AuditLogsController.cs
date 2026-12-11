using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Admin;

public sealed class AuditLogQuery : PageQuery
{
    public Guid? WorkspaceId { get; set; }
    public string? EventType { get; set; }
    public string? Outcome { get; set; }
    public Guid? ActorUserId { get; set; }
    public DateTime? From { get; set; }
    public DateTime? To { get; set; }
}

public sealed record SecurityAuditLogDto(
    Guid Id,
    Guid? WorkspaceId,
    Guid? ActorUserId,
    Guid? TargetUserId,
    string EventType,
    string Outcome,
    string? MaskedEmail,
    string? IpPrefix,
    string? UserAgent,
    string? Details,
    string? TraceId,
    DateTime CreatedAt);

/// <summary>Admin-only security audit log query (filtered by workspace, event type, outcome, actor, date range).</summary>
public sealed class AuditLogsController(TaskFlowDbContext db, IAccessService access) : ApiControllerBase
{
    [HttpGet("admin/audit-logs")]
    public async Task<ActionResult<ApiResponse<PagedResult<SecurityAuditLogDto>>>> List([FromQuery] AuditLogQuery query, CancellationToken ct)
    {
        if (query.WorkspaceId is not { } wsId)
            return BadRequest(ApiResponse.Fail("workspaceId is required.", "validation_failed"));

        await access.RequireWorkspaceAsync(wsId, WorkspaceAction.EditSettings, ct);

        var q = db.SecurityAuditLogs.AsNoTracking().Where(a => a.WorkspaceId == wsId);
        if (!string.IsNullOrWhiteSpace(query.EventType))
            q = q.Where(a => a.EventType == query.EventType.Trim());
        if (!string.IsNullOrWhiteSpace(query.Outcome))
            q = q.Where(a => a.Outcome == query.Outcome.Trim());
        if (query.ActorUserId is { } actorId)
            q = q.Where(a => a.ActorUserId == actorId);
        if (query.From is { } from)
            q = q.Where(a => a.CreatedAt >= from);
        if (query.To is { } to)
            q = q.Where(a => a.CreatedAt <= to);

        var page = await q.OrderByDescending(a => a.CreatedAt).ThenByDescending(a => a.Id)
            .Select(a => new SecurityAuditLogDto(a.Id, a.WorkspaceId, a.ActorUserId, a.TargetUserId, a.EventType, a.Outcome,
                a.MaskedEmail, a.IpPrefix, a.UserAgent, a.Details, a.TraceId, a.CreatedAt))
            .ToPagedResultAsync(query, ct);

        return Success(page);
    }
}
