using Microsoft.AspNetCore.Identity;
using EaglesTeam.Core.Entities;
using System.Security.Claims;

namespace EaglesTeam.Web.UI.Seeds
{
    public static class DefaultUsers
    {
        public static async Task SeedAdminUserAsync(UserManager<ApplicationUser> userManager)
        {
            var adminUser = new ApplicationUser
            {
                UserName = "admin@eaglesteam.com",
                Email = "admin@eaglesteam.com",
                FirstName = "Admin",
                LastName = "User",
                EmailConfirmed = true,
                PhoneNumberConfirmed = true
            };

            if (userManager.Users.All(u => u.Id != adminUser.Id))
            {
                var user = await userManager.FindByEmailAsync(adminUser.Email);
                if (user == null)
                {
                    await userManager.CreateAsync(adminUser, "P@ssword123");
                    await userManager.AddToRoleAsync(adminUser, "Admin");
                }
            }
        }
    }
}
