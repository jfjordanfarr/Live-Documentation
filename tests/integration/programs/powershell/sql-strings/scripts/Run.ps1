# Each string here holds SQL with a verb naming an object of Database/: each must draw a line to that object's script.

function Invoke-Ops {
    param($Connection, [string]$Query)
    Invoke-Sqlcmd -ServerInstance $Connection -Query $Query
}

$reset = @{
    ServerInstance = 'localhost'
    Query          = "EXEC Ops.Reset;"
}
Invoke-Sqlcmd @reset

Invoke-Ops 'localhost' 'EXEC [Ops].[XmlFormatter]'

$runCommand = "EXEC Ops.SetVerbose @Verbose = 1;EXEC Ops.RunNew;"
Invoke-Ops 'localhost' $runCommand

$permissions = @"
SELECT  'SERVER LOGINS' AS Type, member_name
FROM    Audit.server_role_members
UNION
SELECT  'SERVER PERMISSIONS' AS Type, grantee
FROM    Audit.server_permissions;
"@
Invoke-Ops 'localhost' $permissions
