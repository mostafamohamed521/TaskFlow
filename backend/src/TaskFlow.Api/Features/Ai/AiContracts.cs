using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Ai;

public sealed record AiGenerateTasksRequest(
    [property: Required, StringLength(4000, MinimumLength = 15)] string Description,
    Guid? ProjectId,
    Guid? WorkspaceId);
public sealed record AiProjectSummaryRequest(Guid ProjectId);
public sealed record AiCommitTasksRequest(Guid ProjectId, List<AiSuggestedTask> Tasks);
public sealed record AiSuggestedTask(string Title, string Description, string Priority, double EstimatedHours);
public sealed record AiGenerateTasksResult(List<AiSuggestedTask> Tasks);
public sealed record AiProjectSummaryResult(string Summary, string Health, List<string> Risks, List<string> NextActions);
public sealed record AiCommitTasksResult(int CreatedCount);
public sealed record AiApiResponse<T>(bool Success, string Message, T? Data = default);

// Each project snapshot MUST be retrieved on the server after authorization against SQL Server.
// Never accept progress, task details, or access permissions supplied by a browser client.
public sealed record AuthorizedAiProjectSnapshot(
    Guid ProjectId, string Name, string Description, int TotalTasks, int CompletedTasks,
    int InProgressTasks, int OverdueTasks, IReadOnlyList<AiTaskSnapshot> Tasks,
    DateTimeOffset CapturedAtUtc);
public sealed record AiTaskSnapshot(string Title, string Status, string Priority,
    DateTimeOffset? DueDateUtc, double LoggedHours);

public interface ITaskFlowAiDomainAdapter
{
    // Return null when user is denied access or project does not exist (avoid ID enumeration).
    Task<AuthorizedAiProjectSnapshot?> ReadAuthorizedProjectAsync(Guid projectId, string userId,
        CancellationToken cancellationToken);
    // Must check the user's permission to create tasks and persist all in a transaction.
    // Must validate priority, allowed project, input text and estimated hours independently.
    Task<int?> CommitAuthorizedTasksAsync(Guid projectId, string userId,
        IReadOnlyList<AiSuggestedTask> tasks, CancellationToken cancellationToken);
}

public sealed class AiDomainAdapterNotConfigured : ITaskFlowAiDomainAdapter
{
    public Task<AuthorizedAiProjectSnapshot?> ReadAuthorizedProjectAsync(Guid id, string userId,
        CancellationToken ct) => throw new NotSupportedException(
            "Register an ITaskFlowAiDomainAdapter backed by TaskFlowDbContext and your existing permission service.");
    public Task<int?> CommitAuthorizedTasksAsync(Guid id, string userId,
        IReadOnlyList<AiSuggestedTask> tasks, CancellationToken ct) => throw new NotSupportedException(
            "Register an ITaskFlowAiDomainAdapter to validate task creation and save to SQL Server.");
}
