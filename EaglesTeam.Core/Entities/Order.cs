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
        
        public OrderStatus Status { get; set; } = OrderStatus.Pending;

        // User Details for this specific order
        public string RequiredAddress { get; set; }
        public string RequiredPhoneNumber { get; set; }

        // Admin Interaction
        public bool IsSeenByAdmin { get; set; }
        public DateTime? SeenAt { get; set; }
        
        public DateTime? EstimatedDeliveryTime { get; set; }

        public virtual ICollection<OrderItem> OrderItems { get; set; } = new List<OrderItem>();
    }
}
