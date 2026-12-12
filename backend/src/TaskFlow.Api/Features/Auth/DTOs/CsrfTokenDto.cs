using System.ComponentModel.DataAnnotations;

namespace TaskFlow.Api.Features.Auth;

public sealed record CsrfTokenDto(string Token, string HeaderName);
