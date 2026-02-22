-- SQL Script to fix "Invalid object name 'Visitors'" and sync EF Migration History

-- 1. Create Visitors table if it doesn't exist
IF NOT EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[Visitors]') AND type in (N'U'))
BEGIN
    CREATE TABLE [Visitors] (
        [Id] int NOT NULL IDENTITY,
        [VisitorIdentifier] nvarchar(100) NOT NULL,
        [VisitDate] datetime2 NOT NULL,
        [IpAddress] nvarchar(50) NULL,
        [UserAgent] nvarchar(500) NULL,
        CONSTRAINT [PK_Visitors] PRIMARY KEY ([Id])
    );
    PRINT 'Created Visitors table.';
END
ELSE
BEGIN
    PRINT 'Visitors table already exists.';
END

-- 2. Ensure __EFMigrationsHistory exists
IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END

-- 3. Mark INIT migration as applied (to prevent EF from trying to recreate existing tables)
IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE [MigrationId] = N'20260211101412_INIT')
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20260211101412_INIT', N'10.0.2');
    PRINT 'Marked 20260211101412_INIT as applied.';
END

-- 4. Mark AddVisitorTracking migration as applied
IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE [MigrationId] = N'20260222130955_AddVisitorTracking')
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20260222130955_AddVisitorTracking', N'10.0.2');
    PRINT 'Marked 20260222130955_AddVisitorTracking as applied.';
END

-- 5. Final check
SELECT * FROM [__EFMigrationsHistory] ORDER BY [MigrationId];
