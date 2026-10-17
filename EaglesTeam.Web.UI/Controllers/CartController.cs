using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using EaglesTeam.Web.UI.Hubs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;

namespace EaglesTeam.Web.UI.Controllers
{
    // [Authorize] removed to allow guest access
    public class CartController : Controller
    {
        private readonly ICartService _cartService;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IOrderService _orderService;
        private readonly IProductService _productService;
        private readonly ICouponService _couponService;
        private readonly IHubContext<OrderHub> _hubContext;
        private readonly IWoodColorService _woodColorService;
        private readonly IShippingService _shippingService;

        public CartController(ICartService cartService, UserManager<ApplicationUser> userManager, IOrderService orderService, IProductService productService, ICouponService couponService, IHubContext<OrderHub> hubContext, IWoodColorService woodColorService, IShippingService shippingService)
        {
            _shippingService = shippingService;
            _cartService = cartService;
            _userManager = userManager;
            _orderService = orderService;
            _productService = productService;
            _couponService = couponService;
            _hubContext = hubContext;
            _woodColorService = woodColorService;
        }

        private async Task LoadShippingRatesAsync() => ViewBag.ShippingRates = await _shippingService.GetRatesAsync();

        private string? GetAuthenticatedUserId() => _userManager.GetUserId(User);

        private string GetCartIdentifier()
        {
            if (User.Identity.IsAuthenticated)
            {
                return _userManager.GetUserId(User);
            }

            if (Request.Cookies.TryGetValue("GuestId", out string guestId))
            {
                return guestId;
            }

            guestId = Guid.NewGuid().ToString();
            var cookieOptions = new CookieOptions
            {
                Expires = DateTime.Now.AddDays(30),
                HttpOnly = true,
                IsEssential = true
            };
            Response.Cookies.Append("GuestId", guestId, cookieOptions);
            return guestId;
        }

        public async Task<IActionResult> Index()
        {
            var items = await _cartService.GetCartItemsAsync(GetCartIdentifier());
            return View(items);
        }

        [HttpPost]
        public async Task<IActionResult> AddToCart(int productId, int quantity = 1, int? productSizeId = null, int? woodColorId = null, string? returnUrl = null)
        {
            // Note: View needs to pass productSizeId and woodColorId if available
            await _cartService.AddToCartAsync(GetCartIdentifier(), productId, quantity, productSizeId, woodColorId);
            
            if (!string.IsNullOrEmpty(returnUrl))
            {
                return Redirect(returnUrl);
            }
            return RedirectToAction(nameof(Index));
        }

        [HttpPost]
        public async Task<IActionResult> Remove(int id)
        {
            await _cartService.RemoveFromCartAsync(id);
            return RedirectToAction(nameof(Index));
        }

        [HttpGet]
        public async Task<IActionResult> GetCartPartial()
        {
            var items = await _cartService.GetCartItemsAsync(GetCartIdentifier());
            return PartialView("_CartSidebar", items);
        }

        [HttpPost]
        public async Task<IActionResult> AddToCartJson(int productId, int quantity = 1, int? productSizeId = null, int? woodColorId = null)
        {
            try
            {
                await _cartService.AddToCartAsync(GetCartIdentifier(), productId, quantity, productSizeId, woodColorId);
                return Json(new { success = true });
            }
            catch (Exception ex)
            {
                return Json(new { success = false, message = ex.Message });
            }
        }
        
        [HttpPost]
        public async Task<IActionResult> RemoveJson(int id)
        {
            await _cartService.RemoveFromCartAsync(id);
            return Json(new { success = true });
        }
        
        [HttpPost]
        public async Task<IActionResult> ApplyCoupon(string code)
        {
            if (string.IsNullOrWhiteSpace(code))
            {
                return Json(new { success = false, message = "Please enter a coupon code." });
            }

            var isValid = await _couponService.ValidateCouponAsync(code);
            if (isValid)
            {
                Response.Cookies.Append("AppliedCoupon", code, new CookieOptions { Expires = DateTime.Now.AddHours(1), HttpOnly = true });
                return Json(new { success = true, message = "Coupon applied successfully! Please refresh to see updated total." });
            }
            else
            {
                return Json(new { success = false, message = "Invalid or expired coupon code." });
            }
        }

