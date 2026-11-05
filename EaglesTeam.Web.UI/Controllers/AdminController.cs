using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using EaglesTeam.Web.UI.Hubs;
using EaglesTeam.Web.UI.Models;
using System.Globalization;

namespace EaglesTeam.Web.UI.Controllers
{
    // [Authorize(Roles = "Admin")] // Uncomment when Admin role is seeded and assigned
    // For now just Authorize to let user test, or assume current user is Admin after seed
    [Authorize(Roles = "Admin")]
    public class AdminController : Controller
    {
        private readonly ICategoryService _categoryService;
        private readonly IProductService _productService;
        private readonly IOrderService _orderService;
        private readonly IImageStorageService _imageStorageService;
        private readonly ICouponService _couponService;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IHubContext<OrderHub> _hubContext;
        private readonly IVisitorService _visitorService;
        private readonly ISiteSettingsService _siteSettingsService;

        public AdminController(
            ICategoryService categoryService, 
            IProductService productService, 
            IOrderService orderService, 
            IImageStorageService imageStorageService,
            ICouponService couponService,
            UserManager<ApplicationUser> userManager,
            IHubContext<OrderHub> hubContext,
            IVisitorService visitorService,
            ISiteSettingsService siteSettingsService)
        {
            _categoryService = categoryService;
            _productService = productService;
            _orderService = orderService;
            _imageStorageService = imageStorageService;
            _couponService = couponService;
            _userManager = userManager;
            _hubContext = hubContext;
            _visitorService = visitorService;
            _siteSettingsService = siteSettingsService;
        }

        // Traffic report: visitors per page, per product and the checkout funnel.
        // Defaults to today; pass from/to (yyyy-MM-dd) for a range.
        public async Task<IActionResult> Traffic([FromServices] IAnalyticsService analytics, DateTime? from, DateTime? to)
        {
            var end = (to ?? DateTime.Today).Date;
            var start = (from ?? end).Date;
            if (start > end) (start, end) = (end, start);
            if ((end - start).TotalDays > 366) start = end.AddDays(-366);

            return View(await analytics.GetReportAsync(start, end));
        }

        public async Task<IActionResult> Index()
        {
            var orders = await _orderService.GetAllOrdersAsync();
            var products = await _productService.GetAllProductsAsync();
            var categories = await _categoryService.GetAllCategoriesAsync();
            var users = _userManager.Users.Count(); 

            var totalVisitorsToday = await _visitorService.GetTodayVisitorCountAsync();
            var totalVisitorsAllTime = await _visitorService.GetTotalVisitorCountAsync();

            var model = new Models.DashboardViewModel
            {
                TotalOrders = orders.Count(),
                TotalProducts = products.Count(),
                TotalCategories = categories.Count(),
                TotalUsers = users,
                TotalVisitorsToday = totalVisitorsToday,
                TotalVisitorsAllTime = totalVisitorsAllTime,
                TotalSales = orders.Where(o => o.Status != OrderStatus.Cancelled).Sum(o => o.TotalAmount),
                RecentOrders = orders.OrderByDescending(o => o.OrderDate).Take(10),
                ActiveOrders = orders.Where(o => o.Status != OrderStatus.Delivered && o.Status != OrderStatus.Cancelled).OrderByDescending(o => o.OrderDate)
            };

            // Calculate Chart Data

            // 1. Daily (Last 30 Days)
            var last30Days = Enumerable.Range(0, 30).Select(i => DateTime.Today.AddDays(-i)).OrderBy(d => d).ToList();
            foreach (var date in last30Days)
            {
                var stats = orders.Where(o => o.OrderDate.Date == date).ToList();
                model.DailyOrders.Add(new Models.ChartData
                {
                    Label = date.ToString("MMM dd"),
                    Value = stats.Count,
                    Revenue = stats.Sum(o => o.TotalAmount)
                });
            }

            // 2. Weekly (Last 12 Weeks) - Simplified to last 12 weeks
            var currentWeek = System.Globalization.ISOWeek.GetWeekOfYear(DateTime.Now);
            for (int i = 11; i >= 0; i--)
            {
                var targetDate = DateTime.Now.AddDays(-i * 7);
                var weekStart = targetDate.AddDays(-(int)targetDate.DayOfWeek); 
                var weekEnd = weekStart.AddDays(6);
                
                var stats = orders.Where(o => o.OrderDate.Date >= weekStart.Date && o.OrderDate.Date <= weekEnd.Date).ToList();
                model.WeeklyOrders.Add(new Models.ChartData
                {
                    Label = $"W{System.Globalization.ISOWeek.GetWeekOfYear(targetDate)}",
                    Value = stats.Count,
                    Revenue = stats.Sum(o => o.TotalAmount)
                });
            }

            // 3. Monthly (Last 12 Months)
            var last12Months = Enumerable.Range(0, 12).Select(i => DateTime.Today.AddMonths(-i)).OrderBy(d => d).ToList();
            foreach (var date in last12Months)
            {
                var stats = orders.Where(o => o.OrderDate.Month == date.Month && o.OrderDate.Year == date.Year).ToList();
                model.MonthlyOrders.Add(new Models.ChartData
                {
                    Label = date.ToString("MMM yyyy"),
                    Value = stats.Count,
                    Revenue = stats.Sum(o => o.TotalAmount)
                });
            }

            // 4. Yearly (Last 5 Years)
            var last5Years = Enumerable.Range(0, 5).Select(i => DateTime.Today.AddYears(-i)).OrderBy(d => d).ToList();
            foreach (var date in last5Years)
            {
                var stats = orders.Where(o => o.OrderDate.Year == date.Year).ToList();
                model.YearlyOrders.Add(new Models.ChartData
                {
                    Label = date.ToString("yyyy"),
                    Value = stats.Count,
                    Revenue = stats.Sum(o => o.TotalAmount)
                });
            }

            return View(model);
        }

