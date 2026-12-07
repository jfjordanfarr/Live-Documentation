# `packages/explorer/src/client/worker-block.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/worker-block.test.ts`
- File Bytes: 6759
- Generated At: 2026-12-07T05:04:55.165Z

## Authored
### Purpose
Unit tests for `worker-block.ts`, `createPageGrammars`, and `answerFrom` block integrity verification.

### Notes
Verifies SHA-256 hashing against Node's `crypto`, gzipped base64 unpacking, separate worker vs grammar namespaces, refusal with `BlockRefusedError` on tampered/missing/empty/prototype-named blocks, rejected promise eviction in `createPageGrammars`, and `BlockRefusedError` propagation through `answerFrom` (2026-12-04/2026-12-05).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:crypto` - `createHash`
- `node:zlib` - `gzipSync`
- [`workspaceFiles.FileHost`](../../../engine/src/tooling/workspaceFiles.ts.mdmd.md#symbol-filehost) (type-only)
- [`scan-worker.answerFrom`](./scan-worker.ts.mdmd.md#symbol-answerfrom)
- [`scanner-ui.createPageGrammars`](./scanner-ui.ts.mdmd.md#symbol-createpagegrammars)
- [`worker-block.BLOCK_REFUSED`](./worker-block.ts.mdmd.md#symbol-block_refused)
- [`worker-block.BlockRefusedError`](./worker-block.ts.mdmd.md#symbol-blockrefusederror)
- [`worker-block.SCAN_WORKER_ELEMENT_ID`](./worker-block.ts.mdmd.md#symbol-scan_worker_element_id)
- [`worker-block.WORKER_BLOCK`](./worker-block.ts.mdmd.md#symbol-worker_block)
- [`worker-block.checkedBlock`](./worker-block.ts.mdmd.md#symbol-checkedblock)
- [`worker-block.grammarBlockKey`](./worker-block.ts.mdmd.md#symbol-grammarblockkey)
- [`worker-block.sha256Base64`](./worker-block.ts.mdmd.md#symbol-sha256base64)
- [`worker-block.unpackedBlock`](./worker-block.ts.mdmd.md#symbol-unpackedblock)
- [`worker-block.verifiedWorkerScript`](./worker-block.ts.mdmd.md#symbol-verifiedworkerscript)
- [`worker-block.verifyAllBlocks`](./worker-block.ts.mdmd.md#symbol-verifyallblocks)
- [`worker-block.vouchForBlocks`](./worker-block.ts.mdmd.md#symbol-vouchforblocks)
- `vitest` - `afterEach`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
