-- ============================================================================
-- Sakan Rental Property Management Platform
-- Non-Destructive Idempotent Programmability Sync Script (Views, SPs, History)
-- Safe for SQL Server / MonsterASP.NET: zero table drops, zero data loss.
-- All date/time evaluations inside procedures use UTC (GETUTCDATE / SYSUTCDATETIME).
-- ============================================================================

CREATE OR ALTER VIEW [dbo].[vw_Rental_Property_Ratings]
AS
SELECT
    rp.[Property_ID],
    rp.[Address],
    rp.[District],
    rp.[Price],
    rp.[Status],
    COUNT(pr.[Tenant_ID]) AS [Review_Count],
    CAST(AVG(CAST(pr.[Rate] AS DECIMAL(10, 2))) AS DECIMAL(3, 2)) AS [Avg_Rating]
FROM [dbo].[Rental_Property] rp
LEFT JOIN [dbo].[Property_Review] pr ON pr.[Property_ID] = rp.[Property_ID]
GROUP BY rp.[Property_ID], rp.[Address], rp.[District], rp.[Price], rp.[Status];
GO

CREATE OR ALTER VIEW [dbo].[vw_Landlord_Ratings]
AS
SELECT
    l.[User_ID] AS [Landlord_ID],
    CAST(CONCAT(u.[FName], N' ', u.[LName]) AS NVARCHAR(101)) AS [Landlord_Name],
    COUNT(lr.[Tenant_ID]) AS [Review_Count],
    CAST(AVG(CAST(lr.[Rate] AS DECIMAL(10, 2))) AS DECIMAL(3, 2)) AS [Avg_Rating]
FROM [dbo].[Landlord] l
INNER JOIN [dbo].[Users] u ON u.[User_ID] = l.[User_ID]
LEFT JOIN [dbo].[Landlord_Review] lr ON lr.[Landlord_ID] = l.[User_ID]
GROUP BY l.[User_ID], u.[FName], u.[LName];
GO

CREATE OR ALTER VIEW [dbo].[vw_Tenant_Ratings]
AS
SELECT
    t.[User_ID] AS [Tenant_ID],
    CAST(CONCAT(u.[FName], N' ', u.[LName]) AS NVARCHAR(101)) AS [Tenant_Name],
    COUNT(tr.[Landlord_ID]) AS [Review_Count],
    CAST(AVG(CAST(tr.[Rate] AS DECIMAL(10, 2))) AS DECIMAL(3, 2)) AS [Avg_Rating]
FROM [dbo].[Tenant] t
INNER JOIN [dbo].[Users] u ON u.[User_ID] = t.[User_ID]
LEFT JOIN [dbo].[Tenant_Review] tr ON tr.[Tenant_ID] = t.[User_ID]
GROUP BY t.[User_ID], u.[FName], u.[LName];
GO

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
GO