        public async Task<IActionResult> ProductAnalysis()
        {
            var orders = await _orderService.GetAllOrdersAsync();
            var products = await _productService.GetAllProductsAsync();

            // Flatten OrderItems from all orders
            var productStats = orders
                .SelectMany(o => o.OrderItems)
                .GroupBy(i => i.ProductId)
                .Select(g => new
                {
                    ProductId = g.Key,
                    TotalSold = g.Sum(i => i.Quantity),
                    TotalRevenue = g.Sum(i => i.Price * i.Quantity)
                })
                .ToList();

            // Join with Products to get names/categories and include products with 0 sales
            var analysis = products.Select(p => {
                var stats = productStats.FirstOrDefault(s => s.ProductId == p.Id);
                return new Models.ProductAnalysisViewModel
                {
                    ProductId = p.Id,
                    ProductName = p.Name,
                    CategoryName = p.Category?.Name ?? "Uncategorized",
                    TotalSold = stats?.TotalSold ?? 0,
                    TotalRevenue = stats?.TotalRevenue ?? 0,
                    ImageUrl = p.Images.FirstOrDefault()?.ImageUrl ?? ""
                };
            })
            .OrderByDescending(p => p.TotalSold)
            .ThenByDescending(p => p.TotalRevenue)
            .ToList();

            return View(analysis);
        }

        // --- Categories ---
        public async Task<IActionResult> ManageCategories()
        {
            var categories = await _categoryService.GetAllCategoriesForAdminAsync();
            return View(categories);
        }

        [HttpGet]
        public IActionResult CreateCategory() => View();

        [HttpPost]
        public async Task<IActionResult> CreateCategory(Category category, IFormFile? imageFile)
        {
            if (ModelState.IsValid)
            {
                if (imageFile != null)
                {
                    category.ImageUrl = await _imageStorageService.UploadImageAsync(imageFile, "categories");
                }
                
                await _categoryService.CreateCategoryAsync(category);
                return RedirectToAction(nameof(ManageCategories));
            }
            return View(category);
        }
        
        // --- Products ---
        public async Task<IActionResult> ManageProducts()
        {
            var products = await _productService.GetAllProductsAsync();
            return View(products);
        }

        /// <summary>Tools for sending product-specific traffic from Meta ads to the store.</summary>
        public async Task<IActionResult> MetaCommerce()
        {
            var products = await _productService.GetAllProductsAsync();
            return View(products.Where(p => p.IsActive).OrderBy(p => p.DisplayOrder).ThenBy(p => p.Name));
        }

        [HttpPost]
        public async Task<IActionResult> ManageProducts(bool bulkUpdatePrices)
        {
            if (bulkUpdatePrices)
            {
                int count = await _productService.BulkUpdatePricesForNoSizeProductsAsync();
                TempData["Success"] = $"Updated {count} products without sizes using their BasePrice.";
            }
            var products = await _productService.GetAllProductsAsync();
            return View(products);
        }

        private Dictionary<int, IFormFile> ExtractColorImagesFromForm()
        {
            var colorImages = new Dictionary<int, IFormFile>();
            if (Request.HasFormContentType && Request.Form.Files != null && Request.Form.Files.Count > 0)
            {
                foreach (var file in Request.Form.Files)
                {
                    if (file.Name.StartsWith("colorImage_") && file.Length > 0)
                    {
                        var idStr = file.Name.Substring("colorImage_".Length);
                        if (int.TryParse(idStr, out int colorId))
                        {
                            colorImages[colorId] = file;
                        }
                    }
                }
            }
            return colorImages;
        }

        private Dictionary<int, int> ExtractImageOrdersFromForm()
        {
            var imageOrders = new Dictionary<int, int>();
            if (Request.HasFormContentType)
            {
                foreach (var key in Request.Form.Keys)
                {
                    if (key.StartsWith("imageOrders[") && key.EndsWith("]"))
                    {
                        var idStr = key.Substring("imageOrders[".Length, key.Length - "imageOrders[".Length - 1);
                        if (int.TryParse(idStr, out int imageId) && int.TryParse(Request.Form[key], out int order))
                        {
                            imageOrders[imageId] = order;
                        }
                    }
                }
            }
            return imageOrders;
        }

