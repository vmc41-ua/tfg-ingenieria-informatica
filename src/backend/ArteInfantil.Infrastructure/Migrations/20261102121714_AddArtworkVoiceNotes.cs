using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ArteInfantil.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddArtworkVoiceNotes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ArtworkVoiceNotes",
                columns: table => new
                {
                    ArtworkId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Content = table.Column<byte[]>(type: "varbinary(max)", nullable: false),
                    DurationSeconds = table.Column<decimal>(type: "decimal(12,6)", precision: 12, scale: 6, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ArtworkVoiceNotes", x => x.ArtworkId);
                    table.CheckConstraint("CK_ArtworkVoiceNotes_Content", "DATALENGTH([Content]) > 44 AND DATALENGTH([Content]) <= 10485760 AND [DurationSeconds] > 0 AND [DurationSeconds] <= 120");
                    table.ForeignKey(
                        name: "FK_ArtworkVoiceNotes_Artworks_ArtworkId",
                        column: x => x.ArtworkId,
                        principalTable: "Artworks",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ArtworkVoiceNotes");
        }
    }
}
