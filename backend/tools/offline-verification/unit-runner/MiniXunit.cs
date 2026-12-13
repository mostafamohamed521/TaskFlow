// Minimal xUnit-compatible attributes + Assert used ONLY to execute the unit tests offline (NuGet unavailable).
#nullable enable
using System.Collections;
namespace Xunit
{
    [AttributeUsage(AttributeTargets.Method)] public class FactAttribute : Attribute { public string? Skip { get; set; } }
    [AttributeUsage(AttributeTargets.Method)] public class TheoryAttribute : FactAttribute { }
    [AttributeUsage(AttributeTargets.Method, AllowMultiple = true)]
    public sealed class InlineDataAttribute(params object?[]? data) : Attribute { public object?[] Data { get; } = data ?? [null]; }
    public interface IClassFixture<TFixture> where TFixture : class { }
    public sealed class AssertFailed(string m) : Exception(m);

    public static class Assert
    {
        static string S(object? o) => o is null ? "null" : o is string s ? $"\"{s}\"" : o is IEnumerable e ? "[" + string.Join(", ", e.Cast<object?>().Select(S)) + "]" : o.ToString()!;
        static void Fail(string m) => throw new AssertFailed(m);
        static bool SeqEq(IEnumerable a, IEnumerable b) => a.Cast<object?>().SequenceEqual(b.Cast<object?>());
        public static void Equal<T>(T expected, T actual)
        {
            bool ok = expected is IEnumerable ea && actual is IEnumerable aa && expected is not string ? SeqEq(ea, aa) : EqualityComparer<T>.Default.Equals(expected, actual);
            if (!ok) Fail($"Equal failed. Expected {S(expected)} Actual {S(actual)}");
        }
        public static void Equal<T>(IEnumerable<T>? expected, IEnumerable<T>? actual)
        { if (!(expected is null && actual is null) && (expected is null || actual is null || !expected.SequenceEqual(actual))) Fail($"Sequence Equal failed. Expected {S(expected)} Actual {S(actual)}"); }
        public static void Equal(string? expected, string? actual) { if (!string.Equals(expected, actual, StringComparison.Ordinal)) Fail($"Equal failed. Expected {S(expected)} Actual {S(actual)}"); }
        public static void Equal(double expected, double actual, int precision) { if (Math.Round(expected, precision) != Math.Round(actual, precision)) Fail($"{expected} != {actual}"); }
        public static void NotEqual<T>(T expected, T actual) { if (EqualityComparer<T>.Default.Equals(expected, actual)) Fail($"NotEqual failed: {S(actual)}"); }
        public static void True(bool condition, string? message = null) { if (!condition) Fail(message ?? "Expected true"); }
        public static void True(bool? condition, string? message = null) { if (condition != true) Fail(message ?? "Expected true"); }
        public static void False(bool condition, string? message = null) { if (condition) Fail(message ?? "Expected false"); }
        public static void Null(object? o) { if (o is not null) Fail($"Expected null, got {S(o)}"); }
        public static void NotNull(object? o) { if (o is null) Fail("Expected not null"); }
        public static void Same(object? e, object? a) { if (!ReferenceEquals(e, a)) Fail("Expected same instance"); }
        public static void Contains(string sub, string? actual) { if (actual is null || !actual.Contains(sub, StringComparison.Ordinal)) Fail($"{S(actual)} does not contain {S(sub)}"); }
        public static void Contains<T>(T expected, IEnumerable<T> c) { if (!c.Contains(expected)) Fail($"{S(c)} does not contain {S(expected)}"); }
        public static void Contains<T>(IEnumerable<T> c, Predicate<T> f) { if (!c.Any(x => f(x))) Fail($"No item matched in {S(c)}"); }
        public static void DoesNotContain(string sub, string? actual) { if (actual is not null && actual.Contains(sub, StringComparison.Ordinal)) Fail($"{S(actual)} contains {S(sub)}"); }
        public static void DoesNotContain<T>(T expected, IEnumerable<T> c) { if (c.Contains(expected)) Fail($"{S(c)} contains {S(expected)}"); }
        public static void DoesNotContain<T>(IEnumerable<T> c, Predicate<T> f) { if (c.Any(x => f(x))) Fail("An item matched"); }
        public static T Single<T>(IEnumerable<T> c) { var l = c.ToList(); if (l.Count != 1) Fail($"Expected single item, got {l.Count}"); return l[0]; }
        public static T Single<T>(IEnumerable<T> c, Predicate<T> p) { var l = c.Where(x => p(x)).ToList(); if (l.Count != 1) Fail($"Expected single match, got {l.Count}"); return l[0]; }
        public static void Empty(IEnumerable c) { if (c.Cast<object?>().Any()) Fail($"Expected empty: {S(c)}"); }
        public static void NotEmpty(IEnumerable c) { if (!c.Cast<object?>().Any()) Fail("Expected non-empty"); }
        public static void All<T>(IEnumerable<T> c, Action<T> a) { foreach (var x in c) a(x); }
        public static void Subset<T>(ISet<T> superset, ISet<T>? actual) { if (actual is null || !superset.IsSupersetOf(actual)) Fail("Subset failed"); }
        public static void StartsWith(string? e, string? a) { if (e is null || a is null || !a.StartsWith(e, StringComparison.Ordinal)) Fail($"{S(a)} does not start with {S(e)}"); }
        public static void EndsWith(string? e, string? a) { if (e is null || a is null || !a.EndsWith(e, StringComparison.Ordinal)) Fail($"{S(a)} does not end with {S(e)}"); }
        public static T Throws<T>(Action code) where T : Exception
        { try { code(); } catch (Exception ex) when (ex.GetType() == typeof(T)) { return (T)ex; } catch (Exception ex) { Fail($"Expected {typeof(T).Name}, got {ex.GetType().Name}: {ex.Message}"); } Fail($"Expected {typeof(T).Name}, nothing thrown"); return null!; }
        public static async Task<T> ThrowsAsync<T>(Func<Task> code) where T : Exception
        { try { await code(); } catch (Exception ex) when (ex.GetType() == typeof(T)) { return (T)ex; } catch (Exception ex) { Fail($"Expected {typeof(T).Name}, got {ex.GetType().Name}: {ex.Message}"); } Fail($"Expected {typeof(T).Name}, nothing thrown"); return null!; }
    }
}
