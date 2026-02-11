using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces
{
    public interface IWoodColorService
    {
        Task<IEnumerable<WoodColor>> GetAllWoodColorsAsync();
        Task<WoodColor?> GetWoodColorByIdAsync(int id);
    }
}
