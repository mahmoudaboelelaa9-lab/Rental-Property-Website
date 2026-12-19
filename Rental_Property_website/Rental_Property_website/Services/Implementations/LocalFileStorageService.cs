using Rental_Property_website.Exceptions;
using Rental_Property_website.Services.Interfaces;

namespace Rental_Property_website.Services.Implementations
{
    /// <summary>
    /// Secure local file storage service enforcing actual-stream size caps, magic-byte signature validation,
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

        private sealed class DetectedFileHeader
        {
            public string Extension { get; init; } = string.Empty;
            public byte[] HeaderPrefix { get; init; } = Array.Empty<byte>();
            public int PrefixLength { get; init; }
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
            {
                throw new BadRequestException("Uploaded file cannot be empty.");
            }

            var safeCategory = SanitizeCategory(category);
            var detected = await DetectExtensionByMagicBytesAsync(fileStream, originalFileName, ct);
            var ext = detected.Extension;

            long maxAllowed = MaxImageBytes;
            if (ext == ".pdf")
            {
                maxAllowed = MaxDocumentBytes;
            }

            if (contentLength > maxAllowed)
            {
                throw new BadRequestException(
                    $"File exceeds maximum allowed size of {maxAllowed / (1024 * 1024)} MB for {ext} files.");
            }

            var categoryDir = Path.GetFullPath(Path.Combine(_baseStoragePath, safeCategory));
            EnsurePathInsideDirectory(categoryDir, _baseStoragePath, "Invalid storage category path.");

            Directory.CreateDirectory(categoryDir);

            var storedFileName = $"{Guid.NewGuid():N}{ext}";
            var fullTargetPath = Path.GetFullPath(Path.Combine(categoryDir, storedFileName));
            EnsurePathInsideDirectory(fullTargetPath, categoryDir, "Invalid target file path.");

            long totalWritten = 0;
            var deletePartial = false;

            try
            {
                await using (var destination = new FileStream(
                    fullTargetPath,
                    FileMode.CreateNew,
                    FileAccess.Write,
                    FileShare.None,
                    81920,
                    useAsync: true))
                {
                    if (fileStream.CanSeek)
                    {
                        fileStream.Position = 0;
                    }
                    else if (detected.PrefixLength > 0)
                    {
                        await destination.WriteAsync(detected.HeaderPrefix.AsMemory(0, detected.PrefixLength), ct);
                        totalWritten += detected.PrefixLength;
                    }

                    var buffer = new byte[81920];
                    int read;
                    while ((read = await fileStream.ReadAsync(buffer, ct)) > 0)
                    {
                        totalWritten += read;
                        if (totalWritten > maxAllowed)
                        {
                            deletePartial = true;
                            throw new BadRequestException(
                                $"File stream exceeds maximum allowed size of {maxAllowed / (1024 * 1024)} MB for {ext} files.");
                        }

                        await destination.WriteAsync(buffer.AsMemory(0, read), ct);
                    }
                }

                if (totalWritten <= 0)
                {
                    deletePartial = true;
                    throw new BadRequestException("Uploaded file cannot be empty.");
                }
            }
            catch
            {
                deletePartial = true;
                throw;
            }
            finally
            {
                if (deletePartial && File.Exists(fullTargetPath))
                {
                    try
                    {
                        File.Delete(fullTargetPath);
                    }
                    catch (IOException ioEx)
                    {
                        _logger.LogWarning(ioEx, "Failed to clean up partial upload file {FilePath}.", fullTargetPath);
                    }
                }
            }

            var relativePath = Path.Combine(safeCategory, storedFileName).Replace('\\', '/');
            _logger.LogInformation("Stored validated file {RelativePath} ({Bytes} bytes).", relativePath, totalWritten);
            return relativePath;
        }

        public Task DeleteFileIfExistsAsync(string relativePath, CancellationToken ct = default)
        {
            ct.ThrowIfCancellationRequested();

            if (string.IsNullOrWhiteSpace(relativePath))
            {
                return Task.CompletedTask;
            }

            var normalized = relativePath
                .Replace('/', Path.DirectorySeparatorChar)
                .TrimStart(Path.DirectorySeparatorChar);
            var fullPath = Path.GetFullPath(Path.Combine(_baseStoragePath, normalized));
            EnsurePathInsideDirectory(fullPath, _baseStoragePath, "Invalid file path.");

            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
                _logger.LogInformation("Deleted stored file {RelativePath}.", relativePath);
            }

            return Task.CompletedTask;
        }

        private static void EnsurePathInsideDirectory(string candidatePath, string rootDir, string errorMessage)
        {
            var normalizedRoot = Path.GetFullPath(rootDir)
                .TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar)
                + Path.DirectorySeparatorChar;
            var normalizedCandidate = Path.GetFullPath(candidatePath);

            if (!normalizedCandidate.StartsWith(normalizedRoot, StringComparison.OrdinalIgnoreCase))
            {
                throw new BadRequestException(errorMessage);
            }
        }

        private static string SanitizeCategory(string category)
        {
            if (string.IsNullOrWhiteSpace(category))
            {
                return "general";
            }

            var allowedChars = category
                .Trim()
                .ToLowerInvariant()
                .Where(c => char.IsAsciiLetterOrDigit(c) || c == '-' || c == '_')
                .ToArray();

            var cleaned = new string(allowedChars);
            if (string.IsNullOrWhiteSpace(cleaned))
            {
                return "general";
            }

            return cleaned;
        }

        private async Task<DetectedFileHeader> DetectExtensionByMagicBytesAsync(
            Stream stream,
            string originalFileName,
            CancellationToken ct)
        {
            var header = new byte[12];
            if (stream.CanSeek)
            {
                stream.Position = 0;
            }

            var bytesRead = await stream.ReadAsync(header.AsMemory(0, header.Length), ct);
            if (stream.CanSeek)
            {
                stream.Position = 0;
            }

            // JPEG: FF D8 FF
            if (bytesRead >= 3
                && header[0] == 0xFF
                && header[1] == 0xD8
                && header[2] == 0xFF)
            {
                return new DetectedFileHeader
                {
                    Extension = ".jpg",
                    HeaderPrefix = header,
                    PrefixLength = bytesRead
                };
            }

            // PNG: 89 50 4E 47 0D 0A 1A 0A
            if (bytesRead >= 8
                && header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47
                && header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A)
            {
                return new DetectedFileHeader
                {
                    Extension = ".png",
                    HeaderPrefix = header,
                    PrefixLength = bytesRead
                };
            }

            // WebP: RIFF....WEBP
            if (bytesRead >= 12
                && header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46
                && header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50)
            {
                return new DetectedFileHeader
                {
                    Extension = ".webp",
                    HeaderPrefix = header,
                    PrefixLength = bytesRead
                };
            }

            // PDF: %PDF-
            if (bytesRead >= 5
                && header[0] == 0x25 && header[1] == 0x50 && header[2] == 0x44
                && header[3] == 0x46 && header[4] == 0x2D)
            {
                return new DetectedFileHeader
                {
                    Extension = ".pdf",
                    HeaderPrefix = header,
                    PrefixLength = bytesRead
                };
            }

            _logger.LogWarning("Rejected file upload {FileName}: unrecognized magic bytes.", Path.GetFileName(originalFileName));
            throw new BadRequestException("Unsupported or invalid file signature. Allowed formats: JPEG, PNG, WebP, or PDF.");
        }
    }
}
