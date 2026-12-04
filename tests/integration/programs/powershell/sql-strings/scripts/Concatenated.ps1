# A string of SQL joined with + to a value PowerShell fills in: the name the value touches is no name, as it is inside
# one string. The code runs Ops.Reset<suffix>, not Ops.Reset. Found by the adversarial review of 2026-12-04.

function Invoke-Suffixed {
    param([string]$Suffix)
    $query = 'EXEC Ops.Reset' + $Suffix
    Invoke-Sqlcmd -Query $query
}
