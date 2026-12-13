using System.Net.Http.Json;
using System.Text.Json;

namespace TaskFlow.Api.Features.Ai;

public sealed class N8nAiClient(HttpClient httpClient, IConfiguration config, ILogger<N8nAiClient> logger)
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    public async Task<T> RunAsync<T>(string workflowName, object data, CancellationToken ct)
    {
        var path = workflowName == "tasks" ? "TaskGeneratorUrl" : "ProjectSummaryUrl";
        var webhook = config[$"TaskFlowAI:N8n:{path}"];
        var secret = config["TaskFlowAI:N8n:SharedSecret"];
        if (string.IsNullOrWhiteSpace(webhook) || string.IsNullOrWhiteSpace(secret))
            throw new AiSetupException("The n8n webhook URL or authentication secret is not configured.");
        if (!Uri.TryCreate(webhook, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttps && !uri.IsLoopback))
            throw new AiSetupException("n8n must use HTTPS except for loopback local development.");

        using var request = new HttpRequestMessage(HttpMethod.Post, uri) { Content = JsonContent.Create(data) };
        request.Headers.Add("X-TaskFlow-Secret", secret);
        using var response = await httpClient.SendAsync(request,
            HttpCompletionOption.ResponseHeadersRead, ct);
        if (!response.IsSuccessStatusCode)
        {
            logger.LogWarning("n8n workflow {Workflow} returned status {Status}", workflowName, (int)response.StatusCode);
            throw new AiUpstreamException("The AI workflow could not complete this request.");
        }
        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        var answer = await JsonSerializer.DeserializeAsync<T>(stream, JsonOptions, ct);
        return answer ?? throw new AiUpstreamException("The AI workflow returned an empty response.");
    }
}
public sealed class AiSetupException(string message) : Exception(message);
public sealed class AiUpstreamException(string message) : Exception(message);
