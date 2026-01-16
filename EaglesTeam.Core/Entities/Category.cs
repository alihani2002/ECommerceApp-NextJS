using System.ComponentModel.DataAnnotations;

namespace EaglesTeam.Core.Entities
{
    public class Category : Common.BaseEntity
    {
        [Required]
        public string Name { get; set; }
        public string? Description { get; set; }
        public string? ImageUrl { get; set; }

        public virtual ICollection<Product> Products { get; set; } = new List<Product>();
    }
}
