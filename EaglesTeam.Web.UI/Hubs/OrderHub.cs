using Microsoft.AspNetCore.SignalR;

namespace EaglesTeam.Web.UI.Hubs
{
    public class OrderHub : Hub
    {
        public async Task SendNewOrderNotification(int orderId)
        {
            await Clients.All.SendAsync("ReceiveNewOrder", orderId);
        }

        public async Task SendOrderStatusUpdate(int orderId, string status)
        {
            await Clients.All.SendAsync("ReceiveStatusUpdate", orderId, status);
        }
    }
}
