using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Rental_Property_website.Migrations
{
    /// <inheritdoc />
    public partial class SyncSchemaAndProgrammabilityWithLiveDb : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // =========================================================================
            // PART 1: DEFENSIVE / IDEMPOTENT SCHEMA ALIGNMENT WITH LIVE MONSTERASP.NET
            // =========================================================================

            // 1A. Drop obsolete Inspection_Report.Is_Finalized column (if present on older DBs)
            migrationBuilder.Sql(@"
IF COL_LENGTH(N'dbo.Inspection_Report', N'Is_Finalized') IS NOT NULL
BEGIN
    DECLARE @dfIsFinalized SYSNAME;
    DECLARE df_insp_cursor CURSOR LOCAL FAST_FORWARD FOR
        SELECT dc.name
        FROM sys.default_constraints dc
        INNER JOIN sys.columns c
            ON c.object_id = dc.parent_object_id
           AND c.column_id = dc.parent_column_id
        WHERE dc.parent_object_id = OBJECT_ID(N'[dbo].[Inspection_Report]')
          AND c.name = N'Is_Finalized';

    OPEN df_insp_cursor;
    FETCH NEXT FROM df_insp_cursor INTO @dfIsFinalized;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        EXEC(N'ALTER TABLE [dbo].[Inspection_Report] DROP CONSTRAINT [' + @dfIsFinalized + N'];');
        FETCH NEXT FROM df_insp_cursor INTO @dfIsFinalized;
    END;
    CLOSE df_insp_cursor;
    DEALLOCATE df_insp_cursor;

    ALTER TABLE [dbo].[Inspection_Report] DROP COLUMN [Is_Finalized];
END;
");

            // 1B. Ensure live Invoices adjustment columns exist (separate batch before FK / CHECKs)
            migrationBuilder.Sql(@"
IF COL_LENGTH(N'dbo.Invoices', N'Original_Amount') IS NULL
    ALTER TABLE [dbo].[Invoices] ADD [Original_Amount] DECIMAL(12, 2) NULL;

IF COL_LENGTH(N'dbo.Invoices', N'Adjustment_Total') IS NULL
    ALTER TABLE [dbo].[Invoices]
        ADD [Adjustment_Total] DECIMAL(12, 2) NOT NULL
        CONSTRAINT [DF_Invoices_AdjustmentTotal] DEFAULT ((0));

IF COL_LENGTH(N'dbo.Invoices', N'Last_Adjusted_By') IS NULL
    ALTER TABLE [dbo].[Invoices] ADD [Last_Adjusted_By] INT NULL;

IF COL_LENGTH(N'dbo.Invoices', N'Last_Adjusted_At') IS NULL
    ALTER TABLE [dbo].[Invoices] ADD [Last_Adjusted_At] DATETIME2(0) NULL;

IF COL_LENGTH(N'dbo.Invoices', N'Adjustment_Notes') IS NULL
    ALTER TABLE [dbo].[Invoices] ADD [Adjustment_Notes] NVARCHAR(300) NULL;
");

            // 1C. Ensure Invoices.FK_Invoices_LastAdjustedBy exists
            migrationBuilder.Sql(@"
IF NOT EXISTS (
    SELECT 1
    FROM sys.foreign_keys
    WHERE name = N'FK_Invoices_LastAdjustedBy'
      AND parent_object_id = OBJECT_ID(N'[dbo].[Invoices]')
)
BEGIN
    ALTER TABLE [dbo].[Invoices]
        ADD CONSTRAINT [FK_Invoices_LastAdjustedBy]
        FOREIGN KEY ([Last_Adjusted_By]) REFERENCES [dbo].[Admin]([User_ID]);
END;
");

            // 1D. Ensure covering index Expenses.IX_Expenses_Landlord INCLUDE (Amount, Category)
            migrationBuilder.Sql(@"
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID(N'[dbo].[Expenses]')
      AND i.name = N'IX_Expenses_Landlord'
      AND (
          SELECT COUNT(*)
          FROM sys.index_columns ic
          WHERE ic.object_id = i.object_id
            AND ic.index_id = i.index_id
            AND ic.is_included_column = 1
      ) = 2
)
BEGIN
    IF EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'[dbo].[Expenses]')
          AND name = N'IX_Expenses_Landlord'
    )
    BEGIN
        DROP INDEX [IX_Expenses_Landlord] ON [dbo].[Expenses];
    END;

    CREATE NONCLUSTERED INDEX [IX_Expenses_Landlord]
        ON [dbo].[Expenses] ([Landlord_ID], [Expense_Date])
        INCLUDE ([Amount], [Category]);
END;
");

            // 1E. Ensure filtered index Users.IX_Users_Banned matches live predicate ([Is_Banned]=(1))
            migrationBuilder.Sql(@"
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'[dbo].[Users]')
      AND name = N'IX_Users_Banned'
      AND filter_definition = N'([Is_Banned]=(1))'
)
BEGIN
    IF EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE object_id = OBJECT_ID(N'[dbo].[Users]')
          AND name = N'IX_Users_Banned'
    )
    BEGIN
        DROP INDEX [IX_Users_Banned] ON [dbo].[Users];
    END;

    CREATE NONCLUSTERED INDEX [IX_Users_Banned]
        ON [dbo].[Users] ([Is_Banned], [Is_Permanent_Ban], [Ban_End_At])
        WHERE ([Is_Banned]=(1));
