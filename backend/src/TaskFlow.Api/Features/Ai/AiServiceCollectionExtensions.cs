using Microsoft.Extensions.DependencyInjection.Extensions;

namespace TaskFlow.Api.Features.Ai;

public static class AiServiceCollectionExtensions
{
    public static IServiceCollection AddTaskFlowAi(this IServiceCollection services)
    {
        services.AddAntiforgery(options => options.HeaderName = "X-CSRF-TOKEN");
        services.AddHttpClient<N8nAiClient>(client =>
        {
            client.Timeout = TimeSpan.FromSeconds(40);
            client.DefaultRequestHeaders.UserAgent.ParseAdd("TaskFlow-AI/1.0");
        });
        // Safe fallback: no cross-project reads or writes until the real DB adapter is provided.
        services.TryAddScoped<ITaskFlowAiDomainAdapter, AiDomainAdapterNotConfigured>();
        return services;
    }
}
