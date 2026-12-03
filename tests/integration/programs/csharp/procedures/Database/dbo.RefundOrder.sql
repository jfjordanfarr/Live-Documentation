CREATE PROCEDURE dbo.RefundOrder
    @OrderId INT
AS
    UPDATE dbo.Parcels SET Status = N'Refunded' WHERE OrderId = @OrderId;
