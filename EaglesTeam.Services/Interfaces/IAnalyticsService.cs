using EaglesTeam.Core.Entities;
using EaglesTeam.Services.DTOs;

namespace EaglesTeam.Services.Interfaces
{
    public interface IAnalyticsService
    {
        Task TrackAsync(string visitorId, PageViewType type, int? productId, string? referrer);

        /// <summary>Report for the inclusive date range [from, to].</summary>
        Task<AnalyticsReport> GetReportAsync(DateTime from, DateTime to);
    }
}
