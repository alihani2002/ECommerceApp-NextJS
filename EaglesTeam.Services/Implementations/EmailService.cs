using EaglesTeam.Services.Interfaces;
using System.Net;
using System.Net.Mail;

namespace EaglesTeam.Services.Implementations
{
    public class EmailService : IEmailService
    {
        private readonly string _email = "aldevssoft@gmail.com";
        private readonly string _password = "zxze tbim vyni kbgq"; // Gmail App Password

        public async Task SendAsync(string to, string subject, string body)
        {
            var smtp = new SmtpClient("smtp.gmail.com", 587)
            {
                EnableSsl = true,
                Credentials = new NetworkCredential(_email, _password)
            };

            var msg = new MailMessage()
            {
                From = new MailAddress(_email),
                Subject = subject,
                Body = body,
                IsBodyHtml = true
            };

            msg.To.Add(to);

            await smtp.SendMailAsync(msg);
        }
    }
}
