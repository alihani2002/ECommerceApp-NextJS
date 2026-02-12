using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations
{
    public class CouponService : ICouponService
    {
        private readonly IApplicationDbContext _context;

        public CouponService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task CreateCouponAsync(Coupon coupon)
        {
            _context.Coupons.Add(coupon);
            await _context.SaveChangesAsync();
        }

        public async Task<Coupon?> GetCouponByCodeAsync(string code)
        {
            return await _context.Coupons
                .Include(c => c.Product)
                .FirstOrDefaultAsync(c => c.Code == code);
        }

        public async Task<IEnumerable<Coupon>> GetAllCouponsAsync()
        {
            return await _context.Coupons.Include(c => c.Product).ToListAsync();
        }

        public async Task DeleteCouponAsync(int id)
        {
            var coupon = await _context.Coupons.FindAsync(id);
            if (coupon != null)
            {
                _context.Coupons.Remove(coupon);
                await _context.SaveChangesAsync();
            }
        }

        public async Task<bool> ValidateCouponAsync(string code, int? productId = null)
        {
            var coupon = await GetCouponByCodeAsync(code);
            if (coupon == null) return false;

            if (!coupon.IsActive) return false;
            
            var now = DateTime.UtcNow; // Or local time if preferred, assuming UTC for server consistency
            if (now < coupon.StartDate || now > coupon.EndDate) return false;

            // If global, it's valid for any product
            if (coupon.IsGlobal) return true;

            // If product-specific, validate against productId
            if (productId.HasValue && coupon.ProductId.HasValue)
            {
                return coupon.ProductId == productId.Value;
            }
            
            // If we are validating generally (no product context) but it's product specific, 
            // the coupon itself is "valid" but might not apply to the current cart.
            // For simple boolean check, we'll return true if it's broadly valid.
            // But usually this method is called within context.
            // Let's stricter: If productId is provided, check match. 
            // If productId is NOT provided, and coupon IS product specific, it's technically valid to EXIST,
            // but might be rejected by Cart logic if Cart doesn't contain the product.
            
             return true; 
        }

        public async Task DeactivateExpiredCouponsAsync()
        {
            var expiredCoupons = await _context.Coupons
                .Where(c => c.IsActive && c.EndDate < DateTime.UtcNow)
                .ToListAsync();

            if (expiredCoupons.Any())
            {
                foreach (var coupon in expiredCoupons)
                {
                    coupon.IsActive = false;
                }
                await _context.SaveChangesAsync();
            }
        }

        public async Task<Coupon?> GetCouponByIdAsync(int id)
        {
            return await _context.Coupons
                .Include(c => c.Product)
                .FirstOrDefaultAsync(c => c.Id == id);
        }

        public async Task UpdateCouponAsync(Coupon coupon)
        {
            _context.Coupons.Update(coupon);
            await _context.SaveChangesAsync();
        }

        public async Task ToggleCouponStatusAsync(int id)
        {
            var coupon = await _context.Coupons.FindAsync(id);
            if (coupon != null)
            {
                coupon.IsActive = !coupon.IsActive;
                await _context.SaveChangesAsync();
            }
        }
    }
}
