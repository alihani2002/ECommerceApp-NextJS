using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace EaglesTeam.Web.UI.Controllers
{
    // [Authorize] removed to allow guest access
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
        public async Task<IActionResult> AddToCart(int productId, int quantity = 1)
        {
            await _cartService.AddToCartAsync(GetCartIdentifier(), productId, quantity);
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
            var items = await _cartService.GetCartItemsAsync(GetCartIdentifier());
            if (!items.Any()) return RedirectToAction(nameof(Index));
            
            return View(items); // Just show items and logic for address form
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
            string? OrderNotes)
        {
            if(string.IsNullOrWhiteSpace(address) || string.IsNullOrWhiteSpace(phoneNumber))
            {
                ModelState.AddModelError("", "Address and Phone Number are required.");
                return View(await _cartService.GetCartItemsAsync(GetCartIdentifier()));
            }

            try
            {
                var userId = GetAuthenticatedUserId();
                var order = await _orderService.CreateOrderAsync(GetCartIdentifier(), userId, address, phoneNumber);

                // Update order with additional fields
                order.FirstName = FirstName;
                order.LastName = LastName;
                order.CompanyName = CompanyName;
                order.Country = Country;
                order.AddressLine2 = AddressLine2;
                order.State = State;
                order.PostZip = PostZip;
                order.Email = Email;
                order.OrderNotes = OrderNotes;

                await _orderService.UpdateOrderAsync(order);

                if (userId == null)
                {
                    return RedirectToAction("OrderConfirmation", new { id = order.Id });
                }
                return RedirectToAction("Details", "Orders", new { id = order.Id });
            }
            catch (Exception ex)
            {
                ModelState.AddModelError("", ex.Message);
                return View(await _cartService.GetCartItemsAsync(GetCartIdentifier()));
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
                var userId = GetAuthenticatedUserId();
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
            if (order.UserId != null && order.UserId != GetAuthenticatedUserId())
            {
                 return RedirectToAction("Login", "Account");
            }

            return View(order);
        }
    }
}
