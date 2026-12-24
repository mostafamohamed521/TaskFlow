using System.Security.Claims;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using TaskFlow.Api.Common.Authorization;
using TaskFlow.Api.Common.Interfaces;
using TaskFlow.Api.Common.Middleware;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Common.Responses;
using TaskFlow.Api.Data;
using TaskFlow.Api.Infrastructure.Services;
using TaskFlow.Api.Infrastructure.Email;
using TaskFlow.Api.Infrastructure.Security;
using TaskFlow.Api.Infrastructure.Storage;
using TaskFlow.Api.Infrastructure.Identity;
using TaskFlow.Api.Features.Admin;
using TaskFlow.Api.Features.Ai;
using TaskFlow.Api.Features.Auth;
using TaskFlow.Api.Features.Calendar;
using TaskFlow.Api.Features.ClientPortal;
using TaskFlow.Api.Features.Clients;
using TaskFlow.Api.Features.Dashboard;
using TaskFlow.Api.Features.Deliverables;
using TaskFlow.Api.Features.Gantt;
using TaskFlow.Api.Features.Kanban;
using TaskFlow.Api.Features.Notifications;
using TaskFlow.Api.Features.Projects;
using TaskFlow.Api.Features.Reports;
using TaskFlow.Api.Features.Search;
using TaskFlow.Api.Features.Tasks;
using TaskFlow.Api.Features.TimeTracking;
using TaskFlow.Api.Features.Users;
using TaskFlow.Api.Features.Workspaces;

namespace TaskFlow.Api.Common.Extensions;

public static class ServiceCollectionExtensions
{
    public static void ConfigureJson(JsonSerializerOptions o)
    {
        o.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
        o.DictionaryKeyPolicy = JsonNamingPolicy.CamelCase;
        o.DefaultIgnoreCondition = JsonIgnoreCondition.Never;
        o.Converters.Add(new JsonStringEnumConverter());
    }

    public static IServiceCollection AddTaskFlowOptions(this IServiceCollection services, IConfiguration config, IHostEnvironment? env = null)
    {
        var isProdLike = env is not null && !env.IsDevelopment() && !env.IsEnvironment("Testing");
        // Fail fast at startup on invalid values instead of at the first request.
        services.AddOptions<AppUrlOptions>().Bind(config.GetSection(AppUrlOptions.Section))
            .Validate(o => Uri.TryCreate(o.FrontendBaseUrl, UriKind.Absolute, out _), "App:FrontendBaseUrl must be an absolute URL.")
            .ValidateOnStart();
        services.Configure<CorsSettings>(config.GetSection(CorsSettings.Section));
        services.AddOptions<SecuritySettings>().Bind(config.GetSection(SecuritySettings.Section))
            .Validate(o => o.SessionHours > 0 && o.RememberMeDays > 0, "Security session lifetimes must be positive.")
            .Validate(o => o.AuthRequestsPerMinute > 0 && o.GlobalRequestsPerMinute > 0, "Security rate limits must be positive.")
            .Validate(o => o.LockoutMaxAttempts > 0 && o.LockoutMinutes > 0, "Security lockout settings must be positive.")
            .ValidateOnStart();
        services.AddOptions<InvitationSettings>().Bind(config.GetSection(InvitationSettings.Section))
            .Validate(o => o.WorkspaceInvitationDays is > 0 and <= 60 && o.ClientInvitationDays is > 0 and <= 60, "Invitation lifetimes must be 1-60 days.")
            .ValidateOnStart();
        services.AddOptions<FileStorageSettings>().Bind(config.GetSection(FileStorageSettings.Section))
            .Validate(o => !string.IsNullOrWhiteSpace(o.RootPath), "FileStorage:RootPath is required.")
            .Validate(o => o.MaxFileBytes > 0 && o.MaxImageBytes > 0, "FileStorage size limits must be positive.")
            .ValidateOnStart();
        services.AddOptions<EmailSettings>().Bind(config.GetSection(EmailSettings.Section))
            .Validate(o =>
            {
                if (!isProdLike || !string.Equals(o.Mode, "Smtp", StringComparison.OrdinalIgnoreCase)) return true;
                return !string.IsNullOrWhiteSpace(o.FromAddress)
                    && !string.IsNullOrWhiteSpace(o.Smtp.Host)
                    && o.Smtp.Port > 0
                    && !string.IsNullOrWhiteSpace(o.Smtp.Username)
                    && !string.IsNullOrWhiteSpace(o.Smtp.Password);
            }, "In non-development environments with Email:Mode=Smtp, Email:FromAddress, Email:Smtp:Host, Port, Username and Password must be configured.")
            .ValidateOnStart();
        services.Configure<DatabaseSettings>(config.GetSection(DatabaseSettings.Section));
        services.Configure<SeedSettings>(config.GetSection(SeedSettings.Section));
        services.Configure<GoogleAuthSettings>(config.GetSection(GoogleAuthSettings.Section));
        if (isProdLike && string.IsNullOrWhiteSpace(config.GetConnectionString("TaskFlow")))
            throw new InvalidOperationException("ConnectionStrings:TaskFlow must be configured in production.");
        return services;
    }

