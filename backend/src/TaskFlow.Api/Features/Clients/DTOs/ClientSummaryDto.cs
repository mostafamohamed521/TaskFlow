using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public sealed record ClientSummaryDto(
    Guid Id, Guid WorkspaceId, string DisplayName, string? CompanyName, string? ContactEmail, string? Phone,
    ClientStatus Status, int ProjectCount, int PortalUserCount, DateTime CreatedAt, DateTime UpdatedAt);
