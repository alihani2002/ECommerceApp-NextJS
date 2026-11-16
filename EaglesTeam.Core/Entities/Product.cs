using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EaglesTeam.Core.Entities
{
    public class Product : Common.BaseEntity
    {
        [Required]
        public string Name { get; set; }
        public string? Description { get; set; }
        // Removed single Price and ImageUrl in favor of ProductSize and ProductImage
        //public decimal Price { get; set; }
        //public string? ImageUrl { get; set; }

        [Column(TypeName = "decimal(18,2)")]
        public decimal? BasePrice { get; set; }

        public virtual ICollection<ProductImage> Images { get; set; } = new List<ProductImage>();
        public virtual ICollection<ProductSize> Sizes { get; set; } = new List<ProductSize>();

        public int Stock { get; set; }
        /// <summary>When false, this item is always available (unlimited stock).</summary>
        public bool TrackInventory { get; set; } = false;
        [NotMapped]
        public bool IsUnlimitedStock { get; set; } = false;
        public bool ContinueSellingWhenOutOfStock { get; set; } = true;
        [StringLength(100)] public string? Sku { get; set; }
        public bool IsActive { get; set; } = true;

        [Column(TypeName = "decimal(18,2)")]
        public decimal ShippingPrice { get; set; }

        /// <summary>When true the order ships free if it contains this product.</summary>
        public bool HasFreeShipping { get; set; } = false;

        public int? CategoryId { get; set; }
        [ForeignKey("CategoryId")]
        public virtual Category? Category { get; set; }

        // Product-wide Discount Percentage (applies to BasePrice or selected Size.Price)
        [Column(TypeName = "decimal(18,2)")]
        public decimal? DiscountPercentage { get; set; }

        public DateTime? DiscountExpiryDate { get; set; }

        public int DisplayOrder { get; set; } = 0;
    }
}
