using Microsoft.AspNetCore.Identity.UI.Services;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Hosting;
using System.IO;

namespace EaglesTeam.Web.UI.Services
{
    public class EmailSenderAdapter : IEmailSender
    {
        private readonly IEmailService _emailService;
        private readonly IWebHostEnvironment _env;

        public EmailSenderAdapter(IEmailService emailService, IWebHostEnvironment env)
        {
            _emailService = emailService;
            _env = env;
        }

        public async Task SendEmailAsync(string email, string subject, string htmlMessage)
        {
            // Load Template
            var templatePath = Path.Combine(_env.WebRootPath, "templates", "email_confirmation.html");
            var templateContent = "";

            if (File.Exists(templatePath))
            {
                templateContent = await File.ReadAllTextAsync(templatePath);
            }
            else
            {
                // Fallback if template missing
                templateContent = "<div>{Body}</div>"; 
            }

            // Identity sends a raw link in htmlMessage often. 
            // We'll insert that message into our professional template placeholder.
            var finalBody = templateContent.Replace("{Body}", htmlMessage);

            await _emailService.SendAsync(email, subject, finalBody);
        }
    }
}
