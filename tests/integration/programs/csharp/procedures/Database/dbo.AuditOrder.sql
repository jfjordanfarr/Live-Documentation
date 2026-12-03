CREATE PROCEDURE dbo.AuditOrder
    @OrderId INT
AS
    SELECT OrderId, Status FROM dbo.Parcels WHERE OrderId = @OrderId;
