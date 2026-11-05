namespace EaglesTeam.Services.DTOs
{
    public class PageStat
    {
        public int Views { get; set; }
        public int UniqueVisitors { get; set; }
    }

    public class ProductStat
    {
        public int ProductId { get; set; }
        public string ProductName { get; set; } = string.Empty;
        public int Views { get; set; }
        public int UniqueVisitors { get; set; }
        public int AddToCartVisitors { get; set; }
    }

    public class DailyStat
    {
        public DateTime Date { get; set; }
        public int HomeVisitors { get; set; }
        public int ShopVisitors { get; set; }
        public int ProductVisitors { get; set; }
        public int CheckoutVisitors { get; set; }
        public int OrderPlacedVisitors { get; set; }
    }

    public class AnalyticsReport
    {
        public DateTime From { get; set; }
        public DateTime To { get; set; }
        public int TotalUniqueVisitors { get; set; }
        public PageStat Home { get; set; } = new();
        public PageStat Shop { get; set; } = new();
        public PageStat Cart { get; set; } = new();
        public int ProductViewers { get; set; }
        public int AddToCartVisitors { get; set; }
        public int CheckoutVisitors { get; set; }
        public int OrderPlacedVisitors { get; set; }
        public int OrdersCreated { get; set; }
        public List<ProductStat> Products { get; set; } = new();
        public List<DailyStat> Days { get; set; } = new();
    }
}