CREATE OR ALTER PROCEDURE [dbo].[sp_Property_Search]
    @District NVARCHAR(100) = NULL,
    @MinPrice DECIMAL(12, 2) = NULL,
    @MaxPrice DECIMAL(12, 2) = NULL,
    @MinRooms INT = NULL,
    @AmenityIDs NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @MinPrice IS NOT NULL AND @MaxPrice IS NOT NULL AND @MinPrice > @MaxPrice
    BEGIN
        THROW 50059, N'Minimum price cannot be greater than maximum price.', 1;
    END;

    DECLARE @TrimmedDistrict NVARCHAR(100) = NULLIF(LTRIM(RTRIM(@District)), N'');
    DECLARE @TrimmedAmenityIDs NVARCHAR(MAX) = NULLIF(LTRIM(RTRIM(@AmenityIDs)), N'');

    DECLARE @ReqAmenities TABLE (
        [Amenity_ID] INT PRIMARY KEY
    );

    IF @TrimmedAmenityIDs IS NOT NULL
    BEGIN
        INSERT INTO @ReqAmenities ([Amenity_ID])
        SELECT DISTINCT parsed.[Amenity_ID]
        FROM (
            SELECT TRY_CAST(LTRIM(RTRIM([value])) AS INT) AS [Amenity_ID]
            FROM STRING_SPLIT(@TrimmedAmenityIDs, N',')
        ) parsed
        WHERE parsed.[Amenity_ID] IS NOT NULL
          AND parsed.[Amenity_ID] > 0;
    END;

    DECLARE @ReqAmenityCount INT = (SELECT COUNT(*) FROM @ReqAmenities);

    SELECT
        rp.[Property_ID] AS PropertyId,
        rp.[Landlord_ID] AS LandlordId,
        CONCAT(lu.[FName], N' ', lu.[LName]) AS LandlordName,
        lu.[UserName] AS LandlordUserName,
        lu.[Phone] AS LandlordPhone,
        rp.[Admin_ID] AS AdminId,
        rp.[Address] AS Address,
        rp.[District] AS District,
        rp.[Rooms_Count] AS RoomsCount,
        rp.[Bathrooms_Count] AS BathroomsCount,
        rp.[Size] AS Size,
        rp.[Price] AS Price,
        rp.[Max_Occupants] AS MaxOccupants,
        rp.[Status] AS [Status],
        rp.[Description] AS [Description],
        CAST(COALESCE(pr.[AvgRating], 0) AS DECIMAL(3, 2)) AS AvgRating,
        COALESCE(pr.[ReviewCount], 0) AS ReviewCount
    FROM [dbo].[Rental_Property] rp
    INNER JOIN [dbo].[Users] lu ON lu.[User_ID] = rp.[Landlord_ID]
    OUTER APPLY (
        SELECT
            CAST(AVG(CAST(r.[Rate] AS DECIMAL(10, 2))) AS DECIMAL(3, 2)) AS AvgRating,
            COUNT(*) AS ReviewCount
        FROM [dbo].[Property_Review] r
        WHERE r.[Property_ID] = rp.[Property_ID]
    ) pr
    WHERE rp.[Status] = N'Available'
      AND (@TrimmedDistrict IS NULL OR LOWER(rp.[District]) LIKE N'%' + LOWER(@TrimmedDistrict) + N'%')
      AND (@MinPrice IS NULL OR rp.[Price] >= @MinPrice)
      AND (@MaxPrice IS NULL OR rp.[Price] <= @MaxPrice)
      AND (@MinRooms IS NULL OR rp.[Rooms_Count] >= @MinRooms)
      AND (
          @ReqAmenityCount = 0
          OR (
              SELECT COUNT(DISTINCT pa.[Amenity_ID])
              FROM [dbo].[Property_Amenity] pa
              INNER JOIN @ReqAmenities req ON req.[Amenity_ID] = pa.[Amenity_ID]
              WHERE pa.[Property_ID] = rp.[Property_ID]
          ) = @ReqAmenityCount
      )
    ORDER BY AvgRating DESC, rp.[Price] ASC, rp.[Property_ID] DESC;
END;
GO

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
GO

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

    DECLARE @Today DATE = CONVERT(DATE, GETUTCDATE());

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
GO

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
GO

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

        DECLARE @Today DATE = CONVERT(DATE, GETUTCDATE());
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
GO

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
GO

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
GO

-- ============================================================================
-- Record synchronized EF Core migrations in __EFMigrationsHistory if present
-- (only run when deploying via SSMS instead of `Update-Database`)
-- ============================================================================
IF OBJECT_ID(N'[dbo].[__EFMigrationsHistory]', N'U') IS NOT NULL
BEGIN
    IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261217090000_AddSpLandlordGetFinancialSummary')
        INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion]) VALUES (N'20261217090000_AddSpLandlordGetFinancialSummary', N'8.0.34');

    IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261217100000_AddSpMaintenanceRecordCost')
        INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion]) VALUES (N'20261217100000_AddSpMaintenanceRecordCost', N'8.0.34');

    IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261217100500_AddSpInspectionFinalizeDeposit')
        INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion]) VALUES (N'20261217100500_AddSpInspectionFinalizeDeposit', N'8.0.34');

    IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261217110000_AddSpPropertySearch')
        INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion]) VALUES (N'20261217110000_AddSpPropertySearch', N'8.0.34');

    IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261217110500_AddFlaggedPropertiesViewAndRefreshBansSp')
        INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion]) VALUES (N'20261217110500_AddFlaggedPropertiesViewAndRefreshBansSp', N'8.0.34');

    IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261217120000_SyncProgrammabilityUtcAndViews')
        INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion]) VALUES (N'20261217120000_SyncProgrammabilityUtcAndViews', N'8.0.34');
END;
GO
