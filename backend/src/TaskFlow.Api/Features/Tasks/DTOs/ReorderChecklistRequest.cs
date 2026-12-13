using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class ReorderChecklistRequest
{
    [Required, MinLength(1), MaxLength(500)] public List<Guid> ItemIds { get; set; } = [];
}
