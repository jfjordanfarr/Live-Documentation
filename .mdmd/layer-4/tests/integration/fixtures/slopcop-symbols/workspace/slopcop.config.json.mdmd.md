# `tests/integration/fixtures/slopcop-symbols/workspace/slopcop.config.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/slopcop-symbols/workspace/slopcop.config.json`
- Entry: tooling
- File Bytes: 121
- Generated At: 2026-12-07T05:04:58.234Z

## Authored
### Purpose
Configuration file driving the SlopCop symbol audit fixture, defining heading and anchor expectations for sample markdown files.

### Notes
- Enables intentional symbol lint failures so integration tests can validate error messaging and waiver handling.
- Coordinates with fixture markdown to model common mistakes (duplicate headings, missing anchors) the audit must detect.
- Adjust whenever lint rules evolve; document changes in fixture notes to keep expectations aligned.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `symbols` {#symbol-symbols}
- Type: key

#### `symbols:enabled` {#symbol-symbolsenabled}
- Type: key

#### `symbols:duplicateHeadingSeverity` {#symbol-symbolsduplicateheadingseverity}
- Type: key

#### `symbols:missingAnchorSeverity` {#symbol-symbolsmissinganchorseverity}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
