using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EaglesTeam.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class UpdateSiteSettingsContactInfo : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
                IF EXISTS (SELECT 1 FROM [SiteSettings])
                BEGIN
                    UPDATE [SiteSettings]
                    SET [Address] = 'Al-Menofia',
                        [PhoneNumber] = '01098258326 - 01095912877',
                        [ContactEmail] = 'AGHAEG96@GMAIL.COM',
                        [WhatsAppNumber] = '201098258326';
                END
            ");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {

        }
    }
}
