using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AddInspectionIsFinalized : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF COL_LENGTH(N'dbo.Inspection_Report', N'Is_Finalized') IS NULL
BEGIN
    ALTER TABLE [dbo].[Inspection_Report]
        ADD [Is_Finalized] BIT NOT NULL
        CONSTRAINT [DF_Inspection_Report_IsFinalized] DEFAULT (0);
END;
");

            migrationBuilder.Sql(@"
UPDATE [dbo].[Inspection_Report]
SET [Is_Finalized] = 1
WHERE [Invoice_ID] IS NOT NULL;
");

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
        DECLARE @Lease_Status NVARCHAR(30);
        DECLARE @Existing_Invoice_ID INT;
        DECLARE @Existing_Is_Finalized BIT;
        DECLARE @Property_Landlord_ID INT;
        DECLARE @Property_Address NVARCHAR(200);
        DECLARE @Security_Deposit DECIMAL(12, 2);

        SELECT
            @Lease_ID = ir.[Lease_ID],
            @Lease_Status = lc.[Status],
            @Existing_Invoice_ID = ir.[Invoice_ID],
            @Existing_Is_Finalized = ir.[Is_Finalized],
            @Property_Landlord_ID = rp.[Landlord_ID],
            @Property_Address = rp.[Address],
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

        IF @Existing_Is_Finalized = 1 OR @Existing_Invoice_ID IS NOT NULL
        BEGIN
            THROW 50064, N'This inspection report has already been finalized and is locked.', 1;
        END;

        IF @Lease_Status NOT IN (N'Expired', N'Terminated')
        BEGIN
            THROW 50066, N'Inspection can only be finalized after the lease has Expired or been Terminated.', 1;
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
        DECLARE @Refund_Expense_ID INT = NULL;
        DECLARE @Today DATE = CONVERT(DATE, GETUTCDATE());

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
            SET [Invoice_ID] = @Settlement_Invoice_ID,
                [Is_Finalized] = 1
            WHERE [Report_ID] = @Report_ID;
        END
        ELSE IF @Deposit_To_Return_To_Tenant > 0
        BEGIN
            DECLARE @Refund_Desc NVARCHAR(500) = LEFT(
                CONCAT(
                    N'Security Deposit Refund (Move-Out Inspection): ',
                    @Property_Address,
                    N' — Deposit ',
                    CONVERT(NVARCHAR(32), @Security_Deposit),
                    N' EGP minus damages ',
                    CONVERT(NVARCHAR(32), @Total_Damages),
                    N' EGP'
                ),
                500
            );

            INSERT INTO [dbo].[Expenses] (
                [Landlord_ID],
                [Order_ID],
                [Maintenance_Req_ID],
                [Penalty_ID],
                [Category],
                [Expense_Date],
                [Amount],
                [Description]
            )
            VALUES (
                @Property_Landlord_ID,
                NULL,
                NULL,
                NULL,
                N'Other',
                @Today,
                @Deposit_To_Return_To_Tenant,
                @Refund_Desc
            );

            SET @Refund_Expense_ID = CAST(SCOPE_IDENTITY() AS INT);

            UPDATE [dbo].[Inspection_Report]
            SET [Is_Finalized] = 1
            WHERE [Report_ID] = @Report_ID;
        END
        ELSE
        BEGIN
            UPDATE [dbo].[Inspection_Report]
            SET [Is_Finalized] = 1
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
            @Settlement_Invoice_ID AS SettlementInvoiceId,
            @Refund_Expense_ID AS RefundExpenseId;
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
        DECLARE @Today DATE = CONVERT(DATE, GETUTCDATE());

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

            migrationBuilder.Sql(@"
IF EXISTS (
    SELECT 1
    FROM sys.default_constraints
    WHERE name = N'DF_Inspection_Report_IsFinalized'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Inspection_Report]')
)
BEGIN
    ALTER TABLE [dbo].[Inspection_Report] DROP CONSTRAINT [DF_Inspection_Report_IsFinalized];
END;

IF COL_LENGTH(N'dbo.Inspection_Report', N'Is_Finalized') IS NOT NULL
BEGIN
    ALTER TABLE [dbo].[Inspection_Report] DROP COLUMN [Is_Finalized];
END;
");
        }
    }
}