        [HttpGet]
        public async Task<IActionResult> CreateProduct()
        {
            ViewBag.Categories = await _categoryService.GetAllCategoriesAsync();
            return View(new Product { IsActive = true, IsUnlimitedStock = false });
        }

        [HttpPost]
        public async Task<IActionResult> CreateProduct(Product product, IFormFileCollection? uploadedImages)
        {
            try
            {
                // A draft product may be created with no entered details. The database
                // still receives a safe display name for its required Name column.
                product.Name = string.IsNullOrWhiteSpace(product.Name) ? "Untitled product" : product.Name.Trim();
                product.TrackInventory = !product.IsUnlimitedStock;

                // Filter out empty size rows and trim
                if (product.Sizes != null)
                {
                    product.Sizes = product.Sizes
                        .Where(s => !string.IsNullOrWhiteSpace(s.SizeName))
                        .Select(s => { s.SizeName = s.SizeName!.Trim(); return s; })
                        .ToList();
                }
                
                ModelState.Clear();

                if (product.BasePrice is < 0)
                {
                    ModelState.AddModelError(nameof(product.BasePrice), "Price must be greater than or equal to 0.");
                }
                if (product.DiscountPercentage is < 0 or > 100)
                {
                    ModelState.AddModelError(nameof(product.DiscountPercentage), "Sale discount must be between 0 and 100.");
                }
                if (product.Stock < 0)
                {
                    ModelState.AddModelError(nameof(product.Stock), "Stock must be greater than or equal to 0.");
                }

                if (product.Sizes != null)
                {
                    for (int i = 0; i < product.Sizes.Count; i++)
                    {
                        var size = product.Sizes.ElementAt(i);
                        if (string.IsNullOrWhiteSpace(size.SizeName))
                        {
                            ModelState.AddModelError($"Sizes[{i}].SizeName", "Size name is required.");
                        }
                    }
                }
                
                if (ModelState.IsValid)
                {
                    var colorImages = ExtractColorImagesFromForm();
                    await _productService.CreateProductAsync(product, uploadedImages, colorImages);
                    TempData["Success"] = $"Product '{product.Name}' created successfully!";
                    return RedirectToAction(nameof(ManageProducts));
                }
            }
            catch (Exception ex)
            {
                ModelState.AddModelError(string.Empty, $"An error occurred while creating the product: {ex.Message}");
            }

            ViewBag.Categories = await _categoryService.GetAllCategoriesAsync();
            return View(product);
        }

        // --- Coupons ---
        public async Task<IActionResult> ManageCoupons()
        {
            // Automatically deactivate expired coupons
            await _couponService.DeactivateExpiredCouponsAsync();
            
            var coupons = await _couponService.GetAllCouponsAsync();
            return View(coupons);
        }

        [HttpGet]
        public async Task<IActionResult> CreateCoupon()
        {
            ViewBag.Products = await _productService.GetAllProductsAsync();
            return View();
        }

        [HttpPost]
        public async Task<IActionResult> CreateCoupon(Coupon coupon)
        {
            ModelState.Remove("Product");
            
            if (ModelState.IsValid)
            {
                // Ensure date valid
                if (coupon.EndDate < coupon.StartDate)
                {
                    ModelState.AddModelError("EndDate", "End date must be after start date.");
                }
                else
                {
                    await _couponService.CreateCouponAsync(coupon);
                    return RedirectToAction(nameof(ManageCoupons));
                }
            }
            ViewBag.Products = await _productService.GetAllProductsAsync();
            return View(coupon);
        }

        [HttpGet]
        public async Task<IActionResult> EditCoupon(int id)
        {
            var coupon = await _couponService.GetCouponByIdAsync(id);
            if (coupon == null) return NotFound();
            ViewBag.Products = await _productService.GetAllProductsAsync();
            return View(coupon);
        }

        [HttpPost]
        public async Task<IActionResult> EditCoupon(Coupon coupon)
        {
            ModelState.Remove("Product");
            
            if (ModelState.IsValid)
            {
                if (coupon.EndDate < coupon.StartDate)
                {
                    ModelState.AddModelError("EndDate", "End date must be after start date.");
                }
                else
                {
                    await _couponService.UpdateCouponAsync(coupon);
                    return RedirectToAction(nameof(ManageCoupons));
                }
            }
            ViewBag.Products = await _productService.GetAllProductsAsync();
            return View(coupon);
        }

        [HttpPost]
        public async Task<IActionResult> ToggleCouponStatus(int id)
        {
            await _couponService.ToggleCouponStatusAsync(id);
            return RedirectToAction(nameof(ManageCoupons));
        }

        // --- Orders ---
        public async Task<IActionResult> OrderDetails(int id)
        {
            var order = await _orderService.GetOrderByIdAsync(id);
            if (order == null) return NotFound();
            return View(order);
        }


