using System.ComponentModel.DataAnnotations;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Tasks;

public sealed record AttachmentDto(Guid Id, Guid TaskId, string OriginalName, string ContentType, long Size, UserRefDto UploadedBy, DateTime CreatedAt, string DownloadUrl);
