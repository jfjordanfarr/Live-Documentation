# `scripts/live-docs/visualize-sample.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/live-docs/visualize-sample.ts`
- Entry: command `live-docs:visualize:estate` of [`package.json`](../../package.json.mdmd.md)
- Entry: command `live-docs:visualize:link-targets` of [`package.json`](../../package.json.mdmd.md)
- Entry: command `live-docs:visualize:powershell` of [`package.json`](../../package.json.mdmd.md)
- Entry: command `live-docs:visualize:shelf` of [`package.json`](../../package.json.mdmd.md)
- Entry: command `live-docs:visualize:tidepool` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 3127
- Generated At: 2026-12-08T20:42:25.466Z

## Authored
### Purpose
Builds the static Explorer over one of the sample programs under `tests/integration/programs`, with Live Docs generated into a temporary copy of it, so that the World Map and the inside of a thing can be looked at and tested over a shape that is not this repository's own. The sample itself is never written to, and the copy is removed when the build is done. `npm run live-docs:visualize:estate` runs it over the estate with its board into the bundle's `samples/estate/`, and the Playwright suite builds both bundles first.

### Notes
- Written on 2026-09-29 for the design audit ([Turn 48](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-48)), so that the estate sample is audited in the same suite as this repository, served by the suite's own server.
- The copy's docs are generated fresh under the product's default configuration (the oracle's fixture globs until 2026-10-22, which equalled it), so they carry the generator's placeholders in their authored sections: the authored content the sample's docs have in this repository's mirror (`.mdmd/layer-4/tests/integration/programs/`) does not reach the sample's bundle, and a reader of the estate's Explorer sees the generator's pending placeholder on every file (35 of them on 2026-10-08). Carrying a sample's authored docs into its bundle is a gap.
- Since 2026-11-12 `--help` prints the usage, where it died with a stack trace, and a refused argument ends through `runCommand` in [cli.ts](cli.ts.mdmd.md) under the npm script's name, `live-docs:visualize:estate`.
- Since 2026-11-18 the build itself is [sample-build.ts](sample-build.ts.mdmd.md)'s, shared with the Rosetta samples' [visualize-rosetta.ts](visualize-rosetta.ts.mdmd.md); this file keeps the command and its options.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Builds the static Explorer over one of the sample programs under
`tests/integration/programs`, with Live Docs generated into a copy of it, so
that the World Map and the inside of a thing can be looked at, and tested,
over a shape that is not this repository's own. The sample itself is never
written to; the copy is removed when the build is done.

## Usage

```bash
# The estate, the owner's target shape, into the bundle's samples/estate/
npm run live-docs:visualize:estate

# Any sample, any board it carries, anywhere
npx tsx --tsconfig ./tsconfig.base.json scripts/live-docs/visualize-sample.ts --program tests/integration/programs/csharp/estate --board board.md --output dist/explorer/samples/estate
```
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:path`
- [`cli.UsageError`](./cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](./cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](./cli.ts.mdmd.md#symbol-runcommand)
- [`sample-build.buildSample`](./sample-build.ts.mdmd.md#symbol-buildsample)
<!-- LIVE-DOC:END Dependencies -->
