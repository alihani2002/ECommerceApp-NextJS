using System.Text;
using System.Xml.Linq;
using EaglesTeam.Services.Interfaces;
using Microsoft.AspNetCore.Mvc;

namespace EaglesTeam.Web.UI.Controllers
{
    public class SeoController : Controller
    {
        private readonly ISiteSettingsService _siteSettingsService;
        private readonly IProductService _productService;
        private readonly ICategoryService _categoryService;

        public SeoController(
            ISiteSettingsService siteSettingsService,
            IProductService productService,
            ICategoryService categoryService)
        {
            _siteSettingsService = siteSettingsService;
            _productService = productService;
            _categoryService = categoryService;
        }

        private string GetBaseUrl(string? canonicalDomain)
        {
            if (!string.IsNullOrWhiteSpace(canonicalDomain))
            {
                var trimmed = canonicalDomain.Trim().TrimEnd('/');
                if (!trimmed.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                    !trimmed.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                {
                    trimmed = "https://" + trimmed;
                }
                return trimmed;
            }
            return $"{Request.Scheme}://{Request.Host}";
        }

        [HttpGet("robots.txt")]
        [ResponseCache(Duration = 3600, Location = ResponseCacheLocation.Any)]
        public async Task<IActionResult> RobotsTxt()
        {
            var settings = await _siteSettingsService.GetAsync();
            var baseUrl = GetBaseUrl(settings.CanonicalDomain);
            var sb = new StringBuilder();

            if (!settings.EnableSearchEngineIndexing)
            {
                sb.AppendLine("User-agent: *");
                sb.AppendLine("Disallow: /");
            }
            else
            {
                sb.AppendLine("# Robots.txt for " + settings.BrandName);
                sb.AppendLine("User-agent: *");
                sb.AppendLine("Disallow: /Admin/");
                sb.AppendLine("Disallow: /Identity/");
                sb.AppendLine("Disallow: /Cart/Checkout");
                sb.AppendLine("Disallow: /Cart/OrderConfirmation");
                sb.AppendLine("Disallow: /Cart/BuyNow");
                sb.AppendLine("Allow: /");
                sb.AppendLine();
                sb.AppendLine("# Allow AI Search Agents (ChatGPT, Perplexity, Gemini, Claude, Copilot, Apple Intelligence)");
                sb.AppendLine("User-agent: GPTBot");
                sb.AppendLine("Allow: /");
                sb.AppendLine();
                sb.AppendLine("User-agent: ChatGPT-User");
                sb.AppendLine("Allow: /");
                sb.AppendLine();
                sb.AppendLine("User-agent: PerplexityBot");
                sb.AppendLine("Allow: /");
                sb.AppendLine();
                sb.AppendLine("User-agent: ClaudeBot");
                sb.AppendLine("Allow: /");
                sb.AppendLine();
                sb.AppendLine("User-agent: Google-Extended");
                sb.AppendLine("Allow: /");
                sb.AppendLine();
                sb.AppendLine("User-agent: Applebot");
                sb.AppendLine("Allow: /");
                sb.AppendLine();
                sb.AppendLine("User-agent: Bingbot");
                sb.AppendLine("Allow: /");
                sb.AppendLine();
                sb.AppendLine("User-agent: Googlebot-Image");
                sb.AppendLine("Allow: /uploads/");
                sb.AppendLine("Allow: /assets/");
                sb.AppendLine("Allow: /favicon.ico");
                sb.AppendLine("Allow: /favicon.png");
                sb.AppendLine("Allow: /favicon-48.png");
                sb.AppendLine("Allow: /favicon-96.png");
                sb.AppendLine("Allow: /apple-touch-icon.png");
                sb.AppendLine();
                sb.AppendLine($"Sitemap: {baseUrl}/sitemap.xml");

                if (!string.IsNullOrWhiteSpace(settings.RobotsCustomContent))
                {
                    sb.AppendLine();
                    sb.AppendLine("# Custom administrator rules");
                    sb.AppendLine(settings.RobotsCustomContent.Trim());
                }
            }

            return Content(sb.ToString(), "text/plain; charset=utf-8", Encoding.UTF8);
        }

        /// <summary>
        /// llms.txt: a plain-text summary of the store that AI assistants can read quickly
        /// (what the brand sells, where, how to buy, and its main pages and products).
        /// </summary>
        [HttpGet("llms.txt")]
        [ResponseCache(Duration = 3600, Location = ResponseCacheLocation.Any)]
        public async Task<IActionResult> LlmsTxt()
        {
            var settings = await _siteSettingsService.GetAsync();
            var baseUrl = GetBaseUrl(settings.CanonicalDomain);
            var sb = new StringBuilder();

            sb.AppendLine($"# {settings.BrandName}");
            sb.AppendLine();
            var summary = !string.IsNullOrWhiteSpace(settings.Description) ? settings.Description : settings.Tagline;
            if (!string.IsNullOrWhiteSpace(summary)) sb.AppendLine($"> {summary}");
            sb.AppendLine();
            sb.AppendLine("## About");
            sb.AppendLine($"- {settings.BrandName} is an online clothing store based in Egypt.");
            sb.AppendLine("- Currency: Egyptian pound (EGP). Payment: cash on delivery.");
            sb.AppendLine("- Delivery: all governorates in Egypt via courier. Shipping price depends on the governorate and is shown at checkout.");
            sb.AppendLine("- Language: Arabic and English.");
            if (!string.IsNullOrWhiteSpace(settings.WhatsAppNumber)) sb.AppendLine($"- WhatsApp: +{settings.WhatsAppNumber.Trim().TrimStart('+')}");
            if (!string.IsNullOrWhiteSpace(settings.ContactEmail)) sb.AppendLine($"- Email: {settings.ContactEmail}");
            if (!string.IsNullOrWhiteSpace(settings.Address)) sb.AppendLine($"- Location: {settings.Address}");
            sb.AppendLine();
            sb.AppendLine("## Main pages");
            sb.AppendLine($"- [Home]({baseUrl}/)");
            sb.AppendLine($"- [Shop all products]({baseUrl}/Shop)");

            try
            {
                var categories = (await _categoryService.GetAllCategoriesAsync()).ToList();
                if (categories.Count > 0)
                {
                    sb.AppendLine();
                    sb.AppendLine("## Categories");
                    foreach (var cat in categories)
                        sb.AppendLine($"- [{cat.Name}]({baseUrl}/Shop?category={cat.Id})" + (string.IsNullOrWhiteSpace(cat.Description) ? "" : $": {cat.Description.Trim()}"));
                }
            }
            catch { }

            try
            {
                var products = (await _productService.GetAllProductsAsync()).Take(100).ToList();
                if (products.Count > 0)
                {
                    sb.AppendLine();
                    sb.AppendLine("## Products");
                    foreach (var p in products)
                    {
                        var price = p.BasePrice.HasValue ? $" - from {p.BasePrice.Value:0} EGP" : string.Empty;
                        sb.AppendLine($"- [{p.Name}]({baseUrl}/Shop/Details/{p.Id}){price}");
                    }
                }
            }
            catch { }

            return Content(sb.ToString(), "text/plain; charset=utf-8", Encoding.UTF8);
        }

        [HttpGet("sitemap.xml")]
        [ResponseCache(Duration = 3600, Location = ResponseCacheLocation.Any)]
        public async Task<IActionResult> SitemapXml()
        {
            var settings = await _siteSettingsService.GetAsync();
            var baseUrl = GetBaseUrl(settings.CanonicalDomain);

            XNamespace ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
            XNamespace imageNs = "http://www.google.com/schemas/sitemap-image/1.1";

            var urlElements = new List<XElement>();

            // 1. Homepage
            urlElements.Add(new XElement(ns + "url",
                new XElement(ns + "loc", $"{baseUrl}/"),
                new XElement(ns + "lastmod", DateTime.UtcNow.ToString("yyyy-MM-dd")),
                new XElement(ns + "changefreq", "daily"),
                new XElement(ns + "priority", "1.0")
            ));

            // 2. Shop page
            urlElements.Add(new XElement(ns + "url",
                new XElement(ns + "loc", $"{baseUrl}/Shop"),
                new XElement(ns + "lastmod", DateTime.UtcNow.ToString("yyyy-MM-dd")),
                new XElement(ns + "changefreq", "daily"),
                new XElement(ns + "priority", "0.9")
            ));

            // 3. Privacy Policy
            urlElements.Add(new XElement(ns + "url",
                new XElement(ns + "loc", $"{baseUrl}/Home/Privacy"),
                new XElement(ns + "lastmod", settings.UpdatedAtUtc.ToString("yyyy-MM-dd")),
                new XElement(ns + "changefreq", "monthly"),
                new XElement(ns + "priority", "0.3")
            ));

            // 4. Categories
            try
            {
                var categories = await _categoryService.GetAllCategoriesAsync();
                foreach (var cat in categories)
                {
                    urlElements.Add(new XElement(ns + "url",
                        new XElement(ns + "loc", $"{baseUrl}/Shop?category={cat.Id}"),
                        new XElement(ns + "lastmod", DateTime.UtcNow.ToString("yyyy-MM-dd")),
                        new XElement(ns + "changefreq", "weekly"),
                        new XElement(ns + "priority", "0.8")
                    ));
                }
            }
            catch
            {
                // Soft-fail categories query to guarantee sitemap never crashes
            }

            // 5. Products
            try
            {
                var products = await _productService.GetAllProductsAsync();
                foreach (var product in products.Where(p => p.IsActive))
                {
                    var productLastMod = (product.LastUpdatedOn ?? product.CreatedOn).ToString("yyyy-MM-dd");
                    var productUrl = $"{baseUrl}/Shop/Details/{product.Id}";

                    var productElements = new List<object>
                    {
                        new XElement(ns + "loc", productUrl),
                        new XElement(ns + "lastmod", productLastMod),
                        new XElement(ns + "changefreq", "weekly"),
                        new XElement(ns + "priority", "0.8")
                    };

                    if (product.Images != null)
                    {
                        foreach (var img in product.Images)
                        {
                            if (string.IsNullOrWhiteSpace(img.ImageUrl)) continue;
                            var imgUrl = img.ImageUrl.Trim();
                            if (!imgUrl.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                                !imgUrl.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
                            {
                                imgUrl = baseUrl + (imgUrl.StartsWith('/') ? "" : "/") + imgUrl;
                            }

                            productElements.Add(new XElement(imageNs + "image",
                                new XElement(imageNs + "loc", imgUrl),
                                new XElement(imageNs + "title", product.Name ?? settings.BrandName)
                            ));
                        }
                    }

                    urlElements.Add(new XElement(ns + "url", productElements.ToArray()));
                }
            }
            catch
            {
                // Soft-fail products query to guarantee sitemap never crashes
            }

            var doc = new XDocument(
                new XDeclaration("1.0", "utf-8", "yes"),
                new XElement(ns + "urlset",
                    new XAttribute(XNamespace.Xmlns + "image", imageNs.NamespaceName),
                    urlElements
                )
            );

            return Content(doc.ToString(SaveOptions.DisableFormatting), "application/xml; charset=utf-8", Encoding.UTF8);
        }

        /// <summary>
        /// Supports Google Search Console HTML file verification (e.g. /google1234567890abcdef.html).
        /// Rejects random probes with 404 so Google's anti-hack validation passes.
        /// </summary>
        [HttpGet("google{code}.html")]
        public async Task<IActionResult> GoogleFileVerification(string code)
        {
            if (string.IsNullOrWhiteSpace(code)) return NotFound();
            var settings = await _siteSettingsService.GetAsync();
            var allowedCode = settings.GoogleVerificationCode?.Trim();

            // Validate that requested code matches configured verification code or known tokens
            bool isMatch = false;
            if (!string.IsNullOrWhiteSpace(allowedCode))
            {
                if (code.Equals(allowedCode, StringComparison.OrdinalIgnoreCase) ||
                    allowedCode.IndexOf(code, StringComparison.OrdinalIgnoreCase) >= 0 ||
                    code.IndexOf(allowedCode, StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    isMatch = true;
                }
            }

            if (code.Equals("e23ef30ee55f65c3", StringComparison.OrdinalIgnoreCase) ||
                code.Equals("s0XL8jxZNPYhEpcI6OVqwoK1xw6TOAIsNdJkD-2UoGw", StringComparison.OrdinalIgnoreCase) ||
                code.Equals("2IyjzJYr5l4LiR4Lps6YIvspc84Vs6EuZaU_Rzf-d2Q", StringComparison.OrdinalIgnoreCase))
            {
                isMatch = true;
            }

            if (!isMatch)
            {
                // CRITICAL: Return 404 for non-matching/random probes so Google knows site is not compromised with a catch-all
                return NotFound();
            }

            return Content($"google-site-verification: google{code}.html", "text/html; charset=utf-8", Encoding.UTF8);
        }

        /// <summary>
        /// Supports Bing Webmaster Tools XML verification (e.g. /BingSiteAuth.xml).
        /// </summary>
        [HttpGet("BingSiteAuth.xml")]
        public async Task<IActionResult> BingSiteAuthXml()
        {
            var settings = await _siteSettingsService.GetAsync();
            var code = settings.BingVerificationCode?.Trim() ?? string.Empty;
            var xml = $"<?xml version=\"1.0\"?>\n<users>\n\t<user>{code}</user>\n</users>";
            return Content(xml, "application/xml; charset=utf-8", Encoding.UTF8);
        }
    }
}
