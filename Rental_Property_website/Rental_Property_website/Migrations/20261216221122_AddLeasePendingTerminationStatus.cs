using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AddLeasePendingTerminationStatus : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE name = N'CK_Lease_Contract_Status'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Lease_Contract]')
)
BEGIN
    ALTER TABLE [dbo].[Lease_Contract] DROP CONSTRAINT [CK_Lease_Contract_Status];
END;

ALTER TABLE [dbo].[Lease_Contract] WITH CHECK ADD CONSTRAINT [CK_Lease_Contract_Status]
    CHECK ([Status] IN (N'Active', N'Pending Termination', N'Expired', N'Terminated', N'Renewed'));
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
UPDATE [dbo].[Lease_Contract]
SET [Status] = N'Active'
WHERE [Status] = N'Pending Termination';

IF EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE name = N'CK_Lease_Contract_Status'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Lease_Contract]')
)
BEGIN
    ALTER TABLE [dbo].[Lease_Contract] DROP CONSTRAINT [CK_Lease_Contract_Status];
END;

ALTER TABLE [dbo].[Lease_Contract] WITH CHECK ADD CONSTRAINT [CK_Lease_Contract_Status]
    CHECK ([Status] IN (N'Active', N'Expired', N'Terminated', N'Renewed'));
");
        }
    }
}
