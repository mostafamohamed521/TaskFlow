using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Data;

namespace TaskFlow.Api.Infrastructure.Storage;

public interface IStorageQuotaService
{
    Task EnsureWithinQuotaAsync(Guid? workspaceId, Guid userId, long incomingBytes, CancellationToken ct);
}

public sealed class StorageQuotaService(TaskFlowDbContext db, IOptions<FileStorageSettings> options) : IStorageQuotaService
{
    public async Task EnsureWithinQuotaAsync(Guid? workspaceId, Guid userId, long incomingBytes, CancellationToken ct)
    {
        var limits = options.Value;
        if (limits.MaxUserStorageBytes > 0)
        {
            var userTaskBytes = await db.TaskAttachments.AsNoTracking()
                .Where(a => a.UploadedById == userId)
                .SumAsync(a => (long?)a.Size, ct) ?? 0L;
            var userDelivBytes = await db.DeliverableVersions.AsNoTracking()
                .Where(v => v.UploadedById == userId)
                .SumAsync(v => (long?)v.Size, ct) ?? 0L;
            if (userTaskBytes + userDelivBytes + incomingBytes > limits.MaxUserStorageBytes)
                throw new BusinessRuleException("You have reached your personal file storage quota.", "user_storage_quota_exceeded");
        }

        if (workspaceId is { } wsId && limits.MaxWorkspaceStorageBytes > 0)
        {
            var wsTaskBytes = await db.TaskAttachments.AsNoTracking()
                .Where(a => a.Task!.Project!.WorkspaceId == wsId)
                .SumAsync(a => (long?)a.Size, ct) ?? 0L;
            var wsDelivBytes = await db.DeliverableVersions.AsNoTracking()
                .Where(v => v.Deliverable!.Project!.WorkspaceId == wsId)
                .SumAsync(v => (long?)v.Size, ct) ?? 0L;
            if (wsTaskBytes + wsDelivBytes + incomingBytes > limits.MaxWorkspaceStorageBytes)
                throw new BusinessRuleException("This workspace has reached its file storage quota.", "workspace_storage_quota_exceeded");
        }
    }
}
