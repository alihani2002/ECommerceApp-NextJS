using EaglesTeam.Infrastructure.Data;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations;

[DbContext(typeof(ApplicationDbContext))]
[Migration("20261022170000_AddProductSizeFitRanges")]
public partial class AddProductSizeFitRanges : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<int>(name: "MinHeightCm", table: "ProductSizes", type: "int", nullable: true);
        migrationBuilder.AddColumn<int>(name: "MaxHeightCm", table: "ProductSizes", type: "int", nullable: true);
        migrationBuilder.AddColumn<int>(name: "MinWeightKg", table: "ProductSizes", type: "int", nullable: true);
        migrationBuilder.AddColumn<int>(name: "MaxWeightKg", table: "ProductSizes", type: "int", nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(name: "MinHeightCm", table: "ProductSizes");
        migrationBuilder.DropColumn(name: "MaxHeightCm", table: "ProductSizes");
        migrationBuilder.DropColumn(name: "MinWeightKg", table: "ProductSizes");
        migrationBuilder.DropColumn(name: "MaxWeightKg", table: "ProductSizes");
    }
}
