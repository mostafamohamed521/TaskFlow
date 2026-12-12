using System.Text.Json;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Features.Projects;

public sealed class ActivityLogger(TaskFlowDbContext db, ICurrentUser currentUser, TimeProvider clock) : IActivityLogger
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public void Log(Guid workspaceId, Guid? projectId, Guid? taskId, string actionType, string summary, object? details = null)
    {
        var json = details is null ? null : JsonSerializer.Serialize(details, JsonOptions);
        if (json is { Length: > 4000 }) json = json[..4000];
        db.ActivityLogs.Add(new ActivityLog
        {
            Id = Guid.CreateVersion7(),
            WorkspaceId = workspaceId,
            ProjectId = projectId,
            TaskId = taskId,
            ActorId = currentUser.UserId,
            ActionType = actionType,
            Summary = summary.Length > 500 ? summary[..500] : summary,
            DetailsJson = json,
            CreatedAt = clock.GetUtcNow().UtcDateTime
        });
    }
}
