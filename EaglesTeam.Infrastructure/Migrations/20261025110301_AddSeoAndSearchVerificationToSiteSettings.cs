using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddSeoAndSearchVerificationToSiteSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "BingVerificationCode",
                table: "SiteSettings",
                type: "nvarchar(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "CanonicalDomain",
                table: "SiteSettings",
                type: "nvarchar(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "EnableSearchEngineIndexing",
                table: "SiteSettings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "GoogleVerificationCode",
                table: "SiteSettings",
                type: "nvarchar(255)",
                maxLength: 255,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "MetaKeywords",
                table: "SiteSettings",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "RobotsCustomContent",
                table: "SiteSettings",
                type: "nvarchar(2000)",
                maxLength: 2000,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BingVerificationCode",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "CanonicalDomain",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "EnableSearchEngineIndexing",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "GoogleVerificationCode",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "MetaKeywords",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "RobotsCustomContent",
                table: "SiteSettings");
        }
    }
}
