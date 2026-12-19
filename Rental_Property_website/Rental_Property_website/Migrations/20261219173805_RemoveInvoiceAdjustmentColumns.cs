using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class RemoveInvoiceAdjustmentColumns : Migration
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
        i.[Amount_To_Pay] AS AmountToPay,
        CAST(COALESCE(p.[Paid_Amount], 0) AS DECIMAL(12, 2)) AS PaidAmount,
        CAST(
            CASE
                WHEN i.[Amount_To_Pay] - COALESCE(p.[Paid_Amount], 0) > 0
                    THEN i.[Amount_To_Pay] - COALESCE(p.[Paid_Amount], 0)
                ELSE 0
            END AS DECIMAL(12, 2)
        ) AS BalanceDue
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

            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE [dbo].[sp_Application_Approve]
    @Landlord_ID INT,
    @Application_ID INT,
    @Start_Date DATE,
    @End_Date DATE,
    @Security_Deposit DECIMAL(12, 2) = 0,
    @Terms_And_Conditions NVARCHAR(1000) = NULL,
    @Lease_ID INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @End_Date IS NULL OR @Start_Date IS NULL OR @End_Date <= @Start_Date
    BEGIN
        THROW 50051, N'End date must be after start date.', 1;
    END;

    IF @Security_Deposit IS NULL
    BEGIN
        SET @Security_Deposit = 0;
    END;

    IF @Security_Deposit < 0 OR @Security_Deposit > 1000000
    BEGIN
        THROW 50052, N'Security deposit must be between 0 and 1,000,000 EGP.', 1;
    END;

    DECLARE @StartedTran BIT = 0;
    IF @@TRANCOUNT = 0
    BEGIN
        SET @StartedTran = 1;
        BEGIN TRANSACTION;
    END;

    BEGIN TRY
        DECLARE @Property_ID INT;
        DECLARE @Property_Landlord_ID INT;
        DECLARE @App_Status NVARCHAR(30);
        DECLARE @Property_Status NVARCHAR(30);
        DECLARE @App_Monthly_Rent DECIMAL(12, 2);
        DECLARE @Property_Price DECIMAL(12, 2);

        SELECT
            @Property_ID = ra.[Property_ID],
            @Property_Landlord_ID = rp.[Landlord_ID],
            @App_Status = ra.[Status],
            @Property_Status = rp.[Status],
            @App_Monthly_Rent = ra.[Monthly_Rent],
            @Property_Price = rp.[Price]
        FROM [dbo].[Rental_Application] ra WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN [dbo].[Rental_Property] rp WITH (UPDLOCK, HOLDLOCK)
            ON rp.[Property_ID] = ra.[Property_ID]
        WHERE ra.[Application_ID] = @Application_ID;

        IF @Property_ID IS NULL
        BEGIN
            THROW 50053, N'Application not found.', 1;
        END;

        IF @Property_Landlord_ID <> @Landlord_ID
        BEGIN
            THROW 50054, N'Access denied. You can only approve applications for your own properties.', 1;
        END;

        IF @App_Status <> N'Pending'
        BEGIN
            THROW 50055, N'Application has already been processed and is no longer pending.', 1;
        END;

        IF @Property_Status <> N'Available'
        BEGIN
            THROW 50056, N'This property is no longer available for rent.', 1;
        END;

        IF EXISTS (
            SELECT 1
            FROM [dbo].[Lease_Contract] lc
            WHERE lc.[Application_ID] = @Application_ID
        ) OR EXISTS (
            SELECT 1
            FROM [dbo].[Lease_Contract] lc
            INNER JOIN [dbo].[Rental_Application] ra2 ON ra2.[Application_ID] = lc.[Application_ID]
            WHERE ra2.[Property_ID] = @Property_ID
              AND lc.[Status] IN (N'Active', N'Pending Termination')
        )
        BEGIN
            THROW 50057, N'This property already has an active lease contract.', 1;
        END;

        UPDATE [dbo].[Rental_Application]
        SET [Status] = N'Approved'
        WHERE [Application_ID] = @Application_ID;

        UPDATE [dbo].[Rental_Application]
        SET [Status] = N'Rejected',
            [Notes] = CASE
                WHEN [Notes] IS NULL OR LTRIM(RTRIM([Notes])) = N''
                    THEN N'Property was rented to another applicant.'
                ELSE [Notes]
            END
        WHERE [Property_ID] = @Property_ID
          AND [Application_ID] <> @Application_ID
          AND [Status] = N'Pending';

        UPDATE [dbo].[Property_Viewing]
        SET [Status] = N'Cancelled',
            [Feedback_Notes] = N'Automatically cancelled because the property has been rented.'
        WHERE [Property_ID] = @Property_ID
          AND [Status] = N'Scheduled';

        INSERT INTO [dbo].[Lease_Contract] (
            [Application_ID],
            [Start_Date],
            [End_Date],
            [Security_Deposit],
            [Terms_And_Conditions],
            [Status]
        )
        VALUES (
            @Application_ID,
            @Start_Date,
            @End_Date,
            @Security_Deposit,
            NULLIF(LTRIM(RTRIM(@Terms_And_Conditions)), N''),
            N'Active'
        );

        SET @Lease_ID = CAST(SCOPE_IDENTITY() AS INT);

        UPDATE [dbo].[Rental_Property]
        SET [Status] = N'Rented'
        WHERE [Property_ID] = @Property_ID;

        DECLARE @Issue_Date DATE = CONVERT(DATE, GETUTCDATE());
        DECLARE @Due_Date DATE = CASE
            WHEN @Start_Date >= @Issue_Date THEN @Start_Date
            ELSE DATEADD(DAY, 7, @Issue_Date)
        END;
        DECLARE @Monthly_Rent DECIMAL(12, 2) = COALESCE(@App_Monthly_Rent, @Property_Price);

        IF @Security_Deposit > 0
        BEGIN
            INSERT INTO [dbo].[Invoices] (
                [Lease_ID],
                [Issue_Date],
                [Due_Date],
                [Amount_To_Pay],
                [Type],
                [Status]
            )
            VALUES (
                @Lease_ID,
                @Issue_Date,
                @Due_Date,
                @Security_Deposit,
                N'Security Deposit',
                N'Unpaid'
            );
        END;

        INSERT INTO [dbo].[Invoices] (
            [Lease_ID],
            [Issue_Date],
            [Due_Date],
            [Amount_To_Pay],
            [Type],
            [Status]
        )
        VALUES (
            @Lease_ID,
            @Issue_Date,
            @Due_Date,
            @Monthly_Rent,
            N'Monthly Rent',
            N'Unpaid'
        );

        IF @StartedTran = 1
        BEGIN
            COMMIT TRANSACTION;
        END;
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
                [Type],
                [Status]
            )
            VALUES (
                @Lease_ID,
                @Today,
                DATEADD(DAY, @Due_Days, @Today),
                @Balance_Billed_To_Tenant,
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

            migrationBuilder.Sql(@"
IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_Invoices_Amount_Math'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Invoices]')
)
BEGIN
    ALTER TABLE [dbo].[Invoices] DROP CONSTRAINT [CK_Invoices_Amount_Math];
