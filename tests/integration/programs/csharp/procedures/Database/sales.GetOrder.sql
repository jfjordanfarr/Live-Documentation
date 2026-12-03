CREATE PROCEDURE sales.GetOrder
    @OrderId INT
AS
    SELECT OrderId, Total FROM dbo.Orders WHERE OrderId = @OrderId;
