CREATE PROCEDURE dbo.CancelOrder
    @OrderId INT
AS
    UPDATE dbo.Parcels SET Status = N'Cancelled' WHERE OrderId = @OrderId;
