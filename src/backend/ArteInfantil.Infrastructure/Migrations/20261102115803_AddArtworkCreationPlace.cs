using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ArteInfantil.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddArtworkCreationPlace : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "CreationPlace",
                table: "Artworks",
                type: "nvarchar(160)",
                maxLength: 160,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CreationPlace",
                table: "Artworks");
        }
    }
}
