// COMPILE-CHECK STUBS ONLY (never shipped). Mirrors the public signatures of the NuGet APIs TaskFlow uses so the
// real source can be type-checked offline. Bodies throw.
#nullable enable
#pragma warning disable CS8618, CS0067, CS1998
using System.Collections;
using System.Linq.Expressions;
using System.Reflection;

namespace Microsoft.EntityFrameworkCore
{
    using Microsoft.EntityFrameworkCore.ChangeTracking;
    using Microsoft.EntityFrameworkCore.Infrastructure;
    using Microsoft.EntityFrameworkCore.Metadata.Builders;
    using Microsoft.EntityFrameworkCore.Metadata;
    using Microsoft.EntityFrameworkCore.Query;

    public enum EntityState { Detached, Unchanged, Deleted, Modified, Added }
    public enum DeleteBehavior { ClientSetNull, Restrict, SetNull, Cascade, ClientCascade, NoAction, ClientNoAction }

    public class DbContextOptions { }
    public class DbContextOptions<TContext> : DbContextOptions where TContext : DbContext { }

    public class DbContextOptionsBuilder
    {
        public virtual DbContextOptions Options => throw null!;
    }
    public class DbContextOptionsBuilder<TContext> : DbContextOptionsBuilder where TContext : DbContext
    {
        public new virtual DbContextOptions<TContext> Options => throw null!;
    }

