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

public sealed record UserProfileDto(
    Guid Id, string Email, string FullName, string? JobTitle, string? PhoneNumber,
    string? AvatarUrl, bool EmailConfirmed, DateTime CreatedAt, DateTime? LastLoginAt);