END;

IF EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_Invoices_OriginalAmount'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Invoices]')
)
BEGIN
    ALTER TABLE [dbo].[Invoices] DROP CONSTRAINT [CK_Invoices_OriginalAmount];
END;

IF EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_Invoices_LastAdjustedBy'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Invoices]')
)
BEGIN
    ALTER TABLE [dbo].[Invoices] DROP CONSTRAINT [FK_Invoices_LastAdjustedBy];
END;

IF EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IX_Invoices_Last_Adjusted_By'
      AND object_id = OBJECT_ID(N'[dbo].[Invoices]')
)
BEGIN
    DROP INDEX [IX_Invoices_Last_Adjusted_By] ON [dbo].[Invoices];
END;

DECLARE @dfName SYSNAME;
DECLARE df_cursor CURSOR LOCAL FAST_FORWARD FOR
    SELECT dc.name
    FROM sys.default_constraints dc
    INNER JOIN sys.columns c
        ON c.object_id = dc.parent_object_id
       AND c.column_id = dc.parent_column_id
    WHERE dc.parent_object_id = OBJECT_ID(N'[dbo].[Invoices]')
      AND c.name IN (
          N'Original_Amount',
          N'Adjustment_Total',
          N'Last_Adjusted_By',
          N'Last_Adjusted_At',
          N'Adjustment_Notes'
      );

OPEN df_cursor;
FETCH NEXT FROM df_cursor INTO @dfName;
WHILE @@FETCH_STATUS = 0
BEGIN
    EXEC(N'ALTER TABLE [dbo].[Invoices] DROP CONSTRAINT [' + @dfName + N'];');
    FETCH NEXT FROM df_cursor INTO @dfName;
END;
CLOSE df_cursor;
DEALLOCATE df_cursor;

IF COL_LENGTH(N'dbo.Invoices', N'Adjustment_Notes') IS NOT NULL
    ALTER TABLE [dbo].[Invoices] DROP COLUMN [Adjustment_Notes];

