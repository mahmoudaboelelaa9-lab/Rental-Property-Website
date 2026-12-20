/*
================================================================================
  Rental Property Management Platform
  Safe, Idempotent SSMS Script: Drop Users.Account_Status
================================================================================

  Summary of Changes:
    1. Users Table:
       - Guarded by IF COL_LENGTH('dbo.Users', 'Account_Status') IS NOT NULL,
         dynamically drops all FKs, DEFAULT constraints, CHECK constraints,
         non-PK indexes / UNIQUE constraints, and user-created statistics
         referencing [dbo].[Users].[Account_Status].
       - Drops [Account_Status] from [dbo].[Users].
       - Ensures filtered index [IX_Users_Banned] covers
         ([Is_Banned], [Is_Permanent_Ban], [Ban_End_At]) WHERE ([Is_Banned] = 1).
       - Does NOT add any new tables or replacement columns.
    2. Programmability Objects (CREATE OR ALTER, each in its own GO batch):
       - [dbo].[sp_Refresh_Expired_Bans] (UTC SYSUTCDATETIME, no Account_Status)
       - [dbo].[TR_Users_Validate]       (validates Is_Banned / Is_Permanent_Ban / Ban_End_At)

  Notes:
    - Zero data loss on existing ban columns (Is_Banned, Is_Permanent_Ban, Ban_End_At).
    - Fully idempotent: safe to re-run multiple times.

  EF Core Migration History Sync:
    Run the following after this script completes successfully so that
    `dotnet ef database update` / `Update-Database` does not re-run the migration:

    -- IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261220042440_RemoveUserAccountStatus')
    --     INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    --     VALUES (N'20261220042440_RemoveUserAccountStatus', N'8.0.34');
================================================================================
*/

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    BEGIN TRANSACTION;

    DECLARE @UsersObjId INT = OBJECT_ID(N'[dbo].[Users]');

    IF COL_LENGTH(N'[dbo].[Users]', N'Account_Status') IS NOT NULL
    BEGIN
        DECLARE @ColId INT;
        SELECT @ColId = c.[column_id]
        FROM sys.columns c
        WHERE c.[object_id] = @UsersObjId
          AND c.[name] = N'Account_Status';

        DECLARE @Sql NVARCHAR(MAX);

        -- Drop foreign keys referencing Users.Account_Status.
        SET @Sql = N'';
        SELECT @Sql = @Sql
            + N'ALTER TABLE [dbo].[Users] DROP CONSTRAINT ' + QUOTENAME(fk.[name]) + N';' + CHAR(10)
        FROM sys.foreign_keys fk
        INNER JOIN sys.foreign_key_columns fkc ON fkc.[constraint_object_id] = fk.[object_id]
        WHERE fkc.[parent_object_id] = @UsersObjId
          AND fkc.[parent_column_id] = @ColId;

        IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

        -- Drop default constraints attached to Users.Account_Status.
        SET @Sql = N'';
        SELECT @Sql = @Sql
            + N'ALTER TABLE [dbo].[Users] DROP CONSTRAINT ' + QUOTENAME(dc.[name]) + N';' + CHAR(10)
        FROM sys.default_constraints dc
        WHERE dc.[parent_object_id] = @UsersObjId
          AND dc.[parent_column_id] = @ColId;

        IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

        -- Drop check constraints referencing Users.Account_Status (CHARINDEX avoids '[' wildcard bug in LIKE).
        SET @Sql = N'';
        SELECT DISTINCT @Sql = @Sql
            + N'ALTER TABLE [dbo].[Users] DROP CONSTRAINT ' + QUOTENAME(cc.[name]) + N';' + CHAR(10)
        FROM sys.check_constraints cc
        WHERE cc.[parent_object_id] = @UsersObjId
          AND (
                cc.[parent_column_id] = @ColId
                OR EXISTS (
                    SELECT 1
                    FROM sys.sql_expression_dependencies sed
                    WHERE sed.[referencing_id] = cc.[object_id]
                      AND sed.[referenced_id] = @UsersObjId
                      AND sed.[referenced_minor_id] = @ColId
                )
                OR CHARINDEX(N'[Account_Status]', cc.[definition]) > 0
              );

        IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

        -- Drop non-PK indexes and unique constraints referencing or filtering on Users.Account_Status.
        SET @Sql = N'';
        SELECT @Sql = @Sql
            + CASE
                WHEN i.[is_unique_constraint] = 1
                    THEN N'ALTER TABLE [dbo].[Users] DROP CONSTRAINT ' + QUOTENAME(i.[name]) + N';' + CHAR(10)
                ELSE N'DROP INDEX ' + QUOTENAME(i.[name]) + N' ON [dbo].[Users];' + CHAR(10)
              END
        FROM sys.indexes i
        WHERE i.[object_id] = @UsersObjId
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
                OR CHARINDEX(N'[Account_Status]', ISNULL(i.[filter_definition], N'')) > 0
              );

        IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

        -- Drop user-created statistics referencing Users.Account_Status.
        SET @Sql = N'';
        SELECT @Sql = @Sql
            + N'DROP STATISTICS [dbo].[Users].' + QUOTENAME(s.[name]) + N';' + CHAR(10)
        FROM sys.stats s
        WHERE s.[object_id] = @UsersObjId
          AND s.[user_created] = 1
          AND EXISTS (
                SELECT 1
                FROM sys.stats_columns sc
                WHERE sc.[object_id] = s.[object_id]
                  AND sc.[stats_id] = s.[stats_id]
                  AND sc.[column_id] = @ColId
              );

        IF LEN(@Sql) > 0 EXEC sp_executesql @Sql;

        ALTER TABLE [dbo].[Users] DROP COLUMN [Account_Status];
    END;

    -- Ensure covering filtered index IX_Users_Banned exists on ban columns only.
    IF NOT EXISTS (
        SELECT 1
        FROM sys.indexes
        WHERE [name] = N'IX_Users_Banned'
          AND [object_id] = @UsersObjId
    )
    BEGIN
        CREATE NONCLUSTERED INDEX [IX_Users_Banned]
            ON [dbo].[Users] ([Is_Banned], [Is_Permanent_Ban], [Ban_End_At])
            WHERE ([Is_Banned] = 1);
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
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
        SET u.[Is_Banned] = 0,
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
GO

/*
================================================================================
  EF Core Migration History Sync (uncomment and run once after SSMS execution):

  IF NOT EXISTS (SELECT 1 FROM [dbo].[__EFMigrationsHistory] WHERE [MigrationId] = N'20261220042440_RemoveUserAccountStatus')
      INSERT INTO [dbo].[__EFMigrationsHistory] ([MigrationId], [ProductVersion])
      VALUES (N'20261220042440_RemoveUserAccountStatus', N'8.0.34');
================================================================================
*/
