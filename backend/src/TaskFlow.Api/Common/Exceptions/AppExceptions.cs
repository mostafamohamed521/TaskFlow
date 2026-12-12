using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace TaskFlow.Api.Common.Exceptions;

/// <summary>Base type for expected, client-facing errors. Mapped by <c>ExceptionHandlingMiddleware</c>.</summary>
public abstract class AppException(
    string message,
    int statusCode,
    string code,
    IDictionary<string, string[]>? errors = null) : Exception(message)
{
    public int StatusCode { get; } = statusCode;
    public string Code { get; } = code;
    public IDictionary<string, string[]>? Errors { get; } = errors;
}

/// <summary>404. Also used instead of 403 when revealing existence would leak tenant data.</summary>
public sealed class NotFoundException(string resource)
    : AppException($"{resource} was not found.", StatusCodes.Status404NotFound, "not_found");

public sealed class ForbiddenException(string message = "You do not have permission to perform this action.", string code = "forbidden")
    : AppException(message, StatusCodes.Status403Forbidden, code);

public sealed class UnauthorizedAppException(string message = "Authentication is required.", string code = "unauthenticated")
    : AppException(message, StatusCodes.Status401Unauthorized, code);

public sealed class ConflictException(string message, string code = "conflict")
    : AppException(message, StatusCodes.Status409Conflict, code);

/// <summary>400 with a field error map.</summary>
public sealed class ValidationAppException : AppException
{
    public ValidationAppException(IDictionary<string, string[]> errors, string message = "One or more validation errors occurred.")
        : base(message, StatusCodes.Status400BadRequest, "validation_failed", errors) { }

    public ValidationAppException(string field, string error)
        : this(new Dictionary<string, string[]> { [field] = [error] }) { }
}

/// <summary>422: the request is well-formed but violates a domain rule (e.g. assignee is not a project member).</summary>
public sealed class BusinessRuleException(string message, string code = "business_rule_violation")
    : AppException(message, StatusCodes.Status422UnprocessableEntity, code);

public static class DbExceptionClassifier
{
    /// <summary>True when the exception was caused by a unique index / primary key violation (SQL Server or SQLite).</summary>
    public static bool IsUniqueViolation(DbUpdateException ex)
    {
        for (Exception? e = ex; e is not null; e = e.InnerException)
        {
            if (e is SqlException sql && (sql.Number == 2601 || sql.Number == 2627))
                return true;
            // SQLite (used by the integration test host): SQLITE_CONSTRAINT messages.
            if (e.Message.Contains("UNIQUE constraint failed", StringComparison.OrdinalIgnoreCase) ||
                e.Message.Contains("PRIMARY KEY constraint failed", StringComparison.OrdinalIgnoreCase))
                return true;
        }
        return false;
    }
}
