using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Users;

namespace TaskFlow.Api.Features.Workspaces;

public sealed record WorkspaceCountsDto(
    int Projects, int ActiveProjects, int ArchivedProjects, int Members,
    int OpenTasks, int CompletedTasks, int OverdueTasks, int Clients);
