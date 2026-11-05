using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using EaglesTeam.Services.DTOs;
using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations
{
    public class AnalyticsService : IAnalyticsService
    {
        private readonly IApplicationDbContext _context;

        public AnalyticsService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task TrackAsync(string visitorId, PageViewType type, int? productId, string? referrer)
        {
            _context.PageViews.Add(new PageView
            {
                VisitorId = visitorId,
                PageType = type,
                ProductId = productId,
                ViewDate = DateTime.Now,
                Referrer = referrer is { Length: > 300 } ? referrer[..300] : referrer
            });
            await _context.SaveChangesAsync();
        }

        public async Task<AnalyticsReport> GetReportAsync(DateTime from, DateTime to)
        {
            var start = from.Date;
            var end = to.Date.AddDays(1);

            var views = await _context.PageViews.AsNoTracking()
                .Where(v => v.ViewDate >= start && v.ViewDate < end)
                .Select(v => new { v.VisitorId, v.PageType, v.ProductId, v.ViewDate })
                .ToListAsync();

            PageStat Stat(PageViewType t)
            {
                var q = views.Where(v => v.PageType == t).ToList();
                return new PageStat { Views = q.Count, UniqueVisitors = q.Select(v => v.VisitorId).Distinct().Count() };
            }

            int Unique(PageViewType t) => views.Where(v => v.PageType == t).Select(v => v.VisitorId).Distinct().Count();

            var report = new AnalyticsReport
            {
                From = start,
                To = end.AddDays(-1),
                TotalUniqueVisitors = views.Select(v => v.VisitorId).Distinct().Count(),
                Home = Stat(PageViewType.Home),
                Shop = Stat(PageViewType.Shop),
                Cart = Stat(PageViewType.Cart),
                ProductViewers = Unique(PageViewType.Product),
                AddToCartVisitors = Unique(PageViewType.AddToCart),
                CheckoutVisitors = Unique(PageViewType.Checkout),
                OrderPlacedVisitors = Unique(PageViewType.OrderPlaced),
                OrdersCreated = await _context.Orders.CountAsync(o => o.OrderDate >= start && o.OrderDate < end)
            };

            var names = await _context.Products.IgnoreQueryFilters().AsNoTracking()
                .ToDictionaryAsync(p => p.Id, p => p.Name);

            report.Products = views
                .Where(v => v.ProductId != null && (v.PageType == PageViewType.Product || v.PageType == PageViewType.AddToCart))
                .GroupBy(v => v.ProductId!.Value)
                .Select(g => new ProductStat
                {
                    ProductId = g.Key,
                    ProductName = names.TryGetValue(g.Key, out var n) ? n : $"Product #{g.Key}",
                    Views = g.Count(v => v.PageType == PageViewType.Product),
                    UniqueVisitors = g.Where(v => v.PageType == PageViewType.Product).Select(v => v.VisitorId).Distinct().Count(),
                    AddToCartVisitors = g.Where(v => v.PageType == PageViewType.AddToCart).Select(v => v.VisitorId).Distinct().Count()
                })
                .OrderByDescending(p => p.UniqueVisitors).ThenByDescending(p => p.Views)
                .ToList();

            report.Days = views.GroupBy(v => v.ViewDate.Date)
                .OrderByDescending(g => g.Key)
                .Select(g =>
                {
                    int U(PageViewType t) => g.Where(v => v.PageType == t).Select(v => v.VisitorId).Distinct().Count();
                    return new DailyStat
                    {
                        Date = g.Key,
                        HomeVisitors = U(PageViewType.Home),
                        ShopVisitors = U(PageViewType.Shop),
                        ProductVisitors = U(PageViewType.Product),
                        CheckoutVisitors = U(PageViewType.Checkout),
                        OrderPlacedVisitors = U(PageViewType.OrderPlaced)
                    };
                }).ToList();

            return report;
        }
    }
}
