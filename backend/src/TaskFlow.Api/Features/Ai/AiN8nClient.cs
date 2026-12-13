using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Features.Projects;

namespace TaskFlow.Api.Features.Ai;

/// <summary>Server-only transport. Never expose n8n credentials or call webhooks from the browser.</summary>
public sealed class AiN8nClient(HttpClient http, IConfiguration config, ILogger<AiN8nClient> log)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() }
    };

    public async Task<AiTaskGenerationResult> GenerateAsync(object payload, CancellationToken ct)
    {
        using var doc = await PostAsync("TaskGeneratorUrl", payload, ct);
        var obj = doc.RootElement;
        if (obj.ValueKind != JsonValueKind.Object || !obj.TryGetProperty("tasks", out var items) || items.ValueKind != JsonValueKind.Array)
            throw new AiProviderException("The AI service returned invalid task data.");
        var tasks = new List<AiTaskSuggestion>();
        foreach (var item in items.EnumerateArray())
        {
            if (tasks.Count >= 15) throw new AiProviderException("The AI service returned too many tasks.");
            if (item.ValueKind != JsonValueKind.Object) throw new AiProviderException("Invalid AI task.");
            var title = ReadString(item, "title", 180);
            var description = ReadString(item, "description", 800, allowEmpty: true);
            var priorityText = ReadString(item, "priority", 20);
            if (!Enum.TryParse<Priority>(priorityText, true, out var priority) || !Enum.IsDefined(priority))
                throw new AiProviderException("Invalid AI task priority.");
            if (!item.TryGetProperty("estimatedHours", out var hoursValue) ||
                hoursValue.ValueKind != JsonValueKind.Number || !hoursValue.TryGetDecimal(out var hours) ||
                hours < 0.5m || hours > 160m)
                throw new AiProviderException("Invalid AI task estimate.");
            tasks.Add(new AiTaskSuggestion(title, description, priority, hours));
        }
        if (tasks.Count == 0) throw new AiProviderException("The AI service did not suggest any tasks.");
        return new AiTaskGenerationResult(tasks);
    }

    public async Task<AiProjectInsight> SummarizeAsync(object payload, CancellationToken ct)
    {
        using var doc = await PostAsync("ProjectSummaryUrl", payload, ct);
        var obj = doc.RootElement;
        if (obj.ValueKind != JsonValueKind.Object) throw new AiProviderException("Invalid project analysis response.");
        var summary = ReadString(obj, "summary", 4000);
        var health = ReadString(obj, "health", 30);
        if (health is not ("On Track" or "Attention Needed" or "At Risk"))
            throw new AiProviderException("Invalid AI project health.");
        var risks = ReadStrings(obj, "risks");
        var nextActions = ReadStrings(obj, "nextActions");
        return new AiProjectInsight(summary, health, risks, nextActions);
    }

    private static IReadOnlyList<string> ReadStrings(JsonElement obj, string key)
    {
        if (!obj.TryGetProperty(key, out var array) || array.ValueKind != JsonValueKind.Array)
            throw new AiProviderException("Missing AI analysis fields.");
        if (array.GetArrayLength() > 8) throw new AiProviderException("Too many AI analysis items.");
        var values = new List<string>();
        foreach (var item in array.EnumerateArray())
        {
            if (item.ValueKind != JsonValueKind.String) throw new AiProviderException("Invalid AI analysis item.");
            var value = item.GetString()?.Trim() ?? "";
            if (value.Length is > 0 and <= 400) values.Add(value);
            else throw new AiProviderException("Invalid AI analysis item length.");
        }
        return values;
    }

    private static string ReadString(JsonElement obj, string key, int max, bool allowEmpty = false)
    {
        if (!obj.TryGetProperty(key, out var part) || part.ValueKind != JsonValueKind.String)
            throw new AiProviderException("Missing AI response field.");
        var value = part.GetString()?.Trim() ?? "";
        if ((value.Length == 0 && !allowEmpty) || value.Length > max)
            throw new AiProviderException("Invalid AI response field.");
        return value;
    }

    private async Task<JsonDocument> PostAsync(string configKey, object data, CancellationToken ct)
    {
        var url = config[$"TaskFlowAI:N8n:{configKey}"];
        var secret = config["TaskFlowAI:N8n:SharedSecret"];
        if (string.IsNullOrWhiteSpace(url) || string.IsNullOrWhiteSpace(secret))
            throw new AiProviderException("AI integration is not configured on the server.");
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttps && !(uri.Scheme == Uri.UriSchemeHttp && uri.IsLoopback)))
            throw new AiProviderException("AI integration URL is invalid.");
        using var request = new HttpRequestMessage(HttpMethod.Post, uri);
        request.Headers.TryAddWithoutValidation("X-TaskFlow-Secret", secret);
        request.Content = JsonContent.Create(data, options: Json);
        try
        {
            using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct);
            if (!response.IsSuccessStatusCode)
            {
                log.LogWarning("n8n AI returned HTTP {StatusCode}", (int)response.StatusCode);
                throw new AiProviderException();
            }
            var bytes = await response.Content.ReadAsByteArrayAsync(ct);
            if (bytes.Length > 262144) throw new AiProviderException("AI response is too large.");
            try { return JsonDocument.Parse(bytes); }
            catch (JsonException) { throw new AiProviderException("AI service returned invalid JSON."); }
        }
        catch (HttpRequestException ex)
        {
            log.LogWarning("n8n AI transport failed ({ErrorType})", ex.GetType().Name);
            throw new AiProviderException();
        }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested)
        {
            throw new AiProviderException("AI service request timed out.");
        }
    }
}
