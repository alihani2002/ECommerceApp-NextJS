using System.ComponentModel.DataAnnotations;

namespace EaglesTeam.Core.Entities
{
    public class WoodColor
    {
        public int Id { get; set; }

        [Required]
        public string Name { get; set; }

        [Required]
        public string ImageUrl { get; set; }
    }
}
