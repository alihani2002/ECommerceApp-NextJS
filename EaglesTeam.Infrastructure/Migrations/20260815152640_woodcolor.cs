using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class woodcolor : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "WoodColorId",
                table: "CartItems",
                type: "int",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_CartItems_WoodColorId",
                table: "CartItems",
                column: "WoodColorId");

            migrationBuilder.AddForeignKey(
                name: "FK_CartItems_WoodColors_WoodColorId",
                table: "CartItems",
                column: "WoodColorId",
                principalTable: "WoodColors",
                principalColumn: "Id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_CartItems_WoodColors_WoodColorId",
                table: "CartItems");

            migrationBuilder.DropIndex(
                name: "IX_CartItems_WoodColorId",
                table: "CartItems");

            migrationBuilder.DropColumn(
                name: "WoodColorId",
                table: "CartItems");
        }
    }
}
