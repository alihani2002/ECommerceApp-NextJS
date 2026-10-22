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

    public TelegramController(ITelegramService telegramService, IOrderService orderService, IHubContext<OrderHub> hubContext)
    {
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

        var parsed = await _telegramService.ValidateOrderCallbackAsync(callbackData);
        if (!parsed.Valid)
        {
            await _telegramService.CompleteCallbackAsync(callbackId, "This action is invalid or has expired.");
            return Ok();
        }

        var decision = await _orderService.DecideOrderFromTelegramAsync(parsed.OrderId, parsed.Confirm);
        var displayStatus = decision.Status == EaglesTeam.Core.Entities.OrderStatus.Cancelled ? "Cancelled" : "Confirmed";
        var statusText = decision.Changed
            ? $"{(parsed.Confirm ? "✅" : "❌")} <b>Order #{parsed.OrderId} {displayStatus}</b>\nThis decision was applied from Telegram."
            : $"ℹ️ <b>Order #{parsed.OrderId} is already {displayStatus}</b>\nNo additional action was taken.";

        await _telegramService.UpdateOrderActionMessagesAsync(parsed.OrderId, statusText);
        await _telegramService.CompleteCallbackAsync(callbackId, decision.Changed ? $"Order #{parsed.OrderId} {displayStatus}." : $"Order already {displayStatus}.");
        await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", parsed.OrderId, displayStatus);
        return Ok();
    }
}
