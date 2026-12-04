CREATE PROCEDURE dbo.CountOrders
AS
    SELECT COUNT(*) FROM dbo.Parcels;
