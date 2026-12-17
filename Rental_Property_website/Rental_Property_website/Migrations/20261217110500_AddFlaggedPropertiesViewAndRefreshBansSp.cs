using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class AddFlaggedPropertiesViewAndRefreshBansSp : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"
CREATE OR ALTER VIEW [dbo].[vw_Property_Complaint_Count]
AS
SELECT
    rp.[Property_ID] AS PropertyId,
    rp.[Address] AS Address,
    rp.[District] AS District,
    rp.[Price] AS Price,
    rp.[Status] AS [Status],
    rp.[Landlord_ID] AS LandlordId,
    CONCAT(lu.[FName], N' ', lu.[LName]) AS LandlordName,
    lu.[UserName] AS LandlordUserName,
    COUNT(c.[Complaint_ID]) AS TotalComplaints,
    COALESCE(SUM(CASE WHEN c.[Status] IN (N'Open', N'In Progress') THEN 1 ELSE 0 END), 0) AS OpenComplaints,
    MAX(c.[Created_At]) AS LatestComplaintAt
FROM [dbo].[Rental_Property] rp
INNER JOIN [dbo].[Users] lu ON lu.[User_ID] = rp.[Landlord_ID]
LEFT JOIN [dbo].[Rental_Application] ra ON ra.[Property_ID] = rp.[Property_ID]
LEFT JOIN [dbo].[Lease_Contract] lc ON lc.[Application_ID] = ra.[Application_ID]
LEFT JOIN [dbo].[Complaint] c ON c.[Lease_ID] = lc.[Lease_ID]
GROUP BY
    rp.[Property_ID],
    rp.[Address],
    rp.[District],
    rp.[Price],
    rp.[Status],
    rp.[Landlord_ID],
    lu.[FName],
    lu.[LName],
    lu.[UserName];
");

            migrationBuilder.Sql(@"
CREATE OR ALTER PROCEDURE [dbo].[sp_Refresh_Expired_Bans]
    @Silent BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @Now DATETIME2(0) = CAST(SYSUTCDATETIME() AS DATETIME2(0));
    DECLARE @AffectedUsers INT = 0;
    DECLARE @StartedTran BIT = 0;

    IF @@TRANCOUNT = 0
    BEGIN
        SET @StartedTran = 1;
        BEGIN TRANSACTION;
    END;

    BEGIN TRY

        UPDATE u
        SET u.[Account_Status] = CASE WHEN u.[Account_Status] = N'Banned' THEN N'Active' ELSE u.[Account_Status] END,
            u.[Is_Banned] = 0,
            u.[Is_Permanent_Ban] = 0,
            u.[Ban_End_At] = NULL
        FROM [dbo].[Users] u
        WHERE u.[Is_Banned] = 1
          AND u.[Is_Permanent_Ban] = 0
          AND (u.[Ban_End_At] IS NULL OR u.[Ban_End_At] <= @Now);

        SET @AffectedUsers = @@ROWCOUNT;

        UPDATE p
        SET p.[Ban_Status] = N'Expired'
        FROM [dbo].[Penalty] p
        WHERE p.[Type] = N'Ban'
          AND p.[Ban_Status] = N'Active'
          AND p.[Is_Permanent_Ban] = 0
          AND (p.[Ban_End_At] IS NULL OR p.[Ban_End_At] <= @Now);

        IF @StartedTran = 1
        BEGIN
            COMMIT TRANSACTION;
        END;

        IF COALESCE(@Silent, 1) = 0
        BEGIN
            SELECT @AffectedUsers AS UnbannedUsersCount;
        END;
    END TRY
    BEGIN CATCH
        IF @StartedTran = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql(@"DROP PROCEDURE IF EXISTS [dbo].[sp_Refresh_Expired_Bans];");
            migrationBuilder.Sql(@"DROP VIEW IF EXISTS [dbo].[vw_Property_Complaint_Count];");
        }
    }
}
