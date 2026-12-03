# The object's name is only a variable inside the string, which PowerShell fills in when it runs: nothing is drawn,
# though a table named Secrets is created in Database/.

param($Secrets = 'dbo.Secrets')

$query = "SELECT * FROM $Secrets WHERE Id = 1"
$other = "SELECT * FROM $($Secrets) WHERE Id = 2"
Invoke-Sqlcmd -Query $query
Invoke-Sqlcmd -Query $other