    public class DbContext : IDisposable, IAsyncDisposable
    {
        public DbContext(DbContextOptions options) { }
        protected DbContext() { }
        public virtual DatabaseFacade Database => throw null!;
        public virtual ChangeTracker ChangeTracker => throw null!;
        public virtual DbSet<TEntity> Set<TEntity>() where TEntity : class => throw null!;
        public virtual EntityEntry<TEntity> Entry<TEntity>(TEntity entity) where TEntity : class => throw null!;
        protected virtual void OnModelCreating(ModelBuilder modelBuilder) { }
        public virtual int SaveChanges() => throw null!;
        public virtual int SaveChanges(bool acceptAllChangesOnSuccess) => throw null!;
        public virtual Task<int> SaveChangesAsync(CancellationToken cancellationToken = default) => throw null!;
        public virtual Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default) => throw null!;
        public void Dispose() { }
        public ValueTask DisposeAsync() => default;
    }

    public abstract class DbSet<TEntity> : IQueryable<TEntity> where TEntity : class
    {
        public virtual EntityEntry<TEntity> Add(TEntity entity) => throw null!;
        public virtual void AddRange(IEnumerable<TEntity> entities) => throw null!;
        public virtual void AddRange(params TEntity[] entities) => throw null!;
        public virtual EntityEntry<TEntity> Remove(TEntity entity) => throw null!;
        public virtual void RemoveRange(IEnumerable<TEntity> entities) => throw null!;
        public Type ElementType => throw null!;
        public Expression Expression => throw null!;
        public IQueryProvider Provider => throw null!;
        public IEnumerator<TEntity> GetEnumerator() => throw null!;
        IEnumerator IEnumerable.GetEnumerator() => throw null!;
    }

    public class DbUpdateException : Exception
    {
        public DbUpdateException() { }
        public DbUpdateException(string message, Exception? inner) : base(message, inner) { }
    }
    public class DbUpdateConcurrencyException : DbUpdateException { }

    public interface IEntityTypeConfiguration<TEntity> where TEntity : class
    {
        void Configure(EntityTypeBuilder<TEntity> builder);
    }

    public class ModelBuilder
    {
        public virtual IMutableModel Model => throw null!;
        public virtual ModelBuilder ApplyConfigurationsFromAssembly(Assembly assembly, Func<Type, bool>? predicate = null) => throw null!;
        public virtual EntityTypeBuilder Entity(Type type) => throw null!;
        public virtual EntityTypeBuilder<TEntity> Entity<TEntity>() where TEntity : class => throw null!;
    }

    public static class EF
    {
        public static DbFunctions Functions => throw null!;
    }
    public sealed class DbFunctions { }

    public static class EntityFrameworkQueryableExtensions
    {
        public static IQueryable<T> AsNoTracking<T>(this IQueryable<T> source) where T : class => throw null!;
        public static IQueryable<T> IgnoreQueryFilters<T>(this IQueryable<T> source) where T : class => throw null!;
        public static IIncludableQueryable<T, TP> Include<T, TP>(this IQueryable<T> source, Expression<Func<T, TP>> nav) where T : class => throw null!;
        public static Task<List<T>> ToListAsync<T>(this IQueryable<T> source, CancellationToken ct = default) => throw null!;
        public static Task<T[]> ToArrayAsync<T>(this IQueryable<T> source, CancellationToken ct = default) => throw null!;
        public static Task<T?> FirstOrDefaultAsync<T>(this IQueryable<T> source, CancellationToken ct = default) => throw null!;
        public static Task<T?> FirstOrDefaultAsync<T>(this IQueryable<T> source, Expression<Func<T, bool>> predicate, CancellationToken ct = default) => throw null!;
        public static Task<T> FirstAsync<T>(this IQueryable<T> source, CancellationToken ct = default) => throw null!;
        public static Task<T> FirstAsync<T>(this IQueryable<T> source, Expression<Func<T, bool>> predicate, CancellationToken ct = default) => throw null!;
        public static Task<T> SingleAsync<T>(this IQueryable<T> source, CancellationToken ct = default) => throw null!;
        public static Task<T> SingleAsync<T>(this IQueryable<T> source, Expression<Func<T, bool>> predicate, CancellationToken ct = default) => throw null!;
        public static Task<Dictionary<TKey, TElement>> ToDictionaryAsync<T, TKey, TElement>(this IQueryable<T> source, Func<T, TKey> key, Func<T, TElement> element, CancellationToken ct = default) where TKey : notnull => throw null!;
        public static Task<T?> SingleOrDefaultAsync<T>(this IQueryable<T> source, Expression<Func<T, bool>> predicate, CancellationToken ct = default) => throw null!;
        public static Task<bool> AnyAsync<T>(this IQueryable<T> source, CancellationToken ct = default) => throw null!;
        public static Task<bool> AnyAsync<T>(this IQueryable<T> source, Expression<Func<T, bool>> predicate, CancellationToken ct = default) => throw null!;
        public static Task<bool> ContainsAsync<T>(this IQueryable<T> source, T item, CancellationToken ct = default) => throw null!;
        public static Task<int> CountAsync<T>(this IQueryable<T> source, CancellationToken ct = default) => throw null!;
        public static Task<int> CountAsync<T>(this IQueryable<T> source, Expression<Func<T, bool>> predicate, CancellationToken ct = default) => throw null!;
        public static Task<long?> SumAsync<T>(this IQueryable<T> source, Expression<Func<T, long?>> selector, CancellationToken ct = default) => throw null!;
        public static Task<long> SumAsync<T>(this IQueryable<T> source, Expression<Func<T, long>> selector, CancellationToken ct = default) => throw null!;
        public static Task<int?> SumAsync<T>(this IQueryable<T> source, Expression<Func<T, int?>> selector, CancellationToken ct = default) => throw null!;
        public static Task<TResult> MaxAsync<T, TResult>(this IQueryable<T> source, Expression<Func<T, TResult>> selector, CancellationToken ct = default) => throw null!;
    }

    public static class RelationalQueryableExtensions
    {
        public static Task<int> ExecuteDeleteAsync<T>(this IQueryable<T> source, CancellationToken ct = default) => throw null!;
        public static Task<int> ExecuteUpdateAsync<T>(this IQueryable<T> source, Action<UpdateSettersBuilder<T>> setPropertyCalls, CancellationToken ct = default) => throw null!;
    }

    public static class RelationalDatabaseFacadeExtensions
    {
        public static Task<Microsoft.EntityFrameworkCore.Storage.IDbContextTransaction> BeginTransactionAsync(this DatabaseFacade db, CancellationToken ct = default) => throw null!;
        public static Task MigrateAsync(this DatabaseFacade db, CancellationToken ct = default) => throw null!;
        public static bool IsRelational(this DatabaseFacade db) => throw null!;
        public static IEnumerable<string> GetMigrations(this DatabaseFacade db) => throw null!;
        public static Task EnsureCreatedAsync(this DatabaseFacade db, CancellationToken ct = default) => throw null!;
    }

    public static class SqlServerDbContextOptionsExtensions
    {
        public static DbContextOptionsBuilder UseSqlServer(this DbContextOptionsBuilder b, string? connectionString, Action<Microsoft.EntityFrameworkCore.Infrastructure.SqlServerDbContextOptionsBuilder>? sqlOptions = null) => throw null!;
        public static DbContextOptionsBuilder<TContext> UseSqlServer<TContext>(this DbContextOptionsBuilder<TContext> b, string? connectionString, Action<Microsoft.EntityFrameworkCore.Infrastructure.SqlServerDbContextOptionsBuilder>? sqlOptions = null) where TContext : DbContext => throw null!;
    }

    public static class RelationalIndexBuilderExtensions
    {
        public static IndexBuilder<T> HasFilter<T>(this IndexBuilder<T> b, string? sql) => throw null!;
        public static IndexBuilder<T> HasDatabaseName<T>(this IndexBuilder<T> b, string? name) => throw null!;
    }

    public static class RelationalEntityTypeBuilderExtensions
    {
        public static EntityTypeBuilder<T> ToTable<T>(this EntityTypeBuilder<T> b, string? name) where T : class => throw null!;
        public static EntityTypeBuilder<T> ToTable<T>(this EntityTypeBuilder<T> b, string? name, Action<TableBuilder<T>> build) where T : class => throw null!;
        public static EntityTypeBuilder<T> ToTable<T>(this EntityTypeBuilder<T> b, Action<TableBuilder<T>> build) where T : class => throw null!;
    }
}