END;
");

            // 1F. Align Lease_Contract.CK_Lease_Contract_Status if legacy Pending Termination rule exists
            migrationBuilder.Sql(@"
IF EXISTS (
    SELECT 1
    FROM sys.check_constraints
    WHERE parent_object_id = OBJECT_ID(N'[dbo].[Lease_Contract]')
      AND name = N'CK_Lease_Contract_Status'
      AND definition LIKE N'%Pending Termination%'
)
BEGIN
    UPDATE [dbo].[Lease_Contract]
    SET [Status] = N'Active'
    WHERE [Status] = N'Pending Termination';

    ALTER TABLE [dbo].[Lease_Contract] DROP CONSTRAINT [CK_Lease_Contract_Status];
END;
");

            // 1G. Defensively ensure all 46 live CHECK constraints exist (no-op when already present)
            migrationBuilder.Sql(@"
IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Complaint]') AND name = N'CK_Complaint_FiledBy')
    ALTER TABLE [dbo].[Complaint] ADD CONSTRAINT [CK_Complaint_FiledBy] CHECK ([Filed_By]=N'Landlord' OR [Filed_By]=N'Tenant');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Complaint]') AND name = N'CK_Complaint_Resolution')
    ALTER TABLE [dbo].[Complaint] ADD CONSTRAINT [CK_Complaint_Resolution] CHECK ([Resolved_At] IS NULL OR [Admin_ID] IS NOT NULL AND [Resolved_At]>=[Created_At]);

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Complaint]') AND name = N'CK_Complaint_Status')
    ALTER TABLE [dbo].[Complaint] ADD CONSTRAINT [CK_Complaint_Status] CHECK ([Status]=N'Dismissed' OR [Status]=N'Resolved' OR [Status]=N'In Progress' OR [Status]=N'Open');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Damage_Record]') AND name = N'CK_Damage_Record_Cost')
    ALTER TABLE [dbo].[Damage_Record] ADD CONSTRAINT [CK_Damage_Record_Cost] CHECK ([Cost] IS NULL OR [Cost]>=(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Damage_Record]') AND name = N'CK_Damage_Record_ItemNo')
    ALTER TABLE [dbo].[Damage_Record] ADD CONSTRAINT [CK_Damage_Record_ItemNo] CHECK ([Item_No]>(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Expenses]') AND name = N'CK_Expenses_Amount')
    ALTER TABLE [dbo].[Expenses] ADD CONSTRAINT [CK_Expenses_Amount] CHECK ([Amount]>(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Expenses]') AND name = N'CK_Expenses_Category')
    ALTER TABLE [dbo].[Expenses] ADD CONSTRAINT [CK_Expenses_Category] CHECK ([Category]=N'Other' OR [Category]=N'Penalty' OR [Category]=N'Service Order' OR [Category]=N'Maintenance');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Expenses]') AND name = N'CK_Expenses_Source')
    ALTER TABLE [dbo].[Expenses] ADD CONSTRAINT [CK_Expenses_Source] CHECK ([Order_ID] IS NOT NULL OR [Maintenance_Req_ID] IS NOT NULL OR [Penalty_ID] IS NOT NULL OR [Category]=N'Other');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Invoices]') AND name = N'CK_Invoices_Amount')
    ALTER TABLE [dbo].[Invoices] ADD CONSTRAINT [CK_Invoices_Amount] CHECK ([Amount_To_Pay]>=(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Invoices]') AND name = N'CK_Invoices_Amount_Math')
    ALTER TABLE [dbo].[Invoices] ADD CONSTRAINT [CK_Invoices_Amount_Math] CHECK ([Original_Amount] IS NULL OR [Amount_To_Pay]=([Original_Amount]+[Adjustment_Total]));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Invoices]') AND name = N'CK_Invoices_Dates')
    ALTER TABLE [dbo].[Invoices] ADD CONSTRAINT [CK_Invoices_Dates] CHECK ([Due_Date]>=[Issue_Date]);

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Invoices]') AND name = N'CK_Invoices_OriginalAmount')
    ALTER TABLE [dbo].[Invoices] ADD CONSTRAINT [CK_Invoices_OriginalAmount] CHECK ([Original_Amount] IS NULL OR [Original_Amount]>=(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Invoices]') AND name = N'CK_Invoices_Status')
    ALTER TABLE [dbo].[Invoices] ADD CONSTRAINT [CK_Invoices_Status] CHECK ([Status]=N'Cancelled' OR [Status]=N'Overdue' OR [Status]=N'Partially Paid' OR [Status]=N'Paid' OR [Status]=N'Unpaid');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Invoices]') AND name = N'CK_Invoices_Type')
    ALTER TABLE [dbo].[Invoices] ADD CONSTRAINT [CK_Invoices_Type] CHECK ([Type]=N'Utility' OR [Type]=N'Inspection Settlement' OR [Type]=N'Penalty Adjustment' OR [Type]=N'Security Deposit' OR [Type]=N'Monthly Rent');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Landlord_Review]') AND name = N'CK_Landlord_Review_Rate')
    ALTER TABLE [dbo].[Landlord_Review] ADD CONSTRAINT [CK_Landlord_Review_Rate] CHECK ([Rate]>=(1) AND [Rate]<=(5));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Lease_Contract]') AND name = N'CK_Lease_Contract_Dates')
    ALTER TABLE [dbo].[Lease_Contract] ADD CONSTRAINT [CK_Lease_Contract_Dates] CHECK ([End_Date]>[Start_Date]);

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Lease_Contract]') AND name = N'CK_Lease_Contract_Deposit')
    ALTER TABLE [dbo].[Lease_Contract] ADD CONSTRAINT [CK_Lease_Contract_Deposit] CHECK ([Security_Deposit] IS NULL OR [Security_Deposit]>=(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Lease_Contract]') AND name = N'CK_Lease_Contract_Status')
    ALTER TABLE [dbo].[Lease_Contract] ADD CONSTRAINT [CK_Lease_Contract_Status] CHECK ([Status]=N'Renewed' OR [Status]=N'Terminated' OR [Status]=N'Expired' OR [Status]=N'Active');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Lease_Occupant]') AND name = N'CK_Lease_Occupant_DOB')
    ALTER TABLE [dbo].[Lease_Occupant] ADD CONSTRAINT [CK_Lease_Occupant_DOB] CHECK ([Date_Of_Birth] IS NULL OR [Date_Of_Birth]>='1900-01-01' AND [Date_Of_Birth]<=CONVERT([date],getdate()));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Lease_Occupant]') AND name = N'CK_Lease_Occupant_No')
    ALTER TABLE [dbo].[Lease_Occupant] ADD CONSTRAINT [CK_Lease_Occupant_No] CHECK ([Occupant_No]>(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Maintenance_Request]') AND name = N'CK_Maintenance_Request_Costs')
    ALTER TABLE [dbo].[Maintenance_Request] ADD CONSTRAINT [CK_Maintenance_Request_Costs] CHECK (([Estimated_Cost] IS NULL OR [Estimated_Cost]>=(0)) AND ([Actual_Cost] IS NULL OR [Actual_Cost]>=(0)));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Maintenance_Request]') AND name = N'CK_Maintenance_Request_DamagePair')
    ALTER TABLE [dbo].[Maintenance_Request] ADD CONSTRAINT [CK_Maintenance_Request_DamagePair] CHECK ([Report_ID] IS NULL AND [Item_No] IS NULL OR [Report_ID] IS NOT NULL AND [Item_No] IS NOT NULL);

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Maintenance_Request]') AND name = N'CK_Maintenance_Request_ResolvedDate')
    ALTER TABLE [dbo].[Maintenance_Request] ADD CONSTRAINT [CK_Maintenance_Request_ResolvedDate] CHECK ([Resolved_Date] IS NULL OR [Resolved_Date]>=[Request_Date]);

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Maintenance_Request]') AND name = N'CK_Maintenance_Request_Status')
    ALTER TABLE [dbo].[Maintenance_Request] ADD CONSTRAINT [CK_Maintenance_Request_Status] CHECK ([Status]=N'Closed' OR [Status]=N'Resolved' OR [Status]=N'In Progress' OR [Status]=N'Open');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Order_Item]') AND name = N'CK_Order_Item_Price')
    ALTER TABLE [dbo].[Order_Item] ADD CONSTRAINT [CK_Order_Item_Price] CHECK ([Price]>=(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Order_Item]') AND name = N'CK_Order_Item_Quantity')
    ALTER TABLE [dbo].[Order_Item] ADD CONSTRAINT [CK_Order_Item_Quantity] CHECK ([Quantity]>(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Penalty]') AND name = N'CK_Penalty_Amount_ByType')
    ALTER TABLE [dbo].[Penalty] ADD CONSTRAINT [CK_Penalty_Amount_ByType] CHECK ([Type]=N'Ban' AND [Amount]=(0) OR ([Type]=N'Deduction' OR [Type]=N'Addition') AND [Amount]>(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Penalty]') AND name = N'CK_Penalty_Invoice_TenantOnly')
    ALTER TABLE [dbo].[Penalty] ADD CONSTRAINT [CK_Penalty_Invoice_TenantOnly] CHECK ([Invoice_ID] IS NULL OR [Tenant_ID] IS NOT NULL);

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Penalty]') AND name = N'CK_Penalty_Recipient_XOR')
    ALTER TABLE [dbo].[Penalty] ADD CONSTRAINT [CK_Penalty_Recipient_XOR] CHECK ([Tenant_ID] IS NOT NULL AND [Landlord_ID] IS NULL OR [Tenant_ID] IS NULL AND [Landlord_ID] IS NOT NULL);

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Penalty]') AND name = N'CK_Penalty_Type')
    ALTER TABLE [dbo].[Penalty] ADD CONSTRAINT [CK_Penalty_Type] CHECK ([Type]=N'Ban' OR [Type]=N'Addition' OR [Type]=N'Deduction');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Property_Review]') AND name = N'CK_Property_Review_Rate')
    ALTER TABLE [dbo].[Property_Review] ADD CONSTRAINT [CK_Property_Review_Rate] CHECK ([Rate]>=(1) AND [Rate]<=(5));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Property_Viewing]') AND name = N'CK_Property_Viewing_Status')
    ALTER TABLE [dbo].[Property_Viewing] ADD CONSTRAINT [CK_Property_Viewing_Status] CHECK ([Status]=N'No-Show' OR [Status]=N'Cancelled' OR [Status]=N'Completed' OR [Status]=N'Scheduled');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Rent_Payment]') AND name = N'CK_Rent_Payment_Amount')
    ALTER TABLE [dbo].[Rent_Payment] ADD CONSTRAINT [CK_Rent_Payment_Amount] CHECK ([Amount_Paid]>(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Rent_Payment]') AND name = N'CK_Rent_Payment_Method')
    ALTER TABLE [dbo].[Rent_Payment] ADD CONSTRAINT [CK_Rent_Payment_Method] CHECK ([Method]=N'Digital Wallet' OR [Method]=N'Cash' OR [Method]=N'Debit Card' OR [Method]=N'Credit Card' OR [Method]=N'Bank Transfer');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Rent_Payment]') AND name = N'CK_Rent_Payment_Status')
    ALTER TABLE [dbo].[Rent_Payment] ADD CONSTRAINT [CK_Rent_Payment_Status] CHECK ([Status]=N'Refunded' OR [Status]=N'Failed' OR [Status]=N'Pending' OR [Status]=N'Completed');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Rental_Application]') AND name = N'CK_Rental_Application_Dates')
    ALTER TABLE [dbo].[Rental_Application] ADD CONSTRAINT [CK_Rental_Application_Dates] CHECK ([Move_In_Date] IS NULL OR [Move_In_Date]>=[Application_Date]);

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Rental_Application]') AND name = N'CK_Rental_Application_Rent')
    ALTER TABLE [dbo].[Rental_Application] ADD CONSTRAINT [CK_Rental_Application_Rent] CHECK ([Monthly_Rent] IS NULL OR [Monthly_Rent]>(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Rental_Application]') AND name = N'CK_Rental_Application_Status')
    ALTER TABLE [dbo].[Rental_Application] ADD CONSTRAINT [CK_Rental_Application_Status] CHECK ([Status]=N'Withdrawn' OR [Status]=N'Rejected' OR [Status]=N'Approved' OR [Status]=N'Pending');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Rental_Property]') AND name = N'CK_Rental_Property_Counts')
    ALTER TABLE [dbo].[Rental_Property] ADD CONSTRAINT [CK_Rental_Property_Counts] CHECK ([Rooms_Count]>(0) AND [Bathrooms_Count]>(0) AND ([Max_Occupants] IS NULL OR [Max_Occupants]>(0)));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Rental_Property]') AND name = N'CK_Rental_Property_Metrics')
    ALTER TABLE [dbo].[Rental_Property] ADD CONSTRAINT [CK_Rental_Property_Metrics] CHECK ([Size]>(0) AND [Price]>(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Rental_Property]') AND name = N'CK_Rental_Property_Status')
    ALTER TABLE [dbo].[Rental_Property] ADD CONSTRAINT [CK_Rental_Property_Status] CHECK ([Status]=N'Inactive' OR [Status]=N'Under Maintenance' OR [Status]=N'Rented' OR [Status]=N'Available' OR [Status]=N'Pending Approval');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Service_Order]') AND name = N'CK_Service_Order_Status')
    ALTER TABLE [dbo].[Service_Order] ADD CONSTRAINT [CK_Service_Order_Status] CHECK ([Status]=N'Cancelled' OR [Status]=N'Completed' OR [Status]=N'In Progress' OR [Status]=N'Confirmed' OR [Status]=N'Pending');

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Service_Package]') AND name = N'CK_Service_Package_Price')
    ALTER TABLE [dbo].[Service_Package] ADD CONSTRAINT [CK_Service_Package_Price] CHECK ([Price]>=(0));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Tenant_Review]') AND name = N'CK_Tenant_Review_Rate')
    ALTER TABLE [dbo].[Tenant_Review] ADD CONSTRAINT [CK_Tenant_Review_Rate] CHECK ([Rate]>=(1) AND [Rate]<=(5));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Users]') AND name = N'CK_Users_Ban_Consistency')
    ALTER TABLE [dbo].[Users] ADD CONSTRAINT [CK_Users_Ban_Consistency] CHECK ([Is_Banned]=(0) AND [Is_Permanent_Ban]=(0) AND [Ban_End_At] IS NULL OR [Is_Banned]=(1) AND ([Is_Permanent_Ban]=(1) AND [Ban_End_At] IS NULL OR [Is_Permanent_Ban]=(0) AND [Ban_End_At] IS NOT NULL));

