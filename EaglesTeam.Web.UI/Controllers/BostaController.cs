using EaglesTeam.Services.Interfaces;
using EaglesTeam.Web.UI.Hubs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace EaglesTeam.Web.UI.Controllers;

[AllowAnonymous]
[IgnoreAntiforgeryToken]
public class BostaController : Controller
{
    private readonly IBostaService _bosta;
    private readonly IHubContext<OrderHub> _hubContext;

    public BostaController(IBostaService bosta, IHubContext<OrderHub> hubContext)
    {
        _bosta = bosta;
        _hubContext = hubContext;
    }

    /// <summary>
    /// Bosta posts every delivery state change here. Register
    /// https://your-site/bosta/webhook?secret=YOUR_SECRET in the Bosta dashboard (Settings > Webhook).
    /// The secret is also accepted in the Authorization header.
    /// </summary>
    [HttpPost("bosta/webhook")]
    public async Task<IActionResult> Webhook()
    {
        var secret = Request.Query["secret"].ToString();
        if (string.IsNullOrEmpty(secret)) secret = Request.Headers.Authorization.ToString();
        if (!await _bosta.IsWebhookAuthorizedAsync(secret)) return Unauthorized();

        using var reader = new StreamReader(Request.Body);
        var payload = await reader.ReadToEndAsync();

        var (handled, order, changed) = await _bosta.ProcessWebhookAsync(payload);
        if (handled && order != null)
        {
            var status = order.Status == EaglesTeam.Core.Entities.OrderStatus.Seen ? "Confirmed" : order.Status.ToString();
            if (changed) await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", order.Id, status);
        }

        // Always 200 so Bosta does not keep retrying events for unknown orders.
        return Ok();
    }
}
