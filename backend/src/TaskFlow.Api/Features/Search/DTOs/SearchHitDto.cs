using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Features.Search;

public sealed record SearchHitDto(SearchResultType Type, Guid Id, string Title, string? Subtitle, Guid? WorkspaceId, Guid? ProjectId, string Url);
