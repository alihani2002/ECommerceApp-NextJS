using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddProductFreeShipping : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "HasFreeShipping",
                table: "Products",
                type: "bit",
                nullable: false,
                defaultValue: false);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "HasFreeShipping",
                table: "Products");
        }
    }
}