    public static IServiceCollection AddTaskFlowData(this IServiceCollection services, IConfiguration config)
    {
        var connection = config.GetConnectionString("TaskFlow");
        services.AddDbContext<TaskFlowDbContext>(o =>
        {
            o.UseSqlServer(connection, sql => sql.MigrationsAssembly(typeof(TaskFlowDbContext).Assembly.FullName));
        });
        services.AddHealthChecks()
            .AddCheck<DatabaseHealthCheck>("database", tags: ["ready"])
            .AddCheck<SmtpHealthCheck>("smtp", tags: ["smtp"]);
        return services;
    }

    public static IServiceCollection AddTaskFlowSecurity(this IServiceCollection services, IConfiguration config, IHostEnvironment env)
    {
        var security = config.GetSection(SecuritySettings.Section).Get<SecuritySettings>() ?? new SecuritySettings();
        var cors = config.GetSection(CorsSettings.Section).Get<CorsSettings>() ?? new CorsSettings();
        var securePolicy = Enum.TryParse<CookieSecurePolicy>(security.CookieSecurePolicy, true, out var sp) ? sp : CookieSecurePolicy.Always;
        var sameSite = Enum.TryParse<SameSiteMode>(security.CookieSameSite, true, out var ss) ? ss : SameSiteMode.Lax;
        if (sameSite == SameSiteMode.None) securePolicy = CookieSecurePolicy.Always; // browsers reject SameSite=None without Secure

        services.AddHttpClient("hibp", c => c.Timeout = TimeSpan.FromSeconds(2));
        services.AddHttpClient("captcha", c => c.Timeout = TimeSpan.FromSeconds(3));
        services.AddSingleton<IBreachedPasswordChecker, HibpBreachedPasswordChecker>();
        services.AddSingleton<ICaptchaVerifier, TurnstileCaptchaVerifier>();
        services.AddSingleton<AuthAccountRateLimitFilter>();
        services.AddScoped<IPasswordHasher<ApplicationUser>, Argon2PasswordHasher>();
        services.AddScoped<IPasswordValidator<ApplicationUser>, TaskFlowPasswordValidator>();
        services.AddScoped<IStepUpAuthService, StepUpAuthService>();
        services.AddScoped<ISecurityAuditService, SecurityAuditService>();

        services.AddIdentity<ApplicationUser, IdentityRole<Guid>>(o =>
            {
                o.User.RequireUniqueEmail = true;
                o.Password.RequiredLength = Math.Max(8, security.PasswordMinLength);
                o.Password.RequireDigit = false;
                o.Password.RequireLowercase = false;
                o.Password.RequireUppercase = false;
                o.Password.RequireNonAlphanumeric = false;
                o.Password.RequiredUniqueChars = 1;
                o.Lockout.AllowedForNewUsers = true;
                o.Lockout.MaxFailedAccessAttempts = security.LockoutMaxAttempts;
                o.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(security.LockoutMinutes);
                o.SignIn.RequireConfirmedEmail = security.RequireConfirmedEmail;
                o.SignIn.RequireConfirmedAccount = security.RequireConfirmedEmail;
            })
            .AddEntityFrameworkStores<TaskFlowDbContext>()
            .AddDefaultTokenProviders();

        services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromHours(24));
        services.Configure<SecurityStampValidatorOptions>(o => o.ValidationInterval = TimeSpan.FromMinutes(5));

