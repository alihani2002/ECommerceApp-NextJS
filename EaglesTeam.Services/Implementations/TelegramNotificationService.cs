using System.Net.Http;
using System.Text;
using System.Text.Json;
using EaglesTeam.Services.DTOs;
using EaglesTeam.Services.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace EaglesTeam.Services.Implementations
{
    public class TelegramNotificationService : ITelegramService
    {
        private readonly TelegramSettings _settings;
        private readonly HttpClient _httpClient;
        private readonly IServiceScopeFactory _scopeFactory;

        public TelegramNotificationService(IOptions<TelegramSettings> settings, HttpClient httpClient, IServiceScopeFactory scopeFactory)
        {
            _settings = settings.Value;
            _httpClient = httpClient;
            _scopeFactory = scopeFactory;
        }

        public async Task SendMessageAsync(string message)
        {
            var (token, chatIds) = await GetRecipientsAsync();
            foreach (var chatId in chatIds)
                await PostAsync($"https://api.telegram.org/bot{token}/sendMessage", new { chat_id = chatId, text = message, parse_mode = "HTML" });
        }

        public async Task SendPhotoAsync(string photoUrl, string caption)
        {
            if (string.IsNullOrWhiteSpace(photoUrl))
            {
                await SendMessageAsync(caption);
                return;
            }

            var (token, chatIds) = await GetRecipientsAsync();
            foreach (var chatId in chatIds)
            {
                var response = await PostAsync($"https://api.telegram.org/bot{token}/sendPhoto", new { chat_id = chatId, photo = photoUrl, caption, parse_mode = "HTML" });
                if (!response.IsSuccessStatusCode)
                    await PostAsync($"https://api.telegram.org/bot{token}/sendMessage", new { chat_id = chatId, text = caption, parse_mode = "HTML" });
            }
        }

        private async Task<(string Token, string[] ChatIds)> GetRecipientsAsync()
        {
            using var scope = _scopeFactory.CreateScope();
            var siteSettings = await scope.ServiceProvider.GetRequiredService<ISiteSettingsService>().GetAsync();
            var token = string.IsNullOrWhiteSpace(siteSettings.TelegramBotToken) ? _settings.BotToken : siteSettings.TelegramBotToken;
            var chatIds = (siteSettings.TelegramChatIds ?? _settings.ChatId ?? string.Empty)
                .Split(new[] { ',', ';', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Distinct(StringComparer.Ordinal)
                .ToArray();
            return (token ?? string.Empty, chatIds);
        }

        private async Task<HttpResponseMessage> PostAsync(string url, object payload)
        {
            var content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            return await _httpClient.PostAsync(url, content);
        }
    }
}
