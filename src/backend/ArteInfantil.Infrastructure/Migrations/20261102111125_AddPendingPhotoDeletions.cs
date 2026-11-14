using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ArteInfantil.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddPendingPhotoDeletions : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "PendingPhotoDeletions",
                columns: table => new
                {
                    StorageKey = table.Column<string>(type: "nvarchar(256)", maxLength: 256, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PendingPhotoDeletions", x => x.StorageKey);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "PendingPhotoDeletions");
        }
    }
}
