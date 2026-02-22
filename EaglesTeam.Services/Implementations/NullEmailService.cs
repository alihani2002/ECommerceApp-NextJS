using EaglesTeam.Services.Interfaces;

namespace EaglesTeam.Services.Implementations
{
    public class NullEmailService : IEmailService
    {
        public Task SendAsync(string to, string subject, string body)
        {
            // Do nothing
            return Task.CompletedTask;
        }
    }
}
