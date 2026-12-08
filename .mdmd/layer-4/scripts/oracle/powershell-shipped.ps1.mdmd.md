# `scripts/oracle/powershell-shipped.ps1`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/powershell-shipped.ps1`
- Entry: program
- File Bytes: 2414
- Generated At: 2026-12-08T20:42:25.656Z

## Authored
### Purpose
Prints, as JSON, the names a clean pwsh session answers by itself: the cmdlets and functions of the modules under `$PSHOME` and of Microsoft.PowerShell.Core, the functions PowerShell defines without a module (`Pause`, `help`, `prompt`) and the aliases it defines at start, each with the command it names. Run as `pwsh -NoProfile -NonInteractive -File scripts/oracle/powershell-shipped.ps1`. It is the source of PowerShell 7's half of the reader's list of shipped names ([`powershell.builtins.ts`](../../packages/engine/src/live-docs/adapters/powershell.builtins.ts.mdmd.md)), and the PowerShell grader runs it to grade that list ([`powershell-wires.ts`](./powershell-wires.ts.mdmd.md)).

### Notes
- Written on 2026-11-21 ([the account](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-21/Probes/readers-gathering/powershell-findings.md)), when an independent review found the list gathered with `Get-Command -Module` alone, which lists no module-less function and no alias, and the grader taking the list from the reader itself. On PowerShell 7.7.0 on Linux it gives the 288 commands already listed, 10 functions and 108 aliases. It reads the functions and aliases before listing any module's commands, since listing may import a module and bring its aliases in.
- Windows PowerShell 5.1's half cannot be produced on this machine; the list takes it from Microsoft's documentation and says so where it is written.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Prints, as JSON, the names a clean PowerShell session answers by itself: the cmdlets and functions of the modules
PowerShell installs with itself, the functions it defines without a module, and the aliases it defines at start.

Run it as `pwsh -NoProfile -NonInteractive -File scripts/oracle/powershell-shipped.ps1`, so that no profile adds a
name. It is the source of PowerShell 7's half of the PowerShell reader's list of shipped names
(packages/engine/src/live-docs/adapters/powershell.builtins.ts), and the PowerShell grader runs it on the machine's own
pwsh to grade that list (scripts/oracle/powershell-wires.ts). Windows PowerShell 5.1's half cannot be produced here,
since no Windows runs it; the list takes it from Microsoft's documentation, and says so where it is written.

A module counts as PowerShell's own when it lies under $PSHOME, and Microsoft.PowerShell.Core, which is built in. The
functions PowerShell defines without a module are those Get-Command lists with no module, and the aliases those Get-Alias
lists, each with the command it names; both are read first, in this session, which has defined nothing of its own and
imported nothing, since listing a module's commands may import it and bring its aliases in.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
