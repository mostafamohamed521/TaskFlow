using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Clients;

public sealed record ClientProjectAccessDto(Guid Id, Guid ProjectId, string ProjectName, ClientAccessStatus Status, DateTime GrantedAt, string GrantedByName, DateTime? RevokedAt);
