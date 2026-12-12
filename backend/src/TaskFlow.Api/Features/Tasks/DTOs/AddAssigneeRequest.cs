using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed class AddAssigneeRequest
{
    [Required] public Guid? UserId { get; set; }
}
