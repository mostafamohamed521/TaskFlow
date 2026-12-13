using System.Reflection;
using Xunit;
int pass = 0, fail = 0; var failures = new List<string>();
foreach (var type in typeof(Runner).Assembly.GetTypes().Where(t => t.IsClass && !t.IsAbstract && t.Namespace == "TaskFlow.UnitTests").OrderBy(t => t.Name))
foreach (var m in type.GetMethods().Where(m => m.GetCustomAttribute<FactAttribute>() is not null).OrderBy(m => m.Name))
{
    var cases = m.GetCustomAttribute<TheoryAttribute>() is not null ? m.GetCustomAttributes<InlineDataAttribute>().Select(a => a.Data).ToList() : new List<object?[]> { Array.Empty<object?>() };
    foreach (var data in cases)
    {
        var label = $"{type.Name}.{m.Name}({string.Join(", ", data.Select(d => d?.ToString() ?? "null"))})";
        try
        {
            var ps = m.GetParameters();
            var callArgs = ps.Select((p, i) => Convert(data[i], p.ParameterType)).ToArray();
            var result = m.Invoke(Activator.CreateInstance(type), callArgs);
            if (result is Task t) await t;
            pass++;
        }
        catch (Exception ex)
        {
            fail++;
            var inner = ex is TargetInvocationException tie ? tie.InnerException! : ex;
            failures.Add($"FAIL {label}: {inner.GetType().Name}: {inner.Message}");
        }
    }
}
static object? Convert(object? v, Type t)
{
    if (v is null) return null;
    var u = Nullable.GetUnderlyingType(t) ?? t;
    if (u.IsInstanceOfType(v)) return v;
    if (u.IsEnum) return Enum.ToObject(u, v);
    return System.Convert.ChangeType(v, u, System.Globalization.CultureInfo.InvariantCulture);
}
failures.ForEach(Console.WriteLine);
Console.WriteLine($"Executed {pass + fail} unit test cases: {pass} passed, {fail} failed.");
return fail == 0 ? 0 : 1;
partial class Runner { }
