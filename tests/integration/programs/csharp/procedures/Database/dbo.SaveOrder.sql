CREATE PROCEDURE dbo.SaveOrder
    @OrderId INT,
    @Total   DECIMAL(18,2)
AS
    UPDATE dbo.Orders SET Total = @Total WHERE OrderId = @OrderId;
