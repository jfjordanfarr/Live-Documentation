# `packages/engine/src/live-docs/adapters/java.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/adapters/java.test.ts`
- File Bytes: 13782
- Generated At: 2026-12-07T05:04:51.029Z

## Authored
### Purpose
Tests the Java adapter's rules on small temporary workspaces: what is published, same-package resolution across source roots, on-demand and static imports, fully qualified and nested names, annotations, names in strings and comments, type references, and external imports.

### Notes
- Each test writes its own files; `java.typeref.test.ts` holds the older inheritance cases the rewrite had to keep passing.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs/promises` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- [`java.javaAdapter`](./java.ts.mdmd.md#symbol-javaadapter)
- `vitest` - `afterEach`, `beforeEach`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
