using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace EaglesTeam.Services.Implementations
{
    public class LocalStorageService : ICloudinaryService
    {
        private readonly IWebHostEnvironment _env;

        public LocalStorageService(IWebHostEnvironment env)
        {
            _env = env;
        }

        public async Task<string?> UploadImageAsync(IFormFile file, string folder = "portfolio/images")
        {
            if (file == null || file.Length == 0) return null;

            var uploadPath = Path.Combine(_env.WebRootPath, folder);
            if (!Directory.Exists(uploadPath))
                Directory.CreateDirectory(uploadPath);

            var fileName = Guid.NewGuid().ToString() + Path.GetExtension(file.FileName);
            var filePath = Path.Combine(uploadPath, fileName);

            using (var stream = new FileStream(filePath, FileMode.Create))
            {
                await file.CopyToAsync(stream);
            }

            // Return relative URL
            return $"/{folder}/{fileName}";
        }

        public async Task<string?> UpdateImageAsync(IFormFile newFile, string? existingUrl, string folder = "portfolio/images")
        {
            if (newFile == null || newFile.Length == 0) return existingUrl;

            // Delete existing file if it exists and is local
            if (!string.IsNullOrEmpty(existingUrl) && existingUrl.StartsWith("/"))
            {
                var existingPath = Path.Combine(_env.WebRootPath, existingUrl.TrimStart('/'));
                if (File.Exists(existingPath))
                {
                    File.Delete(existingPath);
                }
            }

            return await UploadImageAsync(newFile, folder);
        }

        public async Task<string?> UploadPdfAsync(IFormFile file, string folder = "portfolio/pdfs")
        {
            // Reuse image upload logic as it's just file storage
            return await UploadImageAsync(file, folder);
        }
    }
}
