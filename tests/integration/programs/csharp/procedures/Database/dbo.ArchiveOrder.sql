CREATE PROCEDURE dbo.ArchiveOrder
    @OrderId INT
AS
    UPDATE dbo.Orders SET Status = N'Archived' WHERE OrderId = @OrderId;
