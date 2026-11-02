using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EaglesTeam.Core.Entities
{
    public enum OrderStatus
    {
        Pending,
        Seen,
        Shipped,
        Delivered,
        Cancelled
    }

    public class Order
    {
        public int Id { get; set; }
        public string? UserId { get; set; }
        [ForeignKey("UserId")]
        public virtual ApplicationUser? User { get; set; }

        public DateTime OrderDate { get; set; } = DateTime.Now;
        
        [Column(TypeName = "decimal(18,2)")]
        public decimal TotalAmount { get; set; }

        public int? CouponId { get; set; }
        [ForeignKey("CouponId")]
        public virtual Coupon? Coupon { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal DiscountAmount { get; set; }
        
        public OrderStatus Status { get; set; } = OrderStatus.Pending;

        // User Details for this specific order
        public string RequiredAddress { get; set; } // Maps to Address
        public string RequiredPhoneNumber { get; set; } // Maps to Phone

        public string? FirstName { get; set; }
        public string? LastName { get; set; }
        public string? CompanyName { get; set; }
        public string? Country { get; set; }
        public string? AddressLine2 { get; set; }
        public string? State { get; set; }
        public string? PostZip { get; set; }
        public string? Email { get; set; }
        public string? OrderNotes { get; set; }

        // Admin Interaction
        public bool IsSeenByAdmin { get; set; }
        public DateTime? SeenAt { get; set; }
        
        public DateTime? EstimatedDeliveryTime { get; set; }
        public bool IsDeleted { get; set; } = false;

        // Bosta courier shipment
        public string? BostaDeliveryId { get; set; }
        public string? BostaTrackingNumber { get; set; }
        public int? BostaStateCode { get; set; }
        public string? BostaStateName { get; set; }
        public string? BostaExceptionReason { get; set; }
        public DateTime? BostaUpdatedAtUtc { get; set; }

        public virtual ICollection<OrderItem> OrderItems { get; set; } = new List<OrderItem>();
    }
}
