using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddBostaRateUpdater : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "BostaAutoUpdateRates",
                table: "SiteSettings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "BostaPickupGovernorate",
                table: "SiteSettings",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "BostaRateMarkup",
                table: "SiteSettings",
                type: "decimal(18,2)",
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<string>(
                name: "BostaRatesLastResult",
                table: "SiteSettings",
                type: "nvarchar(500)",
                maxLength: 500,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "BostaRatesUpdatedAtUtc",
                table: "SiteSettings",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BostaAutoUpdateRates",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaPickupGovernorate",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaRateMarkup",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaRatesLastResult",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaRatesUpdatedAtUtc",
                table: "SiteSettings");
        }
    }
}
