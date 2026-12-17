using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AddSpLandlordGetFinancialSummary : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE [dbo].[sp_Landlord_GetFinancialSummary]
    @Landlord_ID INT,
    @From_Date DATE = NULL,
    @To_Date DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @From_Date IS NOT NULL AND @To_Date IS NOT NULL AND @From_Date > @To_Date
    BEGIN
        THROW 50058, N'From date cannot be after to date.', 1;
    END;

    DECLARE @Today DATE = CONVERT(DATE, SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time');

    DECLARE @Total_Rent_Collected DECIMAL(12, 2) = 0;
    DECLARE @Total_Overdue_Balance DECIMAL(12, 2) = 0;
    DECLARE @Total_Expenses DECIMAL(12, 2) = 0;

    SELECT
        @Total_Rent_Collected = CAST(COALESCE(SUM(pay.[Amount_Paid]), 0) AS DECIMAL(12, 2))
    FROM [dbo].[Rent_Payment] pay
    INNER JOIN [dbo].[Invoices] i ON i.[Invoice_ID] = pay.[Invoice_ID]
    INNER JOIN [dbo].[Lease_Contract] lc ON lc.[Lease_ID] = i.[Lease_ID]
    INNER JOIN [dbo].[Rental_Application] ra ON ra.[Application_ID] = lc.[Application_ID]
    INNER JOIN [dbo].[Rental_Property] rp ON rp.[Property_ID] = ra.[Property_ID]
    WHERE rp.[Landlord_ID] = @Landlord_ID
      AND pay.[Status] = N'Completed'
      AND (@From_Date IS NULL OR pay.[Payment_Date] >= @From_Date)
      AND (@To_Date IS NULL OR pay.[Payment_Date] <= @To_Date);

    SELECT
        @Total_Overdue_Balance = CAST(COALESCE(SUM(
            CASE
                WHEN i.[Amount_To_Pay] - COALESCE(paid.[Paid_Amount], 0) > 0
                    THEN i.[Amount_To_Pay] - COALESCE(paid.[Paid_Amount], 0)
                ELSE 0
            END
        ), 0) AS DECIMAL(12, 2))
    FROM [dbo].[Invoices] i
    INNER JOIN [dbo].[Lease_Contract] lc ON lc.[Lease_ID] = i.[Lease_ID]
    INNER JOIN [dbo].[Rental_Application] ra ON ra.[Application_ID] = lc.[Application_ID]
    INNER JOIN [dbo].[Rental_Property] rp ON rp.[Property_ID] = ra.[Property_ID]
    OUTER APPLY (
        SELECT SUM(pay.[Amount_Paid]) AS [Paid_Amount]
        FROM [dbo].[Rent_Payment] pay
        WHERE pay.[Invoice_ID] = i.[Invoice_ID]
          AND pay.[Status] = N'Completed'
    ) paid
    WHERE rp.[Landlord_ID] = @Landlord_ID
      AND (
          i.[Status] = N'Overdue'
          OR (i.[Status] IN (N'Unpaid', N'Partially Paid') AND i.[Due_Date] < @Today)
      )
      AND (@From_Date IS NULL OR i.[Due_Date] >= @From_Date)
      AND (@To_Date IS NULL OR i.[Due_Date] <= @To_Date);

    SELECT
        @Total_Expenses = CAST(COALESCE(SUM(e.[Amount]), 0) AS DECIMAL(12, 2))
    FROM [dbo].[Expenses] e
    WHERE e.[Landlord_ID] = @Landlord_ID
      AND (@From_Date IS NULL OR e.[Expense_Date] >= @From_Date)
      AND (@To_Date IS NULL OR e.[Expense_Date] <= @To_Date);

    SELECT
        @Total_Rent_Collected AS TotalRentCollected,
        @Total_Overdue_Balance AS TotalOverdueBalance,
        @Total_Expenses AS TotalExpenses,
        CAST(@Total_Rent_Collected - @Total_Expenses AS DECIMAL(12, 2)) AS NetIncome;
END;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"DROP PROCEDURE IF EXISTS [dbo].[sp_Landlord_GetFinancialSummary];");
        }
    }
}
