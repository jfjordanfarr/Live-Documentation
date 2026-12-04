# Each command's text here names a procedure (or a table) Database/ creates, and none must draw a line: the command is
# not set to run a stored procedure where its text is set, the name is a table's, or the text is not written out.

function Get-AsText {
    $cmd = New-Object System.Data.SqlClient.SqlCommand
    $cmd.CommandText = 'GetActions'
    $cmd.CommandType = [System.Data.CommandType]::Text
    $cmd.ExecuteReader()
}

function Set-Type {
    $script:cmd.CommandType = [System.Data.CommandType]::StoredProcedure
}

function Set-Text {
    $script:cmd.CommandText = 'RegisterExecution'
}

function Get-List {
    $cmd = New-Object System.Data.SqlClient.SqlCommand
    $cmd.CommandText = 'list'
    $cmd.CommandType = [System.Data.CommandType]::StoredProcedure
}

function Invoke-Named {
    param([string]$Procedure)
    $cmd = New-Object System.Data.SqlClient.SqlCommand
    $cmd.CommandText = "$Procedure"
    $cmd.CommandType = [System.Data.CommandType]::StoredProcedure
    # $cmd.CommandText = 'PurgeTargets'
}

$top = New-Object System.Data.SqlClient.SqlCommand
$top.CommandText = '[Roles].[CreateRole]'
