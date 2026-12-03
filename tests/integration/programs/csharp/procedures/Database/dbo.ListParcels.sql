CREATE PROCEDURE dbo.ListParcels
AS
    SELECT OrderId, Status, Total FROM dbo.Parcels;
