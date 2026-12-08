# `.mdmd/layer-2/parity.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-2/parity.mdmd.md`
- File Bytes: 14300
- Generated At: 2026-12-08T22:05:34.811Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current, authored. As of 2026-12-07. The generated parity table below is held to the commands by `tests/integration/live-docs/parity.test.ts` (do not hand-edit between the table markers); the post-table summary tracks newer CLI parity additions awaiting ledger rows._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Parity: the page, the command line and the pipeline` {#symbol-parity-the-page-the-command-line-and-the-pipeline}
- Type: heading
- Source: [source](../../../layer-2/parity.mdmd.md#L1)

##### `Parity: the page, the command line and the pipeline` — Summary
_Current, authored. As of 2026-12-07. The generated parity table below is held to the commands by `tests/integration/live-docs/parity.test.ts` (do not hand-edit between the table markers); the post-table summary tracks newer CLI parity additions awaiting ledger rows._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../layer-2/parity.mdmd.md#L5)

#### `Why it exists` {#symbol-why-it-exists}
- Type: heading
- Source: [source](../../../layer-2/parity.mdmd.md#L10)

##### `Why it exists` — Summary
The owner, 2026-11-21: "The primary user of the browser form is human users. The primary user of the CLI form is AI agents. Both need everything we give. They just enjoy it in different formats", and in the next message, that the command line "should also have an audience of _CICD pipelines_!" The guide's fourth value says each gets everything in its own form. Until this table nobody could say how far that is true. Each row is something a person can learn or do in the Explorer, set against the command, file or exported data that gives an agent or a pipeline the same fact or the same effect. Equivalent means the same fact, not the same gesture.

#### `The page against the command line` {#symbol-the-page-against-the-command-line}
- Type: heading
- Source: [source](../../../layer-2/parity.mdmd.md#L16)

#### `The gaps by cause` {#symbol-the-gaps-by-cause}
- Type: heading
- Source: [source](../../../layer-2/parity.mdmd.md#L68)

#### `Recent CLI additions (2026-11-25 to 2026-12-06, awaiting ledger rows) (heading)` {#symbol-recent-cli-additions-2026-11-25-to-2026-12-06-awaiting-ledger-rows}
- Type: heading
- Source: [source](../../../layer-2/parity.mdmd.md#L77)

##### `Recent CLI additions (2026-11-25 to 2026-12-06, awaiting ledger rows) (heading)` — Summary
These user-facing CLI equivalents landed after the 2026-11-29 ledger pass and are documented in full in CLI Reference; add ledger entries to `tests/integration/live-docs/parity-ledger.json` and regenerate the table with `parity-table.ts --write` when extending the test suite:

#### `What is the page's by nature` {#symbol-what-is-the-pages-by-nature}
- Type: heading
- Source: [source](../../../layer-2/parity.mdmd.md#L90)

##### `What is the page's by nature` — Summary
None of these is a fact; each is how a person sees facts, so the command line needs none.

#### `For a pipeline` {#symbol-for-a-pipeline}
- Type: heading
- Source: [source](../../../layer-2/parity.mdmd.md#L102)

##### `For a pipeline` — Summary
Each command run twice on the same input, with its input closed (2026-11-22, estate copies and a two-commit repository made from it).

#### `How the table is kept true` {#symbol-how-the-table-is-kept-true}
- Type: heading
- Source: [source](../../../layer-2/parity.mdmd.md#L119)

##### `How the table is kept true` — Summary
Decided by the root on 2026-11-22: a ledger and a test, as the oracles' registers of measured misses are held. Each row of the table is an entry of the ledger, and the table above is printed from it by `scripts/doc-tools/parity-table.ts --write`. The test runs every entry's command over the estate sample, or over a two-commit scripted repository with its history, and fails in three cases:
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`cli-reference.mdmd`](../layer-1/guides/cli-reference.mdmd.md.mdmd.md)
- [`parity-ledger`](../../tests/integration/live-docs/parity-ledger.json.mdmd.md)
- [`parity.test`](../../tests/integration/live-docs/parity.test.ts.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
