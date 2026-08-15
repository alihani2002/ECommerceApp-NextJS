using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EaglesTeam.Core.Entities
{
    public class CartItem
    {
        public int Id { get; set; }
        public string UserId { get; set; } // We will track cart by User Id (assuming logged in for simplicity or mapping guest id)
        
        public int ProductId { get; set; }
        [ForeignKey("ProductId")]
        public virtual Product Product { get; set; }

        public int Quantity { get; set; }
        
        public int? ProductSizeId { get; set; }
        [ForeignKey("ProductSizeId")]
        public virtual ProductSize? ProductSize { get; set; }

        public int? WoodColorId { get; set; }
        [ForeignKey("WoodColorId")]
        public virtual WoodColor? WoodColor { get; set; }

        public DateTime DateCreated { get; set; } = DateTime.Now;
    }
}