        var keysPath = string.IsNullOrWhiteSpace(security.DataProtectionKeysPath)
            ? Path.Combine(env.ContentRootPath, "App_Data", "dp-keys")
            : security.DataProtectionKeysPath;
        if (!env.IsEnvironment("Testing"))
        {
            Directory.CreateDirectory(keysPath);
            services.AddDataProtection().SetApplicationName("TaskFlow").PersistKeysToFileSystem(new DirectoryInfo(keysPath));
        }
        else
        {
            services.AddDataProtection().SetApplicationName("TaskFlow");
        }

        services.ConfigureApplicationCookie(o =>
        {
            o.Cookie.Name = "TaskFlow.Auth";
            o.Cookie.HttpOnly = true;
            o.Cookie.SecurePolicy = securePolicy;
            o.Cookie.SameSite = sameSite;
            o.Cookie.IsEssential = true;
            o.ExpireTimeSpan = TimeSpan.FromHours(security.SessionHours);
            o.SlidingExpiration = true;
            o.Events.OnValidatePrincipal = async ctx =>
            {
                await SecurityStampValidator.ValidatePrincipalAsync(ctx);
                if (ctx.Principal is null) return;

                var sidRaw = ctx.Principal.FindFirstValue(AuthService.SessionClaimType);
                if (Guid.TryParse(sidRaw, out var sid))
                {
                    var db = ctx.HttpContext.RequestServices.GetRequiredService<TaskFlowDbContext>();
                    var now = ctx.HttpContext.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow().UtcDateTime;
                    var session = await db.UserSessions.FirstOrDefaultAsync(s => s.Id == sid, ctx.HttpContext.RequestAborted);
                    if (session is null || session.IsRevoked || session.ExpiresAt <= now)
                    {
                        ctx.RejectPrincipal();
                        await Microsoft.AspNetCore.Authentication.AuthenticationHttpContextExtensions.SignOutAsync(ctx.HttpContext, IdentityConstants.ApplicationScheme);
                        return;
                    }
                    if (now - session.LastSeenAt > TimeSpan.FromMinutes(2))
                    {
                        session.LastSeenAt = now;
                        await db.SaveChangesAsync(ctx.HttpContext.RequestAborted);
                    }
                }
            };
            // JSON API: never redirect to an HTML login page.
            o.Events.OnRedirectToLogin = ctx => JsonErrorWriter.WriteAsync(ctx.HttpContext, 401, "unauthenticated", "Authentication is required.");
            o.Events.OnRedirectToAccessDenied = ctx => JsonErrorWriter.WriteAsync(ctx.HttpContext, 403, "forbidden", "You do not have permission to perform this action.");
            o.Events.OnRedirectToLogout = ctx => { ctx.Response.StatusCode = 200; return Task.CompletedTask; };
            o.Events.OnRedirectToReturnUrl = ctx => { ctx.Response.StatusCode = 200; return Task.CompletedTask; };
        });

        var google = config.GetSection(GoogleAuthSettings.Section).Get<GoogleAuthSettings>();
        if (google is { Enabled: true } && !string.IsNullOrWhiteSpace(google.ClientId) && !string.IsNullOrWhiteSpace(google.ClientSecret))
        {
            services.AddAuthentication()
                .AddCookie("ExternalCookie", o =>
                {
                    o.Cookie.HttpOnly = true;
                    o.Cookie.SecurePolicy = securePolicy;
                    o.Cookie.SameSite = SameSiteMode.Lax;
                    o.ExpireTimeSpan = TimeSpan.FromMinutes(5);
                })
                .AddOpenIdConnect("Google", o =>
                {
                    o.SignInScheme = "ExternalCookie";
                    o.Authority = "https://accounts.google.com";
                    o.ClientId = google.ClientId;
                    o.ClientSecret = google.ClientSecret;
                    o.ResponseType = "code";
                    o.UsePkce = true;
                    o.Scope.Add("email");
                    o.Scope.Add("profile");
                    o.SaveTokens = false;
                });
        }

