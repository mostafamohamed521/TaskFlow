using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public sealed record ClientInvitationPreviewDto(string WorkspaceName, string ClientName, string EmailMasked, InvitationStatus Status, DateTime ExpiresAt);
