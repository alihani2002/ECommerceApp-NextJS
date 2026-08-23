using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EaglesTeam.Core.Entities
{
    public class ProductImage : Common.BaseEntity
    {
        [Required]
        public string? ImageUrl { get; set; }

        public int ProductId { get; set; }
        [ForeignKey("ProductId")]
        public virtual Product? Product { get; set; }

        public int DisplayOrder { get; set; } = 0;

        public int? WoodColorId { get; set; }
        [ForeignKey("WoodColorId")]
        public virtual WoodColor? WoodColor { get; set; }
    }
}
