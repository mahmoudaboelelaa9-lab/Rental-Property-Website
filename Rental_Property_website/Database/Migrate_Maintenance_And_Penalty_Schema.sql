/*
================================================================================
  Rental Property Management Platform
  Safe, Idempotent SSMS Schema Migration Script
  Scope: Maintenance_Request & Penalty Refactoring
================================================================================

  Summary of Changes:
    1. Maintenance_Request:
       - Pre-flight check aborts (THROW 50001) if any row has Lease_ID IS NULL.
       - Drops Tenant_ID column (with dynamic cleanup of any FKs, defaults,
         check constraints, indexes/unique constraints, and user statistics).
       - Alters Lease_ID to NOT NULL (preserving its exact existing data type,
         FK_Maintenance_Request_Lease, and IX_Maintenance_Request_Lease).
    2. Penalty:
       - Drops Ban_Lifted_By, Ban_Lifted_At, Admin_ID, and Ban_Start_At columns
         (each guarded by IF COL_LENGTH(...) IS NOT NULL with dynamic cleanup).
    3. Programmability Objects (CREATE OR ALTER, each in its own GO batch):
       - [dbo].[sp_Maintenance_RecordCost]       (INNER JOIN Lease -> App -> Property, UTC)
       - [dbo].[sp_Refresh_Expired_Bans]         (UTC SYSUTCDATETIME, no dropped columns)
       - [dbo].[TR_Maintenance_Request_Validate] (no Tenant_ID references)
       - [dbo].[TR_Penalty_Validate]             (no Admin_ID/Ban_Start_At/Ban_Lifted_* refs)

  Notes:
    - Zero data loss: fails safely before any DDL if NULL Lease_ID rows exist.
    - Fully idempotent: safe to re-run multiple times.
    - vw_Maintenance_Cost does not exist in this repository; maintenance cost
      projections are executed via EF Core LINQ.

  EF Core Migration History Sync:
    Run the following after this script completes successfully so that
    `dotnet ef database update` / `Update-Database` does not re-run the migration:

    -- IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261220035559_RefactorMaintenanceRequestAndPenaltySchema')
    --     INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    --     VALUES (N'20261220035559_RefactorMaintenanceRequestAndPenaltySchema', N'8.0.34');
================================================================================
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

-- 1. Pre-flight safety check (must run BEFORE any DDL / transaction).
IF EXISTS (
    SELECT 1
    FROM [dbo].[Maintenance_Request]
    WHERE [Lease_ID] IS NULL
)
BEGIN
    SELECT
        [Req_ID],
        [Lease_ID],
        [Request_Date],
        [Status],
        [Description]
    FROM [dbo].[Maintenance_Request]
    WHERE [Lease_ID] IS NULL;

    THROW 50001, 'Cannot alter Maintenance_Request.Lease_ID to NOT NULL: NULL rows exist.', 1;
END;

-- 2. Dynamic constraint/index/stats cleanup + safe table alterations.
DECLARE @ColsToDrop TABLE (
    [Seq] INT NOT NULL PRIMARY KEY,
    [SchemaName] SYSNAME NOT NULL,
    [TableName] SYSNAME NOT NULL,
    [ColName] SYSNAME NOT NULL
);

INSERT INTO @ColsToDrop ([Seq], [SchemaName], [TableName], [ColName])
VALUES
    (1, N'dbo', N'Maintenance_Request', N'Tenant_ID'),
    (2, N'dbo', N'Penalty', N'Ban_Lifted_By'),
    (3, N'dbo', N'Penalty', N'Ban_Lifted_At'),
    (4, N'dbo', N'Penalty', N'Admin_ID'),
    (5, N'dbo', N'Penalty', N'Ban_Start_At');

DECLARE @Seq INT;
DECLARE @SchemaName SYSNAME;
DECLARE @TableName SYSNAME;
DECLARE @ColName SYSNAME;
DECLARE @FullTable NVARCHAR(517);
DECLARE @ObjId INT;
DECLARE @ColId INT;
DECLARE @Sql NVARCHAR(MAX);

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE curCols CURSOR LOCAL FAST_FORWARD FOR
        SELECT [Seq], [SchemaName], [TableName], [ColName]
        FROM @ColsToDrop
        ORDER BY [Seq];

    OPEN curCols;
    FETCH NEXT FROM curCols INTO @Seq, @SchemaName, @TableName, @ColName;

    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @FullTable = QUOTENAME(@SchemaName) + N'.' + QUOTENAME(@TableName);

        IF COL_LENGTH(@FullTable, @ColName) IS NOT NULL
        BEGIN
            SET @ObjId = OBJECT_ID(@FullTable);
            SELECT @ColId = c.[column_id]
            FROM sys.columns c
            WHERE c.[object_id] = @ObjId AND c.[name] = @ColName;

            -- Drop foreign keys referencing this column.
            SET @Sql = N'';
            SELECT @Sql = @Sql
                + N'ALTER TABLE ' + @FullTable
                + N' DROP CONSTRAINT ' + QUOTENAME(fk.[name]) + N';' + CHAR(10)
            FROM sys.foreign_keys fk
            INNER JOIN sys.foreign_key_columns fkc ON fkc.[constraint_object_id] = fk.[object_id]
            WHERE fkc.[parent_object_id] = @ObjId
              AND fkc.[parent_column_id] = @ColId;

            IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

            -- Drop default constraints attached to this column.
            SET @Sql = N'';
            SELECT @Sql = @Sql
                + N'ALTER TABLE ' + @FullTable
                + N' DROP CONSTRAINT ' + QUOTENAME(dc.[name]) + N';' + CHAR(10)
            FROM sys.default_constraints dc
            WHERE dc.[parent_object_id] = @ObjId
              AND dc.[parent_column_id] = @ColId;

            IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

            -- Drop check constraints referencing this column (CHARINDEX avoids '[' wildcard bug in LIKE).
            SET @Sql = N'';
            SELECT DISTINCT @Sql = @Sql
                + N'ALTER TABLE ' + @FullTable
                + N' DROP CONSTRAINT ' + QUOTENAME(cc.[name]) + N';' + CHAR(10)
            FROM sys.check_constraints cc
            WHERE cc.[parent_object_id] = @ObjId
              AND (
                    cc.[parent_column_id] = @ColId
                    OR EXISTS (
                        SELECT 1
                        FROM sys.sql_expression_dependencies sed
                        WHERE sed.[referencing_id] = cc.[object_id]
                          AND sed.[referenced_id] = @ObjId
                          AND sed.[referenced_minor_id] = @ColId
                    )
                    OR CHARINDEX(N'[' + @ColName + N']', cc.[definition]) > 0
                  );

            IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

            -- Drop non-PK indexes and unique constraints referencing or filtering on this column.
            SET @Sql = N'';
            SELECT @Sql = @Sql
                + CASE
                    WHEN i.[is_unique_constraint] = 1
                        THEN N'ALTER TABLE ' + @FullTable + N' DROP CONSTRAINT ' + QUOTENAME(i.[name]) + N';' + CHAR(10)
                    ELSE N'DROP INDEX ' + QUOTENAME(i.[name]) + N' ON ' + @FullTable + N';' + CHAR(10)
                  END
            FROM sys.indexes i
            WHERE i.[object_id] = @ObjId
              AND i.[is_primary_key] = 0
              AND i.[name] IS NOT NULL
              AND (
                    EXISTS (
                        SELECT 1
                        FROM sys.index_columns ic
                        WHERE ic.[object_id] = i.[object_id]
                          AND ic.[index_id] = i.[index_id]
                          AND ic.[column_id] = @ColId
                    )
                    OR CHARINDEX(N'[' + @ColName + N']', ISNULL(i.[filter_definition], N'')) > 0
                  );

            IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

            -- Drop user-created statistics referencing this column.
            SET @Sql = N'';
            SELECT @Sql = @Sql
                + N'DROP STATISTICS ' + @FullTable + N'.' + QUOTENAME(s.[name]) + N';' + CHAR(10)
            FROM sys.stats s
            WHERE s.[object_id] = @ObjId
              AND s.[user_created] = 1
              AND EXISTS (
                    SELECT 1
                    FROM sys.stats_columns sc
                    WHERE sc.[object_id] = s.[object_id]
                      AND sc.[stats_id] = s.[stats_id]
                      AND sc.[column_id] = @ColId
                  );

            IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

            -- Drop the column itself.
            SET @Sql = N'ALTER TABLE ' + @FullTable + N' DROP COLUMN ' + QUOTENAME(@ColName) + N';';
            EXEC sp_executesql @Sql;
        END;

        FETCH NEXT FROM curCols INTO @Seq, @SchemaName, @TableName, @ColName;
    END;

    CLOSE curCols;
    DEALLOCATE curCols;

    -- 3. Alter Maintenance_Request.Lease_ID to NOT NULL preserving its exact existing data type.
    DECLARE @MaintObjId INT = OBJECT_ID(N'[dbo].[Maintenance_Request]');
    DECLARE @LeaseColId INT;
    SELECT @LeaseColId = c.[column_id]
    FROM sys.columns c
    WHERE c.[object_id] = @MaintObjId AND c.[name] = N'Lease_ID';

    IF COLUMNPROPERTY(@MaintObjId, N'Lease_ID', 'AllowsNull') = 1
    BEGIN
        -- Drop non-PK indexes & unique constraints referencing Lease_ID before altering nullability.
        SET @Sql = N'';
        SELECT @Sql = @Sql
            + CASE
                WHEN i.[is_unique_constraint] = 1
                    THEN N'ALTER TABLE [dbo].[Maintenance_Request] DROP CONSTRAINT ' + QUOTENAME(i.[name]) + N';' + CHAR(10)
                ELSE N'DROP INDEX ' + QUOTENAME(i.[name]) + N' ON [dbo].[Maintenance_Request];' + CHAR(10)
              END
        FROM sys.indexes i
        WHERE i.[object_id] = @MaintObjId
          AND i.[is_primary_key] = 0
          AND i.[name] IS NOT NULL
          AND (
                EXISTS (
                    SELECT 1
                    FROM sys.index_columns ic
                    WHERE ic.[object_id] = i.[object_id]
                      AND ic.[index_id] = i.[index_id]
                      AND ic.[column_id] = @LeaseColId
                )
                OR CHARINDEX(N'[Lease_ID]', ISNULL(i.[filter_definition], N'')) > 0
              );

        IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

        -- Drop user-created statistics referencing Lease_ID before altering nullability.
        SET @Sql = N'';
        SELECT @Sql = @Sql
            + N'DROP STATISTICS [dbo].[Maintenance_Request].' + QUOTENAME(s.[name]) + N';' + CHAR(10)
        FROM sys.stats s
        WHERE s.[object_id] = @MaintObjId
          AND s.[user_created] = 1
          AND EXISTS (
                SELECT 1
                FROM sys.stats_columns sc
                WHERE sc.[object_id] = s.[object_id]
                  AND sc.[stats_id] = s.[stats_id]
                  AND sc.[column_id] = @LeaseColId
              );

        IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

        DECLARE @LeaseTypeDef NVARCHAR(128);
        SELECT @LeaseTypeDef =
            t.[name] +
            CASE
                WHEN t.[name] IN (N'nvarchar', N'nchar')
                    THEN N'(' + CASE WHEN c.[max_length] = -1 THEN N'MAX' ELSE CONVERT(NVARCHAR(10), c.[max_length] / 2) END + N')'
                WHEN t.[name] IN (N'varchar', N'char', N'varbinary', N'binary')
                    THEN N'(' + CASE WHEN c.[max_length] = -1 THEN N'MAX' ELSE CONVERT(NVARCHAR(10), c.[max_length]) END + N')'
                WHEN t.[name] IN (N'decimal', N'numeric')
                    THEN N'(' + CONVERT(NVARCHAR(10), c.[precision]) + N',' + CONVERT(NVARCHAR(10), c.[scale]) + N')'
                WHEN t.[name] IN (N'datetime2', N'datetimeoffset', N'time')
                    THEN N'(' + CONVERT(NVARCHAR(10), c.[scale]) + N')'
                ELSE N''
            END
        FROM sys.columns c
        INNER JOIN sys.types t ON t.[user_type_id] = c.[user_type_id]
        WHERE c.[object_id] = @MaintObjId AND c.[column_id] = @LeaseColId;

        SET @Sql = N'ALTER TABLE [dbo].[Maintenance_Request] ALTER COLUMN [Lease_ID] ' + @LeaseTypeDef + N' NOT NULL;';
        EXEC sp_executesql @Sql;
    END;

    -- Preserve / ensure FK_Maintenance_Request_Lease.
    IF NOT EXISTS (
        SELECT 1
        FROM sys.foreign_keys
        WHERE [name] = N'FK_Maintenance_Request_Lease'
          AND [parent_object_id] = @MaintObjId
    )
    BEGIN
        ALTER TABLE [dbo].[Maintenance_Request]
            ADD CONSTRAINT [FK_Maintenance_Request_Lease]
            FOREIGN KEY ([Lease_ID]) REFERENCES [dbo].[Lease_Contract] ([Lease_ID]);
    END;

    -- Preserve / ensure IX_Maintenance_Request_Lease.
    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE [name] = N'IX_Maintenance_Request_Lease'
          AND [object_id] = @MaintObjId
    )
    BEGIN
        CREATE NONCLUSTERED INDEX [IX_Maintenance_Request_Lease]
            ON [dbo].[Maintenance_Request] ([Lease_ID]);
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF CURSOR_STATUS('local', 'curCols') >= -1
    BEGIN
        IF CURSOR_STATUS('local', 'curCols') >= 0 CLOSE curCols;
        DEALLOCATE curCols;
    END;
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

-- 4. Re-apply Programmability Objects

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
        DECLARE @Landlord_ID INT;
        DECLARE @Existing_Resolution_Method NVARCHAR(200);

        SELECT
            @Req_Status = mr.[Status],
            @Req_Description = mr.[Description],
            @Landlord_ID = rp.[Landlord_ID],
            @Existing_Resolution_Method = mr.[Resolution_Method]
        FROM [dbo].[Maintenance_Request] mr WITH (UPDLOCK, HOLDLOCK)
        INNER JOIN [dbo].[Lease_Contract] lc ON lc.[Lease_ID] = mr.[Lease_ID]
        INNER JOIN [dbo].[Rental_Application] ra ON ra.[Application_ID] = lc.[Application_ID]
        INNER JOIN [dbo].[Rental_Property] rp ON rp.[Property_ID] = ra.[Property_ID]
        WHERE mr.[Req_ID] = @Req_ID;

        IF @Req_Status IS NULL
        BEGIN
            THROW 50053, N'Maintenance request not found.', 1;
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

        DECLARE @Today DATE = CONVERT(DATE, SYSUTCDATETIME());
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
GO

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
GO

/*
================================================================================
  EF Core Migration History Sync (uncomment and run once after SSMS execution):

  IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261220035559_RefactorMaintenanceRequestAndPenaltySchema')
      INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion])
      VALUES (N'20261220035559_RefactorMaintenanceRequestAndPenaltySchema', N'8.0.34');
================================================================================
*/
