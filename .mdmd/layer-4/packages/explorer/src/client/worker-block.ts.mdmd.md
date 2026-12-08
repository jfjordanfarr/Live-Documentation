# `packages/explorer/src/client/worker-block.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/worker-block.ts`
- File Bytes: 5627
- Generated At: 2026-12-08T20:42:24.705Z

## Authored
### Purpose
Verifies the SHA-256 integrity of the scanning page's non-executable worker script and WebAssembly grammar blocks before decompressing or executing them.

### Notes
The strict CSP vouches for the executable page script by hash, while `worker-src blob:` and `'wasm-unsafe-eval'` admit workers and WebAssembly by source alone. `scannerBuilder.ts` bakes the SHA-256 of every packed block (separated into `"worker"` and `"grammar:<key>"` namespaces) into `scanner-entry.ts`; any altered or missing block raises `BlockRefusedError` and aborts the scan in plain words (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-05/Probes/large-folder-banner/README.md`).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The blocks of code the scanning page carries and does not run itself, checked before they are run: the scan's worker
script, and the grammars the worker compiles.

The page's policy vouches for its one executable script by hash; a worker made from a `blob:` it allows by its
source alone, and a grammar's WebAssembly by `'wasm-unsafe-eval'`, whatever its bytes. So each such block is run only
when it is the block the page was built with: the page's own script carries every block's SHA-256, put there by the
build (`scannerBuilder.ts`), and hands them here at its start ({@link vouchForBlocks}); a block that does not match
its hash, or is missing, is refused in words ({@link BlockRefusedError}). What runs as the worker, and what it
compiles, is then exactly what the build made, as the page's own script is (2026-12-04, when the engine moved out of
the page's script into the worker's block, `scan-worker-entry.ts`).

Each block is gzipped and written in base64, as the grammars always were: text no HTML parser reads differently
from how it was written, where a script's own text could hold `<!--` and `<script`, which put the parser in a state in
which a block swallows the page's script after it (an independent review, 2026-12-04).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SCAN_WORKER_ELEMENT_ID` {#symbol-scan_worker_element_id}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L22)

##### `SCAN_WORKER_ELEMENT_ID` — Summary
The id of the block that carries the scan's worker script.

#### `WORKER_BLOCK` {#symbol-worker_block}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L25)

##### `WORKER_BLOCK` — Summary
The hash-table key for the worker's block; grammar blocks live in a separate `grammar:` namespace.

#### `GRAMMAR_BLOCK_PREFIX` {#symbol-grammar_block_prefix}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L28)

##### `GRAMMAR_BLOCK_PREFIX` — Summary
Namespace prefix for WebAssembly grammar blocks so grammar keys can never collide with {@link WORKER_BLOCK}.

#### `grammarBlockKey` {#symbol-grammarblockkey}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L31)

##### `grammarBlockKey` — Summary
Hash-table key for a tree-sitter WebAssembly grammar block (`"runtime"` or language grammar name).

#### `BLOCK_REFUSED` {#symbol-block_refused}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L36)

##### `BLOCK_REFUSED` — Summary
What a person is told when a block is not the one this page was built with.

#### `BlockRefusedError` {#symbol-blockrefusederror}
- Type: class
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L39)

##### `BlockRefusedError` — Summary
Distinct refusal error thrown when any worker or WebAssembly grammar block fails its built-in SHA-256 check.

#### `vouchForBlocks` {#symbol-vouchforblocks}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L49)

##### `vouchForBlocks` — Summary
The hashes of the page's blocks, as its build wrote them into its script: called once, at its start.

#### `sha256Base64` {#symbol-sha256base64}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L54)

##### `sha256Base64` — Summary
The base64 SHA-256 of a text's UTF-8 bytes, as the build writes it.

#### `checkedBlock` {#symbol-checkedblock}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L62)

##### `checkedBlock` — Summary
A block's text, when it is the block named `name` the page was built with; otherwise throws {@link BlockRefusedError}.

#### `unpackedBlock` {#symbol-unpackedblock}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L69)

##### `unpackedBlock` — Summary
The bytes a block holds: its base64 decoded and ungzipped.

#### `grammarBlockSelector` {#symbol-grammarblockselector}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L78)

##### `grammarBlockSelector` — Summary
Selector for a tree-sitter WebAssembly grammar block element, safe in both browser and test runtimes.

#### `verifyAllBlocks` {#symbol-verifyallblocks}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L90)

##### `verifyAllBlocks` — Summary
Verifies every vouched block in `doc` (the worker block and every vouched WebAssembly grammar block) before a scan
starts, without decompressing any grammar. Throws {@link BlockRefusedError} if any block is missing or modified.

#### `verifiedWorkerScript` {#symbol-verifiedworkerscript}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/worker-block.ts#L105)

##### `verifiedWorkerScript` — Summary
Verifies the worker block and every vouched grammar block carried in the page, then unpacks and returns the worker's
JavaScript source; refuses with {@link BlockRefusedError} if any block is missing or altered.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
