CREATE TABLE dbo.Parcels
(
    OrderId   INT           NOT NULL PRIMARY KEY,
    Status    NVARCHAR(16)  NOT NULL,
    Total     DECIMAL(18,2) NOT NULL
);
