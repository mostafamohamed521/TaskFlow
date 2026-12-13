using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed record ChecklistItemDto(Guid Id, string Title, bool IsCompleted, int Position, DateTime? CompletedAt);
