using EaglesTeam.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable
namespace EaglesTeam.Infrastructure.Migrations;

/// <summary>Requested clean start for the Agha-Clothes.eg T-shirt catalogue.</summary>
[DbContext(typeof(ApplicationDbContext))]
[Migration("20261014133000_ClearLegacyFurnitureData")]
public partial class ClearLegacyFurnitureData : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.Sql("DELETE FROM [CartItems];");
        migrationBuilder.Sql("DELETE FROM [OrderItems];");
        migrationBuilder.Sql("DELETE FROM [Orders];");
        migrationBuilder.Sql("DELETE FROM [Coupons];");
        migrationBuilder.Sql("DELETE FROM [ProductImages];");
        migrationBuilder.Sql("DELETE FROM [ProductSizes];");
        migrationBuilder.Sql("DELETE FROM [Products];");
        migrationBuilder.Sql("DELETE FROM [Categories];");
        migrationBuilder.Sql("DELETE FROM [WoodColors];");
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        // Data deletion cannot be reversed by a database migration.
    }
}
