using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;

using EaglesTeam.Services.Interfaces;
using EaglesTeam.Services.DTOs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace EaglesTeam.Services.Implementations
{
    public class OrderService : IOrderService
    {
        private readonly IApplicationDbContext _context;
        private readonly IEmailService _emailService;
        private readonly SmtpSettings _smtpSettings;
        private readonly Microsoft.AspNetCore.Hosting.IWebHostEnvironment _env;
        private readonly ITelegramService _telegramService;

        public OrderService(IApplicationDbContext context, IEmailService emailService, IOptions<SmtpSettings> smtpSettings, Microsoft.AspNetCore.Hosting.IWebHostEnvironment env, ITelegramService telegramService)
        {
            _context = context;
            _emailService = emailService;
            _smtpSettings = smtpSettings.Value;
            _env = env;
            _telegramService = telegramService;
        }

        public async Task<Order> CreateOrderAsync(string cartIdentifier, string? userId, string address, string phoneNumber, string? couponCode = null, Dictionary<int, int>? itemWoodColors = null)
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

            // Calculate Total Amount based on ProductSize Price or BasePrice + Shipping
            decimal totalAmount = 0;
            foreach (var item in cartItems)
            {
                decimal price = item.ProductSize != null ? item.ProductSize.Price : item.Product.BasePrice ?? 0;
                // Apply product-level discount if active
                var discPct = item.Product.DiscountPercentage;
                var discExpiry = item.Product.DiscountExpiryDate;
                if (discPct.HasValue && discPct > 0 && discExpiry.HasValue && discExpiry > DateTime.UtcNow)
                {
                    price = price * (1m - discPct.Value / 100m);
                }
                decimal shipping = item.Product.ShippingPrice;
                totalAmount += (price + shipping) * item.Quantity;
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
                            // Calculate discountable amount (includes shipping)
                            var eligibleAmount = eligibleItems.Sum(i => ((i.ProductSize?.Price ?? 0) + i.Product.ShippingPrice) * i.Quantity);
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

            // Pre-load wood colors if needed
            Dictionary<int, WoodColor> woodColorCache = new();
            if (itemWoodColors != null && itemWoodColors.Any())
            {
                var woodColorIds = itemWoodColors.Values.Distinct().ToList();
                var woodColors = await _context.WoodColors
                    .Where(wc => woodColorIds.Contains(wc.Id))
                    .ToListAsync();
                woodColorCache = woodColors.ToDictionary(wc => wc.Id);
            }

            foreach (var item in cartItems)
            {
                var price = item.ProductSize?.Price ?? item.Product.BasePrice ?? 0;
                // Apply product-level discount if active
                var itemDiscPct = item.Product.DiscountPercentage;
                var itemDiscExpiry = item.Product.DiscountExpiryDate;
                if (itemDiscPct.HasValue && itemDiscPct > 0 && itemDiscExpiry.HasValue && itemDiscExpiry > DateTime.UtcNow)
                {
                    price = price * (1m - itemDiscPct.Value / 100m);
                }
                var orderItem = new OrderItem
                {
                    OrderId = order.Id,
                    ProductId = item.ProductId,
                    ProductName = item.Product.Name,
                    SizeName = item.ProductSize?.SizeName,
                    Price = price, // Snapshot
                    ShippingPrice = item.Product.ShippingPrice, // Snapshot
                    Quantity = item.Quantity
                };

                // Set wood color per item
                if (itemWoodColors != null && itemWoodColors.TryGetValue(item.Id, out var wcId) && woodColorCache.TryGetValue(wcId, out var wc))
                {
                    orderItem.WoodColorId = wc.Id;
                    orderItem.WoodColorName = wc.Name;
                }

                _context.OrderItems.Add(orderItem);
            }

            await _context.SaveChangesAsync();

            // Notify Admin via Email
            // Notify Admin via Email
            if (!string.IsNullOrEmpty(_smtpSettings.AdminEmail))
            {
                var subject = $"New Order Placed: #{order.Id}";
                
                var itemsRows = "";
                foreach(var item in cartItems)
                {
                    itemsRows += $"<tr><td>{item.Product.Name} {(item.ProductSize != null ? $"({item.ProductSize.SizeName})" : "")}</td><td>{item.Quantity}</td><td>{(item.ProductSize?.Price ?? 0):C}</td></tr>";
                }

                var templatePath = System.IO.Path.Combine(_env.WebRootPath, "templates", "OrderNotification.html");
                var body = "";
                
                if (System.IO.File.Exists(templatePath))
                {
                    body = await System.IO.File.ReadAllTextAsync(templatePath);
                    body = body.Replace("{{OrderId}}", order.Id.ToString())
                               .Replace("{{CustomerName}}", $"{order.FirstName} {order.LastName}")
                               .Replace("{{PhoneNumber}}", order.RequiredPhoneNumber)
                               .Replace("{{Address}}", order.RequiredAddress)
                               .Replace("{{OrderDate}}", order.OrderDate.ToString("g"))
                               .Replace("{{OrderItems}}", itemsRows)
                               .Replace("{{TotalAmount}}", order.TotalAmount.ToString("C"))
                               .Replace("{{AdminLink}}", $"https://eaglesteam.com/Admin/OrderDetails/{order.Id}");
                }
                else
                {
                    // Fallback if template missing
                    body = $"New Order #{order.Id}. Total: {order.TotalAmount:C}";
                }
                
                await _emailService.SendAsync(_smtpSettings.AdminEmail, subject, body);
            }

            // Notify Admin via Telegram
            try
            {
                var telegramMessage = $"<b>New Order #{order.Id}</b>\n\n"
                    + $"<b>Customer:</b> {order.FirstName} {order.LastName}\n"
                    + $"<b>Phone:</b> {order.RequiredPhoneNumber}\n"
                    + $"<b>Address:</b> {order.RequiredAddress}\n"
                    + $"<b>Date:</b> {order.OrderDate:g}\n\n"
                    + $"<b>Items:</b>\n";

                foreach (var item in cartItems)
                {
                    var sizeName = item.ProductSize != null ? $" ({item.ProductSize.SizeName})" : "";
                    var price = item.ProductSize?.Price ?? 0;
                    telegramMessage += $"  - {item.Product.Name}{sizeName} x{item.Quantity} = {price * item.Quantity:C}\n";
                }

                if (discount > 0)
                    telegramMessage += $"\n<b>Discount:</b> -{discount:C}";

                telegramMessage += $"\n<b>Total:</b> {order.TotalAmount:C}";

                await _telegramService.SendMessageAsync(telegramMessage);
            }
            catch { }

            return order;
        }

        public async Task<Order> CreateOrderFromProductAsync(string? userId, int productId, int quantity, string address, string phoneNumber, int? woodColorId = null)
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
            var discPct = product.DiscountPercentage;
            var discExpiry = product.DiscountExpiryDate;
            if (discPct.HasValue && discPct > 0 && discExpiry.HasValue && discExpiry > DateTime.UtcNow)
            {
                price = price * (1m - discPct.Value / 100m);
            }
            decimal shipping = product.ShippingPrice;

            var order = new Order
            {
                UserId = userId,
                RequiredAddress = address,
                RequiredPhoneNumber = phoneNumber,
                Status = OrderStatus.Pending,
                TotalAmount = (price + shipping) * quantity,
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
                ShippingPrice = shipping,
                Quantity = quantity
            };

            // Set wood color for BuyNow item
            if (woodColorId.HasValue)
            {
                var woodColor = await _context.WoodColors.FindAsync(woodColorId.Value);
                if (woodColor != null)
                {
                    orderItem.WoodColorId = woodColor.Id;
                    orderItem.WoodColorName = woodColor.Name;
                }
            }

            _context.OrderItems.Add(orderItem);

            await _context.SaveChangesAsync();

            // Notify Admin via Email
            // Notify Admin via Email
            if (!string.IsNullOrEmpty(_smtpSettings.AdminEmail))
            {
                var subject = $"New Order Placed: #{order.Id} (Buy Now)";

                var itemsRows = $"<tr><td>{product.Name} {(size != null ? $"({size.SizeName})" : "")}</td><td>{quantity}</td><td>{price:C}</td></tr>";

                var templatePath = System.IO.Path.Combine(_env.WebRootPath, "templates", "OrderNotification.html");
                var body = "";

                if (System.IO.File.Exists(templatePath))
                {
                    body = await System.IO.File.ReadAllTextAsync(templatePath);
                    body = body.Replace("{{OrderId}}", order.Id.ToString())
                               .Replace("{{CustomerName}}", $"{order.FirstName} {order.LastName}")
                               .Replace("{{PhoneNumber}}", order.RequiredPhoneNumber)
                               .Replace("{{Address}}", order.RequiredAddress)
                               .Replace("{{OrderDate}}", order.OrderDate.ToString("g"))
                               .Replace("{{OrderItems}}", itemsRows)
                               .Replace("{{TotalAmount}}", order.TotalAmount.ToString("C"))
                               .Replace("{{AdminLink}}", $"https://eaglesteam.com/Admin/OrderDetails/{order.Id}");
                }
                else
                {
                     body = $"New Order #{order.Id}. Total: {order.TotalAmount:C}";
                }

                await _emailService.SendAsync(_smtpSettings.AdminEmail, subject, body);
            }

            // Notify Admin via Telegram
            try
            {
                var sizeName = size != null ? $" ({size.SizeName})" : "";
                var telegramMessage = $"<b>New Order #{order.Id} (Buy Now)</b>\n\n"
                    + $"<b>Phone:</b> {order.RequiredPhoneNumber}\n"
                    + $"<b>Address:</b> {order.RequiredAddress}\n"
                    + $"<b>Date:</b> {order.OrderDate:g}\n\n"
                    + $"<b>Items:</b>\n"
                    + $"  - {product.Name}{sizeName} x{quantity} = {price * quantity:C}\n\n"
                    + $"<b>Total:</b> {order.TotalAmount:C}";

                await _telegramService.SendMessageAsync(telegramMessage);
            }
            catch { }

            return order;
        }

        public async Task<IEnumerable<Order>> GetAllOrdersAsync()
        {
            return await _context.Orders
                .Include(o => o.User)
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.Product)
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.WoodColor)
                .OrderByDescending(o => o.OrderDate)
                .ToListAsync();
        }

        public async Task<Order?> GetOrderByIdAsync(int id)
        {
            return await _context.Orders
                .Include(o => o.User)
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.Product)
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.WoodColor)
                .FirstOrDefaultAsync(o => o.Id == id);
        }

        public async Task<IEnumerable<Order>> GetUserOrdersAsync(string userId)
        {
            return await _context.Orders
                .Where(o => o.UserId == userId)
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.Product)
                .Include(o => o.OrderItems)
                    .ThenInclude(oi => oi.WoodColor)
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

        public async Task ConfirmOrderAsync(int orderId)
        {
            var order = await _context.Orders.FindAsync(orderId);
            if (order != null)
            {
                order.Status = OrderStatus.Delivered;
                await _context.SaveChangesAsync();
            }
        }

        public async Task DeleteOrderAsync(int orderId)
        {
            var order = await _context.Orders
                .Include(o => o.OrderItems)
                .FirstOrDefaultAsync(o => o.Id == orderId);

            if (order != null)
            {
                _context.OrderItems.RemoveRange(order.OrderItems);
                _context.Orders.Remove(order);
                await _context.SaveChangesAsync();
            }
        }
    }
}
