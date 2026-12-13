using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using TaskFlow.Api.Common.Responses;

namespace TaskFlow.Api.Common.Controllers;

/// <summary>Base for all TaskFlow controllers: JSON only, authenticated by default, envelope helpers.</summary>
[ApiController]
[Authorize]
[Produces("application/json")]
[Route("api/v1")]
public abstract class ApiControllerBase : ControllerBase
{
    protected ActionResult<ApiResponse<T>> Success<T>(T data, string? message = null) =>
        Ok(ApiResponse.Ok(data, message));

    protected ActionResult<ApiResponse<T>> CreatedAt<T>(string location, T data, string? message = null) =>
        Created(location, ApiResponse.Ok(data, message));

    protected ActionResult<ApiResponse<MessageResult>> Done(string message) =>
        Ok(ApiResponse.Ok(new MessageResult(message), message));
}
