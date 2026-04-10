using System.ComponentModel.DataAnnotations;

namespace EaglesTeam.Web.UI.Models
{
    public class ProductPricingViewModel
    {
        [Required]
        public decimal Price { get; set; }

        public decimal? OldPrice { get; set; }

        [Required]
        public DateTime DiscountEndDate { get; set; }

        public string Currency { get; set; } = "L.E";
    }
}

