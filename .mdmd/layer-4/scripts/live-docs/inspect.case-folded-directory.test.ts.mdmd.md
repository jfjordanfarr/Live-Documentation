# `scripts/live-docs/inspect.case-folded-directory.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/live-docs/inspect.case-folded-directory.test.ts`
- File Bytes: 4541
- Generated At: 2026-12-08T20:42:25.362Z

## Authored
### Purpose
Holds the command line's reading of a directory typed in the wrong case. The test maps a workspace that holds both `src/Pay/` and `src/pay/`, with `src/PaymentService/` beside them. It then asks `inspect --from src/PAY --to src/PaymentService`. The command must not answer for the files of both directories as one end. It must fail and name both spellings. A second case checks that a name matching only one directory in another case is still answered.

### Notes
- Written on 2026-11-22 by the engine review of that day's work ([its record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Probes/engine-review/README.md)). `resolveEnd` in `inspect.ts` folds the case of every path when the typed name matches none as spelled. Seen that day: the command exited 0 with a path from `src/pay/q.ts`, labelled `src/PAY/`. The first case failed when the review committed this file; the second passed. Failing with both names is the reviewer's proposal, which follows "the map does not lie" and the rule that a command never asks a question. The builder who mends the command may choose another honest form, and the case changes with that choice.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A directory typed at the command line in a case that matches two directories, found by the engine review of
2026-11-22. `inspect` takes a directory as an end "found in any case when not as spelled" (`resolveEnd`), and folds
every file's path to match it, so that `src/PAY` in a workspace holding both `src/Pay/` and `src/pay/` stands for the
files of both: two directories become one end, and the answer is a path from a file of a directory nobody named, told
as `src/PAY/`. Such a workspace is ordinary on Linux, where the scan reads names as written, and a person on Windows
may still inspect docs generated on Linux. Because Windows NTFS collapses `src/Pay` and `src/pay` into one folder on
disk, the fixture writes the Live Docs directly with distinct on-disk doc folders while declaring `src/Pay/p.ts` and
`src/pay/q.ts` as their code paths. The answer must not be the union; the honest one says that the name is ambiguous
and names both.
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
- [`document.DEFAULT_AUTHORED_BLOCK`](../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-default_authored_block)
- [`document.LiveDoc`](../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-livedoc) (type-only)
- [`document.renderLiveDoc`](../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-renderlivedoc)
- `vitest` - `afterAll`, `beforeAll`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
