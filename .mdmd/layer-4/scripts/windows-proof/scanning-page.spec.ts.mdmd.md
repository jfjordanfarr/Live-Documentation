# `scripts/windows-proof/scanning-page.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/windows-proof/scanning-page.spec.ts`
- File Bytes: 30181
- Generated At: 2026-12-07T05:04:56.521Z

## Authored
### Purpose
The scanning page the owner will open, opened from disk, scanning five sample folders handed over as a Windows machine would hand them (chosen through Choose Folder and dropped by the browser's own drag; as checked out, with CRLF, under a long path with spaces), each road's copies held to one stored form and the two roads to the same facts, with a picture of the first map kept. Written on 2026-12-04 for the Windows job ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- The drop is the browser's own (`Input.dispatchDragEvent` naming the folder), which hands the page a real directory handle on the disk, the road Pick Folder also takes, as `tests/e2e/scanner-listing.spec.ts` drops one.
- Its first run, on Linux, found the two roads recording what was left out differently for a folder holding the page's own output folder; the facts of the files were the same. `ROAD_LEDGER` listed it as the page's to mend and failed when it no longer occurred ([the builder's account](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/windows-proof/README.md)). The page's owner mended it the same day, a scan recording a folder left out whole as not looked inside on every road, and removed the entry with the mend; the ledger is empty.
- The folders are the languages of the owner's work (C# with Web Forms, PowerShell, SQL Server) and one TypeScript program with pictures and sounds beside its code.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `textOf`
- `@playwright/test` - `Browser`, `Page`, `TestInfo`, `expect`, `test`
- `node:fs` - `fs`
- `node:path` - `path`
- `node:url` - `pathToFileURL`
- [`copies.CopyKind`](./copies.ts.mdmd.md#symbol-copykind) (type-only)
- [`copies.SampleCopy`](./copies.ts.mdmd.md#symbol-samplecopy) (type-only)
- [`copies.copySample`](./copies.ts.mdmd.md#symbol-copysample)
- [`digests.say`](./digests.ts.mdmd.md#symbol-say)
- [`digests.sha256`](./digests.ts.mdmd.md#symbol-sha256)
- [`digests.writeDigests`](./digests.ts.mdmd.md#symbol-writedigests)
<!-- LIVE-DOC:END Dependencies -->
