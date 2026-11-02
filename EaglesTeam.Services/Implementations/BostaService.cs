using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations
{
    public class BostaService : IBostaService
    {
        private const string ProductionUrl = "https://app.bosta.co";
        private const string StagingUrl = "https://stg-app.bosta.co";
        private const int SendType = 10;

        private readonly HttpClient _http;
        private readonly IApplicationDbContext _context;
        private readonly ISiteSettingsService _settingsService;

        public BostaService(HttpClient http, IApplicationDbContext context, ISiteSettingsService settingsService)
        {
            _http = http;
            _context = context;
            _settingsService = settingsService;
        }

        public async Task<(bool Success, string Message)> TestConnectionAsync(string? apiKey, bool? useStaging)
        {
            var settings = await _settingsService.GetAsync();
            var key = string.IsNullOrWhiteSpace(apiKey) ? settings.BostaApiKey : apiKey.Trim();
            if (string.IsNullOrWhiteSpace(key)) return (false, "Enter the Bosta API key first.");

            var (ok, _, error) = await SendAsync(HttpMethod.Get, "/api/v2/cities", key, useStaging ?? settings.BostaUseStaging, null);
            return ok ? (true, "Connected to Bosta successfully.") : (false, error);
        }

        public async Task<(bool Success, string Message)> CreateShipmentAsync(int orderId)
        {
            var settings = await _settingsService.GetAsync();
            if (!settings.BostaEnabled || string.IsNullOrWhiteSpace(settings.BostaApiKey))
                return (false, "Bosta is not enabled. Add the API key in Site Settings > Bosta.");

            var order = await _context.Orders.Include(o => o.OrderItems).FirstOrDefaultAsync(o => o.Id == orderId);
            if (order == null || order.IsDeleted) return (false, "Order not found.");
            if (!string.IsNullOrEmpty(order.BostaDeliveryId)) return (false, "This order already has a Bosta shipment.");
            if (order.Status == OrderStatus.Cancelled || order.Status == OrderStatus.Delivered)
                return (false, "Finished orders cannot be shipped.");

            var key = settings.BostaApiKey!;
            var staging = settings.BostaUseStaging;

            var cityCode = await ResolveCityAsync(order.State, key, staging);
            if (cityCode == null) return (false, $"Bosta does not serve or recognise the governorate \"{order.State}\".");

            var firstName = (order.FirstName ?? string.Empty).Trim();
            var lastName = (order.LastName ?? string.Empty).Trim();
            if (firstName.Length == 0) firstName = "Customer";
            if (lastName.Length == 0) lastName = "-";

            var itemsCount = Math.Max(1, order.OrderItems.Sum(i => i.Quantity));
            var description = string.Join(", ", order.OrderItems.Select(i => $"{i.Quantity}x {i.ProductName}{(string.IsNullOrEmpty(i.SizeName) ? "" : $" ({i.SizeName})")}"));
            if (description.Length > 250) description = description[..250];

            var notes = string.Join(" | ", new[] { order.OrderNotes, $"Order #{order.Id}" }.Where(n => !string.IsNullOrWhiteSpace(n)));

            var body = new Dictionary<string, object?>
            {
                ["type"] = SendType,
                ["cod"] = Math.Round(order.TotalAmount, 2),
                ["businessReference"] = order.Id.ToString(),
                ["notes"] = notes,
                ["allowToOpenPackage"] = settings.BostaAllowOpenPackage,
                ["receiver"] = new
                {
                    firstName,
                    lastName,
                    phone = NormalizePhone(order.RequiredPhoneNumber),
                    email = string.IsNullOrWhiteSpace(order.Email) ? null : order.Email
                },
                ["dropOffAddress"] = new
                {
                    city = cityCode,
                    firstLine = order.RequiredAddress,
                    secondLine = string.IsNullOrWhiteSpace(order.AddressLine2) ? null : order.AddressLine2
                },
                ["specs"] = new
                {
                    packageType = "Parcel",
                    packageDetails = new { itemsCount, description }
                }
            };

            var (ok, json, error) = await SendAsync(HttpMethod.Post, "/api/v2/deliveries?apiVersion=1", key, staging, body);
            if (!ok) return (false, error);

            var data = Unwrap(json!.Value);
            var id = GetString(data, "_id");
            var tracking = GetString(data, "trackingNumber");
            if (string.IsNullOrEmpty(id) && string.IsNullOrEmpty(tracking))
                return (false, "Bosta accepted the request but returned no tracking number.");

            order.BostaDeliveryId = id;
            order.BostaTrackingNumber = tracking;
            order.BostaStateName = "Pickup requested";
            order.BostaStateCode = 10;
            order.BostaUpdatedAtUtc = DateTime.UtcNow;
            // The order stays "Confirmed"; Bosta's webhook/sync moves it to Shipped once the courier picks it up.
            await _context.SaveChangesAsync();
            return (true, $"Bosta shipment created. Tracking number: {tracking}");
        }

        public async Task<(bool Success, string Message)> TerminateShipmentAsync(int orderId)
        {
            var settings = await _settingsService.GetAsync();
            var order = await _context.Orders.FirstOrDefaultAsync(o => o.Id == orderId);
            if (order == null || string.IsNullOrEmpty(order.BostaDeliveryId)) return (false, "This order has no Bosta shipment.");
            if (string.IsNullOrWhiteSpace(settings.BostaApiKey)) return (false, "Bosta API key is missing.");

            var (ok, _, error) = await SendAsync(HttpMethod.Delete, $"/api/v2/deliveries/business/{order.BostaDeliveryId}/terminate",
                settings.BostaApiKey, settings.BostaUseStaging, null);
            if (!ok) return (false, error);

            order.BostaStateName = "Terminated";
            order.BostaStateCode = 48;
            order.BostaUpdatedAtUtc = DateTime.UtcNow;
            order.Status = OrderStatus.Cancelled;
            await _context.SaveChangesAsync();
            return (true, "Bosta shipment terminated and the order was cancelled.");
        }

        public async Task<(bool Attempted, bool Success, string Message)> TryAutoCreateAsync(int orderId)
        {
            var settings = await _settingsService.GetAsync();
            if (!settings.BostaEnabled || !settings.BostaAutoCreate || string.IsNullOrWhiteSpace(settings.BostaApiKey))
                return (false, false, string.Empty);
            var order = await _context.Orders.AsNoTracking().FirstOrDefaultAsync(o => o.Id == orderId);
            if (order == null || !string.IsNullOrEmpty(order.BostaDeliveryId)) return (false, false, string.Empty);
            var (success, message) = await CreateShipmentAsync(orderId);
            return (true, success, message);
        }

        public async Task<int> SyncActiveShipmentsAsync()
        {
            var settings = await _settingsService.GetAsync();
            if (!settings.BostaEnabled || string.IsNullOrWhiteSpace(settings.BostaApiKey)) return 0;

            var tracking = await _context.Orders
                .Where(o => o.BostaTrackingNumber != null && !o.IsDeleted && o.Status != OrderStatus.Delivered && o.Status != OrderStatus.Cancelled)
                .Select(o => o.BostaTrackingNumber!)
                .Take(100)
                .ToListAsync();
            if (tracking.Count == 0) return 0;

            var (ok, json, _) = await SendAsync(HttpMethod.Post, "/api/v2/deliveries/search", settings.BostaApiKey, settings.BostaUseStaging,
                new { trackingNumbers = string.Join(",", tracking), limit = 100 });
            if (!ok) return 0;

            var data = Unwrap(json!.Value);
            var list = data;
            if (data.ValueKind == JsonValueKind.Object && data.TryGetProperty("deliveries", out var d)) list = d;
            if (list.ValueKind != JsonValueKind.Array) return 0;

            var updated = 0;
            foreach (var delivery in list.EnumerateArray())
            {
                var (handled, _, _) = await ProcessWebhookAsync(delivery.GetRawText());
                if (handled) updated++;
            }
            return updated;
        }

        public async Task<bool> IsWebhookAuthorizedAsync(string? providedSecret)
        {
            var settings = await _settingsService.GetAsync();
            var expected = settings.BostaWebhookSecret;
            if (string.IsNullOrWhiteSpace(expected) || string.IsNullOrWhiteSpace(providedSecret)) return false;
            return CryptographicOperations.FixedTimeEquals(
                SHA256.HashData(Encoding.UTF8.GetBytes(expected)),
                SHA256.HashData(Encoding.UTF8.GetBytes(providedSecret.Trim())));
        }

        public async Task<(bool Handled, Order? Order, bool StatusChanged)> ProcessWebhookAsync(string payloadJson)
        {
            JsonElement root;
            try { root = JsonDocument.Parse(payloadJson).RootElement.Clone(); }
            catch (JsonException) { return (false, null, false); }
            if (root.ValueKind != JsonValueKind.Object) return (false, null, false);

            var deliveryId = GetString(root, "_id") ?? GetString(root, "id");
            var tracking = GetString(root, "trackingNumber");
            var reference = GetString(root, "businessReference");

            // "state" is either a number or an object like { code, value }.
            int? code = null;
            string? name = null;
            if (root.TryGetProperty("state", out var st))
            {
                if (st.ValueKind == JsonValueKind.Number) code = st.GetInt32();
                else if (st.ValueKind == JsonValueKind.Object)
                {
                    if (st.TryGetProperty("code", out var c) && c.ValueKind == JsonValueKind.Number) code = c.GetInt32();
                    name = GetString(st, "value");
                }
                else if (st.ValueKind == JsonValueKind.String) name = st.GetString();
            }
            if (code == null) return (false, null, false);

            Order? order = null;
            if (!string.IsNullOrEmpty(deliveryId)) order = await _context.Orders.FirstOrDefaultAsync(o => o.BostaDeliveryId == deliveryId);
            if (order == null && !string.IsNullOrEmpty(tracking)) order = await _context.Orders.FirstOrDefaultAsync(o => o.BostaTrackingNumber == tracking);
            if (order == null && int.TryParse(reference, out var refId)) order = await _context.Orders.FirstOrDefaultAsync(o => o.Id == refId);
            if (order == null) return (false, null, false);

            order.BostaStateCode = code;
            order.BostaStateName = name ?? DescribeState(code.Value);
            order.BostaExceptionReason = GetString(root, "exceptionReason") ?? order.BostaExceptionReason;
            order.BostaUpdatedAtUtc = DateTime.UtcNow;
            if (string.IsNullOrEmpty(order.BostaDeliveryId)) order.BostaDeliveryId = deliveryId;
            if (string.IsNullOrEmpty(order.BostaTrackingNumber)) order.BostaTrackingNumber = tracking;

            var target = MapState(code.Value);
            var changed = false;
            // Never move a finished order backwards (webhooks can arrive late or twice).
            if (target.HasValue && order.Status != target && order.Status != OrderStatus.Delivered && order.Status != OrderStatus.Cancelled)
            {
                order.Status = target.Value;
                order.IsSeenByAdmin = true;
                changed = true;
            }
            await _context.SaveChangesAsync();
            return (true, order, changed);
        }

        // Bosta delivery state codes.
        private static OrderStatus? MapState(int code) => code switch
        {
            21 or 22 or 23 or 24 or 30 or 41 => OrderStatus.Shipped,   // picked up / warehouse / in transit / out for delivery
            45 => OrderStatus.Delivered,
            46 or 48 or 49 => OrderStatus.Cancelled,                   // returned / terminated / canceled
            _ => null                                                  // pickup requested, exception, etc.: keep status, show state
        };

        private static string DescribeState(int code) => code switch
        {
            10 => "Pickup requested", 11 => "Waiting for route", 20 => "Route assigned", 21 => "Picked up from business",
            22 => "Picking up from consignee", 23 => "Picked up from consignee", 24 => "Received at warehouse",
            30 => "In transit between hubs", 41 => "Out for delivery", 45 => "Delivered", 46 => "Returned to business",
            47 => "Exception", 48 => "Terminated", 49 => "Canceled", 100 => "Lost", 101 => "Damaged",
            _ => $"State {code}"
        };

        public async Task<(bool Success, string Message)> RefreshShippingRatesAsync()
        {
            var settings = await _settingsService.GetAsync();
            var result = await RefreshCoreAsync(settings);
            settings.BostaRatesUpdatedAtUtc = DateTime.UtcNow;
            settings.BostaRatesLastResult = result.Message.Length > 480 ? result.Message[..480] : result.Message;
            await _settingsService.SaveAsync(settings);
            return result;
        }

        private async Task<(bool Success, string Message)> RefreshCoreAsync(SiteSettings settings)
        {
            if (string.IsNullOrWhiteSpace(settings.BostaApiKey)) return (false, "Bosta API key is missing.");
            var key = settings.BostaApiKey;
            var staging = settings.BostaUseStaging;

            var cities = await LoadCitiesAsync(key, staging);
            if (cities.Count == 0) return (false, "Could not load Bosta cities.");

            var pickupName = string.IsNullOrWhiteSpace(settings.BostaPickupGovernorate) ? "Monufia" : settings.BostaPickupGovernorate;
            var pickup = FindCity(cities, pickupName);
            if (pickup == null) return (false, $"Pickup governorate \"{pickupName}\" was not found in Bosta cities.");

            var rates = await _context.ShippingRates.ToListAsync();
            var updated = 0;
            var failures = new List<string>();
            foreach (var rate in rates.Where(r => !ShippingRate.UnservedGovernorates.Contains(r.Governorate)))
            {
                var drop = FindCity(cities, rate.Governorate);
                if (drop == null) { failures.Add($"{rate.Governorate}: not served"); continue; }

                var path = $"/api/v2/pricing/shipment/calculator?cod=0&dropOffCity={Uri.EscapeDataString(drop)}&pickupCity={Uri.EscapeDataString(pickup)}&size=Normal&type=SEND";
                var (ok, json, error) = await SendAsync(HttpMethod.Get, path, key, staging, null);
                if (!ok) { failures.Add($"{rate.Governorate}: {error}"); continue; }

                var price = ExtractPrice(Unwrap(json!.Value));
                if (price == null || price <= 0) { failures.Add($"{rate.Governorate}: no price in response"); continue; }

                rate.Price = Math.Ceiling(price.Value) + Math.Max(0, settings.BostaRateMarkup);
                updated++;
            }

            // Only the governorates that returned a valid price change; everything else keeps its current price.
            if (updated > 0) await _context.SaveChangesAsync();
            var message = $"Updated {updated} governorate price(s)." + (failures.Count > 0 ? $" Skipped {failures.Count}: {string.Join("; ", failures.Take(3))}" : string.Empty);
            return (updated > 0, message);
        }

        private static decimal? ExtractPrice(JsonElement data)
        {
            foreach (var name in new[] { "priceAfterVat", "totalPrice", "price", "shippingFee", "total", "cost" })
            {
                if (data.ValueKind == JsonValueKind.Object && data.TryGetProperty(name, out var p))
                {
                    if (p.ValueKind == JsonValueKind.Number && p.TryGetDecimal(out var d)) return d;
                    if (p.ValueKind == JsonValueKind.String && decimal.TryParse(p.GetString(), System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var s)) return s;
                    if (p.ValueKind == JsonValueKind.Object)
                    {
                        var nested = ExtractPrice(p);
                        if (nested.HasValue) return nested;
                    }
                }
            }
            return null;
        }

        private sealed record BostaCity(List<string> Names, string Code);

        private async Task<List<BostaCity>> LoadCitiesAsync(string key, bool staging)
        {
            var result = new List<BostaCity>();
            var (ok, json, _) = await SendAsync(HttpMethod.Get, "/api/v2/cities", key, staging, null);
            if (!ok) return result;
            var data = Unwrap(json!.Value);
            var list = data;
            if (data.ValueKind == JsonValueKind.Object && data.TryGetProperty("list", out var l)) list = l;
            if (list.ValueKind != JsonValueKind.Array) return result;

            foreach (var city in list.EnumerateArray())
            {
                var code = GetString(city, "code") ?? GetString(city, "name");
                if (string.IsNullOrEmpty(code)) continue;
                var names = new[] { GetString(city, "name"), GetString(city, "nameAr"), GetString(city, "alias") }
                    .Where(n => !string.IsNullOrEmpty(n)).Select(n => Normalize(n!)).ToList();
                result.Add(new BostaCity(names, code));
            }
            return result;
        }

        private static string? FindCity(List<BostaCity> cities, string governorate)
        {
            var wanted = Normalize(governorate);
            var arabic = ShippingRate.ArabicNames.TryGetValue(governorate.Trim(), out var ar) ? Normalize(ar) : null;
            return cities.FirstOrDefault(c => c.Names.Contains(wanted) || (arabic != null && c.Names.Contains(arabic)))?.Code;
        }

        private async Task<string?> ResolveCityAsync(string? governorate, string key, bool staging)
        {
            if (string.IsNullOrWhiteSpace(governorate)) return null;
            return FindCity(await LoadCitiesAsync(key, staging), governorate);
        }

        private static string Normalize(string s) => Regex.Replace(s.Trim().ToLowerInvariant(), @"[\s\-_]+", " ")
            .Replace("أ", "ا").Replace("إ", "ا").Replace("ة", "ه");

        private static string NormalizePhone(string? phone)
        {
            var digits = Regex.Replace(phone ?? string.Empty, @"[^\d+]", "");
            if (digits.StartsWith("+20")) digits = "0" + digits[3..];
            else if (digits.StartsWith("0020")) digits = "0" + digits[4..];
            else if (digits.StartsWith("20") && digits.Length == 12) digits = "0" + digits[2..];
            else if (digits.Length == 10 && digits.StartsWith("1")) digits = "0" + digits;
            return digits;
        }

        private async Task<(bool Ok, JsonElement? Json, string Error)> SendAsync(HttpMethod method, string path, string apiKey, bool staging, object? body)
        {
            try
            {
                using var request = new HttpRequestMessage(method, (staging ? StagingUrl : ProductionUrl) + path);
                // Bosta expects the raw API key in Authorization (no "Bearer" prefix).
                request.Headers.TryAddWithoutValidation("Authorization", apiKey);
                if (body != null)
                {
                    var options = new JsonSerializerOptions { DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull };
                    request.Content = new StringContent(JsonSerializer.Serialize(body, options), Encoding.UTF8, "application/json");
                }

                using var response = await _http.SendAsync(request);
                var text = await response.Content.ReadAsStringAsync();
                JsonElement? json = null;
                try { if (text.Length > 0) json = JsonDocument.Parse(text).RootElement.Clone(); } catch (JsonException) { }

                if (response.IsSuccessStatusCode)
                    return (true, json ?? JsonDocument.Parse("{}").RootElement.Clone(), string.Empty);

                var message = json.HasValue ? GetString(json.Value, "message") : null;
                if (response.StatusCode == System.Net.HttpStatusCode.Unauthorized)
                    message = "Bosta rejected the API key (401). Check the key and the staging/production setting.";
                return (false, null, message ?? $"Bosta returned {(int)response.StatusCode}.");
            }
            catch (Exception ex)
            {
                return (false, null, "Could not reach Bosta: " + ex.Message);
            }
        }

        // Responses are either the object itself or wrapped as { data: ... }.
        private static JsonElement Unwrap(JsonElement e) =>
            e.ValueKind == JsonValueKind.Object && e.TryGetProperty("data", out var d) && d.ValueKind != JsonValueKind.Null ? d : e;

        private static string? GetString(JsonElement e, string name) =>
            e.ValueKind == JsonValueKind.Object && e.TryGetProperty(name, out var p)
                ? p.ValueKind == JsonValueKind.String ? p.GetString() : p.ValueKind == JsonValueKind.Number ? p.ToString() : null
                : null;
    }
}
