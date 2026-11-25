using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ArteInfantil.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddPhotoColorAdjustments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "Brightness",
                table: "ArtworkPhotos",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "Contrast",
                table: "ArtworkPhotos",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "Filter",
                table: "ArtworkPhotos",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<int>(
                name: "Warmth",
                table: "ArtworkPhotos",
                type: "int",
                nullable: false,
                defaultValue: 0);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "Brightness",
                table: "ArtworkPhotos");

            migrationBuilder.DropColumn(
                name: "Contrast",
                table: "ArtworkPhotos");

            migrationBuilder.DropColumn(
                name: "Filter",
                table: "ArtworkPhotos");

            migrationBuilder.DropColumn(
                name: "Warmth",
                table: "ArtworkPhotos");
        }
    }
}