IF NOT EXISTS (SELECT 1 FROM sys.check_constraints WHERE parent_object_id = OBJECT_ID(N'[dbo].[Users]') AND name = N'CK_Users_DOB')
    ALTER TABLE [dbo].[Users] ADD CONSTRAINT [CK_Users_DOB] CHECK ([Date_Of_Birth] IS NULL OR [Date_Of_Birth]>='1900-01-01' AND [Date_Of_Birth]<=CONVERT([date],getdate()));

");

            // =========================================================================
            // PART 2: LIVE SQL VIEWS (4 VIEWS — VERBATIM FROM sys.sql_modules)
            // =========================================================================

            // View: dbo.vw_Landlord_Ratings
            migrationBuilder.Sql(@"
CREATE OR ALTER VIEW [dbo].[vw_Landlord_Ratings] AS
SELECT
    l.[User_ID] AS [Landlord_ID],
    CONCAT(u.[FName], N' ', u.[LName]) AS [Landlord_Name],
    COUNT(lr.[Tenant_ID]) AS [Review_Count],
    CAST(ISNULL(AVG(CAST(lr.[Rate] AS DECIMAL(5,2))), 0.00) AS DECIMAL(3,2)) AS [Avg_Rating]
FROM [dbo].[Landlord] AS l
INNER JOIN [dbo].[Users] AS u ON l.[User_ID] = u.[User_ID]
LEFT JOIN [dbo].[Landlord_Review] AS lr ON l.[User_ID] = lr.[Landlord_ID]
GROUP BY l.[User_ID], u.[FName], u.[LName];
");

            // View: dbo.vw_Rental_Property_Ratings
            migrationBuilder.Sql(@"
CREATE OR ALTER VIEW [dbo].[vw_Rental_Property_Ratings] AS
SELECT
    rp.[Property_ID],
    rp.[Address],
    rp.[District],
    rp.[Price],
    rp.[Status],
    COUNT(pr.[Tenant_ID]) AS [Review_Count],
    CAST(ISNULL(AVG(CAST(pr.[Rate] AS DECIMAL(5,2))), 0.00) AS DECIMAL(3,2)) AS [Avg_Rating]
FROM [dbo].[Rental_Property] AS rp
LEFT JOIN [dbo].[Property_Review] AS pr ON rp.[Property_ID] = pr.[Property_ID]
GROUP BY rp.[Property_ID], rp.[Address], rp.[District], rp.[Price], rp.[Status];
");

            // View: dbo.vw_Tenant_Ratings
            migrationBuilder.Sql(@"
CREATE OR ALTER VIEW [dbo].[vw_Tenant_Ratings] AS
SELECT
    t.[User_ID] AS [Tenant_ID],
    CONCAT(u.[FName], N' ', u.[LName]) AS [Tenant_Name],
    COUNT(tr.[Landlord_ID]) AS [Review_Count],
    CAST(ISNULL(AVG(CAST(tr.[Rate] AS DECIMAL(5,2))), 0.00) AS DECIMAL(3,2)) AS [Avg_Rating]
FROM [dbo].[Tenant] AS t
INNER JOIN [dbo].[Users] AS u ON t.[User_ID] = u.[User_ID]
LEFT JOIN [dbo].[Tenant_Review] AS tr ON t.[User_ID] = tr.[Tenant_ID]
GROUP BY t.[User_ID], u.[FName], u.[LName];
");

            // View: dbo.vw_Property_Complaint_Count
            migrationBuilder.Sql(@"
-- 0. Read-Only View: vw_Property_Complaint_Count
CREATE OR ALTER VIEW dbo.vw_Property_Complaint_Count
AS
SELECT
    rp.Property_ID                          AS PropertyId,
    rp.Address                              AS Address,
    rp.District                             AS District,
    rp.Price                                AS Price,
    rp.[Status]                             AS [Status],
    rp.Landlord_ID                          AS LandlordId,
    CONCAT(lu.FName, N' ', lu.LName)        AS LandlordName,
    lu.UserName                             AS LandlordUserName,
    COUNT(c.Complaint_ID)                   AS TotalComplaints,
    COALESCE(
        SUM(
            CASE
                WHEN c.[Status] IN (N'Open', N'In Progress') THEN 1
                ELSE 0
            END
        ),
        0
    )                                       AS OpenComplaints,
    MAX(c.Created_At)                       AS LatestComplaintAt
FROM dbo.Rental_Property rp
INNER JOIN dbo.Users lu              ON lu.User_ID = rp.Landlord_ID
LEFT JOIN dbo.Rental_Application ra  ON ra.Property_ID = rp.Property_ID
LEFT JOIN dbo.Lease_Contract lc      ON lc.Application_ID = ra.Application_ID
LEFT JOIN dbo.Complaint c            ON c.Lease_ID = lc.Lease_ID
GROUP BY
    rp.Property_ID,
    rp.Address,
    rp.District,
    rp.Price,
    rp.[Status],
    rp.Landlord_ID,
    lu.FName,
    lu.LName,
    lu.UserName;
");

            // =========================================================================
            // PART 3: LIVE ACTIVE TRIGGERS (3 TRIGGERS — VERBATIM FROM sys.sql_modules)
            // =========================================================================

            // Trigger: dbo.TR_Maintenance_Request_Validate
            migrationBuilder.Sql(@"
CREATE OR ALTER TRIGGER [dbo].[TR_Maintenance_Request_Validate]
ON [dbo].[Maintenance_Request]
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        WHERE (i.[Report_ID] IS NULL AND i.[Item_No] IS NOT NULL)
           OR (i.[Report_ID] IS NOT NULL AND i.[Item_No] IS NULL)
    )
    BEGIN
        THROW 51001, N'Report_ID and Item_No must both be provided or both be NULL.', 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        INNER JOIN [dbo].[Inspection_Report] ir ON ir.[Report_ID] = i.[Report_ID]
        WHERE i.[Report_ID] IS NOT NULL
          AND ir.[Lease_ID] <> i.[Lease_ID]
    )
    BEGIN
        THROW 51002, N'Maintenance request Lease_ID must match the referenced inspection report lease.', 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        WHERE (i.[Estimated_Cost] IS NOT NULL AND i.[Estimated_Cost] < 0)
           OR (i.[Actual_Cost] IS NOT NULL AND i.[Actual_Cost] < 0)
    )
    BEGIN
        THROW 51003, N'Maintenance request estimated and actual costs cannot be negative.', 1;
    END;
END;
");

            // Trigger: dbo.TR_Penalty_Validate
            migrationBuilder.Sql(@"
CREATE OR ALTER TRIGGER [dbo].[TR_Penalty_Validate]
ON [dbo].[Penalty]
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        WHERE NOT (
            (i.[Tenant_ID] IS NOT NULL AND i.[Landlord_ID] IS NULL)
            OR (i.[Tenant_ID] IS NULL AND i.[Landlord_ID] IS NOT NULL)
        )
    )
    BEGIN
        THROW 51010, N'A penalty must target either a Tenant or a Landlord, never both or neither.', 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        WHERE i.[Invoice_ID] IS NOT NULL
          AND i.[Tenant_ID] IS NULL
    )
    BEGIN
        THROW 51011, N'Only Tenant penalties may reference an invoice.', 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        INNER JOIN [dbo].[Invoices] inv ON inv.[Invoice_ID] = i.[Invoice_ID]
        INNER JOIN [dbo].[Lease_Contract] lc ON lc.[Lease_ID] = inv.[Lease_ID]
        INNER JOIN [dbo].[Rental_Application] ra ON ra.[Application_ID] = lc.[Application_ID]
        WHERE i.[Invoice_ID] IS NOT NULL
          AND ra.[Tenant_ID] <> i.[Tenant_ID]
    )
    BEGIN
        THROW 51012, N'Referenced invoice does not belong to the penalized tenant.', 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        INNER JOIN [dbo].[Complaint] c ON c.[Complaint_ID] = i.[Complaint_ID]
        INNER JOIN [dbo].[Lease_Contract] lc ON lc.[Lease_ID] = c.[Lease_ID]
        INNER JOIN [dbo].[Rental_Application] ra ON ra.[Application_ID] = lc.[Application_ID]
        INNER JOIN [dbo].[Rental_Property] rp ON rp.[Property_ID] = ra.[Property_ID]
        WHERE i.[Complaint_ID] IS NOT NULL
          AND (
                (i.[Tenant_ID] IS NOT NULL AND ra.[Tenant_ID] <> i.[Tenant_ID])
                OR (i.[Landlord_ID] IS NOT NULL AND rp.[Landlord_ID] <> i.[Landlord_ID])
              )
    )
    BEGIN
        THROW 51013, N'Penalized user must be a participant in the referenced complaint.', 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        WHERE i.[Type] = N'Ban'
          AND (
                i.[Invoice_ID] IS NOT NULL
                OR i.[Amount] <> 0
                OR i.[Ban_Status] IS NULL
                OR i.[Ban_Status] NOT IN (N'Active', N'Expired', N'Lifted')
                OR NOT (
                    (i.[Is_Permanent_Ban] = 1 AND i.[Ban_End_At] IS NULL)
                    OR (i.[Is_Permanent_Ban] = 0 AND i.[Ban_End_At] IS NOT NULL)
                )
              )
    )
    BEGIN
        THROW 51014, N'Ban penalty must have zero amount, no invoice, a valid Ban_Status, and Ban_End_At matching Is_Permanent_Ban.', 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        WHERE i.[Type] <> N'Ban'
          AND (
                i.[Is_Permanent_Ban] = 1
                OR i.[Ban_End_At] IS NOT NULL
                OR i.[Ban_Status] IS NOT NULL
                OR i.[Amount] < 0
              )
    )
    BEGIN
        THROW 51015, N'Non-ban penalty cannot have ban flags/fields set and must have a non-negative amount.', 1;
    END;
