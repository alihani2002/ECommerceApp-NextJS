using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;

namespace EaglesTeam.Infrastructure.Data
{
    public class ApplicationDbContext : IdentityDbContext<ApplicationUser>, IApplicationDbContext
    {
        public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
            : base(options)
        {
        }

        public DbSet<Category> Categories { get; set; }
        public DbSet<Product> Products { get; set; }
        public DbSet<CartItem> CartItems { get; set; }
        public DbSet<Order> Orders { get; set; }
        public DbSet<OrderItem> OrderItems { get; set; }
        public DbSet<ProductImage> ProductImages { get; set; }
        public DbSet<ProductSize> ProductSizes { get; set; }
        public DbSet<Coupon> Coupons { get; set; }
        public DbSet<WoodColor> WoodColors { get; set; }
        public DbSet<Visitor> Visitors { get; set; }
        public DbSet<SiteSettings> SiteSettings { get; set; }
        public DbSet<ShippingRate> ShippingRates { get; set; }
        public DbSet<TelegramOrderMessage> TelegramOrderMessages { get; set; }
        public DbSet<PageView> PageViews { get; set; }

        protected override void OnModelCreating(ModelBuilder modelBuilder)
        {
            base.OnModelCreating(modelBuilder);
            // Global Query Filter for Soft Delete
            modelBuilder.Entity<Category>().HasQueryFilter(e => !e.IsDeleted);
            modelBuilder.Entity<Product>().HasQueryFilter(e => !e.IsDeleted);

            modelBuilder.Entity<ShippingRate>(e =>
            {
                e.HasIndex(r => r.Governorate).IsUnique();
                e.Property(r => r.Price).HasColumnType("decimal(18,2)");
                e.HasData(ShippingRate.DefaultRates.Select((r, i) => new ShippingRate { Id = i + 1, Governorate = r.Name, Price = r.Price }));
            });

            // Keep the runtime model aligned with the existing migration/schema.
            // This setting is a percentage in the 0–1 range and needs two decimals.
            modelBuilder.Entity<SiteSettings>()
                .Property(s => s.HeroOverlayOpacity)
                .HasColumnType("decimal(18,2)");

            modelBuilder.Entity<PageView>(e =>
            {
                e.HasIndex(v => new { v.ViewDate, v.PageType });
                e.HasIndex(v => new { v.ProductId, v.ViewDate });
            });

            modelBuilder.Entity<TelegramOrderMessage>(e =>
            {
                e.Property(m => m.ChatId).HasMaxLength(64);
                e.HasOne<Order>().WithMany().HasForeignKey(m => m.OrderId).OnDelete(DeleteBehavior.Cascade);
            });
        }
    }
}
