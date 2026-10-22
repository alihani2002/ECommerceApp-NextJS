using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations;

public class SiteSettingsService : ISiteSettingsService
{
    private readonly IApplicationDbContext _context;
    // The service is scoped, so this keeps the settings query to once per HTTP request.
    // The shared layout, navbar, and individual pages all use these settings.
    private SiteSettings? _cachedSettings;

    public SiteSettingsService(IApplicationDbContext context) => _context = context;

    public async Task<SiteSettings> GetAsync()
    {
        if (_cachedSettings != null) return _cachedSettings;

        // Site settings are a singleton in the application. Older databases can
        // contain duplicate rows, so select the original record deterministically
        // instead of failing the entire storefront.
        var settings = await _context.SiteSettings
            .OrderBy(s => s.Id)
            .FirstOrDefaultAsync();
        if (settings != null) return _cachedSettings = settings;

        settings = new SiteSettings();
        _context.SiteSettings.Add(settings);
        await _context.SaveChangesAsync();
        return _cachedSettings = settings;
    }

    public async Task SaveAsync(SiteSettings settings)
    {
        settings.UpdatedAtUtc = DateTime.UtcNow;
        if (settings.Id == 0)
            _context.SiteSettings.Add(settings);
        else
            _context.SiteSettings.Update(settings);
        await _context.SaveChangesAsync();
        _cachedSettings = settings;
    }
}
