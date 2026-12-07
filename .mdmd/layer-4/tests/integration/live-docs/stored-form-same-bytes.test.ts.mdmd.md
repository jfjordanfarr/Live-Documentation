# `tests/integration/live-docs/stored-form-same-bytes.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/stored-form-same-bytes.test.ts`
- File Bytes: 2508
- Generated At: 2026-12-07T05:04:58.611Z

## Authored
### Purpose
Holds that the command line's `--stored-form-only`, which reads and writes no Markdown, gives the same stored form, byte for byte, when one folder is scanned twice.

### Notes
The command line's twin of `tests/e2e/scanner-same-bytes.spec.ts`, written on 2026-12-03 before the mend and seen failing (7,578 and 7,596 bytes). On the Markdown road a file's time is its earlier doc's, kept until that doc changes; this case leaves that road alone.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawnSync`
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
