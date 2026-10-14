using EaglesTeam.Core.Entities;
using System.ComponentModel.DataAnnotations;

namespace EaglesTeam.Web.UI.Models;

public class OrderTrackingViewModel
{
    [Required(ErrorMessage = "Enter your order number.")]
    [Display(Name = "Order number")]
    public int? OrderNumber { get; set; }

    [Required(ErrorMessage = "Enter the phone number used at checkout.")]
    [Display(Name = "Phone number")]
    public string PhoneNumber { get; set; } = string.Empty;

    public OrderTrackingResult? Result { get; set; }
}

public class OrderTrackingResult
{
    public int OrderNumber { get; set; }
    public DateTime OrderDate { get; set; }
    public OrderStatus Status { get; set; }
    public DateTime? EstimatedDeliveryTime { get; set; }
    public string? CustomerName { get; set; }
    public string? Email { get; set; }
    public string? PhoneNumber { get; set; }
    public string? ShippingAddress { get; set; }
    public string? OrderNotes { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public List<OrderItem> Items { get; set; } = new();
}
