using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ArteInfantil.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddPhotoAdjustments : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<decimal>(
                name: "CropHeight",
                table: "ArtworkPhotos",
                type: "decimal(7,6)",
                precision: 7,
                scale: 6,
                nullable: false,
                defaultValue: 1m);

            migrationBuilder.AddColumn<decimal>(
                name: "CropWidth",
                table: "ArtworkPhotos",
                type: "decimal(7,6)",
                precision: 7,
                scale: 6,
                nullable: false,
                defaultValue: 1m);

            migrationBuilder.AddColumn<decimal>(
                name: "CropX",
                table: "ArtworkPhotos",
                type: "decimal(7,6)",
                precision: 7,
                scale: 6,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<decimal>(
                name: "CropY",
                table: "ArtworkPhotos",
                type: "decimal(7,6)",
                precision: 7,
                scale: 6,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.AddColumn<int>(
                name: "QuarterTurns",
                table: "ArtworkPhotos",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddCheckConstraint(
                name: "CK_ArtworkPhotos_Crop",
                table: "ArtworkPhotos",
                sql: "[CropX] >= 0 AND [CropY] >= 0 AND [CropWidth] > 0 AND [CropHeight] > 0 AND [CropX] + [CropWidth] <= 1 AND [CropY] + [CropHeight] <= 1 AND [QuarterTurns] BETWEEN 0 AND 3");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_ArtworkPhotos_Crop",
                table: "ArtworkPhotos");

            migrationBuilder.DropColumn(
                name: "CropHeight",
                table: "ArtworkPhotos");

            migrationBuilder.DropColumn(
                name: "CropWidth",
                table: "ArtworkPhotos");

            migrationBuilder.DropColumn(
                name: "CropX",
                table: "ArtworkPhotos");

            migrationBuilder.DropColumn(
                name: "CropY",
                table: "ArtworkPhotos");

            migrationBuilder.DropColumn(
                name: "QuarterTurns",
                table: "ArtworkPhotos");
        }
    }
}
