# `scripts/live-docs/inspect/resolve.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/live-docs/inspect/resolve.test.ts`
- File Bytes: 3274
- Generated At: 2026-12-08T20:42:25.411Z

## Authored
### Purpose
Holds how `inspect` finds the file a person names to how a person on Windows names one: in any case, with backslashes, or by its doc's path.

### Notes
- Written 2026-11-19 after [the cold run](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/cold-run/README.md#the-strangers-steps-and-stumbles) found a path in another case refused; the cases in another case, and the refusal of a name two files answer to, failed before [the mend](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/windows-and-cli/README.md). The graph is the least `resolveArtifactIdentifier` reads, each file's code path and doc path.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
How `inspect` finds the file a person names, held to how a person on
Windows names one: in any case, with backslashes, or by its doc's path.
The cold run of 2026-11-19 found `--from public/Get-DbaDbView.ps1` answered
and `--from PUBLIC/get-dbadbview.ps1` refused.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:path` - `path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../../../packages/engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`graph.LiveDocGraph`](../../../packages/engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`cli.UsageError`](../cli.ts.mdmd.md#symbol-usageerror)
- [`resolve.resolveArtifactIdentifier`](./resolve.ts.mdmd.md#symbol-resolveartifactidentifier)
- [`resolve.resolveSymbolReference`](./resolve.ts.mdmd.md#symbol-resolvesymbolreference)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
