CREATE PROCEDURE dbo.usp_SaveInvoice @Number nvarchar(20), @Total decimal(18,2) AS
INSERT INTO dbo.Invoices (Number, Total) VALUES (@Number, @Total);
