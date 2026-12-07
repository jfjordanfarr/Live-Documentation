# `tests/integration/fixtures/slopcop-assets/workspace/slopcop.config.json`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/fixtures/slopcop-assets/workspace/slopcop.config.json`
- Entry: tooling
- File Bytes: 232
- Generated At: 2026-12-07T05:04:58.230Z

## Authored
### Purpose
Configuration used by the SlopCop asset audit fixture to trigger intentional pass/fail scenarios during integration tests.

### Notes
- Declares known-missing and expected asset paths so tests can confirm lint output matches our waiver strategy.
- Shared between safe-commit runs and targeted `npm run slopcop:assets` executions; edits here directly influence lint coverage.
- Update in sync with fixture asset files and record any waiver additions in the fixture README.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `assets` {#symbol-assets}
- Type: key

#### `assets:includeGlobs` {#symbol-assetsincludeglobs}
- Type: key

#### `assets:rootDirectories` {#symbol-assetsrootdirectories}
- Type: key

#### `assets:ignoreTargets` {#symbol-assetsignoretargets}
- Type: key
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
