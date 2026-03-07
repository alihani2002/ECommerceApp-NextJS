using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace EaglesTeam.Core.Entities
{
    public class WoodColor
    {
        public int Id { get; set; }

        [Required]
        public string Name { get; set; }

        [Required]
        public string ImageUrl { get; set; }

        [NotMapped]
        public string DisplayImageUrl
        {
            get
            {
                var map = new Dictionary<string, string>
                {
                    { "Ash Early American", "/assets/images/woodWithoutBackground/AshEarlyAmerican-removebg-preview.png" },
                    { "Ash English Chestnut", "/assets/images/woodWithoutBackground/AshEnglishChestnut-removebg-preview.png" },
                    { "Ash Red Mahogany", "/assets/images/woodWithoutBackground/AshRedMahagony-removebg-preview.png" },
                    { "Dark Walnut", "/assets/images/woodWithoutBackground/DarkWainut-removebg-preview.png" },
                    { "Early American", "/assets/images/woodWithoutBackground/EarlyAmircan-removebg-preview.png" },
                    { "Ebony", "/assets/images/woodWithoutBackground/Ebony-removebg-preview.png" },
                    { "English Chestnut", "/assets/images/woodWithoutBackground/EnglishChestnut-removebg-preview.png" },
                    { "Jacobean", "/assets/images/woodWithoutBackground/Jacobean-removebg-preview.png" },
                    { "Red Mahogany", "/assets/images/woodWithoutBackground/RedMahagony-removebg-preview.png" }
                };

                return map.ContainsKey(Name) ? map[Name] : ImageUrl;
            }
        }
    }
}
