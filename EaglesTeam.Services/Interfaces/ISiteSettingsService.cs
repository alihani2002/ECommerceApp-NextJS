using EaglesTeam.Core.Entities;

namespace EaglesTeam.Services.Interfaces;

public interface ISiteSettingsService
{
    Task<SiteSettings> GetAsync();
    Task SaveAsync(SiteSettings settings);
}
