# `.agents/skills/live-documentation/reference.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.agents/skills/live-documentation/reference.md`
- File Bytes: 8165
- Generated At: 2026-12-08T22:05:34.688Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Read with [SKILL.md](../../../../../.agents/skills/live-documentation/SKILL.md). Everything here is derived from the engine's grammar ([document.ts](../../../packages/engine/src/live-docs/document.ts.mdmd.md)) and the CLI's own help; when they disagree with this page, they win.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Live Documentation: the grammar, the CLI, the Explorer's addresses` {#symbol-live-documentation-the-grammar-the-cli-the-explorers-addresses}
- Type: heading
- Source: [source](../../../../../.agents/skills/live-documentation/reference.md#L1)

##### `Live Documentation: the grammar, the CLI, the Explorer's addresses` — Summary
Read with SKILL.md. Everything here is derived from the engine's grammar (document.ts) and the CLI's own help; when they disagree with this page, they win.

#### `A Live Doc, section by section` {#symbol-a-live-doc-section-by-section}
- Type: heading
- Source: [source](../../../../../.agents/skills/live-documentation/reference.md#L5)

#### `The graph behind the docs` {#symbol-the-graph-behind-the-docs}
- Type: heading
- Source: [source](../../../../../.agents/skills/live-documentation/reference.md#L47)

##### `The graph behind the docs` — Summary
`<root>/index.json` (gitignored, derived from the docs on every run of the generator) holds every doc's parsed model, every dependency resolved to the file it lands on, and each file's `inbound` and `outbound` adjacency. The CLI and the Explorer read it; so may you, for a question the CLI does not ask.

#### `The CLI` {#symbol-the-cli}
- Type: heading
- Source: [source](../../../../../.agents/skills/live-documentation/reference.md#L51)

##### `The CLI` — Summary
`npm run live-docs:inspect -- [options]`, from the repository root:

#### `The Explorer's addresses` {#symbol-the-explorers-addresses}
- Type: heading
- Source: [source](../../../../../.agents/skills/live-documentation/reference.md#L85)

##### `The Explorer's addresses` — Summary
Served from `dist/explorer/` (for example `npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1`):
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`SKILL`](./SKILL.md.mdmd.md)
- [`document`](../../../packages/engine/src/live-docs/document.ts.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
