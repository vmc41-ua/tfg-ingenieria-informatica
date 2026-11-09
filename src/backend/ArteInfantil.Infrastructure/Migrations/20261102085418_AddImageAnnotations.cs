using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ArteInfantil.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddImageAnnotations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ImageAnnotations",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    PhotoId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Label = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false),
                    X = table.Column<decimal>(type: "decimal(7,6)", precision: 7, scale: 6, nullable: false),
                    Y = table.Column<decimal>(type: "decimal(7,6)", precision: 7, scale: 6, nullable: false),
                    Width = table.Column<decimal>(type: "decimal(7,6)", precision: 7, scale: 6, nullable: false),
                    Height = table.Column<decimal>(type: "decimal(7,6)", precision: 7, scale: 6, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ImageAnnotations", x => x.Id);
                    table.CheckConstraint("CK_ImageAnnotations_Bounds", "[X] >= 0 AND [Y] >= 0 AND [Width] > 0 AND [Height] > 0 AND [X] + [Width] <= 1 AND [Y] + [Height] <= 1");
                    table.ForeignKey(
                        name: "FK_ImageAnnotations_ArtworkPhotos_PhotoId",
                        column: x => x.PhotoId,
                        principalTable: "ArtworkPhotos",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ImageAnnotations_PhotoId",
                table: "ImageAnnotations",
                column: "PhotoId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ImageAnnotations");
        }
    }
}
