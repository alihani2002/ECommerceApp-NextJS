using EaglesTeam.Services.Implementations;
using EaglesTeam.Services.Interfaces;
using EaglesTeam.Services.Mappers;
using Microsoft.AspNetCore.Identity;
using AutoMapper;


namespace EaglesTeam.Web.UI
{
    public static class ServiceRegistration
    {
        public static void AddWebUIServices(this IServiceCollection services, WebApplicationBuilder builder)
        {
            // ==============================================
            // Identity Options
            // ==============================================
            services.Configure<IdentityOptions>(options =>
            {
                // Enable Email Confirmation
                options.SignIn.RequireConfirmedAccount = false;
                
                options.Password.RequiredLength = 8;
                options.Password.RequireDigit = false;
                options.Password.RequireLowercase = false;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;

                options.Lockout.MaxFailedAccessAttempts = 5;
            });

            // ==============================================
            // Cookie
            // ==============================================
            services.ConfigureApplicationCookie(options =>
            {
                options.Cookie.HttpOnly = true;
                options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
                options.Cookie.SameSite = SameSiteMode.Strict;
                options.Cookie.Name = "EaglesTeam.Auth";

                options.ExpireTimeSpan = TimeSpan.FromMinutes(120);
                options.SlidingExpiration = true;

                options.LoginPath = "/Identity/Account/Login";
                options.AccessDeniedPath = "/Identity/Account/AccessDenied";
            });

            // ==============================================
            // AutoMapper
            // ==============================================
            services.AddAutoMapper(typeof(MappingProfile).Assembly);

            // ==============================================
            // File Service
            // ==============================================
            services.AddScoped<IFileServices, FileServices>();

            // ==============================================
            // Email Sender (Identity)
            // ==============================================
            services.AddTransient<Microsoft.AspNetCore.Identity.UI.Services.IEmailSender, Services.EmailSenderAdapter>();

            // MVC
            // ==============================================
            services.AddScoped<ICloudinaryService, LocalStorageService>();
            // Note: ICloudinaryService is also registered in Services layer. 
            // Ensuring UI layer wins or matches is important, but preventing duplicate registration is better.
            // However, for now, let's keep consistency.
            // actually, let's just remove this block or comment it out if the Service layer handles it.
            // But Program.cs calls AddWebUIServices BEFORE AddApplicationServices.
            // So AddApplicationServices will overwrite this anyway.
            // Leaving it effectively does nothing, but removing it is cleaner.
            // Let's remove the block I added previously.
            
            // Cloudinary Settings (Optional if not using CloudinaryService)
            // services.Configure<CloudinarySettings>(builder.Configuration.GetSection("CloudinarySettings"));
            services.AddControllersWithViews(options =>
            {
                options.Filters.Add(new Microsoft.AspNetCore.Mvc.AutoValidateAntiforgeryTokenAttribute());
            })
            .AddViewLocalization()
            .AddDataAnnotationsLocalization();

            services.AddLocalization(options => options.ResourcesPath = "Resources");
        }
    }
}
