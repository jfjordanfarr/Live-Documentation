# `packages/stored-form/test/storedForm.review2.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/stored-form/test/storedForm.review2.test.ts`
- File Bytes: 33841
- Generated At: 2026-12-08T20:42:25.032Z

## Authored
### Purpose
The stored form's second adversarial review, of 2026-12-03, as cases: each attacks one guarantee the specification states. A case written `it.fails` breaks its guarantee today and is turned into a plain `it` in the commit that mends it; a plain `it` is an attack that did not break anything. The review and the measurements behind each case are in its record, `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/stored-form-third-reading/README.md`.

### Notes
Some cases are heavy by design: the text past V8's longest string builds about 550 MB, and the crash case runs a reader in a worker held to 256 MiB. The first review's cases are in `storedForm.review.test.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The stored form's second adversarial review, of 2026-12-03: each case is one attack on a guarantee the specification
(.mdmd/layer-3/stored-form.mdmd.md) states, built as the file, the text or the call that makes it. Every finding is
resolved in layout version 2 (direct canonical target paths, streaming text export, WHATWG-safe links, doc-path
collision refusal, and per-add MAX_SECTION rollback) and every case holds as a plain `it`. The review's record, with
the probes that measured each finding at larger sizes, is
AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/stored-form-third-reading/README.md.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:crypto` - `createHash`
- `node:v8` - `setFlagsFromString`
- `node:vm` - `runInNewContext`
- `node:worker_threads`
- `node:zlib` - `deflateRawSync`, `inflateRawSync`
- [`storedForm.MAX_SECTION`](../src/storedForm.ts.mdmd.md#symbol-max_section)
- [`storedForm.SIGNATURE`](../src/storedForm.ts.mdmd.md#symbol-signature)
- [`storedForm.Scan`](../src/storedForm.ts.mdmd.md#symbol-scan) (type-only)
- [`storedForm.ScanHead`](../src/storedForm.ts.mdmd.md#symbol-scanhead) (type-only)
- [`storedForm.StoredFile`](../src/storedForm.ts.mdmd.md#symbol-storedfile) (type-only)
- [`storedForm.StoredSymbol`](../src/storedForm.ts.mdmd.md#symbol-storedsymbol) (type-only)
- [`storedForm.bytesOfText`](../src/storedForm.ts.mdmd.md#symbol-bytesoftext)
- [`storedForm.comparePaths`](../src/storedForm.ts.mdmd.md#symbol-comparepaths)
- [`storedForm.createWriter`](../src/storedForm.ts.mdmd.md#symbol-createwriter)
- [`storedForm.docLinkOf`](../src/storedForm.ts.mdmd.md#symbol-doclinkof)
- [`storedForm.docPathOf`](../src/storedForm.ts.mdmd.md#symbol-docpathof)
- [`storedForm.graphOf`](../src/storedForm.ts.mdmd.md#symbol-graphof)
- [`storedForm.inflationBound`](../src/storedForm.ts.mdmd.md#symbol-inflationbound)
- [`storedForm.openScan`](../src/storedForm.ts.mdmd.md#symbol-openscan)
- [`storedForm.readScan`](../src/storedForm.ts.mdmd.md#symbol-readscan)
- [`storedForm.scanOfText`](../src/storedForm.ts.mdmd.md#symbol-scanoftext)
- [`storedForm.textOf`](../src/storedForm.ts.mdmd.md#symbol-textof)
- [`storedForm.textOfScan`](../src/storedForm.ts.mdmd.md#symbol-textofscan)
- [`storedForm.writeScan`](../src/storedForm.ts.mdmd.md#symbol-writescan)
- [`storedForm.writeTextLines`](../src/storedForm.ts.mdmd.md#symbol-writetextlines)
- [`testScans.everyFact`](./testScans.ts.mdmd.md#symbol-everyfact)
- [`testScans.random`](./testScans.ts.mdmd.md#symbol-random)
- [`testScans.seededScan`](./testScans.ts.mdmd.md#symbol-seededscan)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
