using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddBostaIntegration : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "BostaAllowOpenPackage",
                table: "SiteSettings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "BostaApiKey",
                table: "SiteSettings",
                type: "nvarchar(200)",
                maxLength: 200,
                nullable: true);

            migrationBuilder.AddColumn<bool>(
                name: "BostaAutoCreate",
                table: "SiteSettings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "BostaEnabled",
                table: "SiteSettings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<bool>(
                name: "BostaUseStaging",
                table: "SiteSettings",
                type: "bit",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "BostaWebhookSecret",
                table: "SiteSettings",
                type: "nvarchar(100)",
                maxLength: 100,
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BostaDeliveryId",
                table: "Orders",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BostaExceptionReason",
                table: "Orders",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "BostaStateCode",
                table: "Orders",
                type: "int",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BostaStateName",
                table: "Orders",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "BostaTrackingNumber",
                table: "Orders",
                type: "nvarchar(max)",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "BostaUpdatedAtUtc",
                table: "Orders",
                type: "datetime2",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "BostaAllowOpenPackage",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaApiKey",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaAutoCreate",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaEnabled",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaUseStaging",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaWebhookSecret",
                table: "SiteSettings");

            migrationBuilder.DropColumn(
                name: "BostaDeliveryId",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "BostaExceptionReason",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "BostaStateCode",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "BostaStateName",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "BostaTrackingNumber",
                table: "Orders");

            migrationBuilder.DropColumn(
                name: "BostaUpdatedAtUtc",
                table: "Orders");
        }
    }
}
