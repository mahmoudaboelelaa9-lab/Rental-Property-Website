using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AddSpMaintenanceRecordCost : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE [dbo].[sp_Maintenance_RecordCost]
    @Req_ID INT,
    @Amount DECIMAL(12, 2),
    @Description NVARCHAR(500) = NULL,
    @Order_ID INT = NULL,
    @Resolution_Method NVARCHAR(200) = NULL,
    @Mark_Resolved BIT = 1,
    @Expense_ID INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    IF @Amount IS NULL OR @Amount <= 0 OR @Amount > 1000000
    BEGIN
        THROW 50060, N'Maintenance repair cost must be between 0.01 and 1,000,000 EGP.', 1;
    END;

    DECLARE @StartedTran BIT = 0;
    IF @@TRANCOUNT = 0
    BEGIN
        SET @StartedTran = 1;
        BEGIN TRANSACTION;
    END;

    BEGIN TRY
        DECLARE @Req_Status NVARCHAR(30);
        DECLARE @Req_Description NVARCHAR(500);
        DECLARE @Req_Lease_ID INT;
        DECLARE @Landlord_ID INT;
        DECLARE @Existing_Resolution_Method NVARCHAR(200);

        SELECT
            @Req_Status = mr.[Status],
            @Req_Description = mr.[Description],
            @Req_Lease_ID = mr.[Lease_ID],
            @Landlord_ID = rp.[Landlord_ID],
            @Existing_Resolution_Method = mr.[Resolution_Method]
        FROM [dbo].[Maintenance_Request] mr WITH (UPDLOCK, HOLDLOCK)
        LEFT JOIN [dbo].[Lease_Contract] lc ON lc.[Lease_ID] = mr.[Lease_ID]
        LEFT JOIN [dbo].[Rental_Application] ra ON ra.[Application_ID] = lc.[Application_ID]
        LEFT JOIN [dbo].[Rental_Property] rp ON rp.[Property_ID] = ra.[Property_ID]
        WHERE mr.[Req_ID] = @Req_ID;

        IF @Req_Status IS NULL
        BEGIN
            THROW 50053, N'Maintenance request not found.', 1;
        END;

        IF @Req_Lease_ID IS NULL OR @Landlord_ID IS NULL
        BEGIN
            THROW 50061, N'Maintenance request is not linked to a valid property lease.', 1;
        END;

        IF @Order_ID IS NOT NULL
        BEGIN
            DECLARE @Order_Landlord_ID INT;
            DECLARE @Order_Maint_Req_ID INT;
            DECLARE @Order_Status NVARCHAR(30);

            SELECT
                @Order_Landlord_ID = so.[Landlord_ID],
                @Order_Maint_Req_ID = so.[Maintenance_Req_ID],
                @Order_Status = so.[Status]
            FROM [dbo].[Service_Order] so WITH (UPDLOCK, HOLDLOCK)
            WHERE so.[Order_ID] = @Order_ID;

            IF @Order_Landlord_ID IS NULL
            BEGIN
                THROW 50053, N'Referenced service order not found.', 1;
            END;

            IF @Order_Landlord_ID <> @Landlord_ID
            BEGIN
                THROW 50054, N'Access denied. Service order does not belong to the property landlord.', 1;
            END;

            IF @Order_Status = N'Cancelled'
            BEGIN
                THROW 50062, N'Cannot link a cancelled service order to a maintenance request.', 1;
            END;

            IF @Order_Maint_Req_ID IS NOT NULL AND @Order_Maint_Req_ID <> @Req_ID
            BEGIN
                THROW 50062, N'Selected service order is already linked to another maintenance request.', 1;
            END;

            IF @Order_Maint_Req_ID IS NULL
            BEGIN
                UPDATE [dbo].[Service_Order]
                SET [Maintenance_Req_ID] = @Req_ID
                WHERE [Order_ID] = @Order_ID;
            END;
        END;

        DECLARE @Today DATE = CONVERT(DATE, SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time');
        DECLARE @Category NVARCHAR(20) = CASE
            WHEN @Order_ID IS NOT NULL THEN N'Service Order'
            ELSE N'Maintenance'
        END;

        DECLARE @Cleaned_Desc NVARCHAR(500) = NULLIF(LTRIM(RTRIM(@Description)), N'');
        IF @Cleaned_Desc IS NULL
        BEGIN
            SET @Cleaned_Desc = LEFT(
                CASE
                    WHEN @Order_ID IS NOT NULL THEN CONCAT(N'Service order repair: ', @Req_Description)
                    ELSE CONCAT(N'Maintenance repair: ', @Req_Description)
                END,
                500
            );
        END;

        DECLARE @Exp_By_Maint INT = NULL;
        DECLARE @Exp_By_Maint_Landlord INT = NULL;
        SELECT
            @Exp_By_Maint = e.[Expense_ID],
            @Exp_By_Maint_Landlord = e.[Landlord_ID]
        FROM [dbo].[Expenses] e WITH (UPDLOCK, HOLDLOCK)
        WHERE e.[Maintenance_Req_ID] = @Req_ID;

        DECLARE @Exp_By_Order INT = NULL;
        DECLARE @Exp_By_Order_Landlord INT = NULL;
        IF @Order_ID IS NOT NULL
        BEGIN
            SELECT
                @Exp_By_Order = e.[Expense_ID],
                @Exp_By_Order_Landlord = e.[Landlord_ID]
            FROM [dbo].[Expenses] e WITH (UPDLOCK, HOLDLOCK)
            WHERE e.[Order_ID] = @Order_ID;
        END;

        IF @Exp_By_Maint IS NOT NULL AND @Exp_By_Order IS NOT NULL AND @Exp_By_Maint <> @Exp_By_Order
        BEGIN
            THROW 50063, N'Both the maintenance request and service order already have separate expense records.', 1;
        END;

        DECLARE @Target_Expense_ID INT = COALESCE(@Exp_By_Maint, @Exp_By_Order);
        DECLARE @Target_Expense_Landlord INT = COALESCE(@Exp_By_Maint_Landlord, @Exp_By_Order_Landlord);

        IF @Target_Expense_ID IS NOT NULL
        BEGIN
            IF @Target_Expense_Landlord <> @Landlord_ID
            BEGIN
                THROW 50054, N'Existing expense record belongs to a different landlord.', 1;
            END;

            UPDATE [dbo].[Expenses]
            SET
                [Order_ID] = @Order_ID,
                [Maintenance_Req_ID] = @Req_ID,
                [Category] = @Category,
                [Expense_Date] = @Today,
                [Amount] = @Amount,
                [Description] = @Cleaned_Desc
            WHERE [Expense_ID] = @Target_Expense_ID;

            SET @Expense_ID = @Target_Expense_ID;
        END
        ELSE
        BEGIN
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
                @Landlord_ID,
                @Order_ID,
                @Req_ID,
                NULL,
                @Category,
                @Today,
                @Amount,
                @Cleaned_Desc
            );

            SET @Expense_ID = CAST(SCOPE_IDENTITY() AS INT);
        END;

        DECLARE @Final_Method NVARCHAR(200) = COALESCE(
            NULLIF(LTRIM(RTRIM(@Resolution_Method)), N''),
            NULLIF(LTRIM(RTRIM(@Existing_Resolution_Method)), N''),
            CASE
                WHEN @Order_ID IS NOT NULL THEN N'Internal Service Order'
                ELSE N'External Contractor'
            END
        );

        UPDATE [dbo].[Maintenance_Request]
        SET
            [Actual_Cost] = @Amount,
            [Resolution_Method] = @Final_Method,
            [Status] = CASE
                WHEN @Mark_Resolved = 1 AND [Status] <> N'Closed' THEN N'Resolved'
                ELSE [Status]
            END,
            [Resolved_Date] = CASE
                WHEN @Mark_Resolved = 1 THEN COALESCE([Resolved_Date], @Today)
                ELSE [Resolved_Date]
            END
        WHERE [Req_ID] = @Req_ID;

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
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"DROP PROCEDURE IF EXISTS [dbo].[sp_Maintenance_RecordCost];");
        }
    }
}
