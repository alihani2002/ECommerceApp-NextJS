using EaglesTeam.Core.Entities;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace EaglesTeam.Web.UI.Filters
{
    /// <summary>
    /// Records storefront page views (home, shop, product, cart, checkout, order placed)
    /// and add-to-cart events server-side so they appear in the admin analytics page.
    /// </summary>
    public class PageViewTrackingFilter : IAsyncActionFilter
    {
        private static readonly string[] BotMarkers = { "bot", "crawl", "spider", "slurp", "facebookexternalhit", "preview" };
        private readonly IAnalyticsService _analytics;
        private readonly ILogger<PageViewTrackingFilter> _logger;

        public PageViewTrackingFilter(IAnalyticsService analytics, ILogger<PageViewTrackingFilter> logger)
        {
            _analytics = analytics;
            _logger = logger;
        }

        public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
        {
            var executed = await next();

            try
            {
                if (executed.Exception != null && !executed.ExceptionHandled) return;
                if (executed.Result is NotFoundResult or StatusCodeResult) return;

                var http = context.HttpContext;
                var userAgent = http.Request.Headers.UserAgent.ToString();
                if (string.IsNullOrEmpty(userAgent) ||
                    BotMarkers.Any(m => userAgent.Contains(m, StringComparison.OrdinalIgnoreCase))) return;
                if (http.User.IsInRole("Admin")) return;

                var visitorId = http.Items["visitor_id"] as string ?? http.Request.Cookies["visitor_id"];
                if (string.IsNullOrEmpty(visitorId)) return;

                var controller = context.RouteData.Values["controller"]?.ToString();
                var action = context.RouteData.Values["action"]?.ToString();
                var isGet = HttpMethods.IsGet(http.Request.Method);
                var isPost = HttpMethods.IsPost(http.Request.Method);

                PageViewType? type = null;
                int? productId = null;

                switch ((controller, action))
                {
                    case ("Home", "Index") when isGet:
                        type = PageViewType.Home;
                        break;
                    case ("Shop", "Index") when isGet:
                        type = PageViewType.Shop;
                        break;
                    case ("Shop", "Details") when isGet:
                        type = PageViewType.Product;
                        productId = IntValue(context, "id");
                        break;
                    case ("Cart", "Index") when isGet:
                        type = PageViewType.Cart;
                        break;
                    case ("Cart", "Checkout") when isGet:
                        type = PageViewType.Checkout;
                        break;
                    case ("Cart", "BuyNow") when isGet:
                        type = PageViewType.Checkout;
                        productId = IntValue(context, "productId");
                        break;
                    case ("Cart", "OrderConfirmation") when isGet:
                        type = PageViewType.OrderPlaced;
                        break;
                    case ("Cart", "AddToCart") when isPost:
                    case ("Cart", "AddToCartJson") when isPost:
                        type = PageViewType.AddToCart;
                        productId = IntValue(context, "productId");
                        break;
                }

                if (type == null) return;

                // A page that redirects away (e.g. empty cart -> shop) was not really viewed.
                if (type != PageViewType.AddToCart &&
                    executed.Result is RedirectResult or RedirectToActionResult or RedirectToRouteResult) return;

                // AddToCartJson reports failures (e.g. out of stock) as { success = false }.
                if (executed.Result is JsonResult { Value: { } json } &&
                    json.GetType().GetProperty("success")?.GetValue(json) is false) return;

                var referrer = http.Request.Headers.Referer.ToString();
                await _analytics.TrackAsync(visitorId, type.Value, productId, string.IsNullOrEmpty(referrer) ? null : referrer);
            }
            catch (Exception ex)
            {
                // Tracking must never break the storefront.
                _logger.LogWarning(ex, "Page view tracking failed");
            }
        }

        private static int? IntValue(ActionExecutingContext context, string key) =>
            context.ActionArguments.TryGetValue(key, out var v) && v is int i ? i : null;
    }
}
