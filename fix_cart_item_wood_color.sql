-- SQL Script to add missing WoodColorId column to CartItems table
-- Run this in SQL Server Management Studio or your SQL database management tool

IF NOT EXISTS (
    SELECT 1 
    FROM sys.columns 
    WHERE object_id = OBJECT_ID(N'[CartItems]') AND name = N'WoodColorId'
)
BEGIN
    ALTER TABLE [CartItems] ADD [WoodColorId] int NULL;
    PRINT 'Added WoodColorId column to CartItems table.';
END
ELSE
BEGIN
    PRINT 'WoodColorId column already exists in CartItems table.';
END

IF NOT EXISTS (
    SELECT 1 
    FROM sys.indexes 
    WHERE name = N'IX_CartItems_WoodColorId' AND object_id = OBJECT_ID(N'[CartItems]')
)
BEGIN
    CREATE INDEX [IX_CartItems_WoodColorId] ON [CartItems] ([WoodColorId]);
    PRINT 'Created index IX_CartItems_WoodColorId.';
END

IF NOT EXISTS (
    SELECT 1 
    FROM sys.foreign_keys 
    WHERE name = N'FK_CartItems_WoodColors_WoodColorId' AND parent_object_id = OBJECT_ID(N'[CartItems]')
)
BEGIN
    ALTER TABLE [CartItems] ADD CONSTRAINT [FK_CartItems_WoodColors_WoodColorId] FOREIGN KEY ([WoodColorId]) REFERENCES [WoodColors] ([Id]);
    PRINT 'Created foreign key FK_CartItems_WoodColors_WoodColorId.';
END

-- Mark migration as applied in EF Migration History table
IF EXISTS (SELECT * FROM sys.objects WHERE object_id = OBJECT_ID(N'[__EFMigrationsHistory]') AND type in (N'U'))
BEGIN
    IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE [MigrationId] = N'20260815180000_AddWoodColorToCartItem')
    BEGIN
        INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
        VALUES (N'20260815180000_AddWoodColorToCartItem', N'10.0.2');
        PRINT 'Marked 20260815180000_AddWoodColorToCartItem migration as applied.';
    END
END
