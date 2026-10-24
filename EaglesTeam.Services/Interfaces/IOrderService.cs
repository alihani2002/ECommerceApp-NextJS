using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces
{
    public interface IOrderService
    {
        Task<Order> CreateOrderAsync(
            string cartIdentifier,
            string? userId,
            string address,
            string phoneNumber,
            string? couponCode = null,
            Dictionary<int, int>? itemWoodColors = null,
            string? firstName = null,
            string? lastName = null,
            string? email = null,
            string? orderNotes = null,
            string? companyName = null,
            string? country = null,
            string? addressLine2 = null,
            string? state = null,
            string? postZip = null);

        Task<Order> CreateOrderFromProductAsync(
            string? userId,
            int productId,
            int quantity,
            string address,
            string phoneNumber,
            int? woodColorId = null,
            string? firstName = null,
            string? lastName = null,
            string? email = null,
            string? orderNotes = null,
            string? companyName = null,
            string? country = null,
            string? addressLine2 = null,
            string? state = null,
            string? postZip = null,
            int? sizeId = null,
            string? couponCode = null);
        Task<(bool Valid, decimal Discount)> PreviewProductCouponAsync(int productId, int? sizeId, string? couponCode);
        Task<IEnumerable<Order>> GetUserOrdersAsync(string userId);
        Task<IEnumerable<Order>> GetAllOrdersAsync(); // For Admin
        Task<Order?> GetOrderByIdAsync(int id);
        Task MarkOrderAsSeenAsync(int orderId, DateTime estimatedDeliveryTime);
        Task UpdateOrderAsync(Order order);
        Task ConfirmOrderAsync(int orderId);
        Task ShipOrderAsync(int orderId);
        Task DeliverOrderAsync(int orderId);
        Task<(bool Changed, OrderStatus Status)> DecideOrderFromTelegramAsync(int orderId, bool confirm);
        Task<(bool Changed, OrderStatus Status)> DecideOrderActionFromTelegramAsync(int orderId, string action);
        Task CancelOrderAsync(int orderId);
        Task DeleteOrderAsync(int orderId);
    }
}
