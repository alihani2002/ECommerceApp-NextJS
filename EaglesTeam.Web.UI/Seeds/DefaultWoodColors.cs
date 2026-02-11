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
                new WoodColor { Name = "Ash Early American", ImageUrl = "/assests/images/woodWithoutBackground/AshEarlyAmerican-removebg-preview.png" },
                new WoodColor { Name = "Ash English Chestnut", ImageUrl = "/assests/images/woodWithoutBackground/AshEnglishChestnut-removebg-preview.png" },
                new WoodColor { Name = "Ash Red Mahogany", ImageUrl = "/assests/images/woodWithoutBackground/AshRedMahagony-removebg-preview.png" },
                new WoodColor { Name = "Dark Walnut", ImageUrl = "/assests/images/woodWithoutBackground/DarkWainut-removebg-preview.png" },
                new WoodColor { Name = "Early American", ImageUrl = "/assests/images/woodWithoutBackground/EarlyAmircan-removebg-preview.png" },
                new WoodColor { Name = "Ebony", ImageUrl = "/assests/images/woodWithoutBackground/Ebony-removebg-preview.png" },
                new WoodColor { Name = "English Chestnut", ImageUrl = "/assests/images/woodWithoutBackground/EnglishChestnut-removebg-preview.png" },
                new WoodColor { Name = "Jacobean", ImageUrl = "/assests/images/woodWithoutBackground/Jacobean-removebg-preview.png" },
                new WoodColor { Name = "Red Mahogany", ImageUrl = "/assests/images/woodWithoutBackground/RedMahagony-removebg-preview.png" },
            };

            foreach (var wc in woodColors)
            {
                context.WoodColors.Add(wc);
            }

            await context.SaveChangesAsync();
        }
    }
}