        public async Task<IActionResult> MarkAsSeen(int id, DateTime estimatedDeliveryTime, [FromServices] EaglesTeam.Services.Interfaces.IBostaService bostaService)
        {
            await _orderService.MarkOrderAsSeenAsync(id, estimatedDeliveryTime);
            await AutoCreateBostaAsync(id, bostaService);
            return RedirectToAction(nameof(OrderDetails), new { id });
        }

        private async Task AutoCreateBostaAsync(int orderId, EaglesTeam.Services.Interfaces.IBostaService bostaService)
        {
            var (attempted, success, message) = await bostaService.TryAutoCreateAsync(orderId);
            if (!attempted) return;
            if (success) TempData["Success"] = message; else TempData["Error"] = "Bosta: " + message;
        }

        [HttpPost]
        public async Task<IActionResult> CreateBostaShipment(int id, [FromServices] EaglesTeam.Services.Interfaces.IBostaService bostaService)
        {
            var (success, message) = await bostaService.CreateShipmentAsync(id);
            if (success)
            {
                TempData["Success"] = message;
            }
            else TempData["Error"] = "Bosta: " + message;
            return RedirectToAction(nameof(OrderDetails), new { id });
        }

        [HttpPost]
        public async Task<IActionResult> TerminateBostaShipment(int id, [FromServices] EaglesTeam.Services.Interfaces.IBostaService bostaService)
        {
            var (success, message) = await bostaService.TerminateShipmentAsync(id);
            if (success)
            {
                TempData["Success"] = message;
                await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", id, "Cancelled");
            }
            else TempData["Error"] = "Bosta: " + message;
            return RedirectToAction(nameof(OrderDetails), new { id });
        }

        [HttpPost]
        public async Task<IActionResult> RefreshBostaRates([FromServices] EaglesTeam.Services.Interfaces.IBostaService bostaService)
        {
            var (success, message) = await bostaService.RefreshShippingRatesAsync();
            return Json(new { success, message });
        }

        [HttpPost]
        public async Task<IActionResult> TestBosta(string? apiKey, bool useStaging, [FromServices] EaglesTeam.Services.Interfaces.IBostaService bostaService)
        {
            var (success, message) = await bostaService.TestConnectionAsync(apiKey, useStaging);
            return Json(new { success, message });
        }

        public async Task<IActionResult> ManageOrders()
        {
            var orders = await _orderService.GetAllOrdersAsync();
            var activeOrders = orders.Where(o => o.Status != OrderStatus.Delivered && o.Status != OrderStatus.Cancelled);
            return View(activeOrders);
        }

        public async Task<IActionResult> FinishedOrders()
        {
            var orders = await _orderService.GetAllOrdersAsync();
            var finishedOrders = orders.Where(o => o.Status == OrderStatus.Delivered || o.Status == OrderStatus.Cancelled);
            return View(finishedOrders);
        }

        [HttpPost]
        public async Task<IActionResult> ConfirmOrder(int id, [FromServices] EaglesTeam.Services.Interfaces.IBostaService bostaService, string? returnUrl = null)
        {
            await _orderService.ConfirmOrderAsync(id);
            await AutoCreateBostaAsync(id, bostaService);
            await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", id, "Confirmed");
            if (!string.IsNullOrEmpty(returnUrl) && Url.IsLocalUrl(returnUrl)) return Redirect(returnUrl);
            return RedirectToAction(nameof(ManageOrders));
        }

        [HttpPost]
        public async Task<IActionResult> ShipOrder(int id, string? returnUrl = null)
        {
            await _orderService.ShipOrderAsync(id);
            await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", id, "Shipped");
            if (!string.IsNullOrEmpty(returnUrl) && Url.IsLocalUrl(returnUrl)) return Redirect(returnUrl);
            return RedirectToAction(nameof(ManageOrders));
        }

        [HttpPost]
        public async Task<IActionResult> DeliverOrder(int id, string? returnUrl = null)
        {
            await _orderService.DeliverOrderAsync(id);
            await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", id, "Delivered");
            if (!string.IsNullOrEmpty(returnUrl) && Url.IsLocalUrl(returnUrl)) return Redirect(returnUrl);
            return RedirectToAction(nameof(ManageOrders));
        }

        [HttpPost]
        public async Task<IActionResult> CancelOrder(int id, string? returnUrl = null)
        {
            await _orderService.CancelOrderAsync(id);
            await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", id, "Cancelled");
            if (!string.IsNullOrEmpty(returnUrl) && Url.IsLocalUrl(returnUrl)) return Redirect(returnUrl);
            return RedirectToAction(nameof(ManageOrders));
        }

        [HttpPost]
        public async Task<IActionResult> DeleteOrder(int id, string returnUrl)
        {
            await _orderService.DeleteOrderAsync(id);
            
            // Notify Hub
            await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", id, "Deleted");

            if (!string.IsNullOrEmpty(returnUrl) && Url.IsLocalUrl(returnUrl))
            {
                return Redirect(returnUrl);
            }
            return RedirectToAction(nameof(Index));
        }

