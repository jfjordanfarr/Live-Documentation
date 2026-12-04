CREATE PROCEDURE dbo.ListOrderLines
    @OrderId INT
AS
    SELECT * FROM dbo.Parcels WHERE OrderId = @OrderId;
