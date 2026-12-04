ALTER TABLE dbo.Orders ADD Archived BIT NULL;
GO

CREATE PROCEDURE dbo.usp_Purge
AS
DELETE FROM dbo.Orders WHERE Shipped = 1 AND Archived = 1;
GO
