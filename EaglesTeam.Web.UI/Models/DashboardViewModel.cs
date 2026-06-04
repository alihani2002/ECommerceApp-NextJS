using EaglesTeam.Core.Entities;

namespace EaglesTeam.Web.UI.Models
{
    public class DashboardViewModel
    {
        public int TotalOrders { get; set; }
        public int TotalProducts { get; set; }
        public int TotalCategories { get; set; }
        public int TotalUsers { get; set; }
        public IEnumerable<Order> RecentOrders { get; set; } = new List<Order>();
        public IEnumerable<Order> ActiveOrders { get; set; } = new List<Order>();
        public int TotalVisitorsToday { get; set; }
        public int TotalVisitorsAllTime { get; set; }
        public decimal TotalSales { get; set; }

        // Chart Data
        public List<ChartData> DailyOrders { get; set; } = new();
        public List<ChartData> WeeklyOrders { get; set; } = new();
        public List<ChartData> MonthlyOrders { get; set; } = new();
        public List<ChartData> YearlyOrders { get; set; } = new();
    }

    public class ChartData
    {
        public string Label { get; set; } = string.Empty;
        public int Value { get; set; }
        public decimal Revenue { get; set; }
    }
}
