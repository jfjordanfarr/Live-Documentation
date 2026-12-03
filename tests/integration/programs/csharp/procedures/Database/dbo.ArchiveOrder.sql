CREATE PROCEDURE dbo.ArchiveOrder
    @OrderId INT
AS
    UPDATE dbo.Parcels SET Status = N'Archived' WHERE OrderId = @OrderId;
