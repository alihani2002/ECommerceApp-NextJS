using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class addPixel : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "MetaPixelEnabled",
                table: "SiteSettings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "MetaPixelId",
                table: "SiteSettings",
                type: "nvarchar(32)",
                maxLength: 32,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "MetaPixelEnabled",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "MetaPixelId",
                table: "SiteSettings");
        }
    }
}
