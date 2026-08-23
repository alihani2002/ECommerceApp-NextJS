using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddWoodColorToProductImage : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "WoodColorId",
                table: "ProductImages",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_ProductImages_WoodColorId",
                table: "ProductImages",
                column: "WoodColorId");

            migrationBuilder.AddForeignKey(
                name: "FK_ProductImages_WoodColors_WoodColorId",
                table: "ProductImages",
                column: "WoodColorId",
                principalTable: "WoodColors",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_ProductImages_WoodColors_WoodColorId",
                table: "ProductImages");

            migrationBuilder.DropIndex(
                name: "IX_ProductImages_WoodColorId",
                table: "ProductImages");

            migrationBuilder.DropColumn(
                name: "WoodColorId",
                table: "ProductImages");
        }
    }
}
