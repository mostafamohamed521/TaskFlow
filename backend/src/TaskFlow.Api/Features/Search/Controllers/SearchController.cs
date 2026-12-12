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

public sealed class SearchController(ISearchService search) : ApiControllerBase
{
    /// <summary>Global search (min 2 chars). Results only include resources the caller can open.</summary>
    [HttpGet("search")]
    public async Task<ActionResult<ApiResponse<SearchResultDto>>> Search([FromQuery] SearchQuery query, CancellationToken ct) =>
        Success(await search.SearchAsync(query, ct));
}
