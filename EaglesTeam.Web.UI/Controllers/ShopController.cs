using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EaglesTeam.Web.UI.Controllers
{
    public class ShopController : Controller
    {
        private readonly IProductService _productService;
        private readonly ICategoryService _categoryService;

        public ShopController(IProductService productService, ICategoryService categoryService)
        {
            _productService = productService;
            _categoryService = categoryService;
        }

        public async Task<IActionResult> Index(List<int>? categoryIds, decimal? minPrice, decimal? maxPrice)
        {
            var categories = await _categoryService.GetAllCategoriesAsync();
            ViewBag.Categories = categories;

            // Preserve filter state
            ViewBag.SelectedCategoryIds = categoryIds ?? new List<int>();
            ViewBag.MinPrice = minPrice;
            ViewBag.MaxPrice = maxPrice;

            var products = await _productService.GetAllProductsAsync();

            if (categoryIds != null && categoryIds.Any())
            {
                products = products.Where(p => categoryIds.Contains(p.CategoryId));
            }

            if (minPrice.HasValue)
            {
                products = products.Where(p => p.Sizes.Any(s => s.Price >= minPrice.Value));
            }

            if (maxPrice.HasValue)
            {
                products = products.Where(p => p.Sizes.Any(s => s.Price <= maxPrice.Value));
            }

            return View(products);
        }

        public async Task<IActionResult> Details(int id)
        {
            var product = await _productService.GetProductByIdAsync(id);
            if (product == null) return NotFound();
            return View(product);
        }

        public async Task<IActionResult> Category(int id)
        {
            var products = await _productService.GetProductsByCategoryAsync(id);
            var category = await _categoryService.GetCategoryByIdAsync(id);
            ViewBag.CategoryName = category?.Name;
            return View("Index", products);
        }
    }
}
