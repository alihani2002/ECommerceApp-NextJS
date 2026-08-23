namespace EaglesTeam.Services.Interfaces
{
    public interface ITelegramService
    {
        Task SendMessageAsync(string message);
        Task SendPhotoAsync(string photoUrl, string caption);
    }
}
