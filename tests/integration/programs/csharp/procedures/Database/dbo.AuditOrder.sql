CREATE PROCEDURE dbo.AuditOrder
    @OrderId INT
AS
    SELECT OrderId, Status FROM dbo.Orders WHERE OrderId = @OrderId;
