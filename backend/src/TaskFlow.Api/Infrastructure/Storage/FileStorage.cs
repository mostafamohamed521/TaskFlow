using Microsoft.Extensions.Options;
using TaskFlow.Api.Common.Exceptions;
using TaskFlow.Api.Common.Options;

namespace TaskFlow.Api.Infrastructure.Storage;

public enum FileCategory { Avatar, WorkspaceIcon, TaskAttachment, Deliverable }

public sealed record StoredFile(string StorageKey, string ContentType, long Size, string OriginalName);

public interface IAntivirusScanner
{
    Task ScanAsync(Stream content, string fileName, CancellationToken ct);
}

public sealed class NoOpAntivirusScanner : IAntivirusScanner
{
    public Task ScanAsync(Stream content, string fileName, CancellationToken ct) => Task.CompletedTask;
}

/// <summary>
/// Private file storage. Files are addressed by a server-generated random key (never the user's file name),
/// are stored outside any static-file root, and are only streamed back through authorized endpoints.
/// </summary>
public interface IFileStorageService
{
    Task<StoredFile> SaveAsync(IFormFile file, FileCategory category, CancellationToken ct);
    Task<Stream> OpenReadAsync(string storageKey, CancellationToken ct);
    Task DeleteAsync(string storageKey, CancellationToken ct);
}

public sealed class LocalFileStorageService : IFileStorageService
{
    private readonly IOptions<FileStorageSettings> options;
    private readonly IHostEnvironment env;
    private readonly IAntivirusScanner avScanner;
    private readonly ILogger<LocalFileStorageService> logger;

    [ActivatorUtilitiesConstructor]
    public LocalFileStorageService(
        IOptions<FileStorageSettings> options,
        IHostEnvironment env,
        IAntivirusScanner avScanner,
        ILogger<LocalFileStorageService> logger)
    {
        this.options = options;
        this.env = env;
        this.avScanner = avScanner;
        this.logger = logger;
    }

    public LocalFileStorageService(IOptions<FileStorageSettings> options, IHostEnvironment env, ILogger<LocalFileStorageService> logger)
        : this(options, env, new NoOpAntivirusScanner(), logger) { }
    private string Root
    {
        get
        {
            var configured = options.Value.RootPath;
            var root = Path.GetFullPath(Path.IsPathRooted(configured) ? configured : Path.Combine(env.ContentRootPath, configured));
            Directory.CreateDirectory(root);
            return root;
        }
    }

    public async Task<StoredFile> SaveAsync(IFormFile file, FileCategory category, CancellationToken ct)
    {
        var limit = category is FileCategory.Avatar or FileCategory.WorkspaceIcon ? options.Value.MaxImageBytes : options.Value.MaxFileBytes;
        var validated = await FileValidator.ValidateAsync(file, category, limit, ct);
        await using (var scanStream = file.OpenReadStream())
        {
            await avScanner.ScanAsync(scanStream, validated.SafeOriginalName, ct);
        }

        var key = $"{category.ToString().ToLowerInvariant()}/{DateTime.UtcNow:yyyy/MM}/{Guid.NewGuid():N}{validated.Extension}";
        var path = ResolveSafePath(key);
        Directory.CreateDirectory(Path.GetDirectoryName(path)!);

        await using (var target = new FileStream(path, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true))
        await using (var source = file.OpenReadStream())
        {
            await source.CopyToAsync(target, ct);
        }

        logger.LogInformation("Stored {Category} file {StorageKey} ({Size} bytes)", category, key, file.Length);
        return new StoredFile(key, validated.ContentType, file.Length, validated.SafeOriginalName);
    }

    public Task<Stream> OpenReadAsync(string storageKey, CancellationToken ct)
    {
        var path = ResolveSafePath(storageKey);
        if (!File.Exists(path)) throw new NotFoundException("File");
        Stream stream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read, 81920, useAsync: true);
        return Task.FromResult(stream);
    }

    public Task DeleteAsync(string storageKey, CancellationToken ct)
    {
        var path = ResolveSafePath(storageKey);
        if (File.Exists(path)) File.Delete(path);
        return Task.CompletedTask;
    }

    /// <summary>Rejects any key that would escape the storage root (path traversal).</summary>
    internal string ResolveSafePath(string storageKey)
    {
        if (string.IsNullOrWhiteSpace(storageKey) || storageKey.Contains("..") || Path.IsPathRooted(storageKey) || storageKey.Contains('\\'))
            throw new ValidationAppException("storageKey", "Invalid storage key.");
        var root = Root;
        var full = Path.GetFullPath(Path.Combine(root, storageKey));
        if (!full.StartsWith(root + Path.DirectorySeparatorChar, StringComparison.Ordinal))
            throw new ValidationAppException("storageKey", "Invalid storage key.");
        return full;
    }
}

