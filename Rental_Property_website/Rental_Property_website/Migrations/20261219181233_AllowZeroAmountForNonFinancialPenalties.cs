using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AllowZeroAmountForNonFinancialPenalties : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_Penalty_Amount_ByType'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Penalty]')
)
BEGIN
    ALTER TABLE [dbo].[Penalty] DROP CONSTRAINT [CK_Penalty_Amount_ByType];
END;

ALTER TABLE [dbo].[Penalty]
    ADD CONSTRAINT [CK_Penalty_Amount_ByType]
    CHECK (
        ([Type] = N'Ban' AND [Amount] = 0)
        OR ([Type] IN (N'Addition', N'Deduction') AND [Amount] >= 0)
    );
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_Penalty_Amount_ByType'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Penalty]')
)
BEGIN
    ALTER TABLE [dbo].[Penalty] DROP CONSTRAINT [CK_Penalty_Amount_ByType];
END;

ALTER TABLE [dbo].[Penalty]
    ADD CONSTRAINT [CK_Penalty_Amount_ByType]
    CHECK (
        ([Type] = N'Ban' AND [Amount] = 0)
        OR ([Type] IN (N'Addition', N'Deduction') AND [Amount] > 0)
    );
");
        }
    }
}
