# `packages/engine/src/live-docs/typeScriptDepth.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/typeScriptDepth.ts`
- File Bytes: 13511
- Generated At: 2026-12-08T20:42:22.384Z

## Authored
### Purpose
Measures TypeScript parse nesting and tree depth against the process-marking bounds (`READING_DEPTH`, `TREE_DEPTH`) without pulling the TypeScript compiler into `processMark.ts`.

### Notes
Extracted unchanged from `processMark.ts` on 2026-12-04/2026-12-05 so modules that only inspect `processMark` (including the scanning page's main thread via `sourceText.ts`) never bundle or start the TypeScript compiler at page load (measured in `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/the-page.md`).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
How deep a TypeScript tree reaches, as TypeScript's own parser recursed to read it, and whether that marks the
process (`processMark.ts`, whose bounds, {@link READING_DEPTH} and {@link TREE_DEPTH}, and whose reasons this measure
serves).

Moved out of `processMark.ts` on 2026-12-04, unchanged, so that a module every read of a file depends on carries no
TypeScript: the scanning page's thread reads no TypeScript and compiled and started it for that import alone, before
its first screen (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/the-page.md`). Its
reasons, the probes behind its bounds and the audit of TypeScript's parser it rests on are in `processMark.ts`'s
account.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `typeScriptExtent` {#symbol-typescriptextent}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/typeScriptDepth.ts#L150)
- Parameters: `root`: `ts.SourceFile`

##### `typeScriptExtent` — Summary
A TypeScript tree's nesting, the most levels its parser reaches by recursion (a step of a chain adds nothing), and
its depth, every level counted, the root 1 in each, by an explicit stack over `ts.forEachChild` and what it does not
reach ({@link unvisited}), each counted as nesting, and each statement's attempts at type arguments ({@link Region}),
so that the measure itself never runs short of stack. A default read again that runs short of stack where the parser
did not counts as nested beyond every bound. With `bounded`, the walk stops as soon as either passes its bound.

#### `typeScriptBeyondDepth` {#symbol-typescriptbeyonddepth}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/typeScriptDepth.ts#L212)
- Parameters: `root`: `ts.SourceFile`

##### `typeScriptBeyondDepth` — Summary
Whether a TypeScript tree is nested beyond {@link READING_DEPTH} or deeper than {@link TREE_DEPTH}; either marks the process (`deep`).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`processMark.READING_DEPTH`](./processMark.ts.mdmd.md#symbol-reading_depth)
- [`processMark.TREE_DEPTH`](./processMark.ts.mdmd.md#symbol-tree_depth)
- [`processMark.markProcess`](./processMark.ts.mdmd.md#symbol-markprocess)
- `typescript` - `ts`
<!-- LIVE-DOC:END Dependencies -->
