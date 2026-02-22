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
            services.Configure<CloudinarySettings>(configuration.GetSection("CloudinarySettings"));
            services.Configure<TelegramSettings>(configuration.GetSection("TelegramSettings"));

            // Services
            services.AddHttpClient<ITelegramService, TelegramNotificationService>();
            services.AddScoped<IEmailService, NullEmailService>();
            services.AddScoped<ICloudinaryService, CloudinaryService>(); 
            services.AddScoped<ICategoryService, CategoryService>();
            services.AddScoped<IProductService, ProductService>();
            services.AddScoped<ICartService, CartService>();
            services.AddScoped<IOrderService, OrderService>(); 
            services.AddScoped<ICouponService, CouponService>();
            services.AddScoped<IWoodColorService, WoodColorService>();
            services.AddScoped<IVisitorService, VisitorService>();
        }
    }
}