        [HttpPost]
        public IActionResult RemoveCoupon()
        {
            Response.Cookies.Delete("AppliedCoupon");
            TempData["CouponSuccess"] = "Coupon removed.";
            return RedirectToAction(nameof(Checkout));
        }

        [HttpGet]
        public async Task<IActionResult> Checkout()
        {
            var items = await _cartService.GetCartItemsAsync(GetCartIdentifier());
            if (!items.Any()) return RedirectToAction(nameof(Index));
            
            // Check for coupon
            if (Request.Cookies.TryGetValue("AppliedCoupon", out string couponCode))
            {
                var coupon = await _couponService.GetCouponByCodeAsync(couponCode);
                if (coupon != null && await _couponService.ValidateCouponAsync(couponCode))
                {
                    ViewBag.CouponCode = couponCode;
                    ViewBag.CouponId = coupon.Id;
                    
                     // Calculate discount for display
                    decimal totalAmount = items.Sum(i =>
                    {
                        decimal p = i.ProductSize?.Price ?? i.Product.BasePrice ?? 0;
                        var dp = i.Product.DiscountPercentage;
                        var de = i.Product.DiscountExpiryDate;
                        if (dp.HasValue && dp > 0 && de.HasValue && de > DateTime.UtcNow)
                            p = p * (1m - dp.Value / 100m);
                        return p * i.Quantity;
                    });
                    decimal discount = 0;
                    
                    if (coupon.IsGlobal)
                    {
                        discount = coupon.Type == Core.Entities.DiscountType.Percentage ? totalAmount * (coupon.Value / 100) : coupon.Value;
                    }
                    else if (coupon.ProductId.HasValue)
                    {
                        var eligible = items.Where(i => i.ProductId == coupon.ProductId.Value);
                        if (eligible.Any())
                        {
                             var eligibleAmount = eligible.Sum(i =>
                             {
                                 decimal p = i.ProductSize?.Price ?? i.Product.BasePrice ?? 0;
                                 var dp = i.Product.DiscountPercentage;
                                 var de = i.Product.DiscountExpiryDate;
                                 if (dp.HasValue && dp > 0 && de.HasValue && de > DateTime.UtcNow)
                                     p = p * (1m - dp.Value / 100m);
                                 return p * i.Quantity;
                             });
                             discount = coupon.Type == Core.Entities.DiscountType.Percentage ? eligibleAmount * (coupon.Value / 100) : coupon.Value;
                             if (discount > eligibleAmount) discount = eligibleAmount;
                        }
                    }
                    if (discount > totalAmount) discount = totalAmount;
                    ViewBag.DiscountAmount = discount;
                }
                else
                {
                    // Invalid, remove cookie
                    Response.Cookies.Delete("AppliedCoupon");
                }
            }

            ViewBag.WoodColors = await _woodColorService.GetAllWoodColorsAsync();

            await LoadShippingRatesAsync();

            return View(items);
        }

