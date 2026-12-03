CREATE PROCEDURE dbo.PriceOrder
    @OrderId INT
AS
    SELECT Total FROM dbo.Parcels WHERE OrderId = @OrderId;
