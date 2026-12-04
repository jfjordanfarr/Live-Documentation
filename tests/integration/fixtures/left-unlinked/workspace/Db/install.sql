CREATE PROCEDURE dbo.usp_Purge
AS
DELETE FROM dbo.Orders WHERE Shipped = 1;
GO

CREATE PROCEDURE dbo.usp_Count
AS
SELECT COUNT(*) FROM dbo.Orders;
GO
