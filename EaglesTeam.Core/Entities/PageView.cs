using System.ComponentModel.DataAnnotations;

namespace EaglesTeam.Core.Entities
{
    public enum PageViewType
    {
        Home = 1,
        Shop = 2,
        Product = 3,
        AddToCart = 4,
        Cart = 5,
        Checkout = 6,
        OrderPlaced = 7
    }

    public class PageView
    {
        public long Id { get; set; }

        [Required]
        [MaxLength(100)]
        public string VisitorId { get; set; } = string.Empty;

        public PageViewType PageType { get; set; }

        public int? ProductId { get; set; }

        public DateTime ViewDate { get; set; }

        [MaxLength(300)]
        public string? Referrer { get; set; }
    }
}
