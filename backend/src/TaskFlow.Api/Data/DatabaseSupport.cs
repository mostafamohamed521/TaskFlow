using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Microsoft.Extensions.Diagnostics.HealthChecks;

namespace TaskFlow.Api.Data;

/// <summary>Readiness probe: can the API reach SQL Server?</summary>
public sealed class DatabaseHealthCheck(TaskFlowDbContext db) : IHealthCheck
{
    public async Task<HealthCheckResult> CheckHealthAsync(HealthCheckContext context, CancellationToken cancellationToken = default)
    {
        try
        {
            return await db.Database.CanConnectAsync(cancellationToken)
                ? HealthCheckResult.Healthy("Database reachable.")
                : HealthCheckResult.Unhealthy("Database not reachable.");
        }
        catch (Exception ex)
        {
            return HealthCheckResult.Unhealthy("Database check failed.", ex);
        }
    }
}

/// <summary>
/// Used only by <c>dotnet ef</c> (migrations add / list / script). Reads <c>TASKFLOW_DESIGN_CONNECTION</c>;
/// generating a migration does not need a reachable server.
/// </summary>
public sealed class TaskFlowDesignTimeFactory : IDesignTimeDbContextFactory<TaskFlowDbContext>
{
    public TaskFlowDbContext CreateDbContext(string[] args)
    {
        var connection = Environment.GetEnvironmentVariable("TASKFLOW_DESIGN_CONNECTION")
                         ?? Environment.GetEnvironmentVariable("ConnectionStrings__TaskFlow")
                         ?? "Server=localhost,1433;Database=TaskFlow;User Id=sa;Password=__set_me__;TrustServerCertificate=True";
        var options = new DbContextOptionsBuilder<TaskFlowDbContext>()
            .UseSqlServer(connection, sql => sql.MigrationsAssembly(typeof(TaskFlowDbContext).Assembly.FullName))
            .Options;
        return new TaskFlowDbContext(options);
    }
}
