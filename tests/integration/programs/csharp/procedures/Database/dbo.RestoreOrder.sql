CREATE PROCEDURE dbo.RestoreOrder
    @OrderId INT
AS
    UPDATE dbo.Parcels SET Status = N'Open' WHERE OrderId = @OrderId;
