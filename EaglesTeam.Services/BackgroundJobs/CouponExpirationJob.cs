using EaglesTeam.Services.Interfaces;
using Hangfire;

namespace EaglesTeam.Services.BackgroundJobs
{
    public class CouponExpirationJob
    {
        private readonly ICouponService _couponService;

        public CouponExpirationJob(ICouponService couponService)
        {
            _couponService = couponService;
        }

        public async Task ExecuteAsync()
        {
            await _couponService.DeactivateExpiredCouponsAsync();
        }
    }
}