END;
");

            // Trigger: dbo.TR_Users_Validate
            migrationBuilder.Sql(@"
CREATE OR ALTER TRIGGER [dbo].[TR_Users_Validate]
ON [dbo].[Users]
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        WHERE i.[Is_Banned] = 0
          AND (i.[Is_Permanent_Ban] = 1 OR i.[Ban_End_At] IS NOT NULL)
    )
    BEGIN
        THROW 51020, N'Non-banned users cannot have Is_Permanent_Ban or Ban_End_At set.', 1;
    END;

    IF EXISTS (
        SELECT 1
        FROM inserted i
        WHERE i.[Is_Banned] = 1
          AND NOT (
                (i.[Is_Permanent_Ban] = 1 AND i.[Ban_End_At] IS NULL)
                OR (i.[Is_Permanent_Ban] = 0 AND i.[Ban_End_At] IS NOT NULL)
              )
    )
    BEGIN
        THROW 51021, N'Banned users must have Ban_End_At NULL for permanent bans and non-NULL for temporary bans.', 1;
    END;
END;
");

            // =========================================================================
            // PART 4: LIVE STORED PROCEDURES (ALL 7 SPs — VERBATIM FROM sys.sql_modules)
            // =========================================================================

            // Stored Procedure: dbo.sp_Property_Search
            migrationBuilder.Sql(@"
-- 1. Read-Only: sp_Property_Search
CREATE OR ALTER PROCEDURE dbo.sp_Property_Search
    @District   NVARCHAR(100) = NULL,
    @MinPrice   DECIMAL(12,2) = NULL,
    @MaxPrice   DECIMAL(12,2) = NULL,
    @MinRooms   INT           = NULL,
    @AmenityIDs NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @MinPrice IS NOT NULL AND @MaxPrice IS NOT NULL AND @MinPrice > @MaxPrice
        THROW 50400, N'Minimum price cannot be greater than maximum price.', 1;

    DECLARE @TrimmedDistrict   NVARCHAR(100) = NULLIF(LTRIM(RTRIM(@District)), N''),
            @TrimmedAmenityIDs NVARCHAR(MAX) = NULLIF(LTRIM(RTRIM(@AmenityIDs)), N''),
            @ReqAmenityCount   INT           = 0;

    DECLARE @ReqAmenities TABLE (Amenity_ID INT PRIMARY KEY);

    IF @TrimmedAmenityIDs IS NOT NULL
    BEGIN
        INSERT INTO @ReqAmenities (Amenity_ID)
        SELECT DISTINCT parsed.Amenity_ID
        FROM (
            SELECT TRY_CAST(LTRIM(RTRIM([value])) AS INT) AS Amenity_ID
            FROM STRING_SPLIT(@TrimmedAmenityIDs, N',')
        ) parsed
        WHERE parsed.Amenity_ID IS NOT NULL
          AND parsed.Amenity_ID > 0;

        SET @ReqAmenityCount = (SELECT COUNT(*) FROM @ReqAmenities);
    END;

    SELECT
        rp.Property_ID                                          AS PropertyId,
        rp.Landlord_ID                                          AS LandlordId,
        CONCAT(lu.FName, N' ', lu.LName)                        AS LandlordName,
        lu.UserName                                             AS LandlordUserName,
        lu.Phone                                                AS LandlordPhone,
        rp.Admin_ID                                             AS AdminId,
        rp.Address                                              AS Address,
        rp.District                                             AS District,
        rp.Rooms_Count                                          AS RoomsCount,
        rp.Bathrooms_Count                                      AS BathroomsCount,
        rp.Size                                                 AS Size,
        rp.Price                                                AS Price,
        rp.Max_Occupants                                        AS MaxOccupants,
        rp.[Status]                                             AS [Status],
        rp.[Description]                                        AS [Description],
        CAST(COALESCE(pr.AvgRating, 0) AS DECIMAL(3,2))         AS AvgRating,
        COALESCE(pr.ReviewCount, 0)                             AS ReviewCount
    FROM dbo.Rental_Property rp
    INNER JOIN dbo.Users lu ON lu.User_ID = rp.Landlord_ID
    OUTER APPLY (
        SELECT
            CAST(AVG(CAST(r.Rate AS DECIMAL(10,2))) AS DECIMAL(3,2)) AS AvgRating,
            COUNT(*)                                                  AS ReviewCount
        FROM dbo.Property_Review r
        WHERE r.Property_ID = rp.Property_ID
    ) pr
    WHERE rp.[Status] = N'Available'
      AND (@TrimmedDistrict IS NULL OR LOWER(rp.District) LIKE N'%' + LOWER(@TrimmedDistrict) + N'%')
      AND (@MinPrice IS NULL OR rp.Price >= @MinPrice)
      AND (@MaxPrice IS NULL OR rp.Price <= @MaxPrice)
      AND (@MinRooms IS NULL OR rp.Rooms_Count >= @MinRooms)
      AND (
          @ReqAmenityCount = 0
          OR (
              SELECT COUNT(DISTINCT pa.Amenity_ID)
              FROM dbo.Property_Amenity pa
              INNER JOIN @ReqAmenities req ON req.Amenity_ID = pa.Amenity_ID
              WHERE pa.Property_ID = rp.Property_ID
          ) = @ReqAmenityCount
      )
    ORDER BY AvgRating DESC, rp.Price ASC, rp.Property_ID DESC;
END
");

            // Stored Procedure: dbo.sp_Tenant_GetInvoices
            migrationBuilder.Sql(@"
-- 2. Read-Only: sp_Tenant_GetInvoices
CREATE OR ALTER PROCEDURE dbo.sp_Tenant_GetInvoices
    @Tenant_ID INT,
    @Status    NVARCHAR(30) = NULL,
    @Type      NVARCHAR(30) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @Tenant_ID IS NULL OR @Tenant_ID <= 0
        THROW 50400, N'A valid tenant ID is required.', 1;

    -- Widen payment sums/casts to DECIMAL(18,2) to prevent overflow on large balances.
    SELECT
        i.Invoice_ID                                            AS InvoiceId,
        i.Lease_ID                                              AS LeaseId,
        rp.Property_ID                                          AS PropertyId,
        rp.Address                                              AS PropertyAddress,
        rp.District                                             AS District,
        CONCAT(lu.FName, N' ', lu.LName)                        AS LandlordName,
        i.Issue_Date                                            AS IssueDate,
        i.Due_Date                                              AS DueDate,
        i.[Type]                                                AS [Type],
        i.[Status]                                              AS [Status],
        i.Amount_To_Pay                                         AS AmountToPay,
        CAST(COALESCE(p.Paid_Amount, 0) AS DECIMAL(18,2))       AS PaidAmount,
        CAST(
            CASE
                WHEN CAST(i.Amount_To_Pay AS DECIMAL(18,2)) - COALESCE(p.Paid_Amount, 0) > 0
                    THEN CAST(i.Amount_To_Pay AS DECIMAL(18,2)) - COALESCE(p.Paid_Amount, 0)
                ELSE 0
            END AS DECIMAL(18,2)
        )                                                       AS BalanceDue
    FROM dbo.Invoices i
    INNER JOIN dbo.Lease_Contract lc     ON lc.Lease_ID = i.Lease_ID
    INNER JOIN dbo.Rental_Application ra ON ra.Application_ID = lc.Application_ID
    INNER JOIN dbo.Rental_Property rp    ON rp.Property_ID = ra.Property_ID
    INNER JOIN dbo.Users lu              ON lu.User_ID = rp.Landlord_ID
    OUTER APPLY (
        SELECT SUM(CAST(pay.Amount_Paid AS DECIMAL(18,2))) AS Paid_Amount
        FROM dbo.Rent_Payment pay
        WHERE pay.Invoice_ID = i.Invoice_ID
          AND pay.[Status] = N'Completed'
    ) p
    WHERE ra.Tenant_ID = @Tenant_ID
      AND (@Status IS NULL OR i.[Status] = @Status)
      AND (@Type IS NULL OR i.[Type] = @Type)
    ORDER BY i.Due_Date DESC, i.Invoice_ID DESC;
END
");

            // Stored Procedure: dbo.sp_Landlord_GetFinancialSummary
            migrationBuilder.Sql(@"
-- 3. Read-Only: sp_Landlord_GetFinancialSummary
CREATE OR ALTER PROCEDURE dbo.sp_Landlord_GetFinancialSummary
    @Landlord_ID INT,
    @From_Date   DATE = NULL,
    @To_Date     DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @Landlord_ID IS NULL OR @Landlord_ID <= 0
        THROW 50400, N'A valid landlord ID is required.', 1;

    IF @From_Date IS NOT NULL AND @To_Date IS NOT NULL AND @From_Date > @To_Date
        THROW 50400, N'From date cannot be after to date.', 1;

    DECLARE @Today                 DATE          = CONVERT(DATE, GETDATE()),
            @Total_Rent_Collected  DECIMAL(18,2) = 0,
            @Total_Overdue_Balance DECIMAL(18,2) = 0,
            @Total_Expenses        DECIMAL(18,2) = 0;

    SELECT @Total_Rent_Collected = CAST(COALESCE(SUM(CAST(pay.Amount_Paid AS DECIMAL(18,2))), 0) AS DECIMAL(18,2))
    FROM dbo.Rent_Payment pay
    INNER JOIN dbo.Invoices i            ON i.Invoice_ID = pay.Invoice_ID
    INNER JOIN dbo.Lease_Contract lc     ON lc.Lease_ID = i.Lease_ID
    INNER JOIN dbo.Rental_Application ra ON ra.Application_ID = lc.Application_ID
    INNER JOIN dbo.Rental_Property rp    ON rp.Property_ID = ra.Property_ID
    WHERE rp.Landlord_ID = @Landlord_ID
      AND pay.[Status] = N'Completed'
      AND (@From_Date IS NULL OR pay.Payment_Date >= @From_Date)
      AND (@To_Date IS NULL OR pay.Payment_Date <= @To_Date);

    SELECT @Total_Overdue_Balance = CAST(COALESCE(SUM(
            CASE
                WHEN CAST(i.Amount_To_Pay AS DECIMAL(18,2)) - COALESCE(paid.Paid_Amount, 0) > 0
                    THEN CAST(i.Amount_To_Pay AS DECIMAL(18,2)) - COALESCE(paid.Paid_Amount, 0)
                ELSE 0
            END
        ), 0) AS DECIMAL(18,2))
    FROM dbo.Invoices i
    INNER JOIN dbo.Lease_Contract lc     ON lc.Lease_ID = i.Lease_ID
    INNER JOIN dbo.Rental_Application ra ON ra.Application_ID = lc.Application_ID
    INNER JOIN dbo.Rental_Property rp    ON rp.Property_ID = ra.Property_ID
    OUTER APPLY (
        SELECT SUM(CAST(pay.Amount_Paid AS DECIMAL(18,2))) AS Paid_Amount
        FROM dbo.Rent_Payment pay
        WHERE pay.Invoice_ID = i.Invoice_ID
          AND pay.[Status] = N'Completed'
    ) paid
    WHERE rp.Landlord_ID = @Landlord_ID
      AND (
          i.[Status] = N'Overdue'
          OR (i.[Status] IN (N'Unpaid', N'Partially Paid') AND i.Due_Date < @Today)
      )
      AND (@From_Date IS NULL OR i.Due_Date >= @From_Date)
      AND (@To_Date IS NULL OR i.Due_Date <= @To_Date);

    SELECT @Total_Expenses = CAST(COALESCE(SUM(CAST(e.Amount AS DECIMAL(18,2))), 0) AS DECIMAL(18,2))
    FROM dbo.Expenses e
    WHERE e.Landlord_ID = @Landlord_ID
      AND (@From_Date IS NULL OR e.Expense_Date >= @From_Date)
      AND (@To_Date IS NULL OR e.Expense_Date <= @To_Date);

    SELECT
        @Total_Rent_Collected                                           AS TotalRentCollected,
        @Total_Overdue_Balance                                          AS TotalOverdueBalance,
        @Total_Expenses                                                 AS TotalExpenses,
        CAST(@Total_Rent_Collected - @Total_Expenses AS DECIMAL(18,2))  AS NetIncome;
END
");

            // Stored Procedure: dbo.sp_Application_Approve
            migrationBuilder.Sql(@"
-- 4. Write / Transactional: sp_Application_Approve
CREATE OR ALTER PROCEDURE dbo.sp_Application_Approve
    @Landlord_ID          INT,
    @Application_ID       INT,
    @Start_Date           DATE,
    @End_Date             DATE,
    @Security_Deposit     DECIMAL(12,2)  = 0,
    @Terms_And_Conditions NVARCHAR(1000) = NULL,
    @Lease_ID             INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;   -- Auto-rolls back transaction on any error or THROW.

    IF @End_Date IS NULL OR @Start_Date IS NULL OR @End_Date <= @Start_Date
        THROW 50400, N'End date must be after start date.', 1;

    SET @Security_Deposit = COALESCE(@Security_Deposit, 0);
    IF @Security_Deposit < 0 OR @Security_Deposit > 1000000
        THROW 50400, N'Security deposit must be between 0 and 1,000,000 EGP.', 1;

    DECLARE @StartedTran BIT = 0;

    BEGIN TRY
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @StartedTran = 1;
        END;

        DECLARE @Property_ID          INT,
                @Property_Landlord_ID INT,
                @App_Status           NVARCHAR(30),
                @Property_Status      NVARCHAR(30),
                @App_Monthly_Rent     DECIMAL(12,2),
                @Property_Price       DECIMAL(12,2),
                @Issue_Date           DATE,
                @Due_Date             DATE,
                @Monthly_Rent         DECIMAL(12,2);

        SELECT
            @Property_ID          = ra.Property_ID,
            @Property_Landlord_ID = rp.Landlord_ID,
            @App_Status           = ra.[Status],
            @Property_Status      = rp.[Status],
            @App_Monthly_Rent     = ra.Monthly_Rent,
            @Property_Price       = rp.Price
        FROM dbo.Rental_Application ra WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.Rental_Property rp WITH (UPDLOCK, HOLDLOCK) ON rp.Property_ID = ra.Property_ID
        WHERE ra.Application_ID = @Application_ID;

        IF @Property_ID IS NULL
            THROW 50404, N'Application not found.', 1;

        IF @Property_Landlord_ID <> @Landlord_ID
            THROW 50403, N'Access denied. You can only approve applications for your own properties.', 1;

        IF @App_Status <> N'Pending'
            THROW 50409, N'Application has already been processed and is no longer pending.', 1;

        IF @Property_Status <> N'Available'
            THROW 50409, N'This property is no longer available for rent.', 1;

        IF EXISTS (SELECT 1 FROM dbo.Lease_Contract lc WHERE lc.Application_ID = @Application_ID)
           OR EXISTS (
               SELECT 1
               FROM dbo.Lease_Contract lc
               INNER JOIN dbo.Rental_Application ra2 ON ra2.Application_ID = lc.Application_ID
               WHERE ra2.Property_ID = @Property_ID
                 AND lc.[Status] = N'Active'
           )
            THROW 50409, N'This property already has an active lease contract.', 1;

        -- Atomic conditional update prevents two concurrent approvals on the same application.
        UPDATE dbo.Rental_Application
        SET [Status] = N'Approved'
        WHERE Application_ID = @Application_ID
          AND [Status] = N'Pending';

        IF @@ROWCOUNT = 0
            THROW 50409, N'Application has already been processed and is no longer pending.', 1;

        -- Atomic conditional update reserves the property before inserting the lease.
        UPDATE dbo.Rental_Property
        SET [Status] = N'Rented'
        WHERE Property_ID = @Property_ID
          AND [Status] = N'Available';

        IF @@ROWCOUNT = 0
            THROW 50409, N'This property is no longer available for rent.', 1;

        UPDATE dbo.Rental_Application
        SET [Status] = N'Rejected',
            Notes    = CASE
                           WHEN Notes IS NULL OR LTRIM(RTRIM(Notes)) = N''
                               THEN N'Property was rented to another applicant.'
                           ELSE Notes
                       END
        WHERE Property_ID = @Property_ID
          AND Application_ID <> @Application_ID
          AND [Status] = N'Pending';

        UPDATE dbo.Property_Viewing
        SET [Status]       = N'Cancelled',
            Feedback_Notes = N'Automatically cancelled because the property has been rented.'
        WHERE Property_ID = @Property_ID
          AND [Status] = N'Scheduled';

        INSERT INTO dbo.Lease_Contract (
            Application_ID,
            Start_Date,
            End_Date,
            Security_Deposit,
            Terms_And_Conditions,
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

        -- Trigger-safe identity capture via SCOPE_IDENTITY().
        SET @Lease_ID = CAST(SCOPE_IDENTITY() AS INT);

        SET @Issue_Date   = CONVERT(DATE, GETDATE());
        SET @Due_Date     = CASE WHEN @Start_Date >= @Issue_Date THEN @Start_Date ELSE DATEADD(DAY, 7, @Issue_Date) END;
        SET @Monthly_Rent = COALESCE(@App_Monthly_Rent, @Property_Price);

        IF @Security_Deposit > 0
            INSERT INTO dbo.Invoices (Lease_ID, Issue_Date, Due_Date, Amount_To_Pay, Original_Amount, Adjustment_Total, [Type], [Status])
            VALUES (@Lease_ID, @Issue_Date, @Due_Date, @Security_Deposit, @Security_Deposit, 0, N'Security Deposit', N'Unpaid');

        INSERT INTO dbo.Invoices (Lease_ID, Issue_Date, Due_Date, Amount_To_Pay, Original_Amount, Adjustment_Total, [Type], [Status])
        VALUES (@Lease_ID, @Issue_Date, @Due_Date, @Monthly_Rent, @Monthly_Rent, 0, N'Monthly Rent', N'Unpaid');

        IF @StartedTran = 1
            COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @StartedTran = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END
");

            // Stored Procedure: dbo.sp_Maintenance_RecordCost
            migrationBuilder.Sql(@"
-- 5. Write / Transactional: sp_Maintenance_RecordCost
CREATE OR ALTER PROCEDURE dbo.sp_Maintenance_RecordCost
    @Req_ID            INT,
    @Amount            DECIMAL(12,2),
    @Description       NVARCHAR(500) = NULL,
    @Order_ID          INT           = NULL,
    @Resolution_Method NVARCHAR(200) = NULL,
    @Mark_Resolved     BIT           = 1,
    @Expense_ID        INT OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;   -- Auto-rolls back on error; safe both standalone and inside caller transactions.

    IF @Amount IS NULL OR @Amount <= 0 OR @Amount > 1000000
        THROW 50400, N'Maintenance repair cost must be between 0.01 and 1,000,000 EGP.', 1;

    DECLARE @StartedTran BIT = 0;

    BEGIN TRY
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @StartedTran = 1;
        END;

        DECLARE @Today                      DATE,
                @Request_Date               DATE,
                @Resolved_Date              DATE,
                @Req_Status                 NVARCHAR(30),
                @Req_Description            NVARCHAR(500),
                @Landlord_ID                INT,
                @Existing_Resolution_Method NVARCHAR(200),
                @Order_Landlord_ID          INT,
                @Order_Maint_Req_ID         INT,
                @Order_Status               NVARCHAR(30),
                @Category                   NVARCHAR(20),
                @Cleaned_Desc               NVARCHAR(500),
                @Exp_By_Maint               INT,
                @Exp_By_Maint_Landlord      INT,
                @Exp_By_Order               INT,
                @Exp_By_Order_Landlord      INT,
                @Target_Expense_ID          INT,
                @Target_Expense_Landlord    INT,
                @Final_Method               NVARCHAR(200);

        -- Lease_ID is NOT NULL; resolve Landlord via Lease -> Application -> Property.
        SELECT
            @Request_Date               = mr.Request_Date,
            @Req_Status                 = mr.[Status],
            @Req_Description            = mr.[Description],
            @Landlord_ID                = rp.Landlord_ID,
            @Existing_Resolution_Method = mr.Resolution_Method
        FROM dbo.Maintenance_Request mr WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.Lease_Contract lc     ON lc.Lease_ID = mr.Lease_ID
        INNER JOIN dbo.Rental_Application ra ON ra.Application_ID = lc.Application_ID
        INNER JOIN dbo.Rental_Property rp    ON rp.Property_ID = ra.Property_ID
        WHERE mr.Req_ID = @Req_ID;

        IF @Req_Status IS NULL
            THROW 50404, N'Maintenance request not found.', 1;

        IF @Order_ID IS NOT NULL
        BEGIN
            SELECT
                @Order_Landlord_ID  = so.Landlord_ID,
                @Order_Maint_Req_ID = so.Maintenance_Req_ID,
                @Order_Status       = so.[Status]
            FROM dbo.Service_Order so WITH (UPDLOCK, HOLDLOCK)
            WHERE so.Order_ID = @Order_ID;

            IF @Order_Landlord_ID IS NULL
                THROW 50404, N'Referenced service order not found.', 1;

            IF @Order_Landlord_ID <> @Landlord_ID
                THROW 50403, N'Access denied. Service order does not belong to the property landlord.', 1;

            IF @Order_Status = N'Cancelled'
                THROW 50409, N'Cannot link a cancelled service order to a maintenance request.', 1;

            IF @Order_Maint_Req_ID IS NOT NULL AND @Order_Maint_Req_ID <> @Req_ID
                THROW 50409, N'Selected service order is already linked to another maintenance request.', 1;

            IF @Order_Maint_Req_ID IS NULL
            BEGIN
                -- Atomic link guard prevents two concurrent requests from claiming the same order.
                UPDATE dbo.Service_Order
                SET Maintenance_Req_ID = @Req_ID
                WHERE Order_ID = @Order_ID
                  AND Maintenance_Req_ID IS NULL
                  AND [Status] <> N'Cancelled';

                IF @@ROWCOUNT = 0
                    THROW 50409, N'Service order could not be linked because its state changed concurrently.', 1;
            END;
        END;

        SET @Today         = CONVERT(DATE, GETDATE());
        SET @Resolved_Date = CASE WHEN @Today < @Request_Date THEN @Request_Date ELSE @Today END;
        SET @Category      = CASE WHEN @Order_ID IS NOT NULL THEN N'Service Order' ELSE N'Maintenance' END;
        SET @Cleaned_Desc  = NULLIF(LTRIM(RTRIM(@Description)), N'');

        IF @Cleaned_Desc IS NULL
            SET @Cleaned_Desc = LEFT(
                CASE
                    WHEN @Order_ID IS NOT NULL THEN CONCAT(N'Service order repair: ', @Req_Description)
                    ELSE CONCAT(N'Maintenance repair: ', @Req_Description)
                END,
                500
            );

        SELECT
            @Exp_By_Maint          = e.Expense_ID,
            @Exp_By_Maint_Landlord = e.Landlord_ID
        FROM dbo.Expenses e WITH (UPDLOCK, HOLDLOCK)
        WHERE e.Maintenance_Req_ID = @Req_ID;

        IF @Order_ID IS NOT NULL
            SELECT
                @Exp_By_Order          = e.Expense_ID,
                @Exp_By_Order_Landlord = e.Landlord_ID
            FROM dbo.Expenses e WITH (UPDLOCK, HOLDLOCK)
            WHERE e.Order_ID = @Order_ID;

        IF @Exp_By_Maint IS NOT NULL AND @Exp_By_Order IS NOT NULL AND @Exp_By_Maint <> @Exp_By_Order
            THROW 50409, N'Both the maintenance request and service order already have separate expense records.', 1;

        SET @Target_Expense_ID       = COALESCE(@Exp_By_Maint, @Exp_By_Order);
        SET @Target_Expense_Landlord = COALESCE(@Exp_By_Maint_Landlord, @Exp_By_Order_Landlord);

        IF @Target_Expense_ID IS NOT NULL
        BEGIN
            IF @Target_Expense_Landlord <> @Landlord_ID
                THROW 50403, N'Existing expense record belongs to a different landlord.', 1;

            UPDATE dbo.Expenses
            SET Order_ID           = @Order_ID,
                Maintenance_Req_ID = @Req_ID,
                Category           = @Category,
                Expense_Date       = @Today,
                Amount             = @Amount,
                [Description]      = @Cleaned_Desc
            WHERE Expense_ID = @Target_Expense_ID
              AND Landlord_ID = @Landlord_ID;

            IF @@ROWCOUNT = 0
                THROW 50409, N'Existing expense record could not be updated concurrently.', 1;

            SET @Expense_ID = @Target_Expense_ID;
        END
        ELSE
        BEGIN
            INSERT INTO dbo.Expenses (
                Landlord_ID,
                Order_ID,
                Maintenance_Req_ID,
                Penalty_ID,
                Category,
                Expense_Date,
                Amount,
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

            -- Trigger-safe identity capture via SCOPE_IDENTITY().
            SET @Expense_ID = CAST(SCOPE_IDENTITY() AS INT);
        END;

        SET @Final_Method = COALESCE(
            NULLIF(LTRIM(RTRIM(@Resolution_Method)), N''),
            NULLIF(LTRIM(RTRIM(@Existing_Resolution_Method)), N''),
            CASE WHEN @Order_ID IS NOT NULL THEN N'Internal Service Order' ELSE N'External Contractor' END
        );

        UPDATE dbo.Maintenance_Request
        SET Actual_Cost       = @Amount,
            Resolution_Method = @Final_Method,
            [Status]          = CASE WHEN @Mark_Resolved = 1 AND [Status] <> N'Closed' THEN N'Resolved' ELSE [Status] END,
            Resolved_Date     = CASE WHEN @Mark_Resolved = 1 THEN COALESCE(Resolved_Date, @Resolved_Date) ELSE Resolved_Date END
        WHERE Req_ID = @Req_ID;

        IF @StartedTran = 1
            COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @StartedTran = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END
");

            // Stored Procedure: dbo.sp_Inspection_FinalizeDeposit
            migrationBuilder.Sql(@"
-- 6. Write / Transactional: sp_Inspection_FinalizeDeposit
CREATE OR ALTER PROCEDURE dbo.sp_Inspection_FinalizeDeposit
    @Report_ID   INT,
    @Landlord_ID INT,
    @Due_Days    INT = 7
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;   -- Auto-rolls back transaction on any error or THROW.

    IF @Due_Days IS NULL OR @Due_Days < 0 OR @Due_Days > 90
        THROW 50400, N'Settlement invoice due days must be between 0 and 90.', 1;

    DECLARE @StartedTran                 BIT           = 0,
            @Today                       DATE,
            @Inspection_Date             DATE,
            @Expense_Date                DATE,
            @Lease_ID                    INT,
            @Lease_Status                NVARCHAR(30),
            @Existing_Invoice_ID         INT,
            @Property_Landlord_ID        INT,
            @Property_Address            NVARCHAR(255),
            @Security_Deposit            DECIMAL(18,2),
            @Total_Damages               DECIMAL(18,2) = 0,
            @Balance_Billed_To_Tenant    DECIMAL(18,2),
            @Deposit_To_Return_To_Tenant DECIMAL(18,2),
            @Settlement_Invoice_ID       INT           = NULL,
            @Refund_Expense_ID           INT           = NULL,
            @Refund_Desc                 NVARCHAR(500);

    BEGIN TRY
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @StartedTran = 1;
        END;

        SELECT
            @Lease_ID             = ir.Lease_ID,
            @Inspection_Date      = ir.Inspection_Date,
            @Lease_Status         = lc.[Status],
            @Existing_Invoice_ID  = ir.Invoice_ID,
            @Property_Landlord_ID = rp.Landlord_ID,
            @Property_Address     = rp.Address,
            @Security_Deposit     = CAST(COALESCE(lc.Security_Deposit, 0) AS DECIMAL(18,2))
        FROM dbo.Inspection_Report ir WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN dbo.Lease_Contract lc     ON lc.Lease_ID = ir.Lease_ID
        INNER JOIN dbo.Rental_Application ra ON ra.Application_ID = lc.Application_ID
        INNER JOIN dbo.Rental_Property rp    ON rp.Property_ID = ra.Property_ID
        WHERE ir.Report_ID = @Report_ID;

        IF @Lease_ID IS NULL
            THROW 50404, N'Inspection report not found.', 1;

        IF @Property_Landlord_ID <> @Landlord_ID
            THROW 50403, N'Access denied. You can only finalize inspections for your own properties.', 1;

        IF @Existing_Invoice_ID IS NOT NULL
            THROW 50409, N'This inspection report has already been finalized and is locked.', 1;

        IF @Lease_Status NOT IN (N'Expired', N'Terminated')
            THROW 50400, N'Inspection can only be finalized after the lease has Expired or been Terminated.', 1;

        SELECT @Total_Damages = CAST(COALESCE(SUM(CAST(COALESCE(dr.Cost, 0) AS DECIMAL(18,2))), 0) AS DECIMAL(18,2))
        FROM dbo.Damage_Record dr WITH (UPDLOCK, HOLDLOCK)
        WHERE dr.Report_ID = @Report_ID;

        SET @Today                       = CONVERT(DATE, GETDATE());
        SET @Expense_Date                = CASE WHEN @Today < @Inspection_Date THEN @Inspection_Date ELSE @Today END;
        SET @Balance_Billed_To_Tenant    = CASE WHEN @Total_Damages > @Security_Deposit THEN CAST(@Total_Damages - @Security_Deposit AS DECIMAL(18,2)) ELSE CAST(0 AS DECIMAL(18,2)) END;
        SET @Deposit_To_Return_To_Tenant = CASE WHEN @Security_Deposit > @Total_Damages THEN CAST(@Security_Deposit - @Total_Damages AS DECIMAL(18,2)) ELSE CAST(0 AS DECIMAL(18,2)) END;

        IF @Balance_Billed_To_Tenant > 0
        BEGIN
            IF @Balance_Billed_To_Tenant > 9999999999.99
                THROW 50400, N'Settlement invoice amount exceeds the maximum supported value of 9,999,999,999.99 EGP.', 1;

            INSERT INTO dbo.Invoices (Lease_ID, Issue_Date, Due_Date, Amount_To_Pay, Original_Amount, Adjustment_Total, [Type], [Status])
            VALUES (
                @Lease_ID,
                @Today,
                DATEADD(DAY, @Due_Days, @Today),
                CAST(@Balance_Billed_To_Tenant AS DECIMAL(12,2)),
                CAST(@Balance_Billed_To_Tenant AS DECIMAL(12,2)),
                0,
                N'Inspection Settlement',
                N'Unpaid'
            );

            -- Trigger-safe identity capture via SCOPE_IDENTITY().
            SET @Settlement_Invoice_ID = CAST(SCOPE_IDENTITY() AS INT);

            -- Atomic conditional update prevents double-settlement under concurrent requests.
            UPDATE dbo.Inspection_Report
            SET Invoice_ID = @Settlement_Invoice_ID
            WHERE Report_ID = @Report_ID
              AND Invoice_ID IS NULL;

            IF @@ROWCOUNT = 0
                THROW 50409, N'This inspection report has already been finalized and is locked.', 1;
        END
        ELSE IF @Deposit_To_Return_To_Tenant > 0
        BEGIN
            IF @Deposit_To_Return_To_Tenant > 9999999999.99
                THROW 50400, N'Deposit refund amount exceeds the maximum supported value of 9,999,999,999.99 EGP.', 1;

            SET @Refund_Desc = LEFT(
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

            -- Guard against duplicate refund expense when no settlement invoice links the report.
            IF EXISTS (
                SELECT 1
                FROM dbo.Expenses e WITH (UPDLOCK, HOLDLOCK)
                WHERE e.Landlord_ID = @Property_Landlord_ID
                  AND e.Category = N'Other'
                  AND e.Order_ID IS NULL
                  AND e.Maintenance_Req_ID IS NULL
                  AND e.Penalty_ID IS NULL
                  AND e.[Description] = @Refund_Desc
            )
                THROW 50409, N'This inspection report has already been finalized and is locked.', 1;

            INSERT INTO dbo.Expenses (
                Landlord_ID,
                Order_ID,
                Maintenance_Req_ID,
                Penalty_ID,
                Category,
                Expense_Date,
                Amount,
                [Description]
            )
            VALUES (
                @Property_Landlord_ID,
                NULL,
                NULL,
                NULL,
                N'Other',
                @Expense_Date,
                CAST(@Deposit_To_Return_To_Tenant AS DECIMAL(12,2)),
                @Refund_Desc
            );

            -- Trigger-safe identity capture via SCOPE_IDENTITY().
            SET @Refund_Expense_ID = CAST(SCOPE_IDENTITY() AS INT);
        END;

        IF @StartedTran = 1
            COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @StartedTran = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT
        @Report_ID                   AS ReportId,
        @Lease_ID                    AS LeaseId,
        @Security_Deposit            AS SecurityDeposit,
        @Total_Damages               AS TotalDamages,
        @Deposit_To_Return_To_Tenant AS DepositToReturnToTenant,
        @Balance_Billed_To_Tenant    AS BalanceBilledToTenant,
        @Settlement_Invoice_ID       AS SettlementInvoiceId,
        @Refund_Expense_ID           AS RefundExpenseId;
END
");

            // Stored Procedure: dbo.sp_Refresh_Expired_Bans
            migrationBuilder.Sql(@"
-- 7. Write / Transactional: sp_Refresh_Expired_Bans
CREATE OR ALTER PROCEDURE dbo.sp_Refresh_Expired_Bans
    @Silent BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;   -- Auto-rolls back transaction on any error.

    DECLARE @StartedTran   BIT          = 0,
            @Now           DATETIME2(0) = CAST(SYSUTCDATETIME() AS DATETIME2(0)),
            @AffectedUsers INT          = 0;

    BEGIN TRY
        IF @@TRANCOUNT = 0
        BEGIN
            BEGIN TRANSACTION;
            SET @StartedTran = 1;
        END;

        -- Users.Account_Status was removed; reset ban flags strictly.
        UPDATE dbo.Users
        SET Is_Banned        = 0,
            Is_Permanent_Ban = 0,
            Ban_End_At       = NULL
        WHERE Is_Banned = 1
          AND Is_Permanent_Ban = 0
          AND (Ban_End_At IS NULL OR Ban_End_At <= @Now);

        SET @AffectedUsers = @@ROWCOUNT;

        UPDATE dbo.Penalty
        SET Ban_Status = N'Expired'
        WHERE [Type] = N'Ban'
          AND Ban_Status = N'Active'
          AND Is_Permanent_Ban = 0
          AND (Ban_End_At IS NULL OR Ban_End_At <= @Now);

        IF @StartedTran = 1
            COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @StartedTran = 1 AND @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    -- Preserve void behavior when @Silent = 1; return Value alias for EF Core SqlQuery<int>.
    IF COALESCE(@Silent, 1) = 0
        SELECT @AffectedUsers AS Value;
END
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Non-destructive no-op: this migration reconciles EF Core's model snapshot,
            // baseline constraints, views, triggers, and stored procedures with the
            // authoritative live MonsterASP.NET schema. Dropping pre-existing columns,
            // constraints, or programmability objects on rollback would risk data loss.
        }
    }
}
