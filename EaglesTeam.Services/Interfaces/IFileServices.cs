using Microsoft.AspNetCore.Http;

namespace EaglesTeam.Services.Interfaces
{
    public interface IFileServices
    {
        Task<string> UploadFileAsync(IFormFile file, string folderName);
        void DeleteFile(string fileName, string folderName);
    }
}
