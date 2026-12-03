CREATE PROCEDURE dbo.RefundOrder
    @OrderId INT
AS
    UPDATE dbo.Orders SET Status = N'Refunded' WHERE OrderId = @OrderId;
