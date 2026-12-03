CREATE PROCEDURE dbo.GetOrder
    @OrderId INT
AS
    SELECT OrderId, Status, Total FROM dbo.Orders WHERE OrderId = @OrderId;
