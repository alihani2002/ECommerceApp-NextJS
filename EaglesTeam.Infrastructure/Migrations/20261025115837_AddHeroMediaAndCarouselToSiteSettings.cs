using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddHeroMediaAndCarouselToSiteSettings : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "HeroAutoPlayInterval",
                table: "SiteSettings",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "HeroImagesJson",
                table: "SiteSettings",
                type: "nvarchar(4000)",
                maxLength: 4000,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "HeroMediaFit",
                table: "SiteSettings",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "HeroMediaType",
                table: "SiteSettings",
                type: "nvarchar(30)",
                maxLength: 30,
                nullable: false,
                defaultValue: "");

            migrationBuilder.AddColumn<string>(
                name: "HeroVideoUrl",
                table: "SiteSettings",
                type: "nvarchar(1000)",
                maxLength: 1000,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HeroAutoPlayInterval",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "HeroImagesJson",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "HeroMediaFit",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "HeroMediaType",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "HeroVideoUrl",
                table: "SiteSettings");
        }
    }
}
