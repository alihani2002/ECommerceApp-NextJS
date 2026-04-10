using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class ProductVer1 : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "OriginalPrice",
                table: "Products");

            migrationBuilder.RenameColumn(
                name: "PromotionalPrice",
                table: "Products",
                newName: "DiscountPercentage");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "DiscountPercentage",
                table: "Products",
                newName: "PromotionalPrice");

            migrationBuilder.AddColumn<decimal>(
                name: "OriginalPrice",
                table: "Products",
                type: "decimal(18,2)",
                nullable: true);
        }
    }
}