        // --- Users ---
        public async Task<IActionResult> ManageUsers()
        {
            var users = _userManager.Users.ToList();
            return View(users);
        }

        // --- Storefront settings ---
        [HttpGet]
        public async Task<IActionResult> SiteSettings([FromServices] EaglesTeam.Services.Interfaces.IShippingService shippingService)
        {
            ViewBag.ShippingRates = await shippingService.GetRatesAsync();
            return View(await _siteSettingsService.GetAsync());
        }

        [HttpPost]
        public async Task<IActionResult> TestTelegram(string? token, string? chatIds, [FromServices] EaglesTeam.Services.Interfaces.ITelegramService telegramService)
        {
            var (success, message) = await telegramService.SendTestAsync(token, chatIds);
            return Json(new { success, message });
        }

        [HttpPost]
        public async Task<IActionResult> EnableTelegramOrderActions([FromServices] EaglesTeam.Services.Interfaces.ITelegramService telegramService)
        {
            var webhookUrl = Url.Action("Webhook", "Telegram", values: null, protocol: Request.Scheme);
            if (string.IsNullOrWhiteSpace(webhookUrl)) return Json(new { success = false, message = "Could not create the webhook URL." });
            var (success, message) = await telegramService.EnableOrderActionsAsync(webhookUrl);
            return Json(new { success, message, webhookUrl });
        }

