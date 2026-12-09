# `tests/integration/live-docs/extraction-cache.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/extraction-cache.test.ts`
- File Bytes: 23190
- Generated At: 2026-12-09T00:22:38.477Z

## Authored
### Purpose
Integration equivalence oracle proving that warm cached scans in non-Git workspaces produce byte-for-byte identical `.fpk` stored-form files and rendered Live Doc Markdown compared to fresh `--no-cache` scans.

### Notes
Added on 2026-12-08 covering all cached language adapters (TypeScript, C#, PowerShell, Python, Java, Rust, Go, C/C++, Ruby, Markdown), UTF-16/CRLF, binary assets, `unreadLines`, rapid same-size racy edits, cross-file symbol rename / file add / file delete / Markdown heading edit, corrupt cache recovery, tool-key invalidation, and `--dry-run` / `--no-cache` write isolation.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `textOf`
- `node:child_process` - `spawnSync`
- `node:fs`
- `node:os`
- `node:path` - `path`
- [`generator.LiveDocGeneratorLogger`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-livedocgeneratorlogger) (type-only)
- [`generator.LiveDocGeneratorResult`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-livedocgeneratorresult) (type-only)
- [`generator.createNodeExtractionCacheStore`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-createnodeextractioncachestore)
- [`generator.generateLiveDocs`](../../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
