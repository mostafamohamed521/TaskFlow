using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed record TaskActivityDto(Guid Id, string ActionType, string Summary, UserRefDto Actor, string? DetailsJson, DateTime CreatedAt);
