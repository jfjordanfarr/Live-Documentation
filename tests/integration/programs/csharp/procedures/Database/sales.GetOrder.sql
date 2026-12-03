CREATE PROCEDURE sales.GetOrder
    @OrderId INT
AS
    SELECT OrderId, Total FROM dbo.Parcels WHERE OrderId = @OrderId;
