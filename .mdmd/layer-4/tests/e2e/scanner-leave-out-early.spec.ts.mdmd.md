# `tests/e2e/scanner-leave-out-early.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-leave-out-early.spec.ts`
- File Bytes: 7536
- Generated At: 2026-12-07T05:04:57.525Z

## Authored
### Purpose
Holds that the leave-out screen can be used before its walk of the folder ends. On a made folder shaped like the owner's, with every folder's listing slowed, the case:

- takes the first suggestion ("What these folders hold") as soon as it proposes a line, while the walk goes;
- counts every folder listing asked of the folder's handles, and checks that taking the suggestion early needs fewer than half the listings of the walk left alone;
- checks the screen's final counts against the same list entered before the drop: what will be read is the same. What was left out is the same, except for folders the walk had listed whole before the suggestion left them out. Those it counts, where the walk with the list entered first did not look inside them (the model's equivalence allows that one difference on the screen);
- scans both and checks that the two saved scans are the same bytes, their record of what was left out included: what is saved does not depend on what the person did on the way (root's ruling, 2026-12-03).

### Notes
Written on 2026-12-03 for the road builder's seventh milestone. Before it, the screen stood under "Listing Files..." with empty columns until the whole folder was listed: 110.6 s on the weak profile at the owner's scale, though 96 % of those folders need never be entered once `packages`, `bin` and `obj` are left out. Listings are counted rather than timed, beside other builders' load. `data-timings` gives only the last walk's listings, and an edit starts a walk anew, so the case counts the handles' listings itself. The model's own equivalence, that edits at any moment end as the whole walk with the final list, is held in `packages/engine/src/tooling/leaveOutModel.test.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `textOf`
- `@playwright/test` - `Page`, `expect`, `test`
- `node:fs` - `fs`
- [`scanner-drop.SCANNER_HTML`](./scanner-drop.ts.mdmd.md#symbol-scanner_html)
- [`scanner-drop.dropFolder`](./scanner-drop.ts.mdmd.md#symbol-dropfolder)
- [`scanner-drop.openSlowed`](./scanner-drop.ts.mdmd.md#symbol-openslowed)
- [`scanner-sample.makeScaleShapedSample`](./scanner-sample.ts.mdmd.md#symbol-makescaleshapedsample)
<!-- LIVE-DOC:END Dependencies -->
