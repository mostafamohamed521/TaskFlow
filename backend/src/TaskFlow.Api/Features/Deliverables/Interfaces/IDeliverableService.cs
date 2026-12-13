using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Extensions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Security;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Features.ClientPortal;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Deliverables;

public interface IDeliverableService
{
    Task<IReadOnlyList<DeliverableSummaryDto>> ListAsync(Guid projectId, CancellationToken ct);
    Task<IReadOnlyList<DeliverableSummaryDto>> ListForClientAsync(Guid projectId, CancellationToken ct);
    Task<DeliverableDetailDto> CreateAsync(Guid projectId, CreateDeliverableRequest request, CancellationToken ct);
    Task<DeliverableDetailDto> GetAsync(Guid id, CancellationToken ct);
    Task<DeliverableDetailDto> UpdateAsync(Guid id, UpdateDeliverableRequest request, CancellationToken ct);
    Task<DeliverableDetailDto> ArchiveAsync(Guid id, CancellationToken ct);
    Task<DeliverableVersionDto> UploadVersionAsync(Guid id, IFormFile file, string? notes, CancellationToken ct);
    Task<IReadOnlyList<DeliverableVersionDto>> ListVersionsAsync(Guid id, CancellationToken ct);
    Task<(Stream Stream, string ContentType, string FileName)> DownloadVersionAsync(Guid id, Guid versionId, CancellationToken ct);
    Task<DeliverableDetailDto> PublishAsync(Guid id, PublishDeliverableRequest request, CancellationToken ct);
    Task<IReadOnlyList<DeliverableReviewDto>> ListReviewsAsync(Guid id, CancellationToken ct);
    Task<DeliverableReviewDto> ReviewAsync(Guid id, CreateReviewRequest request, CancellationToken ct);
    Task<IReadOnlyList<ChangeRequestDto>> ListChangeRequestsAsync(Guid id, CancellationToken ct);
    Task<ChangeRequestDto> CreateChangeRequestAsync(Guid id, CreateChangeRequestRequest request, CancellationToken ct);
    Task<ChangeRequestDto> UpdateChangeRequestAsync(Guid changeRequestId, UpdateChangeRequestRequest request, CancellationToken ct);
    Task<IReadOnlyList<DeliverableCommentDto>> ListCommentsAsync(Guid id, CancellationToken ct);
    Task<DeliverableCommentDto> AddCommentAsync(Guid id, CreateDeliverableCommentRequest request, CancellationToken ct);
}
