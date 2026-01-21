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

        public int ProductId { get; set; }
        [ForeignKey("ProductId")]
        public virtual Product? Product { get; set; }
    }
}
