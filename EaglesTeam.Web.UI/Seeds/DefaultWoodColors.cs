using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Web.UI.Seeds
{
    public static class DefaultWoodColors
    {
        public static async Task SeedAsync(IApplicationDbContext context)
        {
            if (await context.WoodColors.AnyAsync())
                return;

            var woodColors = new List<WoodColor>
            {
                new WoodColor { Name = "Ash Early American", ImageUrl = "/assets/images/woodWithoutBackground/AshEarlyAmerican-removebg-preview.png" },
                new WoodColor { Name = "Ash English Chestnut", ImageUrl = "/assets/images/woodWithoutBackground/AshEnglishChestnut-removebg-preview.png" },
                new WoodColor { Name = "Ash Red Mahogany", ImageUrl = "/assets/images/woodWithoutBackground/AshRedMahagony-removebg-preview.png" },
                new WoodColor { Name = "Dark Walnut", ImageUrl = "/assets/images/woodWithoutBackground/DarkWainut-removebg-preview.png" },
                new WoodColor { Name = "Early American", ImageUrl = "/assets/images/woodWithoutBackground/EarlyAmircan-removebg-preview.png" },
                new WoodColor { Name = "Ebony", ImageUrl = "/assets/images/woodWithoutBackground/Ebony-removebg-preview.png" },
                new WoodColor { Name = "English Chestnut", ImageUrl = "/assets/images/woodWithoutBackground/EnglishChestnut-removebg-preview.png" },
                new WoodColor { Name = "Jacobean", ImageUrl = "/assets/images/woodWithoutBackground/Jacobean-removebg-preview.png" },
                new WoodColor { Name = "Red Mahogany", ImageUrl = "/assets/images/woodWithoutBackground/RedMahagony-removebg-preview.png" },
            };

            foreach (var wc in woodColors)
            {
                context.WoodColors.Add(wc);
            }

            await context.SaveChangesAsync();
        }
    }
}
