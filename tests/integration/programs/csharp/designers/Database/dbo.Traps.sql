-- An object for each name the designer files hold where no rule reads a database object's name: a line to this
-- script from a designer file is a trap read.
CREATE PROCEDURE dbo.CommentedProc AS SELECT 1;
GO
CREATE TABLE dbo.InMemoryOrders (Id INT);
GO
CREATE TABLE dbo.OrderEntity (Id INT);
GO
CREATE PROCEDURE dbo.MethodName AS SELECT 1;
GO
CREATE PROCEDURE dbo.usp_Renamed_Import AS SELECT 1;
GO
CREATE FUNCTION dbo.ConceptualFunction () RETURNS INT AS BEGIN RETURN 1; END;
GO
CREATE TABLE dbo.[Order] (Id INT);
GO
CREATE TABLE dbo.Customers (Id INT);
GO
CREATE FUNCTION dbo.LEN (@s NVARCHAR(10)) RETURNS INT AS BEGIN RETURN 1; END;
GO
CREATE PROCEDURE dbo.OnlyAProcedure AS SELECT 1;
GO
CREATE PROCEDURE dbo.Sales_by_Year AS SELECT 1;
GO
