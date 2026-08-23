using System.Net.Http;
using System.Text;
using System.Text.Json;
using EaglesTeam.Services.DTOs;
using EaglesTeam.Services.Interfaces;
using Microsoft.Extensions.Options;

namespace EaglesTeam.Services.Implementations
{
    public class TelegramNotificationService : ITelegramService
    {
        private readonly TelegramSettings _settings;
        private readonly HttpClient _httpClient;

        public TelegramNotificationService(IOptions<TelegramSettings> settings, HttpClient httpClient)
        {
            _settings = settings.Value;
            _httpClient = httpClient;
        }

        public async Task SendMessageAsync(string message)
        {
            var url = $"https://api.telegram.org/bot{_settings.BotToken}/sendMessage";

            var payload = new
            {
                chat_id = _settings.ChatId,
                text = message,
                parse_mode = "HTML"
            };

            var json = JsonSerializer.Serialize(payload);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            await _httpClient.PostAsync(url, content);
        }

        public async Task SendPhotoAsync(string photoUrl, string caption)
        {
            if (string.IsNullOrWhiteSpace(photoUrl))
            {
                await SendMessageAsync(caption);
                return;
            }

            var url = $"https://api.telegram.org/bot{_settings.BotToken}/sendPhoto";

            var payload = new
            {
                chat_id = _settings.ChatId,
                photo = photoUrl,
                caption = caption,
                parse_mode = "HTML"
            };

            var json = JsonSerializer.Serialize(payload);
            var content = new StringContent(json, Encoding.UTF8, "application/json");

            var response = await _httpClient.PostAsync(url, content);
            if (!response.IsSuccessStatusCode)
            {
                // Fallback if photo sending fails (e.g. invalid photo URL or unreachable host)
                await SendMessageAsync(caption);
            }
        }
    }
}
