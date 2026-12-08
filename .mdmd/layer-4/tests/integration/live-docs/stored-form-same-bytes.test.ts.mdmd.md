# `tests/integration/live-docs/stored-form-same-bytes.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/stored-form-same-bytes.test.ts`
- File Bytes: 2508
- Generated At: 2026-12-08T20:42:27.632Z

## Authored
### Purpose
Holds that the command line's `--stored-form-only`, which reads and writes no Markdown, gives the same stored form, byte for byte, when one folder is scanned twice.

### Notes
The command line's twin of `tests/e2e/scanner-same-bytes.spec.ts`, written on 2026-12-03 before the mend and seen failing (7,578 and 7,596 bytes). On the Markdown road a file's time is its earlier doc's, kept until that doc changes; this case leaves that road alone.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The same folder scanned twice gives the same stored form, byte for byte, when no earlier doc says when a file last
changed: the command line's `--stored-form-only`, which writes no Markdown and reads none.

Written 2026-12-03, before its mend. The page and `--stored-form-only` gave every file the clock of its reading, to
the millisecond, as its `generatedAt`. That time says nothing of the file, and it made two scans of one folder two
different files: tSQLt, dbatools and DNN differed in every pair compared, and only in that field
(`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`). On the
Markdown road a file's time is its earlier doc's, kept until the doc changes, which this case does not touch.
<!-- LIVE-DOC:END Description -->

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