        services.AddAntiforgery(o =>
        {
            o.HeaderName = AuthService.CsrfHeaderName;
            o.Cookie.Name = "TaskFlow.Antiforgery";
            o.Cookie.HttpOnly = true;
            o.Cookie.SecurePolicy = securePolicy;
            o.Cookie.SameSite = sameSite == SameSiteMode.None ? SameSiteMode.None : SameSiteMode.Strict;
            o.SuppressXFrameOptionsHeader = true; // X-Frame-Options: DENY is set globally
        });

        if (cors.AllowedOrigins.Any(origin => origin.Contains('*')))
            throw new InvalidOperationException("Cors:AllowedOrigins must list exact origins; wildcards cannot be combined with credentials.");
        services.AddCors(o => o.AddPolicy(CorsSettings.PolicyName, p =>
        {
            if (cors.AllowedOrigins.Length > 0)
                p.WithOrigins(cors.AllowedOrigins).AllowCredentials()
                 .WithMethods("GET", "POST", "PUT", "PATCH", "DELETE")
                 .WithHeaders("Content-Type", AuthService.CsrfHeaderName, CorrelationIdMiddleware.HeaderName, "Accept")
                 .WithExposedHeaders(CorrelationIdMiddleware.HeaderName, "Location", "Content-Disposition")
                 .SetPreflightMaxAge(TimeSpan.FromMinutes(10));
        }));

