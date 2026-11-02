using System.ComponentModel.DataAnnotations;

namespace EaglesTeam.Core.Entities;

/// <summary>Single, administrator-managed configuration record for the storefront.</summary>
public class SiteSettings
{
    public int Id { get; set; }

    [Required, StringLength(100)] public string BrandName { get; set; } = "Agha-Clothes.eg";
    [StringLength(250)] public string? Tagline { get; set; } = "Agha Clothes";
    [StringLength(500)] public string? Description { get; set; }
    [StringLength(500)] public string? LogoUrl { get; set; }
    [StringLength(500)] public string? FaviconUrl { get; set; }

    [StringLength(500)] public string? HeroImageUrl { get; set; }
    [StringLength(4000)] public string? HeroImagesJson { get; set; }
    [StringLength(1000)] public string? HeroVideoUrl { get; set; }
    [StringLength(30)] public string HeroMediaType { get; set; } = "carousel";
    [StringLength(30)] public string HeroMediaFit { get; set; } = "natural";
    public int HeroAutoPlayInterval { get; set; } = 5;

    public List<string> GetHeroImageList()
    {
        var list = new List<string>();
        if (!string.IsNullOrWhiteSpace(HeroImagesJson))
        {
            try
            {
                var parsed = System.Text.Json.JsonSerializer.Deserialize<List<string>>(HeroImagesJson);
                if (parsed != null && parsed.Count > 0)
                {
                    list.AddRange(parsed.Where(u => !string.IsNullOrWhiteSpace(u)));
                }
            }
            catch
            {
                var split = HeroImagesJson.Split(new[] { ';', ',', '\n', '\r' }, StringSplitOptions.RemoveEmptyEntries);
                list.AddRange(split.Select(s => s.Trim()).Where(s => !string.IsNullOrWhiteSpace(s)));
            }
        }
        if (list.Count == 0 && !string.IsNullOrWhiteSpace(HeroImageUrl))
        {
            list.Add(HeroImageUrl.Trim());
        }
        return list;
    }

    [StringLength(160)] public string? HeroTitle { get; set; } = "AGHA";
    [StringLength(160)] public string? HeroSubtitle { get; set; } = "CLOTHES";
    [StringLength(500)] public string? HeroDescription { get; set; } = "Discover our latest collection.";
    [StringLength(80)] public string HeroPrimaryColor { get; set; } = "#ffffff";
    [StringLength(80)] public string HeroSecondaryColor { get; set; } = "#000000";
    [StringLength(80)] public string HeroOverlayColor { get; set; } = "transparent";
    [Range(0, 1)] public decimal HeroOverlayOpacity { get; set; } = 0m;

    [Range(20, 260)] public int HeroTitleFontSize { get; set; } = 110;
    [Range(-300, 300)] public int HeroTitleVerticalOffset { get; set; } = 0;
    [StringLength(20)] public string HeroTitleAlignment { get; set; } = "center";

    [StringLength(40)] public string? WhatsAppNumber { get; set; } = "201098258326";
    [EmailAddress, StringLength(254)] public string? ContactEmail { get; set; } = "AGHAEG96@GMAIL.COM";
    [StringLength(100)] public string? PhoneNumber { get; set; } = "01098258326 - 01095912877";
    [StringLength(250)] public string? Address { get; set; } = "Al-Menofia";
    [Url, StringLength(500)] public string? InstagramUrl { get; set; }
    [Url, StringLength(500)] public string? FacebookUrl { get; set; }
    [Url, StringLength(500)] public string? TikTokUrl { get; set; }
    [Url, StringLength(500)] public string? XUrl { get; set; }

    // Telegram chat IDs can be separated with commas or new lines. A Telegram
    // chat ID is not necessarily a phone number (groups commonly start with -).
    [StringLength(200)] public string? TelegramBotToken { get; set; }
    [StringLength(2000)] public string? TelegramChatIds { get; set; }

    /// <summary>Bosta courier integration. The API key and webhook secret come from the Bosta dashboard.</summary>
    public bool BostaEnabled { get; set; }
    [StringLength(200)] public string? BostaApiKey { get; set; }
    /// <summary>Use Bosta's staging environment (stg-app.bosta.co) instead of production.</summary>
    public bool BostaUseStaging { get; set; }
    [StringLength(100)] public string? BostaWebhookSecret { get; set; }
    /// <summary>Let the customer open the package before paying.</summary>
    public bool BostaAllowOpenPackage { get; set; }
    /// <summary>Create the Bosta shipment automatically when an order is confirmed.</summary>
    public bool BostaAutoCreate { get; set; }
    /// <summary>Refresh the governorate shipping prices from Bosta every day at 06:00 (Egypt time).</summary>
    public bool BostaAutoUpdateRates { get; set; }
    /// <summary>Governorate the parcels are picked up from (used to price each destination).</summary>
    [StringLength(100)] public string? BostaPickupGovernorate { get; set; }
    /// <summary>Extra amount (L.E) added on top of Bosta's price for each governorate.</summary>
    [Range(0, 10000)] public decimal BostaRateMarkup { get; set; }
    public DateTime? BostaRatesUpdatedAtUtc { get; set; }
    [StringLength(500)] public string? BostaRatesLastResult { get; set; }

    /// <summary>Meta (Facebook) Pixel configuration for storefront analytics.</summary>
    public bool MetaPixelEnabled { get; set; }
    [StringLength(32), RegularExpression("^[0-9]*$", ErrorMessage = "Meta Pixel ID must contain numbers only.")]
    public string? MetaPixelId { get; set; }

    /// <summary>SEO and Search Engine / AI Discoverability configuration.</summary>
    [StringLength(255)] public string? GoogleVerificationCode { get; set; } = "s0XL8jxZNPYhEpcI6OVqwoK1xw6TOAIsNdJkD-2UoGw";
    [StringLength(255)] public string? BingVerificationCode { get; set; }
    [StringLength(1000)] public string? MetaKeywords { get; set; } = "agha, agha eg, agha clothes, آغا, ملابس آغا, hoodies, oversized t-shirts, streetwear egypt, online shopping egypt, تيشرتات, هوديز رجالي";
    public bool EnableSearchEngineIndexing { get; set; } = true;
    [StringLength(2000)] public string? RobotsCustomContent { get; set; }
    [StringLength(255)] public string? CanonicalDomain { get; set; } = "https://agha-eg.tryasp.net";

    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
