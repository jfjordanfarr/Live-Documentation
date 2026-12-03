CREATE PROCEDURE [dbo].[ShipOrder]
    @OrderId INT
AS
    UPDATE dbo.Parcels SET Status = N'Shipped' WHERE OrderId = @OrderId;
