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

        public async Task<(bool Success, string Message)> SendTestAsync(string? token, string? chatIds)
        {
            var (savedToken, savedChatIds) = await GetRecipientsAsync();
            token = string.IsNullOrWhiteSpace(token) ? savedToken : token.Trim();
            var ids = string.IsNullOrWhiteSpace(chatIds)
                ? savedChatIds
                : chatIds.Split(new[] { ',', ';', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Distinct(StringComparer.Ordinal).ToArray();

            if (string.IsNullOrWhiteSpace(token)) return (false, "Enter the bot token first.");
            if (ids.Length == 0) return (false, "Enter at least one chat ID first.");

            var failures = new List<string>();
            foreach (var id in ids)
            {
                try
                {
                    var response = await PostAsync($"https://api.telegram.org/bot{token}/sendMessage", new { chat_id = id, text = "✅ Test message from your store. Telegram order notifications are working." });
                    if (!response.IsSuccessStatusCode)
                    {
                        var body = await response.Content.ReadAsStringAsync();
                        string reason = body;
                        try { reason = JsonDocument.Parse(body).RootElement.GetProperty("description").GetString() ?? body; } catch { }
                        failures.Add($"{id}: {reason}");
                    }
                }
                catch (Exception ex)
                {
                    failures.Add($"{id}: {ex.Message}");
                }
            }

            return failures.Count == 0
                ? (true, $"Test message sent to {ids.Length} chat(s).")
                : (false, "Failed - " + string.Join("; ", failures));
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
