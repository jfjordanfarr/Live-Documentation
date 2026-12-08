# `scripts/live-docs/inspect.narrowed-end-denials.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/live-docs/inspect.narrowed-end-denials.test.ts`
- File Bytes: 3863
- Generated At: 2026-12-08T20:42:25.367Z

## Authored
### Purpose
Holds what the command line denies when one end of a path holds the other and no path is found. The test maps a workspace where `src/lone/w.ts` uses `src/lone/z.ts`, and first checks that fact through the command line's own neighbours of `w.ts`. It then asks two questions:

- `--from src/lone --to src --direction both`: the answer must not print either denial as written, because a file of both ends uses another.
- `--from src --to src/lone --direction outbound`: the answer must say that `src/` was taken without `src/lone/`.

### Notes
- Written on 2026-11-22 by the engine review's fourth pass ([its record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/engine-review/README.md#2026-11-22-at-the-close-the-fourth-pass)).
- Two of the day's mends meet in this answer:
  - the sentence of the search both ways, mended in the review's second pass;
  - the rule of nested ends (`endsApart`), under which the outer end is walked without the inner.
- `emitDualDirectionResult` writes its denials from the ends as asked, so `No file of src/lone/ uses a file of src/` is false as printed. The `--direction outbound` answer, `No path runs from src/ to src/lone/ (outbound), nor the other way.`, says nothing of the narrowing.
- When the review committed this file, the case failed at its first denial.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What the command line denies when one end of a path holds the other and no path is found, found by the engine
review's fourth pass, 2026-11-22. Since the day's rule of nested ends (`endsApart`), the outer end is walked without
the inner one, and the answer says so once ("src/ taken without src/lone/"). The sentences that deny a path are
written from the ends as asked, though: `--direction both` prints `No file of src/lone/ uses a file of src/` and `No
file of src/ uses a file of src/lone/`, and `--direction outbound` prints `No path runs from src/ to src/lone/
(outbound), nor the other way.` with no word of the narrowing. Here `src/lone/w.ts` uses `src/lone/z.ts`, a file of
both ends, so each sentence is false as written. Two mends of the day meet here: the sentence of the search both
ways, mended in the review's second pass, and the rule of nested ends.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawnSync`
- `node:fs`
- `node:os`
- `node:path`
- [`generator.generateLiveDocs`](../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
