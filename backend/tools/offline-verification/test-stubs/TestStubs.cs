// COMPILE-CHECK STUBS ONLY (never shipped).
#nullable enable
#pragma warning disable CS8618, CS1998
using System.Collections;

namespace Xunit
{
    [AttributeUsage(AttributeTargets.Method)] public class FactAttribute : Attribute { public string? Skip { get; set; } }
    [AttributeUsage(AttributeTargets.Method)] public class TheoryAttribute : FactAttribute { }
    [AttributeUsage(AttributeTargets.Method, AllowMultiple = true)] public sealed class InlineDataAttribute(params object?[] data) : Attribute { }
    public interface IClassFixture<TFixture> where TFixture : class { }

    public static class Assert
    {
        public static void Equal<T>(T expected, T actual) { }
        public static void Equal<T>(IEnumerable<T>? expected, IEnumerable<T>? actual) { }
        public static void Equal(string? expected, string? actual) { }
        public static void Equal(double expected, double actual, int precision) { }
        public static void NotEqual<T>(T expected, T actual) { }
        public static void True(bool condition, string? message = null) { }
        public static void True(bool? condition, string? message = null) { }
        public static void False(bool condition, string? message = null) { }
        public static void Null(object? @object) { }
        public static void NotNull(object? @object) { }
        public static void Same(object? expected, object? actual) { }
        public static void Contains(string expectedSubstring, string? actualString) { }
        public static void Contains<T>(T expected, IEnumerable<T> collection) { }
        public static void Contains<T>(IEnumerable<T> collection, Predicate<T> filter) { }
        public static void DoesNotContain(string expectedSubstring, string? actualString) { }
        public static void DoesNotContain<T>(T expected, IEnumerable<T> collection) { }
        public static void DoesNotContain<T>(IEnumerable<T> collection, Predicate<T> filter) { }
        public static T Single<T>(IEnumerable<T> collection) => throw null!;
        public static T Single<T>(IEnumerable<T> collection, Predicate<T> predicate) => throw null!;
        public static void Empty(IEnumerable collection) { }
        public static void NotEmpty(IEnumerable collection) { }
        public static void All<T>(IEnumerable<T> collection, Action<T> action) { }
        public static void Subset<T>(ISet<T> expectedSuperset, ISet<T>? actual) { }
        public static void StartsWith(string? expectedStartString, string? actualString) { }
        public static void EndsWith(string? expectedEndString, string? actualString) { }
        public static T Throws<T>(Action testCode) where T : Exception => throw null!;
        public static Task<T> ThrowsAsync<T>(Func<Task> testCode) where T : Exception => throw null!;
    }
}

namespace Microsoft.AspNetCore.Mvc.Testing
{
    using Microsoft.AspNetCore.Hosting;
    using Microsoft.Extensions.Hosting;
    public class WebApplicationFactoryClientOptions
    {
        public Uri BaseAddress { get; set; } = new("http://localhost");
        public bool AllowAutoRedirect { get; set; }
        public bool HandleCookies { get; set; }
    }
    public class WebApplicationFactory<TEntryPoint> : IDisposable, IAsyncDisposable where TEntryPoint : class
    {
        public WebApplicationFactoryClientOptions ClientOptions { get; } = new();
        public WebApplicationFactory<TEntryPoint> WithWebHostBuilder(Action<IWebHostBuilder> configuration) => throw null!;
        public HttpClient CreateClient(WebApplicationFactoryClientOptions options) => throw null!;
        public virtual IServiceProvider Services => throw null!;
        protected virtual void ConfigureWebHost(IWebHostBuilder builder) { }
        protected virtual IHost CreateHost(IHostBuilder builder) => throw null!;
        public HttpClient CreateClient() => throw null!;
        protected virtual void Dispose(bool disposing) { }
        public void Dispose() { }
        public virtual ValueTask DisposeAsync() => default;
    }
}

namespace Microsoft.AspNetCore.TestHost
{
    using Microsoft.AspNetCore.Hosting;
    using Microsoft.Extensions.DependencyInjection;
    public static class WebHostBuilderExtensions
    {
        public static IWebHostBuilder ConfigureTestServices(this IWebHostBuilder builder, Action<IServiceCollection> servicesConfiguration) => throw null!;
    }
}

namespace Microsoft.EntityFrameworkCore
{
    public static class SqliteDbContextOptionsBuilderExtensions
    {
        public static DbContextOptionsBuilder UseSqlite(this DbContextOptionsBuilder b, string? connectionString) => throw null!;
    }
    public static class TestRelationalFacadeExtensions
    {
        public static void Migrate(this Microsoft.EntityFrameworkCore.Infrastructure.DatabaseFacade db) { }
        public static bool EnsureCreated(this Microsoft.EntityFrameworkCore.Infrastructure.DatabaseFacade db) => true;
        public static bool EnsureDeleted(this Microsoft.EntityFrameworkCore.Infrastructure.DatabaseFacade db) => true;
    }
}

namespace Microsoft.EntityFrameworkCore.Infrastructure
{
    public interface IDbContextOptionsConfiguration<TContext> where TContext : Microsoft.EntityFrameworkCore.DbContext { }
}

namespace Microsoft.Data.SqlClient
{
    public sealed class SqlConnectionStringBuilder(string connectionString)
    {
        public string InitialCatalog { get; set; } = "";
        public string ConnectionString => connectionString;
    }
}
