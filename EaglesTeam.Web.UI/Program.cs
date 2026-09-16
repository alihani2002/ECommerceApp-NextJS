using EaglesTeam.Infrastructure;
using EaglesTeam.Services;
using EaglesTeam.Web.UI;
using EaglesTeam.Infrastructure.Data;
using EaglesTeam.Web.UI.Middlewares;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using EaglesTeam.Core.Entities;
using Hangfire;

var builder = WebApplication.CreateBuilder(args);
// Add services to the container.
builder.Services.AddWebUIServices(builder);
builder.Services.AddRazorPages();
builder.Services.AddSignalR();

// Register N-Tier Services
builder.Services.AddInfrastructure(builder.Configuration);
builder.Services.AddApplicationServices(builder.Configuration);

// Hangfire
builder.Services.AddHangfire(configuration => configuration
    .SetDataCompatibilityLevel(CompatibilityLevel.Version_180)
    .UseSimpleAssemblyNameTypeSerializer()
    .UseRecommendedSerializerSettings()
    .UseSqlServerStorage(builder.Configuration.GetConnectionString("DefaultConnection")));

builder.Services.AddHangfireServer();

//builder.Services.AddAuthentication()
//    .AddGoogle(options =>
//    {
//        options.ClientId = builder.Configuration["Authentication:Google:ClientId"] ?? "placeholder-id";
//        options.ClientSecret = builder.Configuration["Authentication:Google:ClientSecret"] ?? "placeholder-secret";
//    });

var app = builder.Build();

// =======================================
// Apply Seed
// =======================================
using (var scope = app.Services.CreateScope())
{
    var services = scope.ServiceProvider;
    try
    {
        var db = services.GetRequiredService<ApplicationDbContext>();
        await db.Database.MigrateAsync();

        var roleManager = services.GetRequiredService<RoleManager<IdentityRole>>();
        var userManager = services.GetRequiredService<UserManager<ApplicationUser>>();
        
        await EaglesTeam.Web.UI.Seeds.DefaultRoles.SeedAsync(roleManager);
        await EaglesTeam.Web.UI.Seeds.DefaultUsers.SeedAdminUserAsync(userManager);

        var dbContext = services.GetRequiredService<EaglesTeam.Core.Interfaces.IApplicationDbContext>();
        await EaglesTeam.Web.UI.Seeds.DefaultWoodColors.SeedAsync(dbContext);
    }
    catch (Exception ex)
    {
        var logger = services.GetRequiredService<ILogger<Program>>();
        logger.LogError(ex, "An error occurred while seeding the database.");
    }
}

// Configure the HTTP request pipeline.
if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
    // The default HSTS value is 30 days. You may want to change this for production scenarios, see https://aka.ms/aspnetcore-hsts.
    app.UseHsts();
}

app.UseHttpsRedirection();
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        ctx.Context.Response.Headers.Append("Cache-Control", "public, max-age=31536000");
    }
});

app.UseVisitorTracking();

app.UseRouting();

var supportedCultures = new[] { "en", "ar" };
var localizationOptions = new RequestLocalizationOptions()
    .SetDefaultCulture("en")
    .AddSupportedCultures(supportedCultures)
    .AddSupportedUICultures(supportedCultures);

app.UseRequestLocalization(localizationOptions);

app.UseAuthentication();
app.UseAuthorization();

app.UseHangfireDashboard();
RecurringJob.AddOrUpdate<EaglesTeam.Services.BackgroundJobs.CouponExpirationJob>(
    "coupon-expiration",
    job => job.ExecuteAsync(),
    Cron.Hourly); // Run hourly or as needed

app.MapStaticAssets();
app.MapRazorPages();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}")
    .WithStaticAssets();

app.MapHub<EaglesTeam.Web.UI.Hubs.OrderHub>("/orderHub");

app.Run();
