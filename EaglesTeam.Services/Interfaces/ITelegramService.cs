namespace EaglesTeam.Services.Interfaces
{
    public interface ITelegramService
    {
        Task SendMessageAsync(string message);
    }
}
