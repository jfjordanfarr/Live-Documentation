# Pieces of SQL that do not begin a string as a statement, and must still draw: a query continued from another
# string, and a command line that holds its query in quotes.

$serverSQL = "SELECT 'LOGINS' AS Type, member_name FROM Audit.server_role_members"
$serverSQL += "
    UNION
    SELECT 'PERMISSIONS' AS Type, grantee FROM Audit.server_permissions"

$script = [ScriptBlock]::Create("Invoke-Sqlcmd -ServerInstance `"" + $server + "`" -Query `"EXEC Ops.RunNew`"")
& $script
