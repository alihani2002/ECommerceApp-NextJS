using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddShippingRates : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ShippingRates",
                columns: table => new
                {
                    Id = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    Governorate = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    Price = table.Column<decimal>(type: "decimal(18,2)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ShippingRates", x => x.Id);
                });

            migrationBuilder.InsertData(
                table: "ShippingRates",
                columns: new[] { "Id", "Governorate", "Price" },
                values: new object[,]
                {
                    { 1, "Cairo", 97m },
                    { 2, "Giza", 97m },
                    { 3, "Qalyubia", 97m },
                    { 4, "Alexandria", 102m },
                    { 5, "Port Said", 110m },
                    { 6, "Suez", 110m },
                    { 7, "Ismailia", 110m },
                    { 8, "Damietta", 110m },
                    { 9, "Dakahlia", 110m },
                    { 10, "Sharqia", 110m },
                    { 11, "Gharbia", 110m },
                    { 12, "Monufia", 110m },
                    { 13, "Beheira", 110m },
                    { 14, "Kafr El Sheikh", 110m },
                    { 15, "Faiyum", 140m },
                    { 16, "Beni Suef", 140m },
                    { 17, "Minya", 140m },
                    { 18, "Assiut", 140m },
                    { 19, "Sohag", 140m },
                    { 20, "Qena", 140m },
                    { 21, "Luxor", 140m },
                    { 22, "Aswan", 140m },
                    { 23, "Red Sea", 140m },
                    { 24, "New Valley", 140m },
                    { 25, "Matrouh", 140m },
                    { 26, "North Sinai", 140m },
                    { 27, "South Sinai", 140m }
                });

            migrationBuilder.CreateIndex(
                name: "IX_ShippingRates_Governorate",
                table: "ShippingRates",
                column: "Governorate",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ShippingRates");
        }
    }
}
