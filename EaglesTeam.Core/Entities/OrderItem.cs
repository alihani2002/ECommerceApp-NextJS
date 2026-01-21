using System.ComponentModel.DataAnnotations.Schema;

namespace EaglesTeam.Core.Entities
{
    public class OrderItem
    {
        public int Id { get; set; }
        public int OrderId { get; set; }
        [ForeignKey("OrderId")]
        public virtual Order Order { get; set; }

        public int ProductId { get; set; }
        [ForeignKey("ProductId")]
        public virtual Product Product { get; set; }

        public string ProductName { get; set; } // Snapshot
        public string? SizeName { get; set; } // Snapshot
        [Column(TypeName = "decimal(18,2)")]
        public decimal Price { get; set; } // Snapshot
        public int Quantity { get; set; }
    }
}
