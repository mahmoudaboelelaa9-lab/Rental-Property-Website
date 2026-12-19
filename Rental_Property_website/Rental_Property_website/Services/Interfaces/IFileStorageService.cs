namespace Rental_Property_website.Services.Interfaces
{
    public interface IFileStorageService
    {
        Task<string> SaveValidatedFileAsync(
            Stream fileStream,
            string originalFileName,
            long contentLength,
            string category,
            CancellationToken ct = default);

        Task DeleteFileIfExistsAsync(string relativePath, CancellationToken ct = default);
    }
}
