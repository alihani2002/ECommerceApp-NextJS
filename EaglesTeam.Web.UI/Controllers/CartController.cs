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

        public CartController(ICartService cartService, UserManager<ApplicationUser> userManager, IOrderService orderService)
        {
            _cartService = cartService;
            _userManager = userManager;
            _orderService = orderService;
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
    }
}
