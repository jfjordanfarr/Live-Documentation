# `scripts/motion-sheet/browser.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/motion-sheet/browser.test.ts`
- File Bytes: 2748
- Generated At: 2026-12-07T05:04:56.011Z

## Authored
### Purpose
Checks that a site composed for a comparison of two builds takes its page and scripts from one build and everything else from the other. The rule holds in the site's own folder and in each sample, and a sample the code's build lacks is left out.

### Notes
Written with `composeSite` in the second round of 2026-11-30. The root had compared two builds that carried different data, and every frame differed for that alone. The case builds two small folders laid out as built Explorers in a temporary folder, composes them, and reads back which build each file came from.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- [`browser.composeSite`](./browser.ts.mdmd.md#symbol-composesite)
- `vitest` - `afterEach`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
