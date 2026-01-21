using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EaglesTeam.Core.Entities
{
    public enum DiscountType
    {
        Percentage,
        FixedAmount
    }

    public class Coupon : Common.BaseEntity
    {
        [Required]
        public string Code { get; set; }

        public DiscountType Type { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal Value { get; set; } // Percentage or Amount

        public DateTime StartDate { get; set; }
        public DateTime EndDate { get; set; }

        public bool IsGlobal { get; set; }

        // If not global, it applies to a specific product
        public int? ProductId { get; set; }
        [ForeignKey("ProductId")]
        public virtual Product? Product { get; set; }

        public bool IsActive { get; set; } = true;
    }
}