        [HttpPost]
        public async Task<IActionResult> Checkout(
            string address,
            string phoneNumber,
            string? FirstName,
            string? LastName,
            string? CompanyName,
            string? Country,
            string? AddressLine2,
            string? State,
            string? PostZip,
            string? Email,
            string? OrderNotes,
            Dictionary<int, int>? ItemWoodColors)
        {
            if(string.IsNullOrWhiteSpace(address) || string.IsNullOrWhiteSpace(phoneNumber))
            {
                ModelState.AddModelError("", "Address and Phone Number are required.");
                ViewBag.WoodColors = await _woodColorService.GetAllWoodColorsAsync();
                await LoadShippingRatesAsync();
                return View(await _cartService.GetCartItemsAsync(GetCartIdentifier()));
            }

            try
            {
                var userId = GetAuthenticatedUserId();

                string? couponCode = null;
                if (Request.Cookies.TryGetValue("AppliedCoupon", out string code))
                {
                    couponCode = code;
                }

                var order = await _orderService.CreateOrderAsync(
                    GetCartIdentifier(),
                    userId,
                    address,
                    phoneNumber,
                    couponCode,
                    ItemWoodColors,
                    FirstName,
                    LastName,
                    Email,
                    OrderNotes,
                    CompanyName,
                    Country,
                    AddressLine2,
                    State,
                    PostZip);

                // Notify Hub
                await _hubContext.Clients.All.SendAsync("ReceiveNewOrder", order.Id);

                // Clear Coupon Cookie
                Response.Cookies.Delete("AppliedCoupon");

                return RedirectToAction("OrderConfirmation", new { id = order.Id });
            }
            catch (Exception ex)
            {
                ModelState.AddModelError("", ex.Message);
                ViewBag.WoodColors = await _woodColorService.GetAllWoodColorsAsync();
                await LoadShippingRatesAsync();
                return View(await _cartService.GetCartItemsAsync(GetCartIdentifier()));
            }
        }
        [AllowAnonymous]
        [HttpGet]
        public async Task<IActionResult> BuyNow(int productId, int? sizeId = null)
        {
            var product = await _productService.GetProductByIdAsync(productId);
            if (product == null) return NotFound();
            ViewBag.WoodColors = await _woodColorService.GetAllWoodColorsAsync();
            await LoadShippingRatesAsync();
            ViewBag.SizeId = sizeId;
            return View(product);
        }

        [AllowAnonymous]
        [HttpPost]
        public async Task<IActionResult> PreviewBuyNowCoupon(int productId, int? sizeId, string? code)
        {
            if (string.IsNullOrWhiteSpace(code))
                return Json(new { success = false, message = "من فضلك أدخل كود الخصم." });

            var (valid, discount) = await _orderService.PreviewProductCouponAsync(productId, sizeId, code.Trim());
            return valid
                ? Json(new { success = true, discount, message = "تم تطبيق الكوبون بنجاح." })
                : Json(new { success = false, message = "كود الخصم غير صالح أو لا ينطبق على هذا المنتج." });
        }

        [AllowAnonymous]
        [HttpPost]
        public async Task<IActionResult> BuyNow(
            int productId,
            string address,
            string phoneNumber,
            int? WoodColorId,
            string? FirstName,
            string? LastName,
            string? Email,
            string? OrderNotes,
            string? CompanyName,
            string? Country,
            string? AddressLine2,
            string? State,
            string? PostZip,
            int? sizeId = null,
            string? couponCode = null)
        {
            if (string.IsNullOrWhiteSpace(address) || string.IsNullOrWhiteSpace(phoneNumber))
            {
                ModelState.AddModelError("", "Address and Phone Number are required.");
                var product = await _productService.GetProductByIdAsync(productId);
                ViewBag.WoodColors = await _woodColorService.GetAllWoodColorsAsync();
                await LoadShippingRatesAsync();
                ViewBag.SizeId = sizeId;
                return View(product);
            }

            try
            {
                var userId = GetAuthenticatedUserId();
                var order = await _orderService.CreateOrderFromProductAsync(
                    userId,
                    productId,
                    1,
                    address,
                    phoneNumber,
                    WoodColorId,
                    FirstName,
                    LastName,
                    Email,
                    OrderNotes,
                    CompanyName,
                    Country,
                    AddressLine2,
                    State,
                    PostZip,
                    sizeId,
                    couponCode);

                // Notify Hub
                await _hubContext.Clients.All.SendAsync("ReceiveNewOrder", order.Id);

                return RedirectToAction("OrderConfirmation", new { id = order.Id });
            }
            catch (Exception ex)
            {
                ModelState.AddModelError("", ex.Message);
                var product = await _productService.GetProductByIdAsync(productId);
                ViewBag.WoodColors = await _woodColorService.GetAllWoodColorsAsync();
                await LoadShippingRatesAsync();
                ViewBag.SizeId = sizeId;
                return View(product);
            }
        }

        [AllowAnonymous]
        public async Task<IActionResult> OrderConfirmation(int id)
        {
            var order = await _orderService.GetOrderByIdAsync(id);
            if (order == null) return NotFound();
            
            // Security check: if order belongs to a user, don't show it here (or require login)
            if (order.UserId != null && order.UserId != GetAuthenticatedUserId())
            {
                 return RedirectToAction("Login", "Account");
            }

            return View(order);
        }
    }
}
