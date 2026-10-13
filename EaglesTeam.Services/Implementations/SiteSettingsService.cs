using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations;

public class SiteSettingsService : ISiteSettingsService
{
    private readonly IApplicationDbContext _context;
    public SiteSettingsService(IApplicationDbContext context) => _context = context;

    public async Task<SiteSettings> GetAsync()
    {
        var settings = await _context.SiteSettings.SingleOrDefaultAsync();
        if (settings != null) return settings;

        settings = new SiteSettings();
        _context.SiteSettings.Add(settings);
        await _context.SaveChangesAsync();
        return settings;
    }

    public async Task SaveAsync(SiteSettings settings)
    {
        settings.UpdatedAtUtc = DateTime.UtcNow;
        if (settings.Id == 0)
            _context.SiteSettings.Add(settings);
        else
            _context.SiteSettings.Update(settings);
        await _context.SaveChangesAsync();
    }
}