IF COL_LENGTH(N'dbo.Invoices', N'Last_Adjusted_At') IS NOT NULL
    ALTER TABLE [dbo].[Invoices] DROP COLUMN [Last_Adjusted_At];

IF COL_LENGTH(N'dbo.Invoices', N'Last_Adjusted_By') IS NOT NULL
    ALTER TABLE [dbo].[Invoices] DROP COLUMN [Last_Adjusted_By];

IF COL_LENGTH(N'dbo.Invoices', N'Adjustment_Total') IS NOT NULL
    ALTER TABLE [dbo].[Invoices] DROP COLUMN [Adjustment_Total];

IF COL_LENGTH(N'dbo.Invoices', N'Original_Amount') IS NOT NULL
    ALTER TABLE [dbo].[Invoices] DROP COLUMN [Original_Amount];
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
IF COL_LENGTH(N'dbo.Invoices', N'Original_Amount') IS NULL
    ALTER TABLE [dbo].[Invoices] ADD [Original_Amount] DECIMAL(12, 2) NULL;

IF COL_LENGTH(N'dbo.Invoices', N'Adjustment_Total') IS NULL
    ALTER TABLE [dbo].[Invoices]
        ADD [Adjustment_Total] DECIMAL(12, 2) NOT NULL
        CONSTRAINT [DF_Invoices_AdjustmentTotal] DEFAULT (0);

IF COL_LENGTH(N'dbo.Invoices', N'Last_Adjusted_By') IS NULL
    ALTER TABLE [dbo].[Invoices] ADD [Last_Adjusted_By] INT NULL;

IF COL_LENGTH(N'dbo.Invoices', N'Last_Adjusted_At') IS NULL
    ALTER TABLE [dbo].[Invoices] ADD [Last_Adjusted_At] DATETIME2(0) NULL;

IF COL_LENGTH(N'dbo.Invoices', N'Adjustment_Notes') IS NULL
    ALTER TABLE [dbo].[Invoices] ADD [Adjustment_Notes] NVARCHAR(300) NULL;

UPDATE [dbo].[Invoices]
SET [Original_Amount] = [Amount_To_Pay],
    [Adjustment_Total] = 0
WHERE [Original_Amount] IS NULL;

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_Invoices_LastAdjustedBy'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Invoices]')
)
BEGIN
    ALTER TABLE [dbo].[Invoices]
        ADD CONSTRAINT [FK_Invoices_LastAdjustedBy]
        FOREIGN KEY ([Last_Adjusted_By]) REFERENCES [dbo].[Admin]([User_ID]);
END;

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_Invoices_OriginalAmount'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Invoices]')
)
BEGIN
    ALTER TABLE [dbo].[Invoices]
        ADD CONSTRAINT [CK_Invoices_OriginalAmount]
        CHECK ([Original_Amount] IS NULL OR [Original_Amount] >= 0);
END;

IF NOT EXISTS (
    SELECT 1 FROM sys.check_constraints
    WHERE name = N'CK_Invoices_Amount_Math'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Invoices]')
)
BEGIN
    ALTER TABLE [dbo].[Invoices]
        ADD CONSTRAINT [CK_Invoices_Amount_Math]
        CHECK ([Original_Amount] IS NULL OR [Amount_To_Pay] = ([Original_Amount] + [Adjustment_Total]));
