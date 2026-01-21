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

        public async Task<Order> CreateOrderAsync(string cartIdentifier, string? userId, string address, string phoneNumber, string? couponCode = null)
        {
            var cartItems = await _context.CartItems
                .Where(c => c.UserId == cartIdentifier)
                .Include(c => c.Product)
                .Include(c => c.ProductSize) // Include Size
                .ToListAsync();

            if (!cartItems.Any())
            {
                throw new InvalidOperationException("Cart is empty");
            }

            // Calculate Total Amount based on ProductSize Price
            decimal totalAmount = 0;
            foreach (var item in cartItems)
            {
                decimal price = item.ProductSize != null ? item.ProductSize.Price : 0; // Fallback to 0 or maybe throw error if Size mandatory
                totalAmount += price * item.Quantity;
            }

            // Apply Coupon
            decimal discount = 0;
            int? couponId = null;

            if (!string.IsNullOrEmpty(couponCode))
            {
                var coupon = await _context.Coupons
                    .FirstOrDefaultAsync(c => c.Code == couponCode && c.IsActive && c.EndDate > DateTime.UtcNow && c.StartDate <= DateTime.UtcNow);

                if (coupon != null)
                {
                    // Basic validation already done in query, detailed validation (product specific) could be here
                    // If global
                    if (coupon.IsGlobal)
                    {
                        if (coupon.Type == DiscountType.Percentage)
                        {
                            discount = totalAmount * (coupon.Value / 100);
                        }
                        else
                        {
                            discount = coupon.Value;
                        }
                    }
                    else if (coupon.ProductId.HasValue)
                    {
                        // Product specific discount
                        // Check if cart contains product
                        var eligibleItems = cartItems.Where(i => i.ProductId == coupon.ProductId.Value);
                        if (eligibleItems.Any())
                        {
                            // Calculate discountable amount
                            var eligibleAmount = eligibleItems.Sum(i => (i.ProductSize?.Price ?? 0) * i.Quantity);
                             if (coupon.Type == DiscountType.Percentage)
                            {
                                discount = eligibleAmount * (coupon.Value / 100);
                            }
                            else
                            {
                                discount = coupon.Value; // Fixed amount off the product(s)? Or total? Usually total discount if product is present. 
                                // Let's assume fixed amount off the relevant subtotal, capped at subtotal?
                                // For simplicity: Fixed amount if product exists.
                                if (discount > eligibleAmount) discount = eligibleAmount; // Cap at item value
                            }
                        }
                    }
                    couponId = coupon.Id;
                }
            }
            
            // Cap total discount at total amount
            if (discount > totalAmount) discount = totalAmount;

            var finalAmount = totalAmount - discount;


            var order = new Order
            {
                UserId = userId,
                RequiredAddress = address,
                RequiredPhoneNumber = phoneNumber,
                Status = OrderStatus.Pending,
                TotalAmount = finalAmount,
                DiscountAmount = discount,
                CouponId = couponId,
                IsSeenByAdmin = false
            };

            _context.Orders.Add(order);
            await _context.SaveChangesAsync(); // generate Order Id

            foreach (var item in cartItems)
            {
                var price = item.ProductSize?.Price ?? 0;
                var orderItem = new OrderItem
                {
                    OrderId = order.Id,
                    ProductId = item.ProductId,
                    ProductName = item.Product.Name,
                    SizeName = item.ProductSize?.SizeName,
                    Price = price, // Snapshot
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
            var product = await _context.Products
                .Include(p => p.Sizes)
                .FirstOrDefaultAsync(p => p.Id == productId);

            if (product == null)
            {
                throw new InvalidOperationException("Product not found");
            }
            
            // For "Buy Now" without size selection, we default to first size or 0 if none?
            // "Buy Now" usually comes from a page where size is selected.
            // If the user clicks Buy Now, we should ideally pass sizeId.
            // I'll update signature implies simple buy now.
            // I'll pick the first size if available.
            
            var size = product.Sizes.FirstOrDefault();
            decimal price = size?.Price ?? 0;

            var order = new Order
            {
                UserId = userId,
                RequiredAddress = address,
                RequiredPhoneNumber = phoneNumber,
                Status = OrderStatus.Pending,
                TotalAmount = price * quantity,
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
                SizeName = size?.SizeName,
                Price = price,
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