namespace Microsoft.EntityFrameworkCore.Query
{
    public interface IIncludableQueryable<out T, out TP> : IQueryable<T> { }

    public sealed class UpdateSettersBuilder<T>
    {
        public UpdateSettersBuilder<T> SetProperty<TP>(Expression<Func<T, TP>> property, TP value) => throw null!;
        public UpdateSettersBuilder<T> SetProperty<TP>(Expression<Func<T, TP>> property, Expression<Func<T, TP>> value) => throw null!;
    }
}

namespace Microsoft.EntityFrameworkCore.Storage
{
    public interface IDbContextTransaction : IDisposable, IAsyncDisposable
    {
        Task CommitAsync(CancellationToken ct = default);
        Task RollbackAsync(CancellationToken ct = default);
    }
}

namespace Microsoft.EntityFrameworkCore.Storage.ValueConversion
{
    public abstract class ValueConverter { }
    public class ValueConverter<TModel, TProvider> : ValueConverter
    {
        public ValueConverter(Expression<Func<TModel, TProvider>> toProvider, Expression<Func<TProvider, TModel>> fromProvider) { }
    }
}

namespace Microsoft.EntityFrameworkCore.Infrastructure
{
    public class DatabaseFacade
    {
        public virtual string? ProviderName => throw null!;
        public virtual Task<bool> CanConnectAsync(CancellationToken ct = default) => throw null!;
    }
    public class SqlServerDbContextOptionsBuilder
    {
        public virtual SqlServerDbContextOptionsBuilder MigrationsAssembly(string? assemblyName) => throw null!;
    }
}

