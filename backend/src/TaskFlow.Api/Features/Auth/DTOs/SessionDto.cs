using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Auth;

/// <summary>Response of <c>GET /auth/me</c>: user summary + onboarding hints.</summary>
public sealed record SessionDto(
    AuthUserDto User,
    int WorkspaceCount,
    int PendingInvitationCount,
    bool IsClientUser,
    bool NeedsOnboarding,
    bool TwoFactorEnabled = false,
    bool RequiresTwoFactorSetup = false);
