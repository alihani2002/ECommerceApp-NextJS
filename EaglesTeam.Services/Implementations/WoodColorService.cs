using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations
{
    public class WoodColorService : IWoodColorService
    {
        private readonly IApplicationDbContext _context;

        public WoodColorService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task<IEnumerable<WoodColor>> GetAllWoodColorsAsync()
        {
            return await _context.WoodColors.ToListAsync();
        }

        public async Task<WoodColor?> GetWoodColorByIdAsync(int id)
        {
            return await _context.WoodColors.FindAsync(id);
        }
    }
}
