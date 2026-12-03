CREATE PROCEDURE dbo.TaxOrder
    @OrderId INT
AS
    SELECT Total * 0.2 AS Tax FROM dbo.Parcels WHERE OrderId = @OrderId;
