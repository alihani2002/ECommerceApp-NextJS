-- This script manually inserts missing migration records into __EFMigrationsHistory
-- Run this in SQL Server Management Studio or your database tool

-- First, check what migrations are already recorded
SELECT * FROM [__EFMigrationsHistory] ORDER BY [MigrationId];

-- Insert the missing migration records
-- Only insert if they don't already exist

IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE [MigrationId] = N'20260210192916_AddShippingPriceToProductAndOrderItem')
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20260210192916_AddShippingPriceToProductAndOrderItem', N'10.0.2');
    PRINT 'Inserted 20260210192916_AddShippingPriceToProductAndOrderItem';
END
ELSE
BEGIN
    PRINT '20260210192916_AddShippingPriceToProductAndOrderItem already exists';
END

IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE [MigrationId] = N'20260210193356_AddTableOfColorEntity')
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20260210193356_AddTableOfColorEntity', N'10.0.2');
    PRINT 'Inserted 20260210193356_AddTableOfColorEntity';
END
ELSE
BEGIN
    PRINT '20260210193356_AddTableOfColorEntity already exists';
END

IF NOT EXISTS (SELECT 1 FROM [__EFMigrationsHistory] WHERE [MigrationId] = N'20260210210000_MoveWoodColorToOrderItem')
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20260210210000_MoveWoodColorToOrderItem', N'10.0.2');
    PRINT 'Inserted 20260210210000_MoveWoodColorToOrderItem';
END
ELSE
BEGIN
    PRINT '20260210210000_MoveWoodColorToOrderItem already exists';
END

-- Verify the results
SELECT * FROM [__EFMigrationsHistory] ORDER BY [MigrationId];
