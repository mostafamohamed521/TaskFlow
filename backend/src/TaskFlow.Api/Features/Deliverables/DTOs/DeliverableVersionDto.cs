using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Deliverables;

public sealed record DeliverableVersionDto(
    Guid Id, int VersionNumber, string OriginalName, string ContentType, long Size, string? Notes,
    string UploadedByName, DateTime CreatedAt, DateTime? PublishedAt, bool IsCurrentPublished, string DownloadUrl);
