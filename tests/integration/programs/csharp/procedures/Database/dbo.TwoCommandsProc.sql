CREATE PROCEDURE dbo.TwoCommandsProc
AS
    SELECT COUNT(*) AS Orders FROM dbo.Parcels;
