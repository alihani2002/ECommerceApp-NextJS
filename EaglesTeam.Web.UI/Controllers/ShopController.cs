using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EaglesTeam.Web.UI.Controllers
{
    public class ShopController : Controller
    {
        private readonly IProductService _productService;
        private readonly ICategoryService _categoryService;
        private readonly IWoodColorService _woodColorService;

        public ShopController(IProductService productService, ICategoryService categoryService, IWoodColorService woodColorService)
        {
            _productService = productService;
            _categoryService = categoryService;
            _woodColorService = woodColorService;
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
                products = products.Where(p => (p.BasePrice.HasValue && p.BasePrice >= minPrice.Value) || p.Sizes.Any(s => s.Price >= minPrice.Value));
            }

            if (maxPrice.HasValue)
            {
                products = products.Where(p => (p.BasePrice.HasValue && p.BasePrice <= maxPrice.Value) || p.Sizes.Any(s => s.Price <= maxPrice.Value));
            }

            return View(products);
        }

        public async Task<IActionResult> Discounts()
        {
            var allProducts = await _productService.GetAllProductsAsync();
            var discountedProducts = allProducts.Where(p => p.DiscountPercentage.HasValue && p.DiscountPercentage > 0 && p.DiscountExpiryDate > DateTime.UtcNow).ToList();
            ViewBag.PageTitle = "Discounted Products - On Sale!";
            return View(discountedProducts);
        }

        public async Task<IActionResult> Details(int id)
        {
            var product = await _productService.GetProductByIdAsync(id);
            if (product == null) return NotFound();
            ViewBag.WoodColors = await _woodColorService.GetAllWoodColorsAsync();
            ViewBag.RequiresWoodColor = product.RequiresWoodColor;
            return View(product);
        }

        public IActionResult Category(int id)
        {
            return RedirectToAction("Index", new { categoryIds = id });
        }
    }
}
