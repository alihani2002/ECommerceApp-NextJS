namespace EaglesTeam.Services.Interfaces
{
    public interface IVisitorService
    {
        Task TrackVisitorAsync(string visitorId, string? ipAddress, string? userAgent);
        Task<int> GetTodayVisitorCountAsync();
        Task<int> GetTotalVisitorCountAsync();
    }
}
