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
        if (settings != null)
        {
            bool hasChanges = false;
            if (string.IsNullOrWhiteSpace(settings.GoogleVerificationCode))
            {
                settings.GoogleVerificationCode = "s0XL8jxZNPYhEpcI6OVqwoK1xw6TOAIsNdJkD-2UoGw";
                hasChanges = true;
            }
            if (string.IsNullOrWhiteSpace(settings.MetaKeywords))
            {
                settings.MetaKeywords = "agha, agha eg, agha clothes, آغا, ملابس آغا, hoodies, oversized t-shirts, streetwear egypt, online shopping egypt, تيشرتات, هوديز رجالي";
                hasChanges = true;
            }
            if (string.IsNullOrWhiteSpace(settings.CanonicalDomain))
            {
                settings.CanonicalDomain = "https://agha-eg.tryasp.net";
                hasChanges = true;
            }
            if (string.IsNullOrWhiteSpace(settings.FaviconUrl) || settings.FaviconUrl == "/favicon.ico")
            {
                settings.FaviconUrl = "/uploads/site-settings/agha-favicon.png";
                hasChanges = true;
            }
            if (string.IsNullOrWhiteSpace(settings.LogoUrl))
            {
                settings.LogoUrl = "/uploads/site-settings/agha-favicon.png";
                hasChanges = true;
            }
            if (!settings.EnableSearchEngineIndexing && settings.UpdatedAtUtc < DateTime.UtcNow.AddMinutes(-2))
            {
                settings.EnableSearchEngineIndexing = true;
                hasChanges = true;
            }
            if (hasChanges)
            {
                _context.SiteSettings.Update(settings);
                await _context.SaveChangesAsync();
            }
            return _cachedSettings = settings;
        }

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
