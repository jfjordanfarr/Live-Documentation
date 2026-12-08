# `tests/integration/programs/powershell/rollout/scripts/Show-RolloutPlan.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/powershell/rollout/scripts/Show-RolloutPlan.ps1`
- Entry: program
- File Bytes: 584
- Generated At: 2026-12-08T20:42:28.221Z

## Authored
### Purpose
Prints the plan a rollout would run for an environment, without running it, from any working directory.

### Notes
- Dot-sources and imports through an unquoted `$PSScriptRoot` with backslashes, which PowerShell's argument mode reads as one word. The bundled grammar parsed the dot-source and not the same shape as `Import-Module`'s argument, so this script's edge to `Rollout.Steps.psm1` was a measured miss until the engine built its own grammar on 2026-10-16; the edge is found now.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Prints the plan a rollout would run, without running it.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`Logging.Write-RolloutBanner`](../lib/Logging.ps1.mdmd.md#symbol-write-rolloutbanner)
- [`Rollout.Steps.Format-RolloutReport`](../modules/Rollout.Steps/Rollout.Steps.psm1.mdmd.md#symbol-format-rolloutreport)
- [`Rollout.Steps.Get-RolloutPlan`](../modules/Rollout.Steps/Rollout.Steps.psm1.mdmd.md#symbol-get-rolloutplan)
<!-- LIVE-DOC:END Dependencies -->
