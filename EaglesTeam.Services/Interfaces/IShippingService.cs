using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces;

public interface IShippingService
{
    Task<List<ShippingRate>> GetRatesAsync();
    Task SaveRatesAsync(IDictionary<int, decimal> pricesById);
}
