namespace TaskFlow.Api.Common.Interfaces;

/// <summary>Identity of the caller, resolved only from the authenticated cookie principal (never from request bodies).</summary>
public interface ICurrentUser
{
    bool IsAuthenticated { get; }

    /// <summary>The authenticated user id, or null for anonymous requests.</summary>
    Guid? UserIdOrNull { get; }

    /// <summary>The authenticated user id. Throws <c>UnauthorizedAppException</c> when anonymous.</summary>
    Guid UserId { get; }

    string? Email { get; }
}

/// <summary>Marker for entities that carry an optimistic concurrency token.</summary>
public interface IHasRowVersion
{
    byte[] RowVersion { get; set; }
}

/// <summary>Entities whose CreatedAt/UpdatedAt are maintained by the DbContext.</summary>
public interface IHasTimestamps
{
    DateTime CreatedAt { get; set; }
    DateTime UpdatedAt { get; set; }
}
