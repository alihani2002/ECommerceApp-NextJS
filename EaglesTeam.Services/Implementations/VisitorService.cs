using EaglesTeam.Core.Entities;
using EaglesTeam.Core.Interfaces;
using EaglesTeam.Services.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace EaglesTeam.Services.Implementations
{
    public class VisitorService : IVisitorService
    {
        private readonly IApplicationDbContext _context;

        public VisitorService(IApplicationDbContext context)
        {
            _context = context;
        }

        public async Task TrackVisitorAsync(string visitorId, string? ipAddress, string? userAgent)
        {
            var today = DateTime.Today;

            // Check if this visitor already recorded today
            var exists = await _context.Visitors
                .AnyAsync(v => v.VisitorIdentifier == visitorId && v.VisitDate == today);

            if (!exists)
            {
                var visitor = new Visitor
                {
                    VisitorIdentifier = visitorId,
                    VisitDate = today,
                    IpAddress = ipAddress,
                    UserAgent = userAgent
                };

                _context.Visitors.Add(visitor);
                await _context.SaveChangesAsync();
            }
        }

        public async Task<int> GetTodayVisitorCountAsync()
        {
            var today = DateTime.Today;
            return await _context.Visitors
                .CountAsync(v => v.VisitDate == today);
        }

        public async Task<int> GetTotalVisitorCountAsync()
        {
            // Total unique combinations of visitor + date
            return await _context.Visitors.CountAsync();
        }
    }
}
