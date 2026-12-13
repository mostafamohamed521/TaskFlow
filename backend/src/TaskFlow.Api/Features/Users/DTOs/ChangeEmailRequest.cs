using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Controllers;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Auth;

namespace TaskFlow.Api.Features.Users;

public sealed class ChangeEmailRequest
{
    [Required, EmailAddress, StringLength(256)] public string NewEmail { get; set; } = string.Empty;
    [StringLength(128)] public string? CurrentPassword { get; set; }
    [StringLength(32)] public string? TwoFactorCode { get; set; }
}
