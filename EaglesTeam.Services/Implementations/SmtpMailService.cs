using EaglesTeam.Services.DTOs;
using EaglesTeam.Services.Interfaces;
using Microsoft.Extensions.Options;
using System.Net;
using System.Net.Mail;

namespace EaglesTeam.Services.Implementations
{
    public class SmtpMailService : IEmailService
    {
        private readonly SmtpSettings _smtpSettings;

        public SmtpMailService(IOptions<SmtpSettings> smtpSettings)
        {
            _smtpSettings = smtpSettings.Value;
        }

        public async Task SendAsync(string to, string subject, string body)
        {
            try
            {
                var message = new MailMessage();
                message.From = new MailAddress(_smtpSettings.SenderEmail, _smtpSettings.SenderName);
                message.To.Add(new MailAddress(to));
                message.Subject = subject;
                message.Body = body;
                message.IsBodyHtml = true;

                using (var client = new SmtpClient(_smtpSettings.Server, _smtpSettings.Port))
                {
                    client.Credentials = new NetworkCredential(_smtpSettings.Username, _smtpSettings.Password);
                    client.EnableSsl = _smtpSettings.Port == 587 || _smtpSettings.Port == 465 || _smtpSettings.Port == 25025; // SSL/TLS ports
                    
                    // Specific fix for TurboSMTP or environments where certificate validation might fail
                    // client.DeliveryMethod = SmtpDeliveryMethod.Network;
                    // client.UseDefaultCredentials = false;

                    await client.SendMailAsync(message);
                }
            }
            catch (Exception ex)
            {
                // Log exception or rethrow to be handled by the controller
               throw new Exception($"Failed to send email: {ex.Message}", ex);
            }
        }
    }
}
