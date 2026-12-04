-- The tables and the view the designer files map.
CREATE TABLE dbo.Consignments (OrderId INT PRIMARY KEY, CustomerId INT NOT NULL, Total DECIMAL(18, 2) NOT NULL);
GO
CREATE TABLE dbo.[Order Details] (OrderId INT NOT NULL, ProductId INT NOT NULL, Quantity INT NOT NULL);
GO
CREATE VIEW dbo.vw_OrderSummary AS SELECT o.OrderId, o.Total FROM dbo.Consignments AS o;
GO