namespace Microsoft.EntityFrameworkCore.ChangeTracking
{
    public class ChangeTracker
    {
        public virtual IEnumerable<EntityEntry> Entries() => throw null!;
        public virtual void Clear() { }
    }
    public class EntityEntry
    {
        public virtual object Entity => throw null!;
        public virtual Microsoft.EntityFrameworkCore.EntityState State { get; set; }
    }
    public class EntityEntry<TEntity> : EntityEntry where TEntity : class
    {
        public new virtual TEntity Entity => throw null!;
        public virtual PropertyEntry<TEntity, TP> Property<TP>(Expression<Func<TEntity, TP>> property) => throw null!;
    }
    public class PropertyEntry<TEntity, TP>
    {
        public virtual TP OriginalValue { get; set; }
        public virtual TP CurrentValue { get; set; }
    }
}

namespace Microsoft.EntityFrameworkCore.Metadata
{
    using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
    public interface IMutableModel { IEnumerable<IMutableEntityType> GetEntityTypes(); }
    public interface IMutableEntityType
    {
        Type ClrType { get; }
        IEnumerable<IMutableProperty> GetProperties();
        IEnumerable<IMutableForeignKey> GetForeignKeys();
    }
    public interface IMutableProperty { Type ClrType { get; } void SetValueConverter(ValueConverter? converter); }
    public interface IMutableForeignKey
    {
        IMutableEntityType PrincipalEntityType { get; }
        Microsoft.EntityFrameworkCore.DeleteBehavior DeleteBehavior { get; set; }
    }
}

namespace Microsoft.EntityFrameworkCore.Metadata.Builders
{
    public class EntityTypeBuilder
    {
        public virtual PropertyBuilder Property(string propertyName) => throw null!;
    }
    public class EntityTypeBuilder<TEntity> : EntityTypeBuilder where TEntity : class
    {
        public virtual KeyBuilder HasKey(Expression<Func<TEntity, object?>> key) => throw null!;
        public virtual KeyBuilder HasAlternateKey(Expression<Func<TEntity, object?>> key) => throw null!;
        public virtual PropertyBuilder<TP> Property<TP>(Expression<Func<TEntity, TP>> property) => throw null!;
        public virtual IndexBuilder<TEntity> HasIndex(Expression<Func<TEntity, object?>> index) => throw null!;
        public virtual EntityTypeBuilder<TEntity> HasQueryFilter(Expression<Func<TEntity, bool>>? filter) => throw null!;
        public virtual ReferenceNavigationBuilder<TEntity, TRelated> HasOne<TRelated>(Expression<Func<TEntity, TRelated?>>? nav = null) where TRelated : class => throw null!;
    }
    public class KeyBuilder { }
    public class PropertyBuilder
    {
        public virtual PropertyBuilder IsRowVersion() => throw null!;
        public virtual PropertyBuilder IsConcurrencyToken(bool v = true) => throw null!;
        public virtual PropertyBuilder ValueGeneratedNever() => throw null!;
    }
    public class PropertyBuilder<TP> : PropertyBuilder
    {
        public virtual PropertyBuilder<TP> HasMaxLength(int maxLength) => throw null!;
        public virtual PropertyBuilder<TP> IsRequired(bool required = true) => throw null!;
        public virtual PropertyBuilder<TP> IsFixedLength(bool fixedLength = true) => throw null!;
        public virtual PropertyBuilder<TP> HasConversion<TProvider>() => throw null!;
        public virtual PropertyBuilder<TP> HasPrecision(int precision, int scale) => throw null!;
    }
    public class IndexBuilder<T>
    {
        public virtual IndexBuilder<T> IsUnique(bool unique = true) => throw null!;
    }
    public class TableBuilder<T> where T : class
    {
        public virtual CheckConstraintBuilder HasCheckConstraint(string name, string? sql) => throw null!;
    }
    public class CheckConstraintBuilder { }
    public class ReferenceNavigationBuilder<TEntity, TRelated> where TEntity : class where TRelated : class
    {
        public virtual ReferenceCollectionBuilder<TRelated, TEntity> WithMany(Expression<Func<TRelated, IEnumerable<TEntity>?>>? nav = null) => throw null!;
        public virtual ReferenceReferenceBuilder<TEntity, TRelated> WithOne(Expression<Func<TRelated, TEntity?>>? nav = null) => throw null!;
    }
    public class ReferenceCollectionBuilder<TPrincipal, TDependent> where TPrincipal : class where TDependent : class
    {
        public virtual ReferenceCollectionBuilder<TPrincipal, TDependent> HasForeignKey(Expression<Func<TDependent, object?>> fk) => throw null!;
        public virtual ReferenceCollectionBuilder<TPrincipal, TDependent> HasPrincipalKey(Expression<Func<TPrincipal, object?>> pk) => throw null!;
        public virtual ReferenceCollectionBuilder<TPrincipal, TDependent> IsRequired(bool required = true) => throw null!;
        public virtual ReferenceCollectionBuilder<TPrincipal, TDependent> OnDelete(Microsoft.EntityFrameworkCore.DeleteBehavior b) => throw null!;
    }
    public class ReferenceReferenceBuilder<TEntity, TRelated> where TEntity : class where TRelated : class
    {
        public virtual ReferenceReferenceBuilder<TEntity, TRelated> HasForeignKey<TDependent>(Expression<Func<TDependent, object?>> fk) where TDependent : class => throw null!;
    }
}