        [HttpPost]
        public async Task<IActionResult> SiteSettings(
            SiteSettings model,
            IFormFile? logoFile,
            IFormFile? faviconFile,
            bool removeLogo,
            bool removeFavicon,
            IFormFile? heroImageFile,
            IFormFileCollection? heroImageFiles,
            IFormFile? heroVideoFile,
            List<string>? deletedHeroImageUrls,
            Dictionary<int, decimal>? shippingPrices,
            [FromServices] EaglesTeam.Services.Interfaces.IShippingService shippingService,
            [FromServices] Microsoft.AspNetCore.Hosting.IWebHostEnvironment webHostEnvironment)
        {
            // Handle decimal culture mismatch (e.g. Arabic culture where '.' is not recognized by default model binder)
            if (Request.Form.TryGetValue(nameof(model.HeroOverlayOpacity), out var rawOpacity))
            {
                var opacityStr = rawOpacity.ToString().Replace(',', '.').Trim();
                if (decimal.TryParse(opacityStr, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var parsedOpacity))
                {
                    model.HeroOverlayOpacity = Math.Clamp(parsedOpacity, 0m, 1m);
                    ModelState.Remove(nameof(model.HeroOverlayOpacity));
                }
            }

            // Same culture issue for the Bosta markup (e.g. "0.00" is not a valid decimal in Arabic culture).
            if (Request.Form.TryGetValue(nameof(model.BostaRateMarkup), out var rawMarkup))
            {
                var markupStr = rawMarkup.ToString().Replace(',', '.').Trim();
                if (string.IsNullOrEmpty(markupStr)) model.BostaRateMarkup = 0;
                else if (decimal.TryParse(markupStr, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var parsedMarkup))
                    model.BostaRateMarkup = Math.Clamp(parsedMarkup, 0m, 10000m);
                ModelState.Remove(nameof(model.BostaRateMarkup));
            }

            // Sanitize social URLs so inputs like "instagram.com/aghaclothes" are valid
            string? SanitizeUrl(string? url)
            {
                if (string.IsNullOrWhiteSpace(url)) return null;
                url = url.Trim();
                if (!url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) && !url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                {
                    url = "https://" + url;
                }
                return url;
            }

            model.InstagramUrl = SanitizeUrl(model.InstagramUrl);
            model.FacebookUrl = SanitizeUrl(model.FacebookUrl);
            model.TikTokUrl = SanitizeUrl(model.TikTokUrl);
            model.XUrl = SanitizeUrl(model.XUrl);

            foreach (var prop in new[] { nameof(model.InstagramUrl), nameof(model.FacebookUrl), nameof(model.TikTokUrl), nameof(model.XUrl) })
            {
                if (ModelState.TryGetValue(prop, out var entry) && entry.Errors.Count > 0)
                {
                    ModelState.Remove(prop);
                }
            }

            // Extract shippingPrices safely with invariant decimal parsing
            if (shippingPrices == null || shippingPrices.Count == 0)
            {
                shippingPrices = new Dictionary<int, decimal>();
                foreach (var key in Request.Form.Keys.Where(k => k.StartsWith("shippingPrices[") && k.EndsWith("]")))
                {
                    var idStr = key.Substring("shippingPrices[".Length, key.Length - "shippingPrices[".Length - 1);
                    if (int.TryParse(idStr, out var rateId))
                    {
                        var valStr = Request.Form[key].ToString().Replace(',', '.').Trim();
                        if (decimal.TryParse(valStr, System.Globalization.NumberStyles.Any, System.Globalization.CultureInfo.InvariantCulture, out var ratePrice))
                        {
                            shippingPrices[rateId] = ratePrice;
                        }
                    }
                }
            }
            foreach (var key in ModelState.Keys.Where(k => k.StartsWith("shippingPrices")).ToList())
            {
                ModelState.Remove(key);
            }

            if (!ModelState.IsValid)
            {
                var errorMessages = ModelState.Values
                    .SelectMany(v => v.Errors)
                    .Select(e => e.ErrorMessage)
                    .Where(m => !string.IsNullOrEmpty(m))
                    .ToList();
                ViewBag.ErrorMessage = string.Join(" | ", errorMessages);
                ViewBag.ShippingRates = await shippingService.GetRatesAsync();
                return View(model);
            }

            try
            {
                if (shippingPrices != null && shippingPrices.Count > 0)
                    await shippingService.SaveRatesAsync(shippingPrices);

                var settings = await _siteSettingsService.GetAsync();
                settings.BrandName = !string.IsNullOrWhiteSpace(model.BrandName) ? model.BrandName.Trim() : "Agha Clothes";
                settings.Tagline = model.Tagline;
                // Collapse line breaks so the meta description and JSON-LD stay on one clean line.
                settings.Description = string.IsNullOrWhiteSpace(model.Description)
                    ? null
                    : System.Text.RegularExpressions.Regex.Replace(model.Description, @"\s+", " ").Trim();
                settings.HeroTitle = model.HeroTitle;
                settings.HeroSubtitle = model.HeroSubtitle;
                settings.HeroDescription = model.HeroDescription;
                settings.HeroPrimaryColor = !string.IsNullOrWhiteSpace(model.HeroPrimaryColor) ? model.HeroPrimaryColor : "#111111";
                settings.HeroSecondaryColor = !string.IsNullOrWhiteSpace(model.HeroSecondaryColor) ? model.HeroSecondaryColor : "#ffffff";
                settings.HeroOverlayColor = !string.IsNullOrWhiteSpace(model.HeroOverlayColor) ? model.HeroOverlayColor : "#000000";
                settings.HeroOverlayOpacity = model.HeroOverlayOpacity;
                settings.HeroTitleFontSize = model.HeroTitleFontSize;
                settings.HeroTitleVerticalOffset = model.HeroTitleVerticalOffset;
                settings.HeroTitleAlignment = string.IsNullOrWhiteSpace(model.HeroTitleAlignment) ? "center" : model.HeroTitleAlignment;
                settings.HeroMediaType = !string.IsNullOrWhiteSpace(model.HeroMediaType) ? model.HeroMediaType : "carousel";
                settings.HeroMediaFit = !string.IsNullOrWhiteSpace(model.HeroMediaFit) ? model.HeroMediaFit : "natural";
                settings.HeroAutoPlayInterval = model.HeroAutoPlayInterval > 0 ? model.HeroAutoPlayInterval : 5;

                settings.WhatsAppNumber = model.WhatsAppNumber;
                settings.ContactEmail = model.ContactEmail;
                settings.PhoneNumber = model.PhoneNumber;
                settings.Address = model.Address;
                settings.InstagramUrl = model.InstagramUrl;
                settings.FacebookUrl = model.FacebookUrl;
                settings.TikTokUrl = model.TikTokUrl;
                settings.XUrl = model.XUrl;
                // Password inputs are never re-rendered with their value, so a blank
                // submission means "unchanged" rather than "clear the saved value".
                if (!string.IsNullOrWhiteSpace(model.TelegramBotToken))
                    settings.TelegramBotToken = model.TelegramBotToken.Trim();
                if (!string.IsNullOrWhiteSpace(model.TelegramChatIds))
                    settings.TelegramChatIds = model.TelegramChatIds.Trim();

                // Bosta: secrets are password inputs, so blank means "keep the saved value".
                if (!string.IsNullOrWhiteSpace(model.BostaApiKey))
                    settings.BostaApiKey = model.BostaApiKey.Trim();
                if (!string.IsNullOrWhiteSpace(model.BostaWebhookSecret))
                    settings.BostaWebhookSecret = model.BostaWebhookSecret.Trim();
                settings.BostaUseStaging = model.BostaUseStaging;
                settings.BostaAllowOpenPackage = model.BostaAllowOpenPackage;
                settings.BostaAutoCreate = model.BostaAutoCreate;
                settings.BostaAutoUpdateRates = model.BostaAutoUpdateRates;
                settings.BostaPickupGovernorate = string.IsNullOrWhiteSpace(model.BostaPickupGovernorate) ? "Monufia" : model.BostaPickupGovernorate.Trim();
                settings.BostaRateMarkup = Math.Max(0, model.BostaRateMarkup);
                settings.BostaEnabled = model.BostaEnabled && !string.IsNullOrWhiteSpace(settings.BostaApiKey);
                settings.MetaPixelEnabled = model.MetaPixelEnabled && !string.IsNullOrWhiteSpace(model.MetaPixelId);
                settings.MetaPixelId = string.IsNullOrWhiteSpace(model.MetaPixelId) ? null : model.MetaPixelId.Trim();

                // Sanitize Google and Bing verification codes (handles raw code, full <meta> tag, or google*.html)
                string? ExtractVerificationCode(string? input)
                {
                    if (string.IsNullOrWhiteSpace(input)) return null;
                    var trimmed = input.Trim();
                    var match = System.Text.RegularExpressions.Regex.Match(trimmed, @"content=[""']([^""']+)[""']", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
                    if (match.Success) return match.Groups[1].Value.Trim();
                    if (trimmed.StartsWith("google", StringComparison.OrdinalIgnoreCase) && trimmed.EndsWith(".html", StringComparison.OrdinalIgnoreCase))
                    {
                        return trimmed.Substring(6, trimmed.Length - 11);
                    }
                    return trimmed;
                }

                settings.GoogleVerificationCode = ExtractVerificationCode(model.GoogleVerificationCode);
                settings.BingVerificationCode = ExtractVerificationCode(model.BingVerificationCode);
                settings.MetaKeywords = !string.IsNullOrWhiteSpace(model.MetaKeywords) ? model.MetaKeywords.Trim() : null;
                settings.EnableSearchEngineIndexing = model.EnableSearchEngineIndexing;
                settings.RobotsCustomContent = model.RobotsCustomContent;
                settings.CanonicalDomain = SanitizeUrl(model.CanonicalDomain) ?? "https://agha-eg.tryasp.net";

                if (logoFile?.Length > 0)
                    settings.LogoUrl = await _imageStorageService.UpdateImageAsync(logoFile, settings.LogoUrl, "uploads/site-settings");
                if (faviconFile?.Length > 0)
                    settings.FaviconUrl = await _imageStorageService.UpdateImageAsync(faviconFile, settings.FaviconUrl, "uploads/site-settings");

                void RemoveStoredFile(string? url)
                {
                    if (string.IsNullOrEmpty(url) || !url.StartsWith("/")) return;
                    var path = Path.Combine(webHostEnvironment.WebRootPath, url.TrimStart('/'));
                    if (System.IO.File.Exists(path)) System.IO.File.Delete(path);
                }

                if (removeLogo && !(logoFile?.Length > 0))
                {
                    if (settings.LogoUrl != settings.FaviconUrl)
                        RemoveStoredFile(settings.LogoUrl);
                    settings.LogoUrl = null;
                }
                if (removeFavicon && !(faviconFile?.Length > 0))
                {
                    if (settings.LogoUrl != settings.FaviconUrl)
                        RemoveStoredFile(settings.FaviconUrl);
                    settings.FaviconUrl = null;
                }

                // --- Handle Hero Media (Carousel Images & Video) ---
                var heroImageList = settings.GetHeroImageList();

                // 1. Remove deleted images
                if (deletedHeroImageUrls != null && deletedHeroImageUrls.Count > 0)
                {
                    heroImageList = heroImageList.Where(url => !deletedHeroImageUrls.Contains(url)).ToList();
                }

                // 2. Single image file update (legacy or primary)
                if (heroImageFile?.Length > 0)
                {
                    var updatedUrl = await _imageStorageService.UpdateImageAsync(heroImageFile, settings.HeroImageUrl, "uploads/site-settings");
                    if (!string.IsNullOrEmpty(updatedUrl))
                    {
                        settings.HeroImageUrl = updatedUrl;
                        if (!heroImageList.Contains(updatedUrl))
                        {
                            heroImageList.Insert(0, updatedUrl);
                        }
                    }
                }

                // 3. Multiple hero images upload for carousel
                if (heroImageFiles != null && heroImageFiles.Count > 0)
                {
                    foreach (var file in heroImageFiles)
                    {
                        if (file.Length > 0)
                        {
                            var uploadedUrl = await _imageStorageService.UploadImageAsync(file, "uploads/site-settings");
                            if (!string.IsNullOrEmpty(uploadedUrl))
                            {
                                heroImageList.Add(uploadedUrl);
                            }
                        }
                    }
                }

                settings.HeroImagesJson = System.Text.Json.JsonSerializer.Serialize(heroImageList);
                if (heroImageList.Count > 0)
                {
                    settings.HeroImageUrl = heroImageList.First();
                }

                // 4. Hero Video Upload or URL
                if (heroVideoFile?.Length > 0)
                {
                    var videoFolder = Path.Combine(webHostEnvironment.WebRootPath, "uploads", "hero-videos");
                    if (!Directory.Exists(videoFolder)) Directory.CreateDirectory(videoFolder);
                    var ext = Path.GetExtension(heroVideoFile.FileName);
                    if (string.IsNullOrWhiteSpace(ext)) ext = ".mp4";
                    var fileName = $"{Guid.NewGuid()}{ext}";
                    var filePath = Path.Combine(videoFolder, fileName);
                    using (var stream = new FileStream(filePath, FileMode.Create))
                    {
                        await heroVideoFile.CopyToAsync(stream);
                    }
                    settings.HeroVideoUrl = $"/uploads/hero-videos/{fileName}";
                }
                else if (!string.IsNullOrWhiteSpace(model.HeroVideoUrl))
                {
                    settings.HeroVideoUrl = model.HeroVideoUrl.Trim();
                }

                await _siteSettingsService.SaveAsync(settings);
                TempData["Success"] = "Site settings saved successfully.";
                return RedirectToAction(nameof(SiteSettings));
            }
            catch (Exception ex)
            {
                ViewBag.ErrorMessage = ex.Message;
                ViewBag.ShippingRates = await shippingService.GetRatesAsync();
                return View(model);
            }
        }
        
        [HttpPost]
        public async Task<IActionResult> DeleteUser(string id)
        {
             var user = await _userManager.FindByIdAsync(id);
             if (user != null)
             {
                 await _userManager.DeleteAsync(user);
             }
             return RedirectToAction(nameof(ManageUsers));
        }

        [HttpPost]
        public async Task<IActionResult> ToggleUserConfirmation(string id)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user != null)
            {
                user.EmailConfirmed = !user.EmailConfirmed;
                await _userManager.UpdateAsync(user);
            }
            return RedirectToAction(nameof(ManageUsers));
        }

