CREATE PROCEDURE dbo.ListOrders
AS
    SELECT OrderId, Status, Total FROM dbo.Orders;
