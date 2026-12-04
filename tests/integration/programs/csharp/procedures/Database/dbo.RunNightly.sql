CREATE PROCEDURE dbo.RunNightly
AS
    DELETE FROM dbo.Parcels WHERE OrderId IS NULL;
