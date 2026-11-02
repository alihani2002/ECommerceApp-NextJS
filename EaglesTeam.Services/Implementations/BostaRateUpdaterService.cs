using EaglesTeam.Services.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace EaglesTeam.Services.Implementations
{
    /// <summary>Refreshes the governorate shipping prices from Bosta every day at 06:00 Egypt time.</summary>
    public class BostaRateUpdaterService : BackgroundService
    {
        private static readonly TimeSpan RunAt = TimeSpan.FromHours(6);
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<BostaRateUpdaterService> _logger;

        public BostaRateUpdaterService(IServiceScopeFactory scopeFactory, ILogger<BostaRateUpdaterService> logger)
        {
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                try { await Task.Delay(DelayUntilNextRun(), stoppingToken); }
                catch (OperationCanceledException) { return; }

                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    var settings = await scope.ServiceProvider.GetRequiredService<ISiteSettingsService>().GetAsync();
                    if (!settings.BostaEnabled || !settings.BostaAutoUpdateRates) continue;

                    var (success, message) = await scope.ServiceProvider.GetRequiredService<IBostaService>().RefreshShippingRatesAsync();
                    _logger.LogInformation("Bosta shipping rate refresh (success={Success}): {Message}", success, message);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Bosta shipping rate refresh failed.");
                }
            }
        }

        private static TimeSpan DelayUntilNextRun()
        {
            TimeZoneInfo zone;
            try { zone = TimeZoneInfo.FindSystemTimeZoneById("Egypt Standard Time"); }
            catch (TimeZoneNotFoundException)
            {
                try { zone = TimeZoneInfo.FindSystemTimeZoneById("Africa/Cairo"); }
                catch (TimeZoneNotFoundException) { zone = TimeZoneInfo.Utc; }
            }

            var now = TimeZoneInfo.ConvertTime(DateTimeOffset.UtcNow, zone);
            var next = new DateTimeOffset(now.Date + RunAt, now.Offset);
            if (next <= now) next = next.AddDays(1);
            return next - now;
        }
    }
}
