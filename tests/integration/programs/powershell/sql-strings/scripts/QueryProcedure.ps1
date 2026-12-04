# A procedure named where the code says outright that it runs one: dbatools' Invoke-DbaQuery given the name as its
# query and StoredProcedure as its command type. A procedure no script of the scan creates is kept as a name.

function Register-Run {
    param([string]$SqlInstance)
    Invoke-DbaQuery -SqlInstance $SqlInstance -Query 'RegisterExecution' -CommandType StoredProcedure
}

function Get-Elsewhere {
    param([string]$SqlInstance)
    Invoke-DbaQuery -SqlInstance $SqlInstance -CommandType 'StoredProcedure' -Query "dbo.ProcedureElsewhere"
}

function Get-Outside {
    $cmd = New-Object System.Data.SqlClient.SqlCommand
    $cmd.CommandText = '[audit].[WriteOutside]'
    $cmd.CommandType = [System.Data.CommandType]::StoredProcedure
}
