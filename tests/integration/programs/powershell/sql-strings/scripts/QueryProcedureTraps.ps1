# Queries that name a procedure Database/ creates, and a name it does not, and must draw nothing and keep nothing:
# the command type not said, said as Text, or the query not written out.

function Get-NoType {
    param([string]$SqlInstance)
    Invoke-DbaQuery -SqlInstance $SqlInstance -Query 'GetActions'
}

function Get-AsText {
    param([string]$SqlInstance)
    Invoke-DbaQuery -SqlInstance $SqlInstance -Query 'GetActions' -CommandType Text
}

function Get-ByVariable {
    param([string]$SqlInstance, [string]$Name)
    Invoke-DbaQuery -SqlInstance $SqlInstance -Query $Name -CommandType StoredProcedure
}

function Get-Unknown {
    param([string]$SqlInstance)
    Invoke-DbaQuery -SqlInstance $SqlInstance -Query 'NothingCreatesThis'
}
