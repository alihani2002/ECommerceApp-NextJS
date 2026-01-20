using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;

using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations
{
    public class OrderService : IOrderService
    {
        private readonly IApplicationDbContext _context;

        public OrderService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<Order> CreateOrderAsync(string cartIdentifier, string? userId, string address, string phoneNumber)
        {
            var cartItems = await _context.CartItems
                .Where(c => c.UserId == cartIdentifier)
                .Include(c => c.Product)
                .ToListAsync();

            if (!cartItems.Any())
            {
                throw new InvalidOperationException("Cart is empty");
            }

            var order = new Order
            {
                UserId = userId,
                RequiredAddress = address,
                RequiredPhoneNumber = phoneNumber,
                Status = OrderStatus.Pending,
                TotalAmount = cartItems.Sum(c => c.Product.Price * c.Quantity),
                IsSeenByAdmin = false
            };

            _context.Orders.Add(order);
            await _context.SaveChangesAsync(); // generate Order Id

            foreach (var item in cartItems)
            {
                var orderItem = new OrderItem
                {
                    OrderId = order.Id,
                    ProductId = item.ProductId,
                    ProductName = item.Product.Name,
                    Price = item.Product.Price,
                    Quantity = item.Quantity
                };
                _context.OrderItems.Add(orderItem);
            }

            // Clear Cart
            _context.CartItems.RemoveRange(cartItems);

            await _context.SaveChangesAsync();

            return order;
        }

        public async Task<Order> CreateOrderFromProductAsync(string? userId, int productId, int quantity, string address, string phoneNumber)
        {
            var product = await _context.Products.FindAsync(productId);
            if (product == null)
            {
                throw new InvalidOperationException("Product not found");
            }

            var order = new Order
            {
                UserId = userId,
                RequiredAddress = address,
                RequiredPhoneNumber = phoneNumber,
                Status = OrderStatus.Pending,
                TotalAmount = product.Price * quantity,
                IsSeenByAdmin = false,
                OrderDate = DateTime.Now
            };

            _context.Orders.Add(order);
            await _context.SaveChangesAsync(); // generate Order Id

            var orderItem = new OrderItem
            {
                OrderId = order.Id,
                ProductId = product.Id,
                ProductName = product.Name,
                Price = product.Price,
                Quantity = quantity
            };
            _context.OrderItems.Add(orderItem);

            await _context.SaveChangesAsync();

            return order;
        }

        public async Task<IEnumerable<Order>> GetAllOrdersAsync()
        {
            return await _context.Orders
                .Include(o => o.User)
                .Include(o => o.OrderItems)
                .ThenInclude(oi => oi.Product)
                .OrderByDescending(o => o.OrderDate)
                .ToListAsync();
        }

        public async Task<Order?> GetOrderByIdAsync(int id)
        {
            return await _context.Orders
                .Include(o => o.User)
                .Include(o => o.OrderItems)
                .ThenInclude(oi => oi.Product) // Optional if we want product details
                .FirstOrDefaultAsync(o => o.Id == id);
        }

        public async Task<IEnumerable<Order>> GetUserOrdersAsync(string userId)
        {
            return await _context.Orders
                .Where(o => o.UserId == userId)
                .Include(o => o.OrderItems)
                .ThenInclude(oi => oi.Product)
                .OrderByDescending(o => o.OrderDate)
                .ToListAsync();
        }

        public async Task MarkOrderAsSeenAsync(int orderId, DateTime estimatedDeliveryTime)
        {
            var order = await _context.Orders.FindAsync(orderId);
            if (order != null)
            {
                order.IsSeenByAdmin = true;
                order.SeenAt = DateTime.Now;
                order.EstimatedDeliveryTime = estimatedDeliveryTime;
                order.Status = OrderStatus.Seen;
                await _context.SaveChangesAsync();
            }
        }

        public async Task UpdateOrderAsync(Order order)
        {
            _context.Orders.Update(order);
            await _context.SaveChangesAsync();
        }
    }
}
