using Microsoft.Extensions.DependencyInjection;
using EaglesTeam.Services.Interfaces;
using EaglesTeam.Services.Implementations;

namespace EaglesTeam.Services
{
    public static class ServiceRegistration
    {
        public static void AddApplicationServices(this IServiceCollection services)
        {
            services.AddScoped<IEmailService, EmailService>();
            // services.AddScoped<ICloudinaryService, CloudinaryService>(); 
        }
    }
}
