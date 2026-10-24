using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Security.Cryptography;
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

        public async Task SendOrderNotificationAsync(string? photoUrl, string caption, int orderId)
        {
            var (token, chatIds) = await GetRecipientsAsync();
            if (string.IsNullOrWhiteSpace(token)) return;

            var keyboard = new
            {
                inline_keyboard = new[]
                {
                    new[]
                    {
                        new { text = "✅ Confirm order", callback_data = CreateCallbackData(orderId, true, token) },
                        new { text = "❌ Cancel order", callback_data = CreateCallbackData(orderId, false, token) }
                    }
                }
            };

            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<EaglesTeam.Core.Interfaces.IApplicationDbContext>();
            foreach (var chatId in chatIds)
            {
                var isPhoto = !string.IsNullOrWhiteSpace(photoUrl);
                var response = isPhoto
                    ? await PostAsync($"https://api.telegram.org/bot{token}/sendPhoto", new { chat_id = chatId, photo = photoUrl, caption, parse_mode = "HTML", reply_markup = keyboard })
                    : await PostAsync($"https://api.telegram.org/bot{token}/sendMessage", new { chat_id = chatId, text = caption, parse_mode = "HTML", reply_markup = keyboard });

                if (!response.IsSuccessStatusCode && isPhoto)
                {
                    isPhoto = false;
                    response = await PostAsync($"https://api.telegram.org/bot{token}/sendMessage", new { chat_id = chatId, text = caption, parse_mode = "HTML", reply_markup = keyboard });
                }

                if (!response.IsSuccessStatusCode) continue;
                using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
                if (document.RootElement.TryGetProperty("result", out var result) && result.TryGetProperty("message_id", out var messageId))
                {
                    db.TelegramOrderMessages.Add(new EaglesTeam.Core.Entities.TelegramOrderMessage
                    {
                        OrderId = orderId,
                        ChatId = chatId,
                        MessageId = messageId.GetInt32(),
                        IsPhoto = isPhoto
                    });
                }
            }
            await db.SaveChangesAsync();
        }

        public async Task<(bool Success, string Message)> EnableOrderActionsAsync(string webhookUrl)
        {
            var (token, _) = await GetRecipientsAsync();
            if (string.IsNullOrWhiteSpace(token)) return (false, "Save the Telegram bot token first.");
            var response = await PostAsync($"https://api.telegram.org/bot{token}/setWebhook", new { url = webhookUrl, allowed_updates = new[] { "callback_query" } });
            if (response.IsSuccessStatusCode) return (true, "Telegram order buttons are active.");
            return (false, "Telegram could not enable the webhook. Make sure this site has a public HTTPS URL.");
        }

        public async Task<(bool Valid, int OrderId, string Action)> ValidateOrderActionCallbackAsync(string? callbackData)
        {
            var parts = callbackData?.Split(':');
            if (parts?.Length != 4 || parts[0] != "order" || !int.TryParse(parts[1], out var orderId)) return (false, 0, string.Empty);
            var action = parts[2].ToLowerInvariant();
            if (action != "confirm" && action != "ship" && action != "deliver" && action != "cancel") return (false, 0, string.Empty);
            var (token, _) = await GetRecipientsAsync();
            var expected = CreateSignature(orderId, action, token);
            var valid = CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(parts[3]), Encoding.UTF8.GetBytes(expected));
            return (valid, orderId, action);
        }

        public async Task<(bool Valid, int OrderId, bool Confirm)> ValidateOrderCallbackAsync(string? callbackData)
        {
            var (valid, orderId, action) = await ValidateOrderActionCallbackAsync(callbackData);
            return (valid, orderId, action == "confirm");
        }

        public async Task<object> CreateShipKeyboardAsync(int orderId)
        {
            var (token, _) = await GetRecipientsAsync();
            return new
            {
                inline_keyboard = new[]
                {
                    new[]
                    {
                        new { text = "🚚 Mark as Shipped", callback_data = CreateCallbackData(orderId, "ship", token) },
                        new { text = "❌ Cancel order", callback_data = CreateCallbackData(orderId, "cancel", token) }
                    }
                }
            };
        }

        public async Task<object> CreateDeliverKeyboardAsync(int orderId)
        {
            var (token, _) = await GetRecipientsAsync();
            return new
            {
                inline_keyboard = new[]
                {
                    new[]
                    {
                        new { text = "📦 Mark as Delivered", callback_data = CreateCallbackData(orderId, "deliver", token) }
                    }
                }
            };
        }

        public async Task CompleteCallbackAsync(string callbackQueryId, string message)
        {
            var (token, _) = await GetRecipientsAsync();
            if (!string.IsNullOrWhiteSpace(token))
                await PostAsync($"https://api.telegram.org/bot{token}/answerCallbackQuery", new { callback_query_id = callbackQueryId, text = message, show_alert = false });
        }

        public async Task UpdateOrderActionMessagesAsync(int orderId, string statusText, object? replyMarkup = null)
        {
            var (token, _) = await GetRecipientsAsync();
            using var scope = _scopeFactory.CreateScope();
            var db = scope.ServiceProvider.GetRequiredService<EaglesTeam.Core.Interfaces.IApplicationDbContext>();
            var messages = db.TelegramOrderMessages.Where(m => m.OrderId == orderId).ToList();
            var markup = replyMarkup ?? new { inline_keyboard = Array.Empty<object>() };
            foreach (var message in messages)
            {
                var method = message.IsPhoto ? "editMessageCaption" : "editMessageText";
                var textField = message.IsPhoto ? "caption" : "text";
                await PostAsync($"https://api.telegram.org/bot{token}/{method}", new Dictionary<string, object>
                {
                    ["chat_id"] = message.ChatId, ["message_id"] = message.MessageId,
                    [textField] = statusText, ["parse_mode"] = "HTML", ["reply_markup"] = markup
                });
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

        private static string CreateCallbackData(int orderId, string action, string token) => $"order:{orderId}:{action.ToLowerInvariant()}:{CreateSignature(orderId, action, token)}";
        private static string CreateCallbackData(int orderId, bool confirm, string token) => CreateCallbackData(orderId, confirm ? "confirm" : "cancel", token);

        private static string CreateSignature(int orderId, string action, string token)
        {
            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(token ?? string.Empty));
            return Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes($"{orderId}:{action.ToLowerInvariant()}"))).ToLowerInvariant()[..12];
        }
        private static string CreateSignature(int orderId, bool confirm, string token) => CreateSignature(orderId, confirm ? "confirm" : "cancel", token);
    }
}
