namespace EaglesTeam.Services.Interfaces
{
    public interface IEmailService
    {
        Task SendAsync(string subject, string body);
    }
}
