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

public sealed class UpdateProfileRequest
{
    [StringLength(100, MinimumLength = 2)] public string? FullName { get; set; }
    [StringLength(100)] public string? JobTitle { get; set; }
    [StringLength(30), RegularExpression(@"^$|^\+?[0-9][0-9 ()\-.]{3,28}[0-9]$", ErrorMessage = "Enter a valid phone number, or leave it empty to remove it.")] public string? PhoneNumber { get; set; }
}