public sealed record ValidatedFile(string Extension, string ContentType, string SafeOriginalName);

/// <summary>Extension allow-list + magic-byte sniffing. The client supplied Content-Type is never trusted.</summary>
public static class FileValidator
{
    private static readonly Dictionary<string, string> ImageTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".png"] = "image/png", [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".gif"] = "image/gif", [".webp"] = "image/webp"
    };

    private static readonly Dictionary<string, string> DocumentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        [".pdf"] = "application/pdf",
        [".docx"] = "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        [".xlsx"] = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        [".pptx"] = "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        [".zip"] = "application/zip",
        [".txt"] = "text/plain",
        [".csv"] = "text/csv",
        [".md"] = "text/markdown",
        [".json"] = "application/json"
    };

    public static async Task<ValidatedFile> ValidateAsync(IFormFile file, FileCategory category, long maxBytes, CancellationToken ct)
    {
        if (file.Length <= 0) throw new ValidationAppException("file", "The file is empty.");
        if (file.Length > maxBytes) throw new ValidationAppException("file", $"The file exceeds the maximum size of {maxBytes / (1024 * 1024)} MB.");

        var originalName = SanitizeFileName(file.FileName);
        var ext = Path.GetExtension(originalName).ToLowerInvariant();
        var imagesOnly = category is FileCategory.Avatar or FileCategory.WorkspaceIcon;

        string contentType;
        if (ImageTypes.TryGetValue(ext, out var imageType)) contentType = imageType;
        else if (!imagesOnly && DocumentTypes.TryGetValue(ext, out var docType)) contentType = docType;
        else throw new ValidationAppException("file", imagesOnly
            ? "Only PNG, JPEG, GIF or WebP images are allowed."
            : "This file type is not allowed.");

        var header = new byte[16];
        int read;
        await using (var s = file.OpenReadStream())
        {
            read = await s.ReadAtLeastAsync(header, header.Length, throwOnEndOfStream: false, ct);
        }
        if (!MatchesSignature(ext, header.AsSpan(0, read)))
            throw new ValidationAppException("file", "The file content does not match its extension.");

        return new ValidatedFile(ext, contentType, originalName);
    }

    public static bool MatchesSignature(string ext, ReadOnlySpan<byte> h) => ext switch
    {
        ".png" => h.StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]),
        ".jpg" or ".jpeg" => h.StartsWith((ReadOnlySpan<byte>)[0xFF, 0xD8, 0xFF]),
        ".gif" => h.StartsWith("GIF87a"u8) || h.StartsWith("GIF89a"u8),
        ".webp" => h.Length >= 12 && h[..4].SequenceEqual("RIFF"u8) && h.Slice(8, 4).SequenceEqual("WEBP"u8),
        ".pdf" => h.StartsWith("%PDF-"u8),
        ".docx" or ".xlsx" or ".pptx" or ".zip" => h.StartsWith((ReadOnlySpan<byte>)[0x50, 0x4B, 0x03, 0x04]),
        ".txt" or ".csv" or ".md" or ".json" => !h.Contains((byte)0),
        _ => false
    };

    /// <summary>Keeps only the file name part, strips control/path characters and limits the length.</summary>
    public static string SanitizeFileName(string? name)
    {
        var fileName = Path.GetFileName((name ?? string.Empty).Replace('\\', '/').Split('/').Last());
        var cleaned = new string(fileName.Where(c => !char.IsControl(c) && c is not ('<' or '>' or ':' or '"' or '|' or '?' or '*')).ToArray()).Trim();
        if (cleaned.Length == 0 || cleaned is "." or "..") cleaned = "file";
        if (cleaned.Length > 200)
        {
            var ext = Path.GetExtension(cleaned);
            cleaned = cleaned[..(200 - ext.Length)] + ext;
        }
        return cleaned;
    }
}
