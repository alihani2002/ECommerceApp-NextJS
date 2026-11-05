using Microsoft.Extensions.DependencyInjection;
using EaglesTeam.Services.Interfaces;
using EaglesTeam.Services.Implementations;
using EaglesTeam.Services.DTOs;

namespace EaglesTeam.Services
{
    public static class ServiceRegistration
    {
        public static void AddApplicationServices(this IServiceCollection services, Microsoft.Extensions.Configuration.IConfiguration configuration)
        {
            // Options
            services.Configure<MailjetSettings>(configuration.GetSection("MailjetSettings"));
            services.Configure<TelegramSettings>(configuration.GetSection("TelegramSettings"));

            // Services
            services.AddHttpClient<ITelegramService, TelegramNotificationService>();
            services.AddHttpClient<IBostaService, BostaService>();
            services.AddHostedService<BostaRateUpdaterService>();
            services.AddHostedService<BostaSyncService>();
            services.AddScoped<IEmailService, NullEmailService>();
            services.AddScoped<IImageStorageService, ImageStorageService>();
            services.AddScoped<ICategoryService, CategoryService>();
            services.AddScoped<IProductService, ProductService>();
            services.AddScoped<ICartService, CartService>();
            services.AddScoped<IOrderService, OrderService>(); 
            services.AddScoped<ICouponService, CouponService>();
            services.AddScoped<IWoodColorService, WoodColorService>();
            services.AddScoped<IVisitorService, VisitorService>();
            services.AddScoped<IAnalyticsService, AnalyticsService>();
            services.AddScoped<ISiteSettingsService, SiteSettingsService>();
            services.AddScoped<IShippingService, ShippingService>();
        }
    }
}
