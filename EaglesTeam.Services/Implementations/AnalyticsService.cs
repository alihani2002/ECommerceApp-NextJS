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

            var inRange = _context.PageViews.AsNoTracking().Where(v => v.ViewDate >= start && v.ViewDate < end);

            // Aggregate in SQL so large date ranges don't load every row into memory.
            var byType = (await inRange
                .GroupBy(v => v.PageType)
                .Select(g => new { Type = g.Key, Views = g.Count(), Unique = g.Select(v => v.VisitorId).Distinct().Count() })
                .ToListAsync())
                .ToDictionary(x => x.Type);

            PageStat Stat(PageViewType t) =>
                byType.TryGetValue(t, out var x) ? new PageStat { Views = x.Views, UniqueVisitors = x.Unique } : new PageStat();

            var report = new AnalyticsReport
            {
                From = start,
                To = end.AddDays(-1),
                TotalUniqueVisitors = await inRange.Select(v => v.VisitorId).Distinct().CountAsync(),
                Home = Stat(PageViewType.Home),
                Shop = Stat(PageViewType.Shop),
                Cart = Stat(PageViewType.Cart),
                ProductViewers = Stat(PageViewType.Product).UniqueVisitors,
                AddToCartVisitors = Stat(PageViewType.AddToCart).UniqueVisitors,
                CheckoutVisitors = Stat(PageViewType.Checkout).UniqueVisitors,
                OrderPlacedVisitors = Stat(PageViewType.OrderPlaced).UniqueVisitors,
                OrdersCreated = await _context.Orders.CountAsync(o => o.OrderDate >= start && o.OrderDate < end)
            };

            var productRows = await inRange
                .Where(v => v.ProductId != null && (v.PageType == PageViewType.Product || v.PageType == PageViewType.AddToCart))
                .GroupBy(v => new { ProductId = v.ProductId!.Value, v.PageType })
                .Select(g => new { g.Key.ProductId, g.Key.PageType, Views = g.Count(), Unique = g.Select(v => v.VisitorId).Distinct().Count() })
                .ToListAsync();

            var names = await _context.Products.IgnoreQueryFilters().AsNoTracking()
                .ToDictionaryAsync(p => p.Id, p => p.Name);

            report.Products = productRows.GroupBy(r => r.ProductId)
                .Select(g => new ProductStat
                {
                    ProductId = g.Key,
                    ProductName = names.TryGetValue(g.Key, out var n) ? n : $"Product #{g.Key}",
                    Views = g.Where(r => r.PageType == PageViewType.Product).Sum(r => r.Views),
                    UniqueVisitors = g.Where(r => r.PageType == PageViewType.Product).Sum(r => r.Unique),
                    AddToCartVisitors = g.Where(r => r.PageType == PageViewType.AddToCart).Sum(r => r.Unique)
                })
                .OrderByDescending(p => p.UniqueVisitors).ThenByDescending(p => p.Views)
                .ToList();

            var dayRows = await inRange
                .GroupBy(v => new { Day = v.ViewDate.Date, v.PageType })
                .Select(g => new { g.Key.Day, g.Key.PageType, Unique = g.Select(v => v.VisitorId).Distinct().Count() })
                .ToListAsync();

            report.Days = dayRows.GroupBy(r => r.Day)
                .OrderByDescending(g => g.Key)
                .Select(g =>
                {
                    int U(PageViewType t) => g.Where(r => r.PageType == t).Sum(r => r.Unique);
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
