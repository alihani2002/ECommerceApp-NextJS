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
    [StringLength(160)] public string? HeroTitle { get; set; } = "AGHA";
    [StringLength(160)] public string? HeroSubtitle { get; set; } = "CLOTHES";
    [StringLength(500)] public string? HeroDescription { get; set; } = "Discover our latest collection.";
    [StringLength(80)] public string HeroPrimaryColor { get; set; } = "#ffffff";
    [StringLength(80)] public string HeroSecondaryColor { get; set; } = "#000000";
    [StringLength(80)] public string HeroOverlayColor { get; set; } = "transparent";
    [Range(0, 1)] public decimal HeroOverlayOpacity { get; set; } = 0m;

    [StringLength(40)] public string? WhatsAppNumber { get; set; }
    [EmailAddress, StringLength(254)] public string? ContactEmail { get; set; }
    [StringLength(100)] public string? PhoneNumber { get; set; }
    [StringLength(250)] public string? Address { get; set; }
    [Url, StringLength(500)] public string? InstagramUrl { get; set; }
    [Url, StringLength(500)] public string? FacebookUrl { get; set; }
    [Url, StringLength(500)] public string? TikTokUrl { get; set; }
    [Url, StringLength(500)] public string? XUrl { get; set; }

    // Telegram chat IDs can be separated with commas or new lines. A Telegram
    // chat ID is not necessarily a phone number (groups commonly start with -).
    [StringLength(200)] public string? TelegramBotToken { get; set; }
    [StringLength(2000)] public string? TelegramChatIds { get; set; }

    /// <summary>Meta (Facebook) Pixel configuration for storefront analytics.</summary>
    public bool MetaPixelEnabled { get; set; }
    [StringLength(32), RegularExpression("^[0-9]*$", ErrorMessage = "Meta Pixel ID must contain numbers only.")]
    public string? MetaPixelId { get; set; }

    public DateTime UpdatedAtUtc { get; set; } = DateTime.UtcNow;
}
