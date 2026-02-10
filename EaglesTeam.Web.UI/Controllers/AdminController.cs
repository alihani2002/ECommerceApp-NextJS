using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using EaglesTeam.Web.UI.Hubs;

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
        private readonly ICloudinaryService _cloudinaryService;
        private readonly ICouponService _couponService;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IHubContext<OrderHub> _hubContext;

        public AdminController(
            ICategoryService categoryService, 
            IProductService productService, 
            IOrderService orderService, 
            ICloudinaryService cloudinaryService,
            ICouponService couponService,
            UserManager<ApplicationUser> userManager,
            IHubContext<OrderHub> hubContext)
        {
            _categoryService = categoryService;
            _productService = productService;
            _orderService = orderService;
            _cloudinaryService = cloudinaryService;
            _couponService = couponService;
            _userManager = userManager;
            _hubContext = hubContext;
        }

        public async Task<IActionResult> Index()
        {
            var orders = await _orderService.GetAllOrdersAsync();
            var products = await _productService.GetAllProductsAsync();
            var categories = await _categoryService.GetAllCategoriesAsync();
            var users = _userManager.Users.Count(); 

            var model = new Models.DashboardViewModel
            {
                TotalOrders = orders.Count(),
                TotalProducts = products.Count(),
                TotalCategories = categories.Count(),
                TotalUsers = users,
                RecentOrders = orders.OrderByDescending(o => o.OrderDate).Take(10),
                ActiveOrders = orders.Where(o => o.Status != OrderStatus.Delivered && o.Status != OrderStatus.Cancelled).OrderByDescending(o => o.OrderDate)
            };

            return View(model);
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
                    category.ImageUrl = await _cloudinaryService.UploadImageAsync(imageFile, "categories");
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

        [HttpGet]
        public async Task<IActionResult> CreateProduct()
        {
            ViewBag.Categories = await _categoryService.GetAllCategoriesAsync();
            return View();
        }

        [HttpPost]
        public async Task<IActionResult> CreateProduct(Product product, IFormFileCollection? images)
        {
            ModelState.Remove("Category");
            ModelState.Remove("Images"); // Managed manually
            ModelState.Remove("Sizes");  // Managed manually if needed, but usually bound
            
            if (ModelState.IsValid)
            {
                // Sizes are bound automatically if form names are correct (Sizes[0].SizeName, etc)
                // Images are passed separately
                
                await _productService.CreateProductAsync(product, images);
                return RedirectToAction(nameof(ManageProducts));
            }
            ViewBag.Categories = await _categoryService.GetAllCategoriesAsync();
            return View(product);
        }

        // --- Coupons ---
        public async Task<IActionResult> ManageCoupons()
        {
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

        [HttpPost]
        public async Task<IActionResult> DeleteCoupon(int id)
        {
            await _couponService.DeleteCouponAsync(id);
            return RedirectToAction(nameof(ManageCoupons));
        }

        // --- Orders ---
        public async Task<IActionResult> OrderDetails(int id)
        {
            var order = await _orderService.GetOrderByIdAsync(id);
            if (order == null) return NotFound();
            return View(order);
        }


        public async Task<IActionResult> MarkAsSeen(int id, DateTime estimatedDeliveryTime)
        {
            await _orderService.MarkOrderAsSeenAsync(id, estimatedDeliveryTime);
            return RedirectToAction(nameof(OrderDetails), new { id });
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
        public async Task<IActionResult> ConfirmOrder(int id)
        {
            await _orderService.ConfirmOrderAsync(id);
            
            // Notify Hub
            await _hubContext.Clients.All.SendAsync("ReceiveStatusUpdate", id, "Delivered");

            return RedirectToAction(nameof(ManageOrders));
        }

        // --- Users ---
        public async Task<IActionResult> ManageUsers()
        {
            var users = _userManager.Users.ToList();
            return View(users);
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
                    category.ImageUrl = await _cloudinaryService.UploadImageAsync(imageFile, "categories");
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
            ViewBag.Categories = await _categoryService.GetAllCategoriesAsync();
            return View(product);
        }

        [HttpPost]
        public async Task<IActionResult> EditProduct(Product product, IFormFileCollection? images, List<int>? deletedImageIds)
        {
            // Remove validation on Category navigation property and Images
            ModelState.Remove("Category");
            ModelState.Remove("Images");

            if (ModelState.IsValid)
            {
                // Update images and sizes via service
                await _productService.UpdateProductAsync(product, images, deletedImageIds);
                return RedirectToAction(nameof(ManageProducts));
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
