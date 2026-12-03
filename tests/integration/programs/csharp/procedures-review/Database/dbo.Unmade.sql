-- Procedures this script does not create: one in a line comment, one in a block comment, one in a string it prints.
-- CREATE PROCEDURE dbo.RvCommentedOut AS SELECT 1;
/*
CREATE PROCEDURE dbo.RvBlockCommented
AS
    SELECT 1;
*/
PRINT 'CREATE PROCEDURE dbo.RvPrinted AS SELECT 1;';
GO
