/*
================================================================================
  Rental Property Management Platform
  Idempotent SSMS Sync Script: Complaint View + All 7 Stored Procedures
================================================================================

  Views Included (CREATE OR ALTER, in its own GO batch):
    0. dbo.vw_Property_Complaint_Count     (Read-Only View)

  Procedures Included (CREATE OR ALTER, each in its own GO batch):
    1. dbo.sp_Property_Search              (Read-Only)
    2. dbo.sp_Tenant_GetInvoices           (Read-Only)
    3. dbo.sp_Landlord_GetFinancialSummary (Read-Only)
    4. dbo.sp_Application_Approve          (Write / Transactional)
    5. dbo.sp_Maintenance_RecordCost       (Write / Transactional)
    6. dbo.sp_Inspection_FinalizeDeposit   (Write / Transactional)
    7. dbo.sp_Refresh_Expired_Bans         (Write / Transactional)

  Notes:
    - Zero data loss: alters programmability objects only (no table DDL).
    - Fully idempotent: safe to re-run multiple times in SSMS.
    - Respects latest live schema: Invoices includes Original_Amount and
      Adjustment_Total; Lease_Contract.Status allows Active, Expired,
      Terminated, Renewed; Maintenance_Request.Lease_ID is NOT NULL.
    - Monetary aggregates use DECIMAL(18,2) to avoid arithmetic overflow
      (SQL error 8115) when summing multiple large DECIMAL(12,2) rows.
    - Standardized HTTP-mapped THROW codes: 50400, 50403, 50404, 50409.
    - All write SPs guard nested transactions with @StartedTran and TRY/CATCH.

  EF Core Migration History Sync:
    Run the following after this script completes successfully so that
    `dotnet ef database update` / `Update-Database` does not re-run the migration:

    -- IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261220044640_RefactorAllStoredProceduresReferenceStyle')
    --     INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    --     VALUES (N'20261220044640_RefactorAllStoredProceduresReferenceStyle', N'8.0.34');
================================================================================
*/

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
GO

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
GO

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
GO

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
GO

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
GO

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
GO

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
GO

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
GO

/*
================================================================================
  EF Core Migration History Sync (uncomment and run once after SSMS execution):

  IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261220044640_RefactorAllStoredProceduresReferenceStyle')
      INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion])
      VALUES (N'20261220044640_RefactorAllStoredProceduresReferenceStyle', N'8.0.34');
================================================================================
*/
