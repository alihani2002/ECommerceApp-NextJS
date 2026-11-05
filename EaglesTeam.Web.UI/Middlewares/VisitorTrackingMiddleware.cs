using EaglesTeam.Services.Interfaces;

namespace EaglesTeam.Web.UI.Middlewares
{
    public class VisitorTrackingMiddleware
    {
        private readonly RequestDelegate _next;
        private const string VisitorCookieName = "visitor_id";

        public VisitorTrackingMiddleware(RequestDelegate next)
        {
            _next = next;
        }

        public async Task InvokeAsync(HttpContext context, IVisitorService visitorService)
        {
            // Skip tracking for static files or admin Area if needed (though dashboard needs counts)
            // But we track guests on site.
            
            var visitorId = context.Request.Cookies[VisitorCookieName];
            
            if (string.IsNullOrEmpty(visitorId))
            {
                visitorId = Guid.NewGuid().ToString();
                context.Response.Cookies.Append(VisitorCookieName, visitorId, new CookieOptions
                {
                    Expires = DateTimeOffset.Now.AddYears(1),
                    HttpOnly = true,
                    IsEssential = true // Required for GDPR compliance if applicable
                });
            }

            // Lets downstream filters see the id even on a visitor's very first request.
            context.Items[VisitorCookieName] = visitorId;

            try
            {
                var ipAddress = context.Connection.RemoteIpAddress?.ToString();
                var userAgent = context.Request.Headers["User-Agent"].ToString();
                
                await visitorService.TrackVisitorAsync(visitorId, ipAddress, userAgent);
            }
            catch
            {
                // Silent fail to not break the site if DB is down or something
            }

            await _next(context);
        }
    }

    public static class VisitorTrackingMiddlewareExtensions
    {
        public static IApplicationBuilder UseVisitorTracking(this IApplicationBuilder builder)
        {
            return builder.UseMiddleware<VisitorTrackingMiddleware>();
        }
    }
}
