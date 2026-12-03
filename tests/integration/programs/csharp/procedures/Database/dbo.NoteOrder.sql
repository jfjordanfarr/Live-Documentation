CREATE PROCEDURE dbo.NoteOrder
    @OrderId INT
AS
    SELECT OrderId FROM dbo.Parcels WHERE OrderId = @OrderId;
