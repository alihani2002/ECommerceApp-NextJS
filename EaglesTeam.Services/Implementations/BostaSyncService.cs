using EaglesTeam.Services.Interfaces;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace EaglesTeam.Services.Implementations
{
    /// <summary>
    /// Safety net for the Bosta webhook: every 30 minutes it pulls the latest state of all unfinished
    /// Bosta orders, so order statuses stay correct even if a webhook was missed.
    /// </summary>
    public class BostaSyncService : BackgroundService
    {
        private static readonly TimeSpan Interval = TimeSpan.FromMinutes(30);
        private readonly IServiceScopeFactory _scopeFactory;
        private readonly ILogger<BostaSyncService> _logger;

        public BostaSyncService(IServiceScopeFactory scopeFactory, ILogger<BostaSyncService> logger)
        {
            _scopeFactory = scopeFactory;
            _logger = logger;
        }

        protected override async Task ExecuteAsync(CancellationToken stoppingToken)
        {
            try { await Task.Delay(TimeSpan.FromMinutes(2), stoppingToken); }
            catch (OperationCanceledException) { return; }

            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    using var scope = _scopeFactory.CreateScope();
                    var updated = await scope.ServiceProvider.GetRequiredService<IBostaService>().SyncActiveShipmentsAsync();
                    if (updated > 0) _logger.LogInformation("Bosta sync refreshed {Count} order(s).", updated);
                }
                catch (Exception ex)
                {
                    _logger.LogError(ex, "Bosta shipment sync failed.");
                }

                try { await Task.Delay(Interval, stoppingToken); }
                catch (OperationCanceledException) { return; }
            }
        }
    }
}
