using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Auth;
using TaskFlow.Api.Features.Workspaces;
using TaskFlow.Api.Infrastructure.Email;

namespace TaskFlow.Api.Features.Admin;

public sealed class SendTestEmailRequest
{
    public Guid? WorkspaceId { get; set; }
    [EmailAddress, StringLength(256)] public string? ToEmail { get; set; }
}

public sealed record TestEmailResultDto(bool Sent, string MaskedRecipient, string Mode, string? Host, int Port, string Message);

/// <summary>Admin-only SMTP diagnostics and test e-mail delivery (never exposes credentials).</summary>
public sealed class EmailDiagnosticsController(
    IEmailTransport transport,
    IAccessService access,
    ICurrentUser currentUser,
    TaskFlowDbContext db,
    IOptions<EmailSettings> emailOptions,
    TimeProvider clock) : ApiControllerBase
{
    [HttpGet("admin/email/check")]
    public async Task<ActionResult<ApiResponse<SmtpConnectivityResult>>> CheckConnectivity([FromQuery] Guid? workspaceId, CancellationToken ct)
    {
        await RequireWorkspaceAdminAsync(workspaceId, ct);
        return Success(await transport.CheckConnectivityAsync(ct));
    }

    [EnableRateLimiting(AuthController.RateLimitPolicy)]
    [HttpPost("admin/email/test")]
    public async Task<ActionResult<ApiResponse<TestEmailResultDto>>> SendTestEmail(SendTestEmailRequest request, CancellationToken ct)
    {
        await RequireWorkspaceAdminAsync(request.WorkspaceId, ct);
        var user = await db.Users.AsNoTracking().FirstOrDefaultAsync(u => u.Id == currentUser.UserId, ct)
                   ?? throw new UnauthorizedAppException();
        var target = TextNormalizer.CleanOptional(request.ToEmail) ?? user.Email
                     ?? throw new ValidationAppException("toEmail", "A recipient e-mail address is required.");

        var settings = emailOptions.Value;
        var msg = EmailTemplates.TestEmail(target, user.FullName, clock.GetUtcNow().UtcDateTime);
        await transport.SendImmediateAsync(msg, ct);

        return Success(new TestEmailResultDto(
            true,
            TextNormalizer.MaskEmail(target),
            settings.Mode,
            settings.Mode.Equals("Smtp", StringComparison.OrdinalIgnoreCase) ? settings.Smtp.Host : null,
            settings.Mode.Equals("Smtp", StringComparison.OrdinalIgnoreCase) ? settings.Smtp.Port : 0,
            "Test e-mail handed off for delivery."));
    }

    private async Task RequireWorkspaceAdminAsync(Guid? workspaceId, CancellationToken ct)
    {
        if (workspaceId is { } wsId)
        {
            await access.RequireWorkspaceAsync(wsId, WorkspaceAction.EditSettings, ct);
            return;
        }

        var isAnyAdmin = await db.WorkspaceMembers.AsNoTracking()
            .AnyAsync(m => m.UserId == currentUser.UserId &&
                           (m.Role == WorkspaceRole.Owner || m.Role == WorkspaceRole.Admin) &&
                           !m.Workspace!.IsArchived, ct);
        if (!isAnyAdmin) throw new ForbiddenException("Workspace Owner or Admin role is required.");
    }
}
