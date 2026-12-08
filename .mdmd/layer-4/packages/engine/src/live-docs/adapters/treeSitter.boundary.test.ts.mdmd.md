# `packages/engine/src/live-docs/adapters/treeSitter.boundary.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/adapters/treeSitter.boundary.test.ts`
- File Bytes: 4891
- Generated At: 2026-12-08T20:42:21.783Z

## Authored
### Purpose
Holds `treeSitter.ts` as the product's one way to a tree-sitter tree. `readTree` measures each tree's depth and marks the process for any throw from the grammar's load to the tree's release (`processMark.ts`). No other source file of the packages or `scripts`, tests aside, may import `web-tree-sitter` or name `grammarParser`, or it could read trees no mark covers. The check is shown seeing each way of doing so: import, type import, re-export, require, dynamic import, an alias, a namespace member.

### Notes
- Written on 2026-11-20 after a review found the boundary held by no test. Seen red with `go.ts` made to import the runtime and `grammarParser`: both offences named.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
`treeSitter.ts` is the one way the product takes a tree-sitter tree: `readTree` measures each tree's depth and marks
the process for any throw from the grammar's load to the tree's release (`processMark.ts`). A file that imported the
runtime itself, or took a parser from `grammarParser` and parsed with it, would read trees no mark covers, and a
worker of the history could then make a summary that depends on its past (the review of 2026-11-20).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `promises`
- `node:path` - `path`
- `typescript` - `ts`
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
