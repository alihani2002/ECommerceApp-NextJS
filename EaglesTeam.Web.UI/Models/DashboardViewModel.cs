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
    }
}
