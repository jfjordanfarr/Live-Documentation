-- The procedures and functions the designer files call.
CREATE PROCEDURE dbo.usp_GetOrder @OrderId INT AS SELECT * FROM dbo.Orders WHERE OrderId = @OrderId;
GO
CREATE PROCEDURE dbo.[Sales by Year] @From DATE, @To DATE AS SELECT SUM(Total) FROM dbo.Orders;
GO
CREATE PROCEDURE sales.usp_Refund @OrderId INT AS UPDATE dbo.Orders SET Total = 0 WHERE OrderId = @OrderId;
GO
CREATE FUNCTION dbo.fn_OrderTotal (@OrderId INT) RETURNS DECIMAL(18, 2) AS BEGIN RETURN (SELECT Total FROM dbo.Orders WHERE OrderId = @OrderId); END;
GO
CREATE FUNCTION dbo.tvf_OpenOrders () RETURNS TABLE AS RETURN SELECT OrderId FROM dbo.Orders;
GO
