# `scripts/live-docs/visualize-rosetta.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/visualize-rosetta.ts`
- Entry: command `live-docs:visualize:rosetta` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 3317
- Generated At: 2026-12-08T20:42:25.464Z

## Authored
### Purpose
Builds the Explorer over each Rosetta program into `samples/rosetta/<language>/` of the site, for the browser tests' scenario table.

### Notes
Reads the programs from the Rosetta manifest and builds each with the estate sample's own function ([sample-build.ts](sample-build.ts.mdmd.md)). All nine take about 5.7 s (2026-11-18, quiet machine). `test:e2e` runs it before the browser passes. Written for [the slice's brief](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#work-notes-the-scenario-suites-builder-dispatched).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Builds the static Explorer over each Rosetta program, the same small program in nine languages, into
`samples/rosetta/<language>/` of the Explorer's site, by the step that builds the estate sample. The browser tests'
scenario table runs over these samples, resolving its `{processor}` tokens against each through the Rosetta
manifest, which names the programs and their parts.

## Usage

```bash
# Every program the manifest names, into dist/explorer/samples/rosetta/
npm run live-docs:visualize:rosetta

# Some of them, anywhere
npx tsx --tsconfig ./tsconfig.base.json scripts/live-docs/visualize-rosetta.ts --output dist/explorer/samples/rosetta java go
```
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:path`
- [`cli.UsageError`](./cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](./cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`sample-build.buildSample`](./sample-build.ts.mdmd.md#symbol-buildsample)
<!-- LIVE-DOC:END Dependencies -->
