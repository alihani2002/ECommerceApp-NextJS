using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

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

        private readonly UserManager<ApplicationUser> _userManager;

        public AdminController(ICategoryService categoryService, IProductService productService, IOrderService orderService, ICloudinaryService cloudinaryService, UserManager<ApplicationUser> userManager)
        {
            _categoryService = categoryService;
            _productService = productService;
            _orderService = orderService;
            _cloudinaryService = cloudinaryService;
            _userManager = userManager;
        }

        public async Task<IActionResult> Index()
        {
            var orders = await _orderService.GetAllOrdersAsync();
            var products = await _productService.GetAllProductsAsync();
            var categories = await _categoryService.GetAllCategoriesAsync();
            var users = _userManager.Users.Count(); // Note: This might need async/streaming if many users, but fine for now.

            var model = new Models.DashboardViewModel
            {
                TotalOrders = orders.Count(),
                TotalProducts = products.Count(),
                TotalCategories = categories.Count(),
                TotalUsers = users,
                RecentOrders = orders.OrderByDescending(o => o.OrderDate).Take(10)
            };

            return View(model);
        }

        // --- Categories ---
        public async Task<IActionResult> ManageCategories()
        {
            var categories = await _categoryService.GetAllCategoriesAsync();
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
        public async Task<IActionResult> CreateProduct(Product product, IFormFile? imageFile)
        {
            // Remove validation on Category navigation property
            ModelState.Remove("Category");
            
            if (ModelState.IsValid)
            {
                if (imageFile != null)
                {
                    product.ImageUrl = await _cloudinaryService.UploadImageAsync(imageFile, "products");
                }
                
                await _productService.CreateProductAsync(product);
                return RedirectToAction(nameof(ManageProducts));
            }
            ViewBag.Categories = await _categoryService.GetAllCategoriesAsync();
            return View(product);
        }

        // --- Orders ---
        public async Task<IActionResult> OrderDetails(int id)
        {
            var order = await _orderService.GetOrderByIdAsync(id);
            if (order == null) return NotFound();
            return View(order);
        }


        [HttpPost]
        public async Task<IActionResult> MarkAsSeen(int id, DateTime estimatedDeliveryTime)
        {
            await _orderService.MarkOrderAsSeenAsync(id, estimatedDeliveryTime);
            return RedirectToAction(nameof(OrderDetails), new { id });
        }

        // --- Users ---
        public async Task<IActionResult> ManageUsers()
        {
            // Note: In a real app with many users, you'd use pagination.
            // Converting to list for now.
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
        public async Task<IActionResult> EditProduct(Product product, IFormFile? imageFile)
        {
            // Remove validation on Category navigation property
            ModelState.Remove("Category");

            if (ModelState.IsValid)
            {
                if (imageFile != null)
                {
                    product.ImageUrl = await _cloudinaryService.UploadImageAsync(imageFile, "products");
                }
                
                await _productService.UpdateProductAsync(product);
                return RedirectToAction(nameof(ManageProducts));
            }
            ViewBag.Categories = await _categoryService.GetAllCategoriesAsync();
            return View(product);
        }
    }
}
