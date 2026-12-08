# `packages/engine/src/live-docs/adapters/powershell.builtins.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/adapters/powershell.builtins.ts`
- File Bytes: 27539
- Generated At: 2026-12-08T20:42:21.609Z

## Authored
### Purpose
The commands PowerShell itself ships, Windows PowerShell 5.1's and PowerShell 7's, every cmdlet and function of the modules PowerShell installs with itself, for the PowerShell adapter: a call of such a name never wires to a workspace file merely because that file is the only one defining it.

### Notes
- Written on 2026-11-19 with the rule "loaded, else unique" ([the probe](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/powershell-wires/README.md); [the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#a-powershell-call-reaches-what-its-caller-loads-else-the-only-definition-recorded-2026-11-19)). The root's ruling: a function shadows a cmdlet of the same name, so a definition the caller loads is what runs and its wire is true whatever the name; a shipped name is blocked only at the fallback, which removes dbatools' back-ports in `opt/` (defined only on an older PowerShell, 13 wires the probe found false on 5.1) and keeps a real override; the list comes from PowerShell, not from us, and nothing else is blocked.
- Windows PowerShell 5.1, frozen, is read from Microsoft's published reference: the command pages of every module under `reference/5.1` of MicrosoftDocs/PowerShell-Docs at commit `aedd8efe`, 366 commands in 18 modules (the ISE's and PSReadLine's among them, since 5.1 installs them). PowerShell 7's are those `Get-Command -Module` lists for every module under `$PSHOME` of PowerShell 7.7.0 on Linux, 288 commands in 11 modules; its Windows-only modules are not installed there, and their commands that 5.1 also ships are in the first list. 444 names in all, compared without regard to case. The adapter's tests and the oracle's rules read the same list ([`powershell-wires.ts`](../../../../../../../.mdmd/layer-4/scripts/oracle/powershell-wires.ts.mdmd.md)): it is data about PowerShell, not a reading of it.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The names PowerShell itself answers, by edition: every cmdlet and function of
the modules PowerShell installs with itself, the functions it defines without
a module (`Pause`, `help`, `prompt`, on Windows `mkdir` and `more`), and the
aliases it defines at start (`select`, `sort`, `%`, `gci`).

A call whose name is a shipped command or function never wires to a workspace
file merely by that file being the only one that defines the name: a script
that defines such a function does so as a stand-in, often only on an older
PowerShell (dbatools' `opt/` back-ports), and the shipped command is what
answers elsewhere. A definition the caller loads still wins, as a function
shadows a cmdlet of the same name and a later function an earlier one.

A call by an alias is a call to the command the alias names, since an alias
outranks every function in PowerShell's lookup: `select` never reaches a
function named `select`, loaded or not, and `gci` reaches a loaded function
named `Get-ChildItem` (pwsh 7.7.0, measured 2026-11-21). The names are the
union of both editions, since a script written for one is run by the other.

Sources of the commands, recorded on 2026-11-19:
- Windows PowerShell 5.1: Microsoft's reference, the command pages of every
  module under `reference/5.1` of MicrosoftDocs/PowerShell-Docs at commit
  `aedd8efe1fece22f04e478c2521c3fccc17ab03d`:
  CimCmdlets, ISE, Microsoft.PowerShell.Archive, Microsoft.PowerShell.Core,
  Microsoft.PowerShell.Diagnostics, Microsoft.PowerShell.Host,
  Microsoft.PowerShell.LocalAccounts, Microsoft.PowerShell.Management,
  Microsoft.PowerShell.ODataUtils, Microsoft.PowerShell.Operation.Validation,
  Microsoft.PowerShell.Security, Microsoft.PowerShell.Utility, Microsoft.WSMan.Management,
  PSDiagnostics, PSReadLine, PSScheduledJob, PSWorkflow, PSWorkflowUtility.
  Windows PowerShell 5.1 is frozen, so its list is fixed.
- PowerShell 7: `Get-Command -Module` over every module installed under
  `$PSHOME` by PowerShell 7.7.0 on Debian GNU/Linux 13 (trixie):
  Microsoft.PowerShell.Archive, Microsoft.PowerShell.Core, Microsoft.PowerShell.Host,
  Microsoft.PowerShell.Management, Microsoft.PowerShell.PSResourceGet,
  Microsoft.PowerShell.Security, Microsoft.PowerShell.ThreadJob, Microsoft.PowerShell.Utility,
  PackageManagement, PowerShellGet, PSReadLine.
  Its Windows-only modules are not installed there; their commands that
  Windows PowerShell 5.1 also ships are in the first list.
  `scripts/oracle/powershell-shipped.ps1` produces this list again, and the
  functions and aliases below, from the pwsh it runs on.

Sources of the functions without a module and the aliases, recorded on 2026-11-21:
- Windows PowerShell 5.1: Microsoft's reference at the same commit of
  MicrosoftDocs/PowerShell-Docs, fetched anonymously, since no Windows runs
  here. The functions are those `reference/5.1/Microsoft.PowerShell.Core/About/
  about_Built-in_Functions.md` lists as "not included in any module". The
  aliases are those every command page under `reference/5.1/<Module>/` names,
  in its front matter's `aliases:` and in its NOTES ("Windows PowerShell
  includes the following aliases for …"), with `man` and `md` from
  `about_Built-in_Functions.md` and `ise` from `docs-conceptual/
  windows-powershell/Starting-Windows-PowerShell.md`. The aliases of
  CimCmdlets, Microsoft.PowerShell.LocalAccounts and PSWorkflow are kept
  apart: those modules export them, so they answer once the module loads,
  which calling one does, and are counted shipped commands, not aliases a
  function can never outrank.
- PowerShell 7: `scripts/oracle/powershell-shipped.ps1`, run as
  `pwsh -NoProfile -NonInteractive -File`, by PowerShell 7.7.0 on Debian
  GNU/Linux 13 (trixie): `Get-Command -CommandType Function` with no module,
  and `Get-Alias`. PowerShell 7 on Windows adds `mkdir`, the drive functions
  and aliases its 7.5 reference marks for Windows only, such as `ls`, `sort`
  and `cat`; those Windows PowerShell 5.1 has too are in its lists, and no
  other is known here.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `WINDOWS_POWERSHELL_51_COMMANDS` {#symbol-windows_powershell_51_commands}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L66)

##### `WINDOWS_POWERSHELL_51_COMMANDS` — Summary
Windows PowerShell 5.1's commands, 366.

#### `POWERSHELL_7_COMMANDS` {#symbol-powershell_7_commands}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L136)

##### `POWERSHELL_7_COMMANDS` — Summary
PowerShell 7.7.0's commands as installed on Linux, 288.

#### `WINDOWS_POWERSHELL_51_FUNCTIONS` {#symbol-windows_powershell_51_functions}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L191)

##### `WINDOWS_POWERSHELL_51_FUNCTIONS` — Summary
Windows PowerShell 5.1's functions defined without a module, 38: `about_Built-in_Functions`.

#### `POWERSHELL_7_FUNCTIONS` {#symbol-powershell_7_functions}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L198)

##### `POWERSHELL_7_FUNCTIONS` — Summary
PowerShell 7.7.0's functions defined without a module, on Linux, 10.

#### `WINDOWS_POWERSHELL_51_ALIASES` {#symbol-windows_powershell_51_aliases}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L203)

##### `WINDOWS_POWERSHELL_51_ALIASES` — Summary
Windows PowerShell 5.1's aliases defined at start, 158, each with the command it names.

#### `WINDOWS_POWERSHELL_51_MODULE_ALIASES` {#symbol-windows_powershell_51_module_aliases}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L244)

##### `WINDOWS_POWERSHELL_51_MODULE_ALIASES` — Summary
Windows PowerShell 5.1's aliases a module of its own exports, 28: present once the module loads, which calling one does.

#### `POWERSHELL_7_ALIASES` {#symbol-powershell_7_aliases}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L256)

##### `POWERSHELL_7_ALIASES` — Summary
PowerShell 7.7.0's aliases defined at start, on Linux, 108, each with the command it names.

#### `SHIPPED_MODULES` {#symbol-shipped_modules}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L289)
- Returns: `ReadonlySet`

##### `SHIPPED_MODULES` — Summary
The modules PowerShell installs with itself, in either edition, case-folded: the modules the lists of commands above
were read from. A command qualified by one, `Microsoft.PowerShell.Utility\New-Object`, is PowerShell's own, which no
function of the workspace answers and no script of that path runs (pwsh 7.7.0, measured 2026-11-21).

#### `SHIPPED_COMMANDS` {#symbol-shipped_commands}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L298)
- Returns: `ReadonlySet`

##### `SHIPPED_COMMANDS` — Summary
Every shipped command's and function's name, a module's alias among them, case-folded, as PowerShell compares command names.

#### `SHIPPED_ALIASES` {#symbol-shipped_aliases}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/adapters/powershell.builtins.ts#L304)
- Returns: `ReadonlyMap`

##### `SHIPPED_ALIASES` — Summary
Every alias PowerShell defines at start, in either edition, case-folded, with the command it names, case-folded.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
