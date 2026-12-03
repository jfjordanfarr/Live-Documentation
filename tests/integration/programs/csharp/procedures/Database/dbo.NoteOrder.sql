CREATE PROCEDURE dbo.NoteOrder
    @OrderId INT
AS
    SELECT OrderId FROM dbo.Orders WHERE OrderId = @OrderId;
