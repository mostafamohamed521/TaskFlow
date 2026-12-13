using TaskFlow.Api.Common.Exceptions;
namespace TaskFlow.Api.Features.Ai;

/// <summary>Sanitized upstream error: AI credentials, URL and raw responses never go to the browser.</summary>
public sealed class AiProviderException(string message = "AI service is temporarily unavailable.")
    : AppException(message, StatusCodes.Status502BadGateway, "ai_provider_unavailable");
