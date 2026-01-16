using CloudinaryDotNet;
using CloudinaryDotNet.Actions;
using EaglesTeam.Services.DTOs;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Options;

namespace EaglesTeam.Services.Implementations
{
    public class CloudinaryService : ICloudinaryService
    {
        private readonly Cloudinary _cloudinary;

        public CloudinaryService(IOptions<CloudinarySettings> settings)
        {
            var account = new Account(
                settings.Value.CloudName,
                settings.Value.ApiKey,
                settings.Value.ApiSecret
            );
            _cloudinary = new Cloudinary(account);
        }

        public async Task<string?> UploadImageAsync(IFormFile file, string folder = "portfolio/images")
        {
            if (file == null || file.Length == 0) return null;

            using var stream = file.OpenReadStream();
            var uploadParams = new ImageUploadParams
            {
                File = new FileDescription(file.FileName, stream),
                Folder = folder
            };

            var uploadResult = await _cloudinary.UploadAsync(uploadParams);
            return uploadResult.SecureUrl.ToString();
        }

        public async Task<string?> UpdateImageAsync(IFormFile newFile, string? existingUrl, string folder = "portfolio/images")
        {
            if (newFile == null || newFile.Length == 0) return existingUrl;

            // Delete existing image if exists
            if (!string.IsNullOrEmpty(existingUrl))
            {
                var publicId = GetPublicIdFromUrl(existingUrl);
                if (!string.IsNullOrEmpty(publicId))
                {
                    await _cloudinary.DestroyAsync(new DeletionParams(publicId));
                }
            }

            return await UploadImageAsync(newFile, folder);
        }

        public async Task<string?> UploadPdfAsync(IFormFile file, string folder = "portfolio/pdfs")
        {
            if (file == null || file.Length == 0) return null;

            using var stream = file.OpenReadStream();
            var uploadParams = new RawUploadParams
            {
                File = new FileDescription(file.FileName, stream),
                Folder = folder
            };

            var uploadResult = await _cloudinary.UploadAsync(uploadParams);
            return uploadResult.SecureUrl.ToString();
        }

        private string? GetPublicIdFromUrl(string url)
        {
            // Simple publicId extraction from Cloudinary URL
            // Format: https://res.cloudinary.com/cloudname/image/upload/v12345678/folder/public_id.jpg
            try
            {
                var uri = new Uri(url);
                var segments = uri.Segments;
                var lastSegment = segments[segments.Length - 1];
                var publicIdWithExtension = string.Join("/", segments.Skip(segments.ToList().FindIndex(x => x.StartsWith("upload/")) + 2));
                return publicIdWithExtension.Split('.')[0];
            }
            catch
            {
                return null;
            }
        }
    }
}
