using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AddSpTenantGetInvoices : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE [dbo].[sp_Tenant_GetInvoices]
    @Tenant_ID INT,
    @Status NVARCHAR(30) = NULL,
    @Type NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        i.[Invoice_ID] AS InvoiceId,
        i.[Lease_ID] AS LeaseId,
        rp.[Property_ID] AS PropertyId,
        rp.[Address] AS PropertyAddress,
        rp.[District] AS District,
        CONCAT(lu.[FName], N' ', lu.[LName]) AS LandlordName,
        i.[Issue_Date] AS IssueDate,
        i.[Due_Date] AS DueDate,
        i.[Type] AS [Type],
        i.[Status] AS [Status],
        COALESCE(i.[Original_Amount], i.[Amount_To_Pay]) AS OriginalAmount,
        i.[Adjustment_Total] AS AdjustmentTotal,
        i.[Amount_To_Pay] AS AmountToPay,
        CAST(COALESCE(p.[Paid_Amount], 0) AS DECIMAL(12, 2)) AS PaidAmount,
        CAST(i.[Amount_To_Pay] - COALESCE(p.[Paid_Amount], 0) AS DECIMAL(12, 2)) AS BalanceDue,
        i.[Adjustment_Notes] AS AdjustmentNotes
    FROM [dbo].[Invoices] i
    INNER JOIN [dbo].[Lease_Contract] lc ON lc.[Lease_ID] = i.[Lease_ID]
    INNER JOIN [dbo].[Rental_Application] ra ON ra.[Application_ID] = lc.[Application_ID]
    INNER JOIN [dbo].[Rental_Property] rp ON rp.[Property_ID] = ra.[Property_ID]
    INNER JOIN [dbo].[Users] lu ON lu.[User_ID] = rp.[Landlord_ID]
    OUTER APPLY (
        SELECT SUM(pay.[Amount_Paid]) AS [Paid_Amount]
        FROM [dbo].[Rent_Payment] pay
        WHERE pay.[Invoice_ID] = i.[Invoice_ID]
          AND pay.[Status] = N'Completed'
    ) p
    WHERE ra.[Tenant_ID] = @Tenant_ID
      AND (@Status IS NULL OR i.[Status] = @Status)
      AND (@Type IS NULL OR i.[Type] = @Type)
    ORDER BY i.[Due_Date] DESC, i.[Invoice_ID] DESC;
END;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"DROP PROCEDURE IF EXISTS [dbo].[sp_Tenant_GetInvoices];");
        }
    }
}
