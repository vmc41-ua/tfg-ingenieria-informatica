using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ArteInfantil.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddArtworkLinks : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ArtworkLinks",
                columns: table => new
                {
                    SketchId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    FinishedId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ArtworkLinks", x => new { x.SketchId, x.FinishedId });
                    table.CheckConstraint("CK_ArtworkLinks_Different", "[SketchId] <> [FinishedId]");
                    table.ForeignKey(
                        name: "FK_ArtworkLinks_Artworks_FinishedId",
                        column: x => x.FinishedId,
                        principalTable: "Artworks",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_ArtworkLinks_Artworks_SketchId",
                        column: x => x.SketchId,
                        principalTable: "Artworks",
                        principalColumn: "Id");
                });

            migrationBuilder.CreateIndex(
                name: "IX_ArtworkLinks_FinishedId",
                table: "ArtworkLinks",
                column: "FinishedId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ArtworkLinks");
        }
    }
}
