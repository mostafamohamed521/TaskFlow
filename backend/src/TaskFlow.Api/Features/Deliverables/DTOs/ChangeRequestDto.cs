using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Deliverables;

public sealed record ChangeRequestDto(
    Guid Id, Guid DeliverableId, Guid? VersionId, string OpenedByName, string? ClientName, string Description,
    ChangeRequestStatus Status, string? ResolutionNote, DateTime CreatedAt, DateTime? ResolvedAt,
    string Title = "", Priority Priority = Priority.Medium);
