using Mailjet.Client;
using Mailjet.Client.Resources;
using Newtonsoft.Json.Linq;
using EaglesTeam.Services.Interfaces;
using EaglesTeam.Services.DTOs;
using Microsoft.Extensions.Options;

namespace EaglesTeam.Services.Implementations
{
    public class MailjetService : IEmailService
    {
        private readonly MailjetSettings _settings;

        public MailjetService(IOptions<MailjetSettings> settings)
        {
            _settings = settings.Value;
        }

        public async Task SendAsync(string to, string subject, string body)
        {
            MailjetClient client = new MailjetClient(_settings.ApiKey, _settings.SecretKey);

            MailjetRequest request = new MailjetRequest
            {
                Resource = SendV31.Resource,
            }
            .Property("Messages", new JArray {
                new JObject {
                    {"From", new JObject {
                        {"Email", _settings.SenderEmail},
                        {"Name", _settings.SenderName}
                    }},
                    {"To", new JArray {
                        new JObject {
                            {"Email", to},
                            {"Name", to}
                        }
                    }},
                    {"Subject", subject},
                    {"HTMLPart", body}
                }
            });

            var response = await client.PostAsync(request);
            if (!response.IsSuccessStatusCode)
            {
                 string errorInfo = response.GetData().ToString();
                 // Throwing exception so it can be caught in Controller/Service
                 throw new Exception($"Email send failed with status code {response.StatusCode}. Info: {errorInfo}");
            }
        }
    }
}
