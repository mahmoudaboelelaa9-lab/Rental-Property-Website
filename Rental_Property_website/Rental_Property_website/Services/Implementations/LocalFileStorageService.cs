using Rental_Property_website.Exceptions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations;

/// <summary>
/// Secure local file storage service enforcing file size caps, magic-byte signature validation,
/// randomized Guid filenames, and strict path-traversal prevention.
/// </summary>
public sealed class LocalFileStorageService : IFileStorageService
{
    private const long MaxImageBytes = 5 * 1024 * 1024; // 5 MB
    private const long MaxDocumentBytes = 10 * 1024 * 1024; // 10 MB

    private readonly string _baseStoragePath;
    private readonly ILogger<LocalFileStorageService> _logger;

    public LocalFileStorageService(
        IWebHostEnvironment environment,
        ILogger<LocalFileStorageService> logger)
    {
        _baseStoragePath = Path.GetFullPath(Path.Combine(environment.ContentRootPath, "App_Data", "uploads"));
        _logger = logger;
    }

    public async Task<string> SaveValidatedFileAsync(
        Stream fileStream,
        string originalFileName,
        long contentLength,
        string category,
        CancellationToken ct = default)
    {
        ArgumentNullException.ThrowIfNull(fileStream);

        if (contentLength <= 0)
            throw new BadRequestException("Uploaded file cannot be empty.");

        var safeCategory = SanitizeCategory(category);
        var ext = await DetectExtensionByMagicBytesAsync(fileStream, originalFileName, ct);

        var maxAllowed = ext == ".pdf" ? MaxDocumentBytes : MaxImageBytes;
        if (contentLength > maxAllowed)
        {
            throw new BadRequestException(
                $"File exceeds maximum allowed size of {maxAllowed / (1024 * 1024)} MB for {ext} files.");
        }

        var categoryDir = Path.GetFullPath(Path.Combine(_baseStoragePath, safeCategory));
        if (!categoryDir.StartsWith(_baseStoragePath, StringComparison.OrdinalIgnoreCase))
            throw new BadRequestException("Invalid storage category path.");

        Directory.CreateDirectory(categoryDir);

        var storedFileName = $"{Guid.NewGuid():N}{ext}";
        var fullTargetPath = Path.GetFullPath(Path.Combine(categoryDir, storedFileName));
        if (!fullTargetPath.StartsWith(categoryDir, StringComparison.OrdinalIgnoreCase))
            throw new BadRequestException("Invalid target file path.");

        if (fileStream.CanSeek)
            fileStream.Position = 0;

        await using (var destination = new FileStream(fullTargetPath, FileMode.CreateNew, FileAccess.Write, FileShare.None, 81920, useAsync: true))
        {
            await fileStream.CopyToAsync(destination, ct);
        }

        var relativePath = Path.Combine(safeCategory, storedFileName).Replace('\\', '/');
        _logger.LogInformation("Stored validated file {RelativePath} ({Bytes} bytes).", relativePath, contentLength);
        return relativePath;
    }

    public Task DeleteFileIfExistsAsync(string relativePath, CancellationToken ct = default)
    {
        ct.ThrowIfCancellationRequested();
        if (string.IsNullOrWhiteSpace(relativePath))
            return Task.CompletedTask;

        var normalized = relativePath.Replace('/', Path.DirectorySeparatorChar).TrimStart(Path.DirectorySeparatorChar);
        var fullPath = Path.GetFullPath(Path.Combine(_baseStoragePath, normalized));

        if (!fullPath.StartsWith(_baseStoragePath, StringComparison.OrdinalIgnoreCase))
            throw new BadRequestException("Invalid file path.");

        if (File.Exists(fullPath))
        {
            File.Delete(fullPath);
            _logger.LogInformation("Deleted stored file {RelativePath}.", relativePath);
        }

        return Task.CompletedTask;
    }

    private static string SanitizeCategory(string category)
    {
        if (string.IsNullOrWhiteSpace(category))
            return "general";

        var cleaned = new string(category.Trim().ToLowerInvariant()
            .Where(c => char.IsAsciiLetterOrDigit(c) || c == '-' || c == '_')
            .ToArray());

        return string.IsNullOrWhiteSpace(cleaned) ? "general" : cleaned;
    }

    private async Task<string> DetectExtensionByMagicBytesAsync(
        Stream stream,
        string originalFileName,
        CancellationToken ct)
    {
        var header = new byte[12];
        if (stream.CanSeek)
            stream.Position = 0;

        var bytesRead = await stream.ReadAsync(header.AsMemory(0, header.Length), ct);
        if (stream.CanSeek)
            stream.Position = 0;

        // JPEG: FF D8 FF
        if (bytesRead >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF)
            return ".jpg";

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (bytesRead >= 8 &&
            header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
            header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A)
            return ".png";

        // WebP: RIFF....WEBP
        if (bytesRead >= 12 &&
            header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46 &&
            header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
            return ".webp";

        // PDF: %PDF-
        if (bytesRead >= 5 &&
            header[0] == 0x25 && header[1] == 0x50 && header[2] == 0x44 && header[3] == 0x46 && header[4] == 0x2D)
            return ".pdf";

        _logger.LogWarning("Rejected file upload {FileName}: unrecognized magic bytes.", Path.GetFileName(originalFileName));
        throw new BadRequestException("Unsupported or invalid file signature. Allowed formats: JPEG, PNG, WebP, or PDF.");
    }
}
