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
        // Site settings are a singleton in the application. Older databases can
        // contain duplicate rows, so select the original record deterministically
        // instead of failing the entire storefront.
        var settings = await _context.SiteSettings
            .OrderBy(s => s.Id)
            .FirstOrDefaultAsync();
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
