# `packages/engine/src/live-docs/adapters/python.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/adapters/python.test.ts`
- File Bytes: 9302
- Generated At: 2026-12-07T05:04:51.275Z

## Authored
### Purpose
Tests the Python adapter's resolution rules on small temporary workspaces: re-exports followed to their origin, submodules and aliased modules, imports inside functions and under `TYPE_CHECKING`, wildcard imports, published members, type names, and the lookup roots.

### Notes
- Each test writes its own files, so the cases read as small Python programs; `python.resolution.test.ts` and `python.typeref.test.ts` hold the older cases the rewrite had to keep passing.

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
- [`python.pythonAdapter`](./python.ts.mdmd.md#symbol-pythonadapter)
- `vitest` - `afterEach`, `beforeEach`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
