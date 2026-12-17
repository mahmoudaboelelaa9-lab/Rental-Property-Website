using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AddSpInspectionFinalizeDeposit : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE [dbo].[sp_Inspection_FinalizeDeposit]
    @Report_ID INT,
    @Landlord_ID INT,
    @Due_Days INT = 7
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @Due_Days IS NULL OR @Due_Days < 0 OR @Due_Days > 90
    BEGIN
        THROW 50065, N'Settlement invoice due days must be between 0 and 90.', 1;
    END;

    DECLARE @StartedTran BIT = 0;
    IF @@TRANCOUNT = 0
    BEGIN
        SET @StartedTran = 1;
        BEGIN TRANSACTION;
    END;

    BEGIN TRY
        DECLARE @Lease_ID INT;
        DECLARE @Existing_Invoice_ID INT;
        DECLARE @Property_Landlord_ID INT;
        DECLARE @Security_Deposit DECIMAL(12, 2);

        SELECT
            @Lease_ID = ir.[Lease_ID],
            @Existing_Invoice_ID = ir.[Invoice_ID],
            @Property_Landlord_ID = rp.[Landlord_ID],
            @Security_Deposit = CAST(COALESCE(lc.[Security_Deposit], 0) AS DECIMAL(12, 2))
        FROM [dbo].[Inspection_Report] ir WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN [dbo].[Lease_Contract] lc ON lc.[Lease_ID] = ir.[Lease_ID]
        INNER JOIN [dbo].[Rental_Application] ra ON ra.[Application_ID] = lc.[Application_ID]
        INNER JOIN [dbo].[Rental_Property] rp ON rp.[Property_ID] = ra.[Property_ID]
        WHERE ir.[Report_ID] = @Report_ID;

        IF @Lease_ID IS NULL
        BEGIN
            THROW 50053, N'Inspection report not found.', 1;
        END;

        IF @Property_Landlord_ID <> @Landlord_ID
        BEGIN
            THROW 50054, N'Access denied. You can only finalize inspections for your own properties.', 1;
        END;

        IF @Existing_Invoice_ID IS NOT NULL
        BEGIN
            THROW 50064, N'This inspection deposit settlement has already been finalized with an invoice.', 1;
        END;

        DECLARE @Total_Damages DECIMAL(12, 2) = 0;
        SELECT
            @Total_Damages = CAST(COALESCE(SUM(COALESCE(dr.[Cost], 0)), 0) AS DECIMAL(12, 2))
        FROM [dbo].[Damage_Record] dr WITH (UPDLOCK, HOLDLOCK)
        WHERE dr.[Report_ID] = @Report_ID;

        DECLARE @Balance_Billed_To_Tenant DECIMAL(12, 2) = CASE
            WHEN @Total_Damages > @Security_Deposit THEN CAST(@Total_Damages - @Security_Deposit AS DECIMAL(12, 2))
            ELSE CAST(0 AS DECIMAL(12, 2))
        END;

        DECLARE @Deposit_To_Return_To_Tenant DECIMAL(12, 2) = CASE
            WHEN @Security_Deposit > @Total_Damages THEN CAST(@Security_Deposit - @Total_Damages AS DECIMAL(12, 2))
            ELSE CAST(0 AS DECIMAL(12, 2))
        END;

        DECLARE @Settlement_Invoice_ID INT = NULL;
        DECLARE @Today DATE = CONVERT(DATE, SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time');

        IF @Balance_Billed_To_Tenant > 0
        BEGIN
            INSERT INTO [dbo].[Invoices] (
                [Lease_ID],
                [Issue_Date],
                [Due_Date],
                [Amount_To_Pay],
                [Original_Amount],
                [Adjustment_Total],
                [Type],
                [Status]
            )
            VALUES (
                @Lease_ID,
                @Today,
                DATEADD(DAY, @Due_Days, @Today),
                @Balance_Billed_To_Tenant,
                @Balance_Billed_To_Tenant,
                0,
                N'Inspection Settlement',
                N'Unpaid'
            );

            SET @Settlement_Invoice_ID = CAST(SCOPE_IDENTITY() AS INT);

            UPDATE [dbo].[Inspection_Report]
            SET [Invoice_ID] = @Settlement_Invoice_ID
            WHERE [Report_ID] = @Report_ID;
        END;

        IF @StartedTran = 1
        BEGIN
            COMMIT TRANSACTION;
        END;

        SELECT
            @Report_ID AS ReportId,
            @Lease_ID AS LeaseId,
            @Security_Deposit AS SecurityDeposit,
            @Total_Damages AS TotalDamages,
            @Deposit_To_Return_To_Tenant AS DepositToReturnToTenant,
            @Balance_Billed_To_Tenant AS BalanceBilledToTenant,
            @Settlement_Invoice_ID AS SettlementInvoiceId;
    END TRY
    BEGIN CATCH
        IF @StartedTran = 1 AND @@TRANCOUNT > 0
        BEGIN
            ROLLBACK TRANSACTION;
        END;
        THROW;
    END CATCH;
END;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"DROP PROCEDURE IF EXISTS [dbo].[sp_Inspection_FinalizeDeposit];");
        }
    }
}
