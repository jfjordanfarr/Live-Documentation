CREATE PROCEDURE [dbo].[ShipOrder]
    @OrderId INT
AS
    UPDATE dbo.Orders SET Status = N'Shipped' WHERE OrderId = @OrderId;
