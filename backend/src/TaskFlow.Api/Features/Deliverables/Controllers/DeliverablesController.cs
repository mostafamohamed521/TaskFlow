using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Features.Deliverables;

public sealed class DeliverablesController(IDeliverableService deliverables) : ApiControllerBase
{
    [HttpGet("projects/{projectId:guid}/deliverables")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<DeliverableSummaryDto>>>> List(Guid projectId, CancellationToken ct) =>
        Success(await deliverables.ListAsync(projectId, ct));

    [HttpPost("projects/{projectId:guid}/deliverables")]
    public async Task<ActionResult<ApiResponse<DeliverableDetailDto>>> Create(Guid projectId, CreateDeliverableRequest request, CancellationToken ct)
    {
        var dto = await deliverables.CreateAsync(projectId, request, ct);
        return CreatedAt($"/api/v1/deliverables/{dto.Id}", dto, "Deliverable created.");
    }

    /// <summary>Internal members get the full history; client users get the published-only view.</summary>
    [HttpGet("deliverables/{id:guid}")]
    public async Task<ActionResult<ApiResponse<DeliverableDetailDto>>> Get(Guid id, CancellationToken ct) => Success(await deliverables.GetAsync(id, ct));

    [HttpPatch("deliverables/{id:guid}")]
    public async Task<ActionResult<ApiResponse<DeliverableDetailDto>>> Update(Guid id, UpdateDeliverableRequest request, CancellationToken ct) =>
        Success(await deliverables.UpdateAsync(id, request, ct), "Deliverable updated.");

    [HttpPost("deliverables/{id:guid}/archive")]
    public async Task<ActionResult<ApiResponse<DeliverableDetailDto>>> Archive(Guid id, CancellationToken ct) =>
        Success(await deliverables.ArchiveAsync(id, ct), "Deliverable archived.");

    /// <summary>Multipart: <c>file</c> (+ optional <c>notes</c>). Creates the next version number atomically.</summary>
    [HttpPost("deliverables/{id:guid}/versions")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(21 * 1024 * 1024)]
    public async Task<ActionResult<ApiResponse<DeliverableVersionDto>>> UploadVersion(Guid id, IFormFile file, [FromForm] string? notes, CancellationToken ct)
    {
        var dto = await deliverables.UploadVersionAsync(id, file, notes, ct);
        return CreatedAt(dto.DownloadUrl, dto, $"Version {dto.VersionNumber} uploaded.");
    }

    [HttpGet("deliverables/{id:guid}/versions")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<DeliverableVersionDto>>>> Versions(Guid id, CancellationToken ct) =>
        Success(await deliverables.ListVersionsAsync(id, ct));

    /// <summary>Authorized download. Clients receive 404 for unpublished versions.</summary>
    [HttpGet("deliverables/{id:guid}/versions/{versionId:guid}/download")]
    [Produces("application/octet-stream", "application/json")]
    public async Task<IActionResult> Download(Guid id, Guid versionId, CancellationToken ct)
    {
        var (stream, type, name) = await deliverables.DownloadVersionAsync(id, versionId, ct);
        Response.Headers.CacheControl = "private, no-store";
        Response.Headers.XContentTypeOptions = "nosniff";
        Response.Headers.ContentSecurityPolicy = "default-src 'none'; sandbox";
        return File(stream, type, name);
    }

    /// <summary>Publishes the selected version to clients (status → InReview).</summary>
    [HttpPost("deliverables/{id:guid}/publish")]
    public async Task<ActionResult<ApiResponse<DeliverableDetailDto>>> Publish(Guid id, PublishDeliverableRequest request, CancellationToken ct) =>
        Success(await deliverables.PublishAsync(id, request, ct), "Deliverable published.");

    [HttpGet("deliverables/{id:guid}/reviews")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<DeliverableReviewDto>>>> Reviews(Guid id, CancellationToken ct) =>
        Success(await deliverables.ListReviewsAsync(id, ct));

    /// <summary>Client approval or change request on the CURRENT published version. 409 for invalid state/duplicates.</summary>
    [HttpPost("deliverables/{id:guid}/reviews")]
    public async Task<ActionResult<ApiResponse<DeliverableReviewDto>>> Review(Guid id, CreateReviewRequest request, CancellationToken ct)
    {
        var dto = await deliverables.ReviewAsync(id, request, ct);
        return CreatedAt($"/api/v1/deliverables/{id}/reviews", dto, "Review submitted.");
    }

    [HttpGet("deliverables/{id:guid}/change-requests")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<ChangeRequestDto>>>> ChangeRequests(Guid id, CancellationToken ct) =>
        Success(await deliverables.ListChangeRequestsAsync(id, ct));

    [HttpPost("deliverables/{id:guid}/change-requests")]
    public async Task<ActionResult<ApiResponse<ChangeRequestDto>>> CreateChangeRequest(Guid id, CreateChangeRequestRequest request, CancellationToken ct)
    {
        var dto = await deliverables.CreateChangeRequestAsync(id, request, ct);
        return CreatedAt($"/api/v1/deliverables/{id}/change-requests", dto, "Change request created.");
    }

    [HttpPatch("change-requests/{changeRequestId:guid}")]
    public async Task<ActionResult<ApiResponse<ChangeRequestDto>>> UpdateChangeRequest(Guid changeRequestId, UpdateChangeRequestRequest request, CancellationToken ct) =>
        Success(await deliverables.UpdateChangeRequestAsync(changeRequestId, request, ct), "Change request updated.");

    [HttpGet("deliverables/{id:guid}/comments")]
    public async Task<ActionResult<ApiResponse<IReadOnlyList<DeliverableCommentDto>>>> Comments(Guid id, CancellationToken ct) =>
        Success(await deliverables.ListCommentsAsync(id, ct));

    [HttpPost("deliverables/{id:guid}/comments")]
    public async Task<ActionResult<ApiResponse<DeliverableCommentDto>>> AddComment(Guid id, CreateDeliverableCommentRequest request, CancellationToken ct)
    {
        var dto = await deliverables.AddCommentAsync(id, request, ct);
        return CreatedAt($"/api/v1/deliverables/{id}/comments", dto, "Comment added.");
    }
}
