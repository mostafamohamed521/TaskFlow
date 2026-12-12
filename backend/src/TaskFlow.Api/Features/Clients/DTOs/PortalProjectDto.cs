using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

/// <summary>Shared project as seen by a client user. Contains only explicitly shared, non-internal fields.</summary>
public sealed record PortalProjectDto(
    Guid ProjectId, string Name, string? Description, ProjectStatus Status, DateOnly? StartDate, DateOnly? DueDate,
    Guid ClientId, string ClientName, string WorkspaceName, int PublishedDeliverables, int AwaitingReview);
