using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Auth;

/// <summary>Non-sensitive summary of the signed-in user.</summary>
public sealed record AuthUserDto(
    Guid Id,
    string Email,
    string FullName,
    bool EmailConfirmed,
    string? JobTitle,
    string? AvatarUrl,
    DateTime CreatedAt,
    DateTime? LastLoginAt);
