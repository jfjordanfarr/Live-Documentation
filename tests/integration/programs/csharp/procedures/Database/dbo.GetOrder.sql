CREATE PROCEDURE dbo.GetOrder
    @OrderId INT
AS
    SELECT OrderId, Status, Total FROM dbo.Parcels WHERE OrderId = @OrderId;
