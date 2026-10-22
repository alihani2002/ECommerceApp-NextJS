using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EaglesTeam.Core.Entities
{
    public class ProductSize : Common.BaseEntity
    {
        [Required]
        public string? SizeName { get; set; } // e.g. "100*120"

        [Column(TypeName = "decimal(18,2)")]
        public decimal Price { get; set; }

        [StringLength(100)] public string? Sku { get; set; }
        public int Stock { get; set; }
        /// <summary>Optional fit-guide ranges, entered in centimeters and kilograms.</summary>
        public int? MinHeightCm { get; set; }
        public int? MaxHeightCm { get; set; }
        public int? MinWeightKg { get; set; }
        public int? MaxWeightKg { get; set; }
        public bool TrackInventory { get; set; } = false;
        public bool ContinueSellingWhenOutOfStock { get; set; } = true;

        public int ProductId { get; set; }
        [ForeignKey("ProductId")]
        public virtual Product? Product { get; set; }
    }
}