namespace Microsoft.EntityFrameworkCore.Design
{
    public interface IDesignTimeDbContextFactory<out TContext> where TContext : Microsoft.EntityFrameworkCore.DbContext
    {
        TContext CreateDbContext(string[] args);
    }
}

namespace Microsoft.Data.SqlClient
{
    public sealed class SqlException : System.Data.Common.DbException { public int Number => throw null!; }
}

namespace Microsoft.AspNetCore.Identity.EntityFrameworkCore
{
    using Microsoft.AspNetCore.Identity;
    using Microsoft.EntityFrameworkCore;
    public class IdentityDbContext<TUser, TRole, TKey> : DbContext
        where TUser : IdentityUser<TKey> where TRole : IdentityRole<TKey> where TKey : IEquatable<TKey>
    {
        public IdentityDbContext(DbContextOptions options) : base(options) { }
        public virtual DbSet<TUser> Users { get; set; }
        public virtual DbSet<TRole> Roles { get; set; }
    }
}

namespace Microsoft.Extensions.DependencyInjection
{
    using Microsoft.AspNetCore.Identity;
    using Microsoft.EntityFrameworkCore;
    public static class EfStubServiceCollectionExtensions
    {
        public static IServiceCollection AddDbContext<TContext>(this IServiceCollection services, Action<DbContextOptionsBuilder>? optionsAction = null) where TContext : DbContext => throw null!;
        public static IdentityBuilder AddEntityFrameworkStores<TContext>(this IdentityBuilder builder) where TContext : DbContext => throw null!;
        public static IServiceCollection AddOpenApi(this IServiceCollection services, string documentName, Action<Microsoft.AspNetCore.OpenApi.OpenApiOptions> configure) => throw null!;
    }
}

namespace Microsoft.AspNetCore.OpenApi
{
    public sealed class OpenApiDocumentTransformerContext { }
    public sealed class OpenApiInfo { public string? Title { get; set; } public string? Version { get; set; } public string? Description { get; set; } }
    public sealed class OpenApiDocument { public OpenApiInfo Info { get; set; } = new(); }
    public sealed class OpenApiOptions
    {
        public OpenApiOptions AddDocumentTransformer(Func<OpenApiDocument, OpenApiDocumentTransformerContext, CancellationToken, Task> transformer) => throw null!;
    }
}

namespace Microsoft.AspNetCore.Builder
{
    using Microsoft.AspNetCore.Routing;
    public static class OpenApiStubEndpointRouteBuilderExtensions
    {
        public static IEndpointConventionBuilder MapOpenApi(this IEndpointRouteBuilder endpoints, string pattern = "/openapi/{documentName}.json") => throw null!;
    }
}
