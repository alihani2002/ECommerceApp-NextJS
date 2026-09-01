using Microsoft.AspNetCore.Http;

namespace EaglesTeam.Services.Interfaces
{
    public interface IImageStorageService
    {
        Task<string?> UploadImageAsync(IFormFile file, string folder = "portfolio/images");
        Task<string?> UpdateImageAsync(IFormFile newFile, string? existingUrl, string folder = "portfolio/images");
        Task<string?> UploadPdfAsync(IFormFile file, string folder = "portfolio/pdfs");
    }
}
