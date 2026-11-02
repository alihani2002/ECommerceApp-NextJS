using System.Text.Json;
using EaglesTeam.Services.Interfaces;
using EaglesTeam.Web.UI.Hubs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace EaglesTeam.Web.UI.Controllers;

[AllowAnonymous]
[IgnoreAntiforgeryToken]
public class TelegramController : Controller
{
    private readonly ITelegramService _telegramService;
    private readonly IOrderService _orderService;
    private readonly IHubContext<OrderHub> _hubContext;
    private readonly IBostaService _bosta;

    public TelegramController(ITelegramService telegramService, IOrderService orderService, IHubContext<OrderHub> hubContext, IBostaService bosta)
    {
        _bosta = bosta;
        _telegramService = telegramService;
        _orderService = orderService;
        _hubContext = hubContext;
    }

    [HttpPost("telegram/webhook")]
    public async Task<IActionResult> Webhook([FromBody] JsonElement update)
    {
        if (!update.TryGetProperty("callback_query", out var callback)) return Ok();
        var callbackId = callback.TryGetProperty("id", out var id) ? id.GetString() : null;
        var callbackData = callback.TryGetProperty("data", out var data) ? data.GetString() : null;
        if (string.IsNullOrWhiteSpace(callbackId)) return Ok();

        var parsed = await _telegramService.ValidateOrderActionCallbackAsync(callbackData);
        if (!parsed.Valid)
        {
            await _telegramService.CompleteCallbackAsync(callbackId, "This action is invalid or has expired.");
            return Ok();
        }

        var decision = await _orderService.DecideOrderActionFromTelegramAsync(parsed.OrderId, parsed.Action);

        string statusText;
        object? nextKeyboard = null;
        string hubStatus = decision.Status.ToString();

        switch (decision.Status)
        {
            case EaglesTeam.Core.Entities.OrderStatus.Seen:
                statusText = $"✅ <b>Order #{parsed.OrderId} Confirmed</b>\nOrder has been confirmed. Tap below when ready to ship.";
                var (bostaAttempted, bostaOk, bostaMessage) = await _bosta.TryAutoCreateAsync(parsed.OrderId);
                if (bostaAttempted)
                    statusText += bostaOk ? $"\n📦 {bostaMessage}" : $"\n⚠️ Bosta: {bostaMessage}";
                nextKeyboard = await _telegramService.CreateShipKeyboardAsync(parsed.OrderId);
                hubStatus = "Confirmed";
                break;

            case EaglesTeam.Core.Entities.OrderStatus.Shipped:
                statusText = $"🚚 <b>Order #{parsed.OrderId} Shipped</b>\nOrder has been marked as shipped.";
                nextKeyboard = null;
                hubStatus = "Shipped";
                break;

            case EaglesTeam.Core.Entities.OrderStatus.Delivered:
                statusText = $"📦 <b>Order #{parsed.OrderId} Delivered</b>\nOrder completed successfully.";
                nextKeyboard = null;
                hubStatus = "Delivered";
                break;

            case EaglesTeam.Core.Entities.OrderStatus.Cancelled:
                statusText = $"❌ <b>Order #{parsed.OrderId} Cancelled</b>\nOrder has been cancelled.";
                nextKeyboard = null;
                hubStatus = "Cancelled";
                break;

            default:
                statusText = $"ℹ️ <b>Order #{parsed.OrderId} Status: {decision.Status}</b>";
                nextKeyboard = null;
                break;
        }

        await _telegramService.UpdateOrderActionMessagesAsync(parsed.OrderId, statusText, nextKeyboard);
        await _telegramService.CompleteCallbackAsync(callbackId, $"Order #{parsed.OrderId}: {hubStatus}");
        await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", parsed.OrderId, hubStatus);
        return Ok();
    }
}