        [HttpPost]
        public async Task<IActionResult> ToggleUserSoftDelete(string id)
        {
            var user = await _userManager.FindByIdAsync(id);
            if (user != null)
            {
                user.IsDeleted = !user.IsDeleted;
                await _userManager.UpdateAsync(user);
            }
            return RedirectToAction(nameof(ManageUsers));
        }

        // --- Edit Methods ---

        [HttpGet]
        public async Task<IActionResult> EditCategory(int id)
        {
            var category = await _categoryService.GetCategoryByIdAsync(id);
            if (category == null) return NotFound();
            return View(category);
        }

        [HttpPost]
        public async Task<IActionResult> EditCategory(Category category, IFormFile? imageFile)
        {
            if (ModelState.IsValid)
            {
                if (imageFile != null)
                {
                    category.ImageUrl = await _imageStorageService.UploadImageAsync(imageFile, "categories");
                }
                
                await _categoryService.UpdateCategoryAsync(category);
                return RedirectToAction(nameof(ManageCategories));
            }
            return View(category);
        }

        [HttpGet]
        public async Task<IActionResult> EditProduct(int id)
        {
            var product = await _productService.GetProductByIdAsync(id);
            if (product == null) return NotFound();
            product.IsUnlimitedStock = !product.TrackInventory;
            ViewBag.Categories = await _categoryService.GetAllCategoriesAsync();
            return View(product);
        }

