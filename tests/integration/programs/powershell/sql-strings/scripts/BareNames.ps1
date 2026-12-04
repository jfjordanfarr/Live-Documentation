# Each name here stands alone in its string, never in SQL with a verb: each must draw nothing, though a procedure or
# table of that name is created in Database/.

function Get-SolutionLog {
    param(
        [ValidateSet('IndexOptimize', "DatabaseBackup")]
        [string[]]$LogType = "IndexOptimize"
    )
    $procs = Get-Module | Where-Object Name -in 'CommandExecute', 'DatabaseBackup'
    if ($LogType -contains "IndexOptimize") { $procs }
    if ($procs.Name -eq "CommandExecute") { $procs }
    $splat = @{ procName = "CommandExecute" }
    $splat
}

$log = 'Ops.CreateBuildLog applied'.Replace("Ops.CreateBuildLog", "done")

Describe 'the solution' {
    It 'names its log table' {
        (Get-SolutionLog).Name | Should -Be "CommandLog"
    }
}
