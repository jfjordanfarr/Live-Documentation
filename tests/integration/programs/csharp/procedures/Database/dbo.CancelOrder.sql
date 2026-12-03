CREATE PROCEDURE dbo.CancelOrder
    @OrderId INT
AS
    UPDATE dbo.Orders SET Status = N'Cancelled' WHERE OrderId = @OrderId;
