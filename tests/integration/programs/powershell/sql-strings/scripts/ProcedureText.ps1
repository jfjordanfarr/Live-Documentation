# A procedure's name as the text of a command a script sets to run a stored procedure: each must draw a line to the
# script that creates that procedure.

function Get-Actions {
    $sqlCmd = New-Object System.Data.SqlClient.SqlCommand
    $sqlCmd.CommandText = 'GetActions'
    $sqlCmd.CommandType = [System.Data.CommandType]::StoredProcedure
    $sqlCmd.Connection = $con
    $sqlCmd.ExecuteReader()
}

function Register-Execution {
    param([int]$Savings)
    $scmd = New-Object System.Data.SqlClient.SqlCommand
    $scmd.CommandType = [System.Data.CommandType]::StoredProcedure
    $scmd.CommandText = "RegisterExecution"
    $null = $scmd.Parameters.AddWithValue('Savings', $Savings)
    $null = $scmd.ExecuteNonQuery()
}

function New-Role {
    param([string]$RoleName)
    $SqlCommand = $global:SqlConnection.CreateCommand()
    $SqlCommand.commandtext = "[Roles].[CreateRole]"
    $SqlCommand.CommandType = 'StoredProcedure'
    $SqlCommand.Parameters.AddWithValue("@RoleName", $RoleName) | Out-Null
    $SqlCommand.ExecuteNonQuery()
}

$purge = New-Object System.Data.SqlClient.SqlCommand
$purge.CommandText = 'dbo.PurgeTargets'
$purge.CommandType = [System.Data.CommandType]::StoredProcedure
$purge.ExecuteNonQuery()
