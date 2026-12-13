using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public sealed record ClientInvitationDto(Guid Id, string Email, InvitationStatus Status, DateTime ExpiresAt, DateTime CreatedAt);
