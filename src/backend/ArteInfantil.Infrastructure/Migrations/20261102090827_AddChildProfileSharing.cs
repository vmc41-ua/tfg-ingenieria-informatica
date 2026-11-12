using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace ArteInfantil.Infrastructure.Migrations
{
    /// <inheritdoc />
    public partial class AddChildProfileSharing : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "ChildProfileAccesses",
                columns: table => new
                {
                    ProfileId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    AccountId = table.Column<Guid>(type: "uniqueidentifier", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChildProfileAccesses", x => new { x.ProfileId, x.AccountId });
                    table.ForeignKey(
                        name: "FK_ChildProfileAccesses_AspNetUsers_AccountId",
                        column: x => x.AccountId,
                        principalTable: "AspNetUsers",
                        principalColumn: "Id");
                    table.ForeignKey(
                        name: "FK_ChildProfileAccesses_ChildProfiles_ProfileId",
                        column: x => x.ProfileId,
                        principalTable: "ChildProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "ChildProfileInvitations",
                columns: table => new
                {
                    CodeHash = table.Column<string>(type: "varchar(64)", unicode: false, maxLength: 64, nullable: false),
                    ProfileId = table.Column<Guid>(type: "uniqueidentifier", nullable: false),
                    ExpiresAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: false),
                    AcceptedAt = table.Column<DateTimeOffset>(type: "datetimeoffset", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_ChildProfileInvitations", x => x.CodeHash);
                    table.ForeignKey(
                        name: "FK_ChildProfileInvitations_ChildProfiles_ProfileId",
                        column: x => x.ProfileId,
                        principalTable: "ChildProfiles",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_ChildProfileAccesses_AccountId",
                table: "ChildProfileAccesses",
                column: "AccountId");

            migrationBuilder.CreateIndex(
                name: "IX_ChildProfileInvitations_ProfileId",
                table: "ChildProfileInvitations",
                column: "ProfileId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "ChildProfileAccesses");

            migrationBuilder.DropTable(
                name: "ChildProfileInvitations");
        }
    }
}