        [HttpPost]
        public async Task<IActionResult> EditProduct(Product product, decimal? discountPercentage, DateTime? discountExpiryDate, IFormFileCollection? images, List<int>? deletedImageIds)
        {
            try
            {
                product.TrackInventory = !product.IsUnlimitedStock;
                product.DiscountPercentage = discountPercentage;
                product.DiscountExpiryDate = discountExpiryDate;

                // Filter out empty size rows and trim
                if (product.Sizes != null)
                {
                    product.Sizes = product.Sizes
                        .Where(s => !string.IsNullOrWhiteSpace(s.SizeName))
                        .Select(s => { s.SizeName = s.SizeName!.Trim(); return s; })
                        .ToList();
                }

                // Remove validation on Category navigation property, Images, and Sizes prefix
                ModelState.Remove("Category");
                ModelState.Remove("Images");
                ModelState.Remove("BasePrice");

                var sizeKeys = ModelState.Keys.Where(k => k.StartsWith("Sizes")).ToList();
                foreach (var key in sizeKeys)
                {
                    ModelState.Remove(key);
                }

                if (product.Sizes != null)
                {
                    for (int i = 0; i < product.Sizes.Count; i++)
                    {
                        var size = product.Sizes.ElementAt(i);
                        if (string.IsNullOrWhiteSpace(size.SizeName))
                        {
                            ModelState.AddModelError($"Sizes[{i}].SizeName", "Size name is required.");
                        }
                    }
                }

                if (ModelState.IsValid)
                {
                    var colorImages = ExtractColorImagesFromForm();
                    var imageOrders = ExtractImageOrdersFromForm();
                    await _productService.UpdateProductAsync(product, images, deletedImageIds, imageOrders, colorImages);
                    TempData["Success"] = $"Product '{product.Name}' updated successfully!";
                    return RedirectToAction(nameof(ManageProducts));
                }
            }
            catch (Exception ex)
            {
                ModelState.AddModelError(string.Empty, $"An error occurred while updating the product: {ex.Message}");
            }

            ViewBag.Categories = await _categoryService.GetAllCategoriesAsync();
            return View(product);
        }
        [HttpPost]
        public async Task<IActionResult> DeleteProduct(int id)
        {
            await _productService.DeleteProductAsync(id);
            return RedirectToAction(nameof(ManageProducts));
        }

        [HttpPost]
        public async Task<IActionResult> ToggleCategoryStatus(int id)
        {
            await _categoryService.ToggleCategoryStatusAsync(id);
            return RedirectToAction(nameof(ManageCategories));
        }
    }
}
