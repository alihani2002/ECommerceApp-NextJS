using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces
{
    public interface ICouponService
    {
        Task CreateCouponAsync(Coupon coupon);
        Task<Coupon?> GetCouponByCodeAsync(string code);
        Task<IEnumerable<Coupon>> GetAllCouponsAsync();
        Task DeleteCouponAsync(int id);
        
        /// <summary>
        /// Validates a coupon for a specific cart or generally.
        /// Returns true if valid, false otherwise.
        /// </summary>
        Task<bool> ValidateCouponAsync(string code, int? productId = null);

        /// <summary>
        /// Background job method to deactivate expired coupons.
        /// </summary>
        Task DeactivateExpiredCouponsAsync();

        Task<Coupon?> GetCouponByIdAsync(int id);
        Task UpdateCouponAsync(Coupon coupon);
        Task ToggleCouponStatusAsync(int id);
    }
}
