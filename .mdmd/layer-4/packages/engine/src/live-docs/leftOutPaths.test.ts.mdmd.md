# `packages/engine/src/live-docs/leftOutPaths.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/leftOutPaths.test.ts`
- File Bytes: 8401
- Generated At: 2026-12-07T05:04:52.082Z

## Authored
### Purpose
Unit cases of the rule that a left-out path is never named: the paths a reference might mean (`~/`, `$PSScriptRoot`, `..`, backslashes, the readers' extensions, a folder's index; no path for an address, a drive or a path above the top), whether a reference might name a left-out path under each kind of leave-out line, and what the rule puts in place of such a dependency and of the notices that named it.

### Notes
Written on 2026-12-03 with `leftOutPaths.ts`. It took over the TypeScript reader's own case of 2026-11-24 ("marks unresolved relative imports to left-out paths without mislabelling missing files or compiled-JS ignore rules"), with one expectation reversed on purpose: an import of a missing `./missing` where the list leaves out `*.js` is now withheld and counted, since `./missing.js` is a path it might mean, which is the accepted cost of failing safe. The decider is the scan's own (`leaveOut.ts`), held to git by its oracle; the whole promise is held by `tests/integration/live-docs/left-out-names.test.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`coreTypes.DependencyEntry`](./coreTypes.ts.mdmd.md#symbol-dependencyentry) (type-only)
- [`coreTypes.SourceAnalysisResult`](./coreTypes.ts.mdmd.md#symbol-sourceanalysisresult) (type-only)
- [`leftOutPaths.LEFT_OUT_LABEL`](./leftOutPaths.ts.mdmd.md#symbol-left_out_label)
- [`leftOutPaths.LEFT_OUT_NOTICE`](./leftOutPaths.ts.mdmd.md#symbol-left_out_notice)
- [`leftOutPaths.candidatePaths`](./leftOutPaths.ts.mdmd.md#symbol-candidatepaths)
- [`leftOutPaths.mightNameLeftOut`](./leftOutPaths.ts.mdmd.md#symbol-mightnameleftout)
- [`leftOutPaths.withholdLeftOutPaths`](./leftOutPaths.ts.mdmd.md#symbol-withholdleftoutpaths)
- [`leaveOut`](../tooling/leaveOut.ts.mdmd.md#symbol-leaveout-function)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
