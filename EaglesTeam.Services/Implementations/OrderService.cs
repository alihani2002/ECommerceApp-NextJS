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

        // Telegram requires a public, absolute image URL.
        private string ToAbsoluteUrl(string? url, string baseUrl = "https://agha-eg.tryasp.net")
        {
            if (string.IsNullOrWhiteSpace(url)) return "";
            if (url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) || url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                return url;
            }
            if (!url.StartsWith("/"))
            {
                url = "/" + url;
            }
            return baseUrl.TrimEnd('/') + url;
        }

        // Shipping is priced per governorate (Admin -> Site Settings). Charged once per order.
        private async Task<decimal> GetShippingForStateAsync(string? state)
        {
            if (string.IsNullOrWhiteSpace(state)) return 0;
            var name = state.Trim();
            return await _context.ShippingRates
                .Where(r => r.Governorate == name)
                .Select(r => r.Price)
                .FirstOrDefaultAsync();
        }

        public async Task<Order> CreateOrderAsync(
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
            string? postZip = null)
        {
            var cartItems = await _context.CartItems
                .Where(c => c.UserId == cartIdentifier)
                .Include(c => c.Product)
                    .ThenInclude(p => p.Images)
                .Include(c => c.ProductSize)
                .Include(c => c.WoodColor)
                .ToListAsync();

            if (!cartItems.Any())
            {
                throw new InvalidOperationException("Cart is empty");
            }

            // Any product flagged as free shipping makes the whole order ship free.
            var orderShipping = cartItems.Any(c => c.Product.HasFreeShipping) ? 0 : await GetShippingForStateAsync(state);
            decimal totalAmount = 0;
            foreach (var item in cartItems)
            {
                decimal price = item.Product.BasePrice ?? 0;
                var discPct = item.Product.DiscountPercentage;
                var discExpiry = item.Product.DiscountExpiryDate;
                if (discPct.HasValue && discPct > 0 && (!discExpiry.HasValue || discExpiry > DateTime.UtcNow))
                {
                    price = price * (1m - discPct.Value / 100m);
                }
                totalAmount += price * item.Quantity;
            }

            // Apply Coupon (discount applies to products only, not shipping)
            decimal discount = 0;
            int? couponId = null;

            if (!string.IsNullOrEmpty(couponCode))
            {
                var coupon = await _context.Coupons
                    .FirstOrDefaultAsync(c => c.Code == couponCode && c.IsActive && c.EndDate > DateTime.UtcNow && c.StartDate <= DateTime.UtcNow);

                if (coupon != null)
                {
                    if (coupon.IsGlobal)
                    {
                        discount = coupon.Type == DiscountType.Percentage ? totalAmount * (coupon.Value / 100) : coupon.Value;
                    }
                    else if (coupon.ProductId.HasValue)
                    {
                        var eligibleItems = cartItems.Where(i => i.ProductId == coupon.ProductId.Value);
                        if (eligibleItems.Any())
                        {
                            var eligibleAmount = eligibleItems.Sum(i =>
                            {
                                decimal p = i.Product.BasePrice ?? 0;
                                var dp = i.Product.DiscountPercentage;
                                var de = i.Product.DiscountExpiryDate;
                                if (dp.HasValue && dp > 0 && (!de.HasValue || de > DateTime.UtcNow))
                                    p = p * (1m - dp.Value / 100m);
                                return p * i.Quantity;
                            });
                            if (coupon.Type == DiscountType.Percentage)
                            {
                                discount = eligibleAmount * (coupon.Value / 100);
                            }
                            else
                            {
                                discount = coupon.Value;
                                if (discount > eligibleAmount) discount = eligibleAmount;
                            }
                        }
                    }
                    couponId = coupon.Id;
                }
            }

            if (discount > totalAmount) discount = totalAmount;
            var finalAmount = totalAmount - discount + orderShipping;

            var order = new Order
            {
                UserId = userId,
                RequiredAddress = address,
                RequiredPhoneNumber = phoneNumber,
                FirstName = firstName,
                LastName = lastName,
                Email = email,
                OrderNotes = orderNotes,
                CompanyName = companyName,
                Country = country,
                AddressLine2 = addressLine2,
                State = state,
                PostZip = postZip,
                Status = OrderStatus.Pending,
                TotalAmount = finalAmount,
                DiscountAmount = discount,
                CouponId = couponId,
                IsSeenByAdmin = false,
                OrderDate = DateTime.Now
            };

            _context.Orders.Add(order);
            await _context.SaveChangesAsync();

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

            var shippingAssigned = false;
            foreach (var item in cartItems)
            {
                var price = item.Product.BasePrice ?? 0;
                var itemDiscPct = item.Product.DiscountPercentage;
                var itemDiscExpiry = item.Product.DiscountExpiryDate;
                if (itemDiscPct.HasValue && itemDiscPct > 0 && (!itemDiscExpiry.HasValue || itemDiscExpiry > DateTime.UtcNow))
                {
                    price = price * (1m - itemDiscPct.Value / 100m);
                }
                var orderItem = new OrderItem
                {
                    OrderId = order.Id,
                    ProductId = item.ProductId,
                    ProductName = item.Product.Name,
                    SizeName = item.ProductSize?.SizeName,
                    Price = price,
                    ShippingPrice = shippingAssigned ? 0 : orderShipping,
                    Quantity = item.Quantity
                };
                shippingAssigned = true;

                // Set wood color per item
                if (itemWoodColors != null && itemWoodColors.TryGetValue(item.Id, out var wcId) && woodColorCache.TryGetValue(wcId, out var wc))
                {
                    orderItem.WoodColorId = wc.Id;
                    orderItem.WoodColorName = wc.Name;
                }
                else if (item.WoodColor != null)
                {
                    orderItem.WoodColorId = item.WoodColor.Id;
                    orderItem.WoodColorName = item.WoodColor.Name;
                }

                _context.OrderItems.Add(orderItem);
            }

            await _context.SaveChangesAsync();

            // Clear the cart
            _context.CartItems.RemoveRange(cartItems);
            await _context.SaveChangesAsync();

            // Customer display name
            var customerName = $"{order.FirstName} {order.LastName}".Trim();
            if (string.IsNullOrEmpty(customerName)) customerName = "Guest";

            // Notify Admin via Email
            if (!string.IsNullOrEmpty(_smtpSettings.AdminEmail))
            {
                var subject = $"New Order Placed: #{order.Id}";
                var itemsRows = "";
                foreach (var item in order.OrderItems)
                {
                    var woodInfo = !string.IsNullOrEmpty(item.WoodColorName) ? $" (Wood: {item.WoodColorName})" : "";
                    itemsRows += $"<tr><td>{item.ProductName} {(item.SizeName != null ? $"({item.SizeName})" : "")}{woodInfo}</td><td>{item.Quantity}</td><td>{item.Price:N0} L.E</td></tr>";
                }

                var templatePath = System.IO.Path.Combine(_env.WebRootPath, "templates", "OrderNotification.html");
                var body = "";

                if (System.IO.File.Exists(templatePath))
                {
                    body = await System.IO.File.ReadAllTextAsync(templatePath);
                    body = body.Replace("{{OrderId}}", order.Id.ToString())
                               .Replace("{{CustomerName}}", customerName)
                               .Replace("{{PhoneNumber}}", order.RequiredPhoneNumber)
                               .Replace("{{Address}}", order.RequiredAddress)
                               .Replace("{{OrderDate}}", order.OrderDate.ToString("g"))
                               .Replace("{{OrderItems}}", itemsRows)
                               .Replace("{{TotalAmount}}", $"{order.TotalAmount:N0} L.E")
                               .Replace("{{AdminLink}}", $"https://eaglesteam.com/Admin/OrderDetails/{order.Id}");
                }
                else
                {
                    body = $"New Order #{order.Id}. Total: {order.TotalAmount:N0} L.E";
                }

                await _emailService.SendAsync(_smtpSettings.AdminEmail, subject, body);
            }

            // Notify Admin via Telegram
            try
            {
                var addressParts = new List<string> { order.RequiredAddress };
                if (!string.IsNullOrEmpty(order.AddressLine2)) addressParts.Add(order.AddressLine2);
                if (!string.IsNullOrEmpty(order.State)) addressParts.Add($"State: {order.State}");
                if (!string.IsNullOrEmpty(order.PostZip)) addressParts.Add($"Zip: {order.PostZip}");
                if (!string.IsNullOrEmpty(order.Country)) addressParts.Add(order.Country);
                var fullAddress = string.Join(", ", addressParts);

                string? primaryPhotoUrl = null;
                var itemsText = "";

                foreach (var item in cartItems)
                {
                    var productImgUrl = ToAbsoluteUrl(item.Product.Images?.OrderBy(i => i.DisplayOrder).FirstOrDefault()?.ImageUrl);
                    var woodColorImgUrl = item.WoodColor != null ? ToAbsoluteUrl(item.WoodColor.DisplayImageUrl) : "";

                    if (string.IsNullOrEmpty(primaryPhotoUrl) && !string.IsNullOrEmpty(productImgUrl))
                    {
                        primaryPhotoUrl = productImgUrl;
                    }

                    var details = new List<string>();
                    if (item.ProductSize != null) details.Add($"Size: {item.ProductSize.SizeName}");
                    if (item.WoodColor != null) details.Add($"Wood: {item.WoodColor.Name}");
                    var detailsStr = details.Any() ? $" ({string.Join(", ", details)})" : "";

                    var itemPrice = item.Product.BasePrice ?? 0;
                    var itemDiscPct = item.Product.DiscountPercentage;
                    var itemDiscExpiry = item.Product.DiscountExpiryDate;
                    if (itemDiscPct.HasValue && itemDiscPct > 0 && (!itemDiscExpiry.HasValue || itemDiscExpiry > DateTime.UtcNow))
                    {
                        itemPrice = itemPrice * (1m - itemDiscPct.Value / 100m);
                    }

                    itemsText += $"  • <b>{item.Product.Name}</b>{detailsStr}\n";
                    if (!string.IsNullOrEmpty(productImgUrl))
                    {
                        itemsText += $"    🖼️ <a href=\"{productImgUrl}\">Product Image</a>\n";
                    }
                    if (item.WoodColor != null && !string.IsNullOrEmpty(woodColorImgUrl))
                    {
                        itemsText += $"    🎨 <a href=\"{woodColorImgUrl}\">Wood Color Image ({item.WoodColor.Name})</a>\n";
                    }
                    itemsText += $"    {item.Quantity} x {itemPrice:N0} L.E = {itemPrice * item.Quantity:N0} L.E\n\n";
                    if (!string.IsNullOrWhiteSpace(item.Product.Sku))
                    {
                        itemsText += $"    Master SKU: <code>{item.Product.Sku}</code>\n\n";
                    }
                }

                var telegramMessage = $"<b>🛍️ New Order #{order.Id}</b>\n\n"
                    + $"<b>👤 Customer:</b> {customerName}\n"
                    + $"<b>📞 Phone:</b> {order.RequiredPhoneNumber}\n"
                    + (string.IsNullOrEmpty(order.Email) ? "" : $"<b>✉️ Email:</b> {order.Email}\n")
                    + $"<b>📍 Address:</b> {fullAddress}\n"
                    + (string.IsNullOrEmpty(order.OrderNotes) ? "" : $"<b>📝 Notes:</b> {order.OrderNotes}\n")
                    + $"<b>📅 Date:</b> {order.OrderDate:yyyy-MM-dd HH:mm}\n\n"
                    + $"<b>📦 Items:</b>\n{itemsText}"
                    + (discount > 0 ? $"<b>🏷️ Discount:</b> -{discount:N0} L.E\n" : "")
                    + $"<b>💰 Total:</b> {order.TotalAmount:N0} L.E";

                if (!string.IsNullOrEmpty(primaryPhotoUrl))
                {
                    await _telegramService.SendOrderNotificationAsync(primaryPhotoUrl, telegramMessage, order.Id);
                }
                else
                {
                    await _telegramService.SendOrderNotificationAsync(null, telegramMessage, order.Id);
                }
            }
            catch { }

            return order;
        }

        // Coupon discount for a single-product order. Applies to the product amount only, never shipping.
        private async Task<(Coupon? Coupon, decimal Discount)> ComputeProductCouponAsync(string? code, int productId, decimal unitPrice, int quantity)
        {
            if (string.IsNullOrWhiteSpace(code)) return (null, 0);
            var now = DateTime.UtcNow;
            var coupon = await _context.Coupons
                .FirstOrDefaultAsync(c => c.Code == code && c.IsActive && c.EndDate > now && c.StartDate <= now);
            if (coupon == null) return (null, 0);
            if (!coupon.IsGlobal && coupon.ProductId != productId) return (null, 0);

            var amount = unitPrice * quantity;
            var discount = coupon.Type == DiscountType.Percentage ? amount * (coupon.Value / 100) : coupon.Value;
            return (coupon, Math.Min(Math.Max(discount, 0), amount));
        }

        public async Task<(bool Valid, decimal Discount)> PreviewProductCouponAsync(int productId, int? sizeId, string? couponCode)
        {
            var product = await _context.Products.Include(p => p.Sizes).FirstOrDefaultAsync(p => p.Id == productId);
            if (product == null) return (false, 0);
            decimal price = product.BasePrice ?? 0;
            if (product.DiscountPercentage.HasValue && product.DiscountPercentage > 0 && (!product.DiscountExpiryDate.HasValue || product.DiscountExpiryDate > DateTime.UtcNow))
                price = price * (1m - product.DiscountPercentage.Value / 100m);
            var (coupon, discount) = await ComputeProductCouponAsync(couponCode, productId, price, 1);
            return (coupon != null, discount);
        }

        public async Task<Order> CreateOrderFromProductAsync(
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
            string? couponCode = null)
        {
            var product = await _context.Products
                .Include(p => p.Sizes)
                .Include(p => p.Images)
                .FirstOrDefaultAsync(p => p.Id == productId);

            if (product == null)
            {
                throw new InvalidOperationException("Product not found");
            }

            var size = (sizeId.HasValue ? product.Sizes.FirstOrDefault(x => x.Id == sizeId.Value) : null) ?? product.Sizes.FirstOrDefault();
            decimal price = product.BasePrice ?? 0;
            var discPct = product.DiscountPercentage;
            var discExpiry = product.DiscountExpiryDate;
            if (discPct.HasValue && discPct > 0 && (!discExpiry.HasValue || discExpiry > DateTime.UtcNow))
            {
                price = price * (1m - discPct.Value / 100m);
            }
            decimal shipping = product.HasFreeShipping ? 0 : await GetShippingForStateAsync(state);
            var (appliedCoupon, couponDiscount) = await ComputeProductCouponAsync(couponCode, product.Id, price, quantity);

            var order = new Order
            {
                UserId = userId,
                RequiredAddress = address,
                RequiredPhoneNumber = phoneNumber,
                FirstName = firstName,
                LastName = lastName,
                Email = email,
                OrderNotes = orderNotes,
                CompanyName = companyName,
                Country = country,
                AddressLine2 = addressLine2,
                State = state,
                PostZip = postZip,
                Status = OrderStatus.Pending,
                TotalAmount = price * quantity - couponDiscount + shipping,
                DiscountAmount = couponDiscount,
                CouponId = appliedCoupon?.Id,
                IsSeenByAdmin = false,
                OrderDate = DateTime.Now
            };

            _context.Orders.Add(order);
            await _context.SaveChangesAsync();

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

            WoodColor? woodColorObj = null;
            if (woodColorId.HasValue)
            {
                woodColorObj = await _context.WoodColors.FindAsync(woodColorId.Value);
                if (woodColorObj != null)
                {
                    orderItem.WoodColorId = woodColorObj.Id;
                    orderItem.WoodColorName = woodColorObj.Name;
                }
            }

            _context.OrderItems.Add(orderItem);
            await _context.SaveChangesAsync();

            var customerName = $"{order.FirstName} {order.LastName}".Trim();
            if (string.IsNullOrEmpty(customerName)) customerName = "Guest";

            // Email Notification
            if (!string.IsNullOrEmpty(_smtpSettings.AdminEmail))
            {
                var subject = $"New Order Placed: #{order.Id} (Buy Now)";
                var woodColorInfo = !string.IsNullOrEmpty(orderItem.WoodColorName) ? $" (Wood: {orderItem.WoodColorName})" : "";
                var itemsRows = $"<tr><td>{product.Name} {(size != null ? $"({size.SizeName})" : "")}{woodColorInfo}</td><td>{quantity}</td><td>{price:N0} L.E</td></tr>";

                var templatePath = System.IO.Path.Combine(_env.WebRootPath, "templates", "OrderNotification.html");
                var body = "";

                if (System.IO.File.Exists(templatePath))
                {
                    body = await System.IO.File.ReadAllTextAsync(templatePath);
                    body = body.Replace("{{OrderId}}", order.Id.ToString())
                               .Replace("{{CustomerName}}", customerName)
                               .Replace("{{PhoneNumber}}", order.RequiredPhoneNumber)
                               .Replace("{{Address}}", order.RequiredAddress)
                               .Replace("{{OrderDate}}", order.OrderDate.ToString("g"))
                               .Replace("{{OrderItems}}", itemsRows)
                               .Replace("{{TotalAmount}}", $"{order.TotalAmount:N0} L.E")
                               .Replace("{{AdminLink}}", $"https://eaglesteam.com/Admin/OrderDetails/{order.Id}");
                }
                else
                {
                    body = $"New Order #{order.Id}. Total: {order.TotalAmount:N0} L.E";
                }

                await _emailService.SendAsync(_smtpSettings.AdminEmail, subject, body);
            }

            // Telegram Notification
            try
            {
                var addressParts = new List<string> { order.RequiredAddress };
                if (!string.IsNullOrEmpty(order.AddressLine2)) addressParts.Add(order.AddressLine2);
                if (!string.IsNullOrEmpty(order.State)) addressParts.Add($"State: {order.State}");
                if (!string.IsNullOrEmpty(order.PostZip)) addressParts.Add($"Zip: {order.PostZip}");
                if (!string.IsNullOrEmpty(order.Country)) addressParts.Add(order.Country);
                var fullAddress = string.Join(", ", addressParts);

                var productImgUrl = ToAbsoluteUrl(product.Images?.OrderBy(i => i.DisplayOrder).FirstOrDefault()?.ImageUrl);
                var woodColorImgUrl = woodColorObj != null ? ToAbsoluteUrl(woodColorObj.DisplayImageUrl) : "";

                var details = new List<string>();
                if (size != null) details.Add($"Size: {size.SizeName}");
                if (woodColorObj != null) details.Add($"Wood: {woodColorObj.Name}");
                var detailsStr = details.Any() ? $" ({string.Join(", ", details)})" : "";

                var itemsText = $"  • <b>{product.Name}</b>{detailsStr}\n";
                if (!string.IsNullOrEmpty(productImgUrl))
                {
                    itemsText += $"    🖼️ <a href=\"{productImgUrl}\">Product Image</a>\n";
                }
                if (woodColorObj != null && !string.IsNullOrEmpty(woodColorImgUrl))
                {
                    itemsText += $"    🎨 <a href=\"{woodColorImgUrl}\">Wood Color Image ({woodColorObj.Name})</a>\n";
                }
                itemsText += $"    {quantity} x {price:N0} L.E = {price * quantity:N0} L.E\n\n";
                if (!string.IsNullOrWhiteSpace(product.Sku))
                {
                    itemsText += $"    Master SKU: <code>{product.Sku}</code>\n\n";
                }

                var telegramMessage = $"<b>🛍️ New Order #{order.Id} (Buy Now)</b>\n\n"
                    + $"<b>👤 Customer:</b> {customerName}\n"
                    + $"<b>📞 Phone:</b> {order.RequiredPhoneNumber}\n"
                    + (string.IsNullOrEmpty(order.Email) ? "" : $"<b>✉️ Email:</b> {order.Email}\n")
                    + $"<b>📍 Address:</b> {fullAddress}\n"
                    + (string.IsNullOrEmpty(order.OrderNotes) ? "" : $"<b>📝 Notes:</b> {order.OrderNotes}\n")
                    + $"<b>📅 Date:</b> {order.OrderDate:yyyy-MM-dd HH:mm}\n\n"
                    + $"<b>📦 Items:</b>\n{itemsText}"
                    + $"<b>💰 Total:</b> {order.TotalAmount:N0} L.E";

                if (!string.IsNullOrEmpty(productImgUrl))
                {
                    await _telegramService.SendOrderNotificationAsync(productImgUrl, telegramMessage, order.Id);
                }
                else
                {
                    await _telegramService.SendOrderNotificationAsync(null, telegramMessage, order.Id);
                }
            }
            catch { }

            return order;
        }

        public async Task<IEnumerable<Order>> GetAllOrdersAsync()
        {
            return await _context.Orders
                .Where(o => !o.IsDeleted)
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
                .Where(o => !o.IsDeleted)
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
                .Where(o => o.UserId == userId && !o.IsDeleted)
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
            if (order != null && !order.IsDeleted)
            {
                order.Status = OrderStatus.Seen;
                order.IsSeenByAdmin = true;
                order.SeenAt ??= DateTime.Now;
                await _context.SaveChangesAsync();
            }
        }

        public async Task ShipOrderAsync(int orderId)
        {
            var order = await _context.Orders.FindAsync(orderId);
            if (order != null && !order.IsDeleted)
            {
                order.Status = OrderStatus.Shipped;
                order.IsSeenByAdmin = true;
                order.SeenAt ??= DateTime.Now;
                await _context.SaveChangesAsync();
            }
        }

        public async Task DeliverOrderAsync(int orderId)
        {
            var order = await _context.Orders.FindAsync(orderId);
            if (order != null && !order.IsDeleted)
            {
                order.Status = OrderStatus.Delivered;
                order.IsSeenByAdmin = true;
                await _context.SaveChangesAsync();
            }
        }

        public async Task<(bool Changed, OrderStatus Status)> DecideOrderActionFromTelegramAsync(int orderId, string action)
        {
            var order = await _context.Orders.FirstOrDefaultAsync(o => o.Id == orderId && !o.IsDeleted);
            if (order == null) return (false, OrderStatus.Cancelled);

            OrderStatus targetStatus;
            switch (action.ToLowerInvariant())
            {
                case "confirm":
                    targetStatus = OrderStatus.Seen;
                    break;
                case "ship":
                    targetStatus = OrderStatus.Shipped;
                    break;
                case "deliver":
                    targetStatus = OrderStatus.Delivered;
                    break;
                case "cancel":
                    targetStatus = OrderStatus.Cancelled;
                    break;
                default:
                    return (false, order.Status);
            }

            if (order.Status == targetStatus)
            {
                return (false, order.Status);
            }

            order.Status = targetStatus;
            order.IsSeenByAdmin = true;
            order.SeenAt ??= DateTime.Now;
            await _context.SaveChangesAsync();
            return (true, targetStatus);
        }

        public async Task<(bool Changed, OrderStatus Status)> DecideOrderFromTelegramAsync(int orderId, bool confirm)
        {
            return await DecideOrderActionFromTelegramAsync(orderId, confirm ? "confirm" : "cancel");
        }

        public async Task CancelOrderAsync(int orderId)
        {
            var order = await _context.Orders.FindAsync(orderId);
            if (order != null && !order.IsDeleted)
            {
                order.Status = OrderStatus.Cancelled;
                await _context.SaveChangesAsync();
            }
        }

        public async Task DeleteOrderAsync(int orderId)
        {
            var order = await _context.Orders.FindAsync(orderId);
            if (order != null)
            {
                order.IsDeleted = true;
                await _context.SaveChangesAsync();
            }
        }
    }
}