END;
");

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
        CAST(
            CASE
                WHEN i.[Amount_To_Pay] - COALESCE(p.[Paid_Amount], 0) > 0
                    THEN i.[Amount_To_Pay] - COALESCE(p.[Paid_Amount], 0)
                ELSE 0
            END AS DECIMAL(12, 2)
        ) AS BalanceDue,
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

            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE [dbo].[sp_Application_Approve]
    @Landlord_ID INT,
    @Application_ID INT,
    @Start_Date DATE,
    @End_Date DATE,
    @Security_Deposit DECIMAL(12, 2) = 0,
    @Terms_And_Conditions NVARCHAR(1000) = NULL,
    @Lease_ID INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @End_Date IS NULL OR @Start_Date IS NULL OR @End_Date <= @Start_Date
    BEGIN
        THROW 50051, N'End date must be after start date.', 1;
    END;

    IF @Security_Deposit IS NULL
    BEGIN
        SET @Security_Deposit = 0;
    END;

    IF @Security_Deposit < 0 OR @Security_Deposit > 1000000
    BEGIN
        THROW 50052, N'Security deposit must be between 0 and 1,000,000 EGP.', 1;
    END;

    DECLARE @StartedTran BIT = 0;
    IF @@TRANCOUNT = 0
    BEGIN
        SET @StartedTran = 1;
        BEGIN TRANSACTION;
    END;

    BEGIN TRY
        DECLARE @Property_ID INT;
        DECLARE @Property_Landlord_ID INT;
        DECLARE @App_Status NVARCHAR(30);
        DECLARE @Property_Status NVARCHAR(30);
        DECLARE @App_Monthly_Rent DECIMAL(12, 2);
        DECLARE @Property_Price DECIMAL(12, 2);

        SELECT
            @Property_ID = ra.[Property_ID],
            @Property_Landlord_ID = rp.[Landlord_ID],
            @App_Status = ra.[Status],
            @Property_Status = rp.[Status],
            @App_Monthly_Rent = ra.[Monthly_Rent],
            @Property_Price = rp.[Price]
        FROM [dbo].[Rental_Application] ra WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN [dbo].[Rental_Property] rp WITH (UPDLOCK, HOLDLOCK)
            ON rp.[Property_ID] = ra.[Property_ID]
        WHERE ra.[Application_ID] = @Application_ID;

        IF @Property_ID IS NULL
        BEGIN
            THROW 50053, N'Application not found.', 1;
        END;

        IF @Property_Landlord_ID <> @Landlord_ID
        BEGIN
            THROW 50054, N'Access denied. You can only approve applications for your own properties.', 1;
        END;

        IF @App_Status <> N'Pending'
        BEGIN
            THROW 50055, N'Application has already been processed and is no longer pending.', 1;
        END;

        IF @Property_Status <> N'Available'
        BEGIN
            THROW 50056, N'This property is no longer available for rent.', 1;
        END;

        IF EXISTS (
            SELECT 1
            FROM [dbo].[Lease_Contract] lc
            WHERE lc.[Application_ID] = @Application_ID
        ) OR EXISTS (
            SELECT 1
            FROM [dbo].[Lease_Contract] lc
            INNER JOIN [dbo].[Rental_Application] ra2 ON ra2.[Application_ID] = lc.[Application_ID]
            WHERE ra2.[Property_ID] = @Property_ID
              AND lc.[Status] IN (N'Active', N'Pending Termination')
        )
        BEGIN
            THROW 50057, N'This property already has an active lease contract.', 1;
        END;

        UPDATE [dbo].[Rental_Application]
        SET [Status] = N'Approved'
        WHERE [Application_ID] = @Application_ID;

        UPDATE [dbo].[Rental_Application]
        SET [Status] = N'Rejected',
            [Notes] = CASE
                WHEN [Notes] IS NULL OR LTRIM(RTRIM([Notes])) = N''
                    THEN N'Property was rented to another applicant.'
                ELSE [Notes]
            END
        WHERE [Property_ID] = @Property_ID
          AND [Application_ID] <> @Application_ID
          AND [Status] = N'Pending';

        UPDATE [dbo].[Property_Viewing]
        SET [Status] = N'Cancelled',
            [Feedback_Notes] = N'Automatically cancelled because the property has been rented.'
        WHERE [Property_ID] = @Property_ID
          AND [Status] = N'Scheduled';

        INSERT INTO [dbo].[Lease_Contract] (
            [Application_ID],
            [Start_Date],
            [End_Date],
            [Security_Deposit],
            [Terms_And_Conditions],
            [Status]
        )
        VALUES (
            @Application_ID,
            @Start_Date,
            @End_Date,
            @Security_Deposit,
            NULLIF(LTRIM(RTRIM(@Terms_And_Conditions)), N''),
            N'Active'
        );

        SET @Lease_ID = CAST(SCOPE_IDENTITY() AS INT);

        UPDATE [dbo].[Rental_Property]
        SET [Status] = N'Rented'
        WHERE [Property_ID] = @Property_ID;

        DECLARE @Issue_Date DATE = CONVERT(DATE, GETUTCDATE());
        DECLARE @Due_Date DATE = CASE
            WHEN @Start_Date >= @Issue_Date THEN @Start_Date
            ELSE DATEADD(DAY, 7, @Issue_Date)
        END;
        DECLARE @Monthly_Rent DECIMAL(12, 2) = COALESCE(@App_Monthly_Rent, @Property_Price);

        IF @Security_Deposit > 0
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
                @Issue_Date,
                @Due_Date,
                @Security_Deposit,
                @Security_Deposit,
                0,
                N'Security Deposit',
                N'Unpaid'
            );
        END;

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
            @Issue_Date,
            @Due_Date,
            @Monthly_Rent,
            @Monthly_Rent,
            0,
            N'Monthly Rent',
            N'Unpaid'
        );

        IF @StartedTran = 1
        BEGIN
            COMMIT TRANSACTION;
        END;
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
    }
}