        services.AddRateLimiter(o =>
        {
            o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            o.OnRejected = async (ctx, ct) =>
            {
                if (ctx.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retry))
                    ctx.HttpContext.Response.Headers.RetryAfter = ((int)retry.TotalSeconds).ToString();
                await JsonErrorWriter.WriteAsync(ctx.HttpContext, 429, "rate_limited", "Too many requests. Please slow down and try again shortly.");
            };
            // Limits are read from DI when a partition is created, so they follow configuration (and test overrides).
            o.AddPolicy(AuthController.RateLimitPolicy, ctx => RateLimitPartition.GetFixedWindowLimiter(
                ClientKey(ctx), _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = Settings(ctx).AuthRequestsPerMinute, Window = TimeSpan.FromMinutes(1), QueueLimit = 0
                }));
            // AI calls are slow and cost money: cap them per signed-in user.
            o.AddPolicy(AiController.RateLimitPolicy, ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? ClientKey(ctx),
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 12, Window = TimeSpan.FromMinutes(1), QueueLimit = 0 }));
            o.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(ctx => RateLimitPartition.GetFixedWindowLimiter(
                ctx.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? ClientKey(ctx),
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = Settings(ctx).GlobalRequestsPerMinute, Window = TimeSpan.FromMinutes(1), QueueLimit = 0
                }));
        });

        if (security.UseForwardedHeaders)
        {
            services.Configure<ForwardedHeadersOptions>(o =>
            {
                o.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto | ForwardedHeaders.XForwardedHost;
                o.ForwardLimit = 2;
                // Only loopback is trusted by default; add the real proxy addresses explicitly.
                foreach (var proxy in security.KnownProxies)
                    if (System.Net.IPAddress.TryParse(proxy, out var ip)) o.KnownProxies.Add(ip);
            });
        }

        services.AddAuthorization();
        return services;
    }

    private static string ClientKey(HttpContext ctx) => ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown";

    private static SecuritySettings Settings(HttpContext ctx) =>
        ctx.RequestServices.GetRequiredService<Microsoft.Extensions.Options.IOptions<SecuritySettings>>().Value;

    public static IServiceCollection AddTaskFlowInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        services.AddHttpContextAccessor();
        services.AddSingleton(TimeProvider.System);
        services.AddScoped<ICurrentUser, CurrentUserService>();
        services.AddScoped<IAccessService, AccessService>();
        services.AddScoped<IActivityLogger, ActivityLogger>();
        services.AddScoped<INotificationDispatcher, NotificationDispatcher>();
        services.AddSingleton<IAntivirusScanner, NoOpAntivirusScanner>();
        services.AddSingleton<IFileStorageService, LocalFileStorageService>();
        services.AddScoped<IStorageQuotaService, StorageQuotaService>();
        services.AddSingleton<InMemoryEmailOutbox>();
        services.AddSingleton<LinkBuilder>();
        services.AddSingleton<EmailOutboxChannel>();
        services.AddSingleton<EmailOutboxProcessor>();
        services.AddHostedService<EmailOutboxHostedService>();

        var mode = config.GetSection(EmailSettings.Section)["Mode"] ?? "DevelopmentSink";
        switch (mode.ToLowerInvariant())
        {
            case "smtp": services.AddSingleton<IEmailTransport, MailKitSmtpTransport>(); break;
            case "disabled": services.AddSingleton<IEmailTransport, DisabledEmailService>(); break;
            default: services.AddSingleton<IEmailTransport, DevelopmentEmailSink>(); break;
        }
        services.AddSingleton<IEmailService, OutboxEmailService>();
        return services;
    }

    public static IServiceCollection AddTaskFlowFeatures(this IServiceCollection services)
    {
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<IWorkspaceService, WorkspaceService>();
        services.AddScoped<IInvitationService, InvitationService>();
        services.AddScoped<IProjectService, ProjectService>();
        services.AddScoped<IProjectExtrasService, ProjectExtrasService>();
        services.AddScoped<IKanbanService, KanbanService>();
        services.AddScoped<ITaskService, TaskService>();
        services.AddScoped<ITaskTemplateService, TaskTemplateService>();
        services.AddScoped<ITaskCollaborationService, TaskCollaborationService>();
        services.AddScoped<ITimeTrackingService, TimeTrackingService>();
        services.AddScoped<ICalendarService, CalendarService>();
        services.AddScoped<IGanttService, GanttService>();
        services.AddScoped<IReportService, ReportService>();
        services.AddScoped<IDashboardService, DashboardService>();
        services.AddScoped<ISearchService, SearchService>();
        services.AddScoped<IClientService, ClientService>();
        services.AddScoped<IClientAccessService, ClientAccessService>();
        services.AddScoped<IClientPortalService, ClientPortalService>();
        services.AddScoped<IDeliverableService, DeliverableService>();
        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<Data.Seed.DevelopmentSeeder>();

        // AI assistant: the browser only talks to this API; the n8n webhook + shared secret stay on the server.
        services.AddHttpClient<AiN8nClient>(c =>
        {
            c.Timeout = TimeSpan.FromSeconds(40);
            c.DefaultRequestHeaders.UserAgent.ParseAdd("TaskFlow-AI/1.0");
        });
        services.AddScoped<AiProjectService>();
        return services;
    }

    public static IMvcBuilder AddTaskFlowControllers(this IServiceCollection services)
    {
        services.AddScoped<CsrfProtectionFilter>();
        return services.AddControllers(o =>
            {
                o.Filters.AddService<CsrfProtectionFilter>();
            })
            .AddJsonOptions(o => ConfigureJson(o.JsonSerializerOptions))
            .ConfigureApiBehaviorOptions(o =>
            {
                o.InvalidModelStateResponseFactory = ctx =>
                {
                    var errors = ctx.ModelState
                        .Where(kv => kv.Value is { Errors.Count: > 0 })
                        .ToDictionary(
                            kv => CamelCaseKey(kv.Key),
                            kv => kv.Value!.Errors.Select(e => string.IsNullOrWhiteSpace(e.ErrorMessage) ? "The value is invalid." : e.ErrorMessage).ToArray());
                    return new BadRequestObjectResult(ApiResponse.Fail("One or more validation errors occurred.", "validation_failed", errors, ctx.HttpContext.TraceIdentifier));
                };
            });
    }

    /// <summary>"Request.FullName" / "$.fullName" / "FullName" → "fullName".</summary>
    internal static string CamelCaseKey(string key)
    {
        var k = key.StartsWith("$.", StringComparison.Ordinal) ? key[2..] : key;
        if (k.StartsWith("request.", StringComparison.OrdinalIgnoreCase)) k = k["request.".Length..];
        if (k.Length == 0) return "body";
        return string.Join('.', k.Split('.').Select(part => part.Length == 0 ? part : char.ToLowerInvariant(part[0]) + part[1..]));
    }
}
