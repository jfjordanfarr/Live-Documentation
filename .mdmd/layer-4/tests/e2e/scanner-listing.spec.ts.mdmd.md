# `tests/e2e/scanner-listing.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-listing.spec.ts`
- File Bytes: 11431
- Generated At: 2026-12-07T05:04:57.538Z

## Authored
### Purpose
Holds how the scanning page lists a folder dropped on it from disk, by the browser's own drag. That is the road Pick Folder also takes, walking a real directory handle lazily. Four things are held:
- No folder is listed twice between the drop and the first picture.
- The listing's line counts files, in the owner's words "Listing Files... (n)".
- The leave-out screen says apart what a reader will read, what it will not, and what has nothing in it to read.
- The browser grows by little for each file of a folder listed.

### Notes
Written on 2026-12-03, before its mends, from the page's walk at the owner's scale (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`). That walk found the whole folder listed again by the scan, the line counting folders, images and unread kinds counted as "will be read", and about 2 GB held at the leave-out screen. Its made folder comes from `scanner-sample.ts` (`makeScaleShapedSample`), except for the weight case's own tree of 20,000 empty files.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `CDPSession`, `Page`, `expect`, `test`
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- `node:url` - `pathToFileURL`
- [`scanner-sample.makeScaleShapedSample`](./scanner-sample.ts.mdmd.md#symbol-makescaleshapedsample)
<!-- LIVE-DOC:END Dependencies -->
