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

        public async Task<IActionResult> Index(int? categoryId)
        {
            var categories = await _categoryService.GetAllCategoriesAsync();
            ViewBag.Categories = categories;

            IEnumerable<Product> products;
            if (categoryId.HasValue)
            {
                products = await _productService.GetProductsByCategoryAsync(categoryId.Value);
            }
            else
            {
                products = await _productService.GetAllProductsAsync();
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
