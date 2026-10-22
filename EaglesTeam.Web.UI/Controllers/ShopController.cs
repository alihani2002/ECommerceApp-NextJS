using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;
using System.Globalization;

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
                products = products.Where(p => p.CategoryId.HasValue && categoryIds.Contains(p.CategoryId.Value));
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

        public IActionResult Discounts()
        {
            return RedirectToAction("Index", "Home");
        }

        public async Task<IActionResult> Details(int id)
        {
            var product = await _productService.GetProductByIdAsync(id);
            if (product == null) return NotFound();
            return View(product);
        }

        /// <summary>
        /// Meta Commerce Manager-compatible product feed. Add this public URL as a
        /// scheduled data feed in Meta Commerce Manager to keep catalog ads in sync.
        /// Product IDs intentionally match the IDs sent by the Meta Pixel events.
        /// </summary>
        [HttpGet("meta/catalog.json")]
        [ResponseCache(Duration = 900, Location = ResponseCacheLocation.Any)]
        public async Task<IActionResult> MetaCatalog()
        {
            var origin = $"{Request.Scheme}://{Request.Host}{Request.PathBase}";
            var products = (await _productService.GetAllProductsAsync())
                .Where(p => p.IsActive)
                .OrderBy(p => p.DisplayOrder)
                .ThenBy(p => p.Name)
                .Select(p =>
                {
                    var regularPrice = p.Sizes?.Any() == true
                        ? p.Sizes.Min(s => s.Price)
                        : p.BasePrice ?? 0m;
                    var isSaleActive = p.DiscountPercentage is > 0 &&
                        (!p.DiscountExpiryDate.HasValue || p.DiscountExpiryDate > DateTime.UtcNow);
                    var salePrice = isSaleActive
                        ? regularPrice * (1m - p.DiscountPercentage!.Value / 100m)
                        : (decimal?)null;
                    var available = !p.TrackInventory || p.Stock > 0 || p.ContinueSellingWhenOutOfStock;
                    var image = p.Images?.OrderBy(i => i.DisplayOrder).FirstOrDefault()?.ImageUrl;
                    var imageUrl = string.IsNullOrWhiteSpace(image)
                        ? null
                        : Uri.TryCreate(image, UriKind.Absolute, out var absoluteImage)
                            ? absoluteImage.ToString()
                            : $"{origin}{(image.StartsWith('/') ? image : "/" + image)}";

                    return new
                    {
                        id = p.Id.ToString(CultureInfo.InvariantCulture),
                        title = p.Name,
                        description = string.IsNullOrWhiteSpace(p.Description) ? p.Name : p.Description,
                        availability = available ? "in stock" : "out of stock",
                        condition = "new",
                        price = $"{regularPrice.ToString("0.00", CultureInfo.InvariantCulture)} EGP",
                        sale_price = salePrice.HasValue ? $"{salePrice.Value.ToString("0.00", CultureInfo.InvariantCulture)} EGP" : null,
                        link = $"{origin}/Shop/Details/{p.Id}",
                        image_link = imageUrl,
                        brand = p.Category?.Name,
                        item_group_id = string.IsNullOrWhiteSpace(p.Sku) ? p.Id.ToString(CultureInfo.InvariantCulture) : p.Sku,
                        google_product_category = "Apparel & Accessories"
                    };
                });

            return Json(new { products });
        }

        public IActionResult Category(int id)
        {
            return RedirectToAction("Index", new { categoryIds = id });
        }
    }
}
