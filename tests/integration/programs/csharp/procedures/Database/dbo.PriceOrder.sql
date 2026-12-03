CREATE PROCEDURE dbo.PriceOrder
    @OrderId INT
AS
    SELECT Total FROM dbo.Orders WHERE OrderId = @OrderId;
