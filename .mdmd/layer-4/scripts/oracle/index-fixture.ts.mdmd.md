# `scripts/oracle/index-fixture.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/oracle/index-fixture.ts`
- Entry: command `oracle:index` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 12120
- Generated At: 2026-12-08T20:42:25.612Z

## Authored
### Purpose
The `oracle:index` command: picks the indexer a sample program calls for, a SCIP indexer by its project file or PowerShell's own parser for a program of PowerShell files, runs it over a temporary copy, and writes every file-to-file edge it resolved to the program's `expected/compiler-edges.json`.

### Notes
- The indexer table is the one place that knows each tool's command line and quirks: `scip-dotnet` needs `DOTNET_ROLL_FORWARD=Major` and misreports its version inside the index, `scip-python` crashes without a `--project-version`, `scip-typescript` is run from this repository's `node_modules`, and `scip-clang` (since 2026-10-16) is selected by a `compile_commands.json` at the fixture root, whose `"directory": "."` entries the indexer's `prepare` step rewrites to the working copy, since a fixture cannot know where it will be copied.
- PowerShell (since 2026-10-16, [Turn 3 of the October 16 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-16/2026-10-16.1.record.md#turn-3)) has no SCIP indexer: an indexer may read the working copy itself instead of running a command, and keep the rest of what its tool said beside the edges. `pwsh` runs [`powershell-ast.ps1`](./powershell-ast.ps1.mdmd.md) over the copy's `.ps1`, `.psm1` and `.psd1` files, [`powershell-edges.ts`](./powershell-edges.ts.mdmd.md) draws the edges, and the parser's whole record is written as `expected/powershell-ast.json`. It is tried last, on any `.ps1` or `.psm1`, so a program with another indexer's marker keeps that indexer.
- Ruby programs have no indexer here (`scip-ruby` needs a Sorbet project), so the command refuses them rather than guessing. scip-clang is installed by the devcontainer's post-create script, a release binary pinned by version and checksum, and PowerShell by a devcontainer feature, both for this project's development only.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Produces a fixture's compiler-derived expected edges.

Copies the fixture to a temporary directory, runs the indexer for its language
over the copy, and writes every file-to-file edge the compiler resolved to
`<fixture>/expected/compiler-edges.json`. Nothing is trimmed to fit an analyzer: the
file lists all indexed documents, all edges with the symbols that carry them, and any
symbol whose definition the project leaves ambiguous. An indexer that is not a SCIP
indexer reads the copy itself and keeps the rest of what its tool said in a record
beside the edges.

The indexer is chosen by what the fixture contains, in this order:

  .sln or .csproj at the root   scip-dotnet      needs the dotnet SDK; the tool is built for an
                                                 older runtime, so it runs with DOTNET_ROLL_FORWARD=Major;
                                                 each project's references are MSBuild's evaluation of it
                                                 (`dotnet msbuild -getItem:ProjectReference`), so the SDK is
                                                 needed for them too, and a project it cannot evaluate stops the run
  go.mod                        scip-go
  Cargo.toml                    rust-analyzer    its `scip` subcommand; crates are read from Cargo's
                                                 conventional layout (lib, main, src/bin, tests, examples, benches)
  pom.xml                       scip-java        drives Maven, which downloads its plugins on first use
  tsconfig.json                 scip-typescript  the copy in this repository's node_modules
  compile_commands.json         scip-clang       C and C++ from the fixture's own compilation
                                                 database, whose `directory` entries say "." and are
                                                 rewritten to the working copy before indexing
  any .py file                  scip-python      the fixture directory's name is the project name;
                                                 the tool crashes without a --project-version
  any .ps1 or .psm1 file        pwsh             PowerShell's own parser over every .ps1, .psm1 and
                                                 .psd1, through `powershell-ast.ps1`; its whole record
                                                 is written beside the edges as `powershell-ast.json`

Usage:
  npm run oracle:index -- <fixture-dir>
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawnSync`
- `node:fs`
- `node:path` - `path`
- `node:process` - `process`
- [`files.writeOracleEdges`](./files.ts.mdmd.md#symbol-writeoracleedges)
- [`files.writePowerShellAst`](./files.ts.mdmd.md#symbol-writepowershellast)
- [`fixture.copyFixture`](./fixture.ts.mdmd.md#symbol-copyfixture)
- [`fixture.listFixtureFiles`](./fixture.ts.mdmd.md#symbol-listfixturefiles)
- [`powershell-edges.POWERSHELL_EXTENSIONS`](./powershell-edges.ts.mdmd.md#symbol-powershell_extensions)
- [`powershell-edges.edgesFromPowerShellAst`](./powershell-edges.ts.mdmd.md#symbol-edgesfrompowershellast)
- [`powershell-edges.parsePowerShellFixture`](./powershell-edges.ts.mdmd.md#symbol-parsepowershellfixture)
- [`scip-edges.OracleEdges`](./scip-edges.ts.mdmd.md#symbol-oracleedges) (type-only)
- [`scip-edges.OracleProject`](./scip-edges.ts.mdmd.md#symbol-oracleproject) (type-only)
- [`scip-edges.cargoProjects`](./scip-edges.ts.mdmd.md#symbol-cargoprojects)
- [`scip-edges.convertScipIndex`](./scip-edges.ts.mdmd.md#symbol-convertscipindex)
- [`scip-edges.readProjects`](./scip-edges.ts.mdmd.md#symbol-readprojects)
- [`sources.sourceDigests`](./sources.ts.mdmd.md#symbol-sourcedigests)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../layer-3/architectural-decisions.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
