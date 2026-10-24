using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations;

public class ShippingService : IShippingService
{
    private readonly IApplicationDbContext _context;

    public ShippingService(IApplicationDbContext context) => _context = context;

    public Task<List<ShippingRate>> GetRatesAsync() =>
        _context.ShippingRates.AsNoTracking().Where(r => !ShippingRate.UnservedGovernorates.Contains(r.Governorate)).OrderBy(r => r.Governorate).ToListAsync();

    public async Task SaveRatesAsync(IDictionary<int, decimal> pricesById)
    {
        var rates = await _context.ShippingRates.ToListAsync();
        foreach (var rate in rates)
            if (pricesById.TryGetValue(rate.Id, out var price))
                rate.Price = Math.Max(0, price);
        await _context.SaveChangesAsync();
    }
}
