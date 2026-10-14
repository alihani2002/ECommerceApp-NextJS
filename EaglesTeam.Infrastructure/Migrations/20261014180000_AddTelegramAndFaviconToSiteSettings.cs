using EaglesTeam.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations;

/// <summary>Adds administrator-managed Telegram recipients and browser-tab branding.</summary>
[DbContext(typeof(ApplicationDbContext))]
[Migration("20261014180000_AddTelegramAndFaviconToSiteSettings")]
public partial class AddTelegramAndFaviconToSiteSettings : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(name: "TelegramBotToken", table: "SiteSettings", type: "nvarchar(200)", maxLength: 200, nullable: true);
        migrationBuilder.AddColumn<string>(name: "TelegramChatIds", table: "SiteSettings", type: "nvarchar(2000)", maxLength: 2000, nullable: true);
        migrationBuilder.AddColumn<string>(name: "FaviconUrl", table: "SiteSettings", type: "nvarchar(500)", maxLength: 500, nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "TelegramBotToken", table: "SiteSettings");
        migrationBuilder.DropColumn(name: "TelegramChatIds", table: "SiteSettings");
        migrationBuilder.DropColumn(name: "FaviconUrl", table: "SiteSettings");
    }
}
