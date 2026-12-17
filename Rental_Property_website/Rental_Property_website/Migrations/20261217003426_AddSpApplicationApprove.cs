using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AddSpApplicationApprove : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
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

    BEGIN TRY
        BEGIN TRANSACTION;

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

        DECLARE @Issue_Date DATE = CONVERT(DATE, SYSDATETIMEOFFSET() AT TIME ZONE 'Egypt Standard Time');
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

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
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
            migrationBuilder.Sql(@"DROP PROCEDURE IF EXISTS [dbo].[sp_Application_Approve];");
        }
    }
}
