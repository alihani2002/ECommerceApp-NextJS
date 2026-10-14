using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using EaglesTeam.Web.UI.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace EaglesTeam.Web.UI.Controllers
{
    [Authorize]
    public class OrdersController : Controller
    {
        private readonly IOrderService _orderService;
        private readonly UserManager<ApplicationUser> _userManager;

        public OrdersController(IOrderService orderService, UserManager<ApplicationUser> userManager)
        {
            _orderService = orderService;
            _userManager = userManager;
        }

        [AllowAnonymous]
        public IActionResult GuestTrack()
        {
            return View();
        }

        [AllowAnonymous]
        public IActionResult Track()
        {
            return View(new OrderTrackingViewModel());
        }

        [AllowAnonymous]
        [HttpPost]
        [ValidateAntiForgeryToken]
        public async Task<IActionResult> Track(OrderTrackingViewModel model)
        {
            if (!ModelState.IsValid)
            {
                return View(model);
            }

            var order = await _orderService.GetOrderByIdAsync(model.OrderNumber!.Value);
            var suppliedPhone = NormalizePhone(model.PhoneNumber);
            var orderPhone = NormalizePhone(order?.RequiredPhoneNumber);

            if (order == null || string.IsNullOrWhiteSpace(orderPhone) || suppliedPhone != orderPhone)
            {
                ModelState.AddModelError(string.Empty, "We could not find an order with those details. Check your order number and phone number.");
                return View(model);
            }

            model.Result = new OrderTrackingResult
            {
                OrderNumber = order.Id,
                OrderDate = order.OrderDate,
                Status = order.Status,
                EstimatedDeliveryTime = order.EstimatedDeliveryTime,
                CustomerName = string.Join(" ", new[] { order.FirstName, order.LastName }.Where(value => !string.IsNullOrWhiteSpace(value))),
                Email = order.Email,
                PhoneNumber = order.RequiredPhoneNumber,
                ShippingAddress = string.Join(", ", new[] { order.RequiredAddress, order.AddressLine2, order.State, order.PostZip, order.Country }.Where(value => !string.IsNullOrWhiteSpace(value))),
                OrderNotes = order.OrderNotes,
                TotalAmount = order.TotalAmount,
                DiscountAmount = order.DiscountAmount,
                Items = order.OrderItems.ToList()
            };
            return View(model);
        }

        public async Task<IActionResult> Index()
        {
            var userId = _userManager.GetUserId(User);
            var orders = await _orderService.GetUserOrdersAsync(userId);
            return View(orders);
        }

        public async Task<IActionResult> Details(int id)
        {
            var order = await _orderService.GetOrderByIdAsync(id);
            if (order == null || order.UserId != _userManager.GetUserId(User))
            {
                return NotFound();
            }
            return View(order);
        }

        private static string NormalizePhone(string? phone) =>
            string.IsNullOrWhiteSpace(phone) ? string.Empty : new string(phone.Where(char.IsDigit).ToArray());
    }
}
