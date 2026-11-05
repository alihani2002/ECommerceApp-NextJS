using Microsoft.EntityFrameworkCore;
using EaglesTeam.Core.Entities;

namespace EaglesTeam.Core.Interfaces
{
    public interface IApplicationDbContext
    {
        DbSet<Category> Categories { get; }
        DbSet<Product> Products { get; }
        DbSet<CartItem> CartItems { get; }
        DbSet<Order> Orders { get; }
        DbSet<OrderItem> OrderItems { get; }
        DbSet<ProductImage> ProductImages { get; }
        DbSet<ProductSize> ProductSizes { get; }
        DbSet<Coupon> Coupons { get; }
        DbSet<Visitor> Visitors { get; }
        DbSet<WoodColor> WoodColors { get; }
        DbSet<SiteSettings> SiteSettings { get; }
        DbSet<ShippingRate> ShippingRates { get; }
        DbSet<TelegramOrderMessage> TelegramOrderMessages { get; }
        DbSet<PageView> PageViews { get; }

        int SaveChanges();
        Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
    }
}
