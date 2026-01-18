using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace EaglesTeam.Web.UI.Controllers
{
    [Authorize]
    public class CartController : Controller
    {
        private readonly ICartService _cartService;
        private readonly UserManager<ApplicationUser> _userManager;
        private readonly IOrderService _orderService;
        private readonly IProductService _productService;

        public CartController(ICartService cartService, UserManager<ApplicationUser> userManager, IOrderService orderService, IProductService productService)
        {
            _cartService = cartService;
            _userManager = userManager;
            _orderService = orderService;
            _productService = productService;
        }

        private string GetUserId() => _userManager.GetUserId(User);

        public async Task<IActionResult> Index()
        {
            var items = await _cartService.GetCartItemsAsync(GetUserId());
            return View(items);
        }

        [HttpPost]
        public async Task<IActionResult> AddToCart(int productId, int quantity = 1)
        {
            await _cartService.AddToCartAsync(GetUserId(), productId, quantity);
            return RedirectToAction(nameof(Index));
        }

        [HttpPost]
        public async Task<IActionResult> Remove(int id)
        {
            await _cartService.RemoveFromCartAsync(id);
            return RedirectToAction(nameof(Index));
        }

        [HttpGet]
        public async Task<IActionResult> Checkout()
        {
            var items = await _cartService.GetCartItemsAsync(GetUserId());
            if (!items.Any()) return RedirectToAction(nameof(Index));
            
            return View(items); // Just show items and logic for address form
        }

        [HttpPost]
        public async Task<IActionResult> Checkout(string address, string phoneNumber)
        {
            if(string.IsNullOrWhiteSpace(address) || string.IsNullOrWhiteSpace(phoneNumber))
            {
                ModelState.AddModelError("", "Address and Phone Number are required.");
                return View(await _cartService.GetCartItemsAsync(GetUserId()));
            }

            try
            {
                var order = await _orderService.CreateOrderAsync(GetUserId(), address, phoneNumber);
                return RedirectToAction("Details", "Orders", new { id = order.Id });
            }
            catch (Exception ex)
            {
                ModelState.AddModelError("", ex.Message);
                return View(await _cartService.GetCartItemsAsync(GetUserId()));
            }
        }
        [AllowAnonymous]
        [HttpGet]
        public async Task<IActionResult> BuyNow(int productId)
        {
            var product = await _productService.GetProductByIdAsync(productId);
            if (product == null) return NotFound();
            return View(product); 
        }

        [AllowAnonymous]
        [HttpPost]
        public async Task<IActionResult> BuyNow(int productId, string address, string phoneNumber)
        {
            if (string.IsNullOrWhiteSpace(address) || string.IsNullOrWhiteSpace(phoneNumber))
            {
                ModelState.AddModelError("", "Address and Phone Number are required.");
                var product = await _productService.GetProductByIdAsync(productId);
                return View(product);
            }

            try
            {
                // GetUserId() returns null if not logged in
                var userId = GetUserId();
                var order = await _orderService.CreateOrderFromProductAsync(userId, productId, 1, address, phoneNumber);
                
                if (userId == null)
                {
                    return RedirectToAction("OrderConfirmation", new { id = order.Id });
                }
                return RedirectToAction("Details", "Orders", new { id = order.Id });
            }
            catch (Exception ex)
            {
                ModelState.AddModelError("", ex.Message);
                var product = await _productService.GetProductByIdAsync(productId);
                return View(product);
            }
        }

        [AllowAnonymous]
        public async Task<IActionResult> OrderConfirmation(int id)
        {
            var order = await _orderService.GetOrderByIdAsync(id);
            if (order == null) return NotFound();
            
            // Security check: if order belongs to a user, don't show it here (or require login)
            // But if user is logged in and views it, it's fine.
            // If order has no user, it's a guest order, allow viewing.
            if (order.UserId != null && order.UserId != GetUserId())
            {
                 return RedirectToAction("Login", "Account"); // Or Forbidden
            }

            return View(order);
        }
    }
}
