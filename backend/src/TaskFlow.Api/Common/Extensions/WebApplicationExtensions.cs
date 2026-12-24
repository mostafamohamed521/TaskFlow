using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Middleware;
using TaskFlow.Api.Common.Options;
using TaskFlow.Api.Data;
using TaskFlow.Api.Data.Seed;

namespace TaskFlow.Api.Common.Extensions;

/// <summary>Middleware pipeline, endpoint mapping and database initialization (moved out of Program.cs).</summary>
public static class WebApplicationExtensions
{
    /// <summary>Registers middleware in the required order. Order matters: correlation → errors → logging → CORS → auth → rate limit → authorization.</summary>
    public static WebApplication UseTaskFlowPipeline(this WebApplication app)
    {
        var security = app.Services.GetRequiredService<IOptions<SecuritySettings>>().Value;
        if (security.UseForwardedHeaders) app.UseForwardedHeaders();

        app.UseMiddleware<CorrelationIdMiddleware>();
        app.UseMiddleware<ExceptionHandlingMiddleware>();
        app.UseMiddleware<RequestLoggingMiddleware>();
        app.UseStatusCodePages(async ctx =>
        {
            // Unknown routes / wrong methods get the same JSON envelope instead of an empty body.
            var r = ctx.HttpContext.Response;
            if (r.HasStarted || r.ContentLength > 0 || r.ContentType is not null) return;
            var (code, message) = r.StatusCode switch
            {
                404 => ("not_found", "The requested endpoint does not exist."),
                405 => ("method_not_allowed", "This HTTP method is not supported for the endpoint."),
                415 => ("unsupported_media_type", "Unsupported content type. Send application/json (or multipart/form-data for uploads)."),
                _ => ("error", "The request could not be processed.")
            };
            await JsonErrorWriter.WriteAsync(ctx.HttpContext, r.StatusCode, code, message);
        });

        if (!app.Environment.IsDevelopment() && !app.Environment.IsEnvironment("Testing"))
        {
            app.UseHsts();
            app.UseHttpsRedirection();
        }

        app.Use(async (ctx, next) =>
        {
            var h = ctx.Response.Headers;
            h.XContentTypeOptions = "nosniff";
            h["Referrer-Policy"] = "strict-origin-when-cross-origin";
            h.XFrameOptions = "DENY";
            h["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
            h["Cross-Origin-Opener-Policy"] = "same-origin";
            if (!h.ContainsKey("Content-Security-Policy"))
                h["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'";
            // API responses carry personal data: keep them out of shared/browser caches unless an endpoint opts in.
            ctx.Response.OnStarting(() =>
            {
                if (ctx.Request.Path.StartsWithSegments("/api") && !ctx.Response.Headers.ContainsKey("Cache-Control"))
                    ctx.Response.Headers.CacheControl = "private, no-store";
                return Task.CompletedTask;
            });
            await next();
        });

        app.UseRouting();
        app.UseCors(CorsSettings.PolicyName);
        app.UseAuthentication();
        app.UseRateLimiter();
        app.UseAuthorization();
        return app;
    }

    /// <summary>Controllers, health checks and (Development or OpenApi:Enabled) the OpenAPI document.</summary>
    public static WebApplication MapTaskFlowEndpoints(this WebApplication app)
    {
        app.MapControllers();
        var healthWriter = async (HttpContext ctx, Microsoft.Extensions.Diagnostics.HealthChecks.HealthReport report) =>
        {
            ctx.Response.ContentType = "text/plain; charset=utf-8";
            await ctx.Response.WriteAsync(report.Status.ToString());
        };
        app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false, ResponseWriter = healthWriter }).AllowAnonymous();
        app.MapHealthChecks("/health/ready", new HealthCheckOptions { Predicate = c => c.Tags.Contains("ready"), ResponseWriter = healthWriter }).AllowAnonymous();
        if (app.Environment.IsDevelopment())
            app.MapOpenApi("/openapi/{documentName}.json").AllowAnonymous();
        else if (app.Configuration.GetValue<bool>("OpenApi:Enabled"))
            app.MapOpenApi("/openapi/{documentName}.json").RequireAuthorization();
        return app;
    }

    /// <summary>Applies migrations when configured (never drops anything) and runs the optional development seed.</summary>
    public static async Task InitializeDatabaseAsync(this WebApplication app)
    {
        using var scope = app.Services.CreateScope();
        var dbSettings = scope.ServiceProvider.GetRequiredService<IOptions<DatabaseSettings>>().Value;
        var db = scope.ServiceProvider.GetRequiredService<TaskFlowDbContext>();
        if (dbSettings.ApplyMigrationsOnStartup && db.Database.IsRelational())
        {
            if (db.Database.GetMigrations().Any())
                await db.Database.MigrateAsync();
            else if (app.Environment.IsDevelopment())
            {
                // No migration has been generated yet (see docs). Development only: build the schema from the model.
                app.Logger.LogWarning("No EF Core migrations found; creating the development schema with EnsureCreated.");
                await db.Database.EnsureCreatedAsync();
            }
            else
                throw new InvalidOperationException("No EF Core migrations exist. Run scripts/add-initial-migration before deploying.");
        }
        await scope.ServiceProvider.GetRequiredService<DevelopmentSeeder>().SeedAsync(CancellationToken.None);
    }
}
