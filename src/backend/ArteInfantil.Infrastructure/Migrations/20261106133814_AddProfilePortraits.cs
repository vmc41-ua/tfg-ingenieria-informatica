using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ArteInfantil.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddProfilePortraits : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Avatar",
                table: "ChildProfiles",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "initials");

            migrationBuilder.AddColumn<string>(
                name: "Color",
                table: "ChildProfiles",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "lavender");

            migrationBuilder.AddColumn<Guid>(
                name: "PhotoVersion",
                table: "ChildProfiles",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "PhotoVersion",
                table: "AspNetUsers",
                type: "uniqueidentifier",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "AccountPortraits",
                columns: table => new
                {
                    AccountId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Content = table.Column<byte[]>(type: "varbinary(max)", nullable: false),
                    MediaType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AccountPortraits", x => x.AccountId);
                    table.ForeignKey(
                        name: "FK_AccountPortraits_AspNetUsers_AccountId",
                        column: x => x.AccountId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ChildPortraits",
                columns: table => new
                {
                    ProfileId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    Content = table.Column<byte[]>(type: "varbinary(max)", nullable: false),
                    MediaType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChildPortraits", x => x.ProfileId);
                    table.ForeignKey(
                        name: "FK_ChildPortraits_ChildProfiles_ProfileId",
                        column: x => x.ProfileId,
                        principalTable: "ChildProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AccountPortraits");

            migrationBuilder.DropTable(
                name: "ChildPortraits");

            migrationBuilder.DropColumn(
                name: "Avatar",
                table: "ChildProfiles");

            migrationBuilder.DropColumn(
                name: "Color",
                table: "ChildProfiles");

            migrationBuilder.DropColumn(
                name: "PhotoVersion",
                table: "ChildProfiles");

            migrationBuilder.DropColumn(
                name: "PhotoVersion",
                table: "AspNetUsers");
        }
    }
}
