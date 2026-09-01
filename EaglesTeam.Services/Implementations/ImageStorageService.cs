using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using SixLabors.ImageSharp;
using SixLabors.ImageSharp.Formats.Jpeg;
using SixLabors.ImageSharp.Processing;

namespace EaglesTeam.Services.Implementations
{
    public class ImageStorageService : IImageStorageService
    {
        private const long MaxImageSizeBytes = 500 * 1024;

        private readonly IWebHostEnvironment _env;

        public ImageStorageService(IWebHostEnvironment env)
        {
            _env = env;
        }

        public async Task<string?> UploadImageAsync(IFormFile file, string folder = "portfolio/images")
        {
            if (file == null || file.Length == 0) return null;

            var uploadPath = Path.Combine(_env.WebRootPath, folder);
            if (!Directory.Exists(uploadPath))
                Directory.CreateDirectory(uploadPath);

            var extension = Path.GetExtension(file.FileName);
            byte[] fileBytes;

            if (file.Length > MaxImageSizeBytes)
            {
                try
                {
                    (fileBytes, extension) = await CompressImageAsync(file);
                }
                catch (UnknownImageFormatException)
                {
                    // Format ImageSharp can't decode (e.g. HEIC from iPhones) - store the original untouched
                    // rather than failing the whole upload.
                    using var ms = new MemoryStream();
                    await file.CopyToAsync(ms);
                    fileBytes = ms.ToArray();
                }
            }
            else
            {
                using var ms = new MemoryStream();
                await file.CopyToAsync(ms);
                fileBytes = ms.ToArray();
            }

            var fileName = Guid.NewGuid().ToString() + extension;
            var filePath = Path.Combine(uploadPath, fileName);
            await File.WriteAllBytesAsync(filePath, fileBytes);

            return $"/{folder}/{fileName}";
        }

        public async Task<string?> UpdateImageAsync(IFormFile newFile, string? existingUrl, string folder = "portfolio/images")
        {
            if (newFile == null || newFile.Length == 0) return existingUrl;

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
            return await UploadImageAsync(file, folder);
        }

        private static async Task<(byte[] Bytes, string Extension)> CompressImageAsync(IFormFile file)
        {
            using var inputStream = file.OpenReadStream();
            using var image = await Image.LoadAsync(inputStream);

            var quality = 85;
            var bytes = await EncodeAsync(image, quality);

            while (bytes.Length > MaxImageSizeBytes && quality > 30)
            {
                quality -= 10;
                bytes = await EncodeAsync(image, quality);
            }

            while (bytes.Length > MaxImageSizeBytes && image.Width > 300 && image.Height > 300)
            {
                image.Mutate(x => x.Resize((int)(image.Width * 0.85), (int)(image.Height * 0.85)));
                bytes = await EncodeAsync(image, quality);
            }

            return (bytes, ".jpg");
        }

        private static async Task<byte[]> EncodeAsync(Image image, int quality)
        {
            using var ms = new MemoryStream();
            await image.SaveAsync(ms, new JpegEncoder { Quality = quality });
            return ms.ToArray();
        }
    }
}
