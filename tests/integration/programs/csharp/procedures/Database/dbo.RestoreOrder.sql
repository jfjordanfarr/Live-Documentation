CREATE PROCEDURE dbo.RestoreOrder
    @OrderId INT
AS
    UPDATE dbo.Orders SET Status = N'Open' WHERE OrderId = @OrderId;
