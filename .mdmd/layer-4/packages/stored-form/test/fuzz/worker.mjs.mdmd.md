# `packages/stored-form/test/fuzz/worker.mjs`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/stored-form/test/fuzz/worker.mjs`
- File Bytes: 2850
- Generated At: 2026-12-08T20:42:25.000Z

## Authored
### Purpose
The fuzzer's worker: reads each mutant of a range of seeds with the reader it is given (`readScan`, `resumeFrom` and, where facts came back, `textOf`), measures the most memory each read held over the worker at rest, and posts the outcome after each, so that the test can stop a reader that hangs. Where facts came back and the reader can write, it also writes them again and reads the result, and a different content name is a finding: one set of facts, one name (the independent review's oracle of 2026-11-22).

### Notes
A worker, so that a hang or a reader taking the machine's memory is stopped without stopping the test process; it loads the TypeScript source unchanged, by Node's own type stripping.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The fuzzer's worker: reads every mutant of a range of seeds with the reader it is given, and says after each what
the reader returned and the most memory the read held. A worker, so that the test can stop a reader that hangs and
bound one that would take the machine's memory. It loads the reader's source as it stands (Node strips the types).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:v8` - `setFlagsFromString`
- `node:vm` - `runInNewContext`
- `node:worker_threads` - `parentPort`, `workerData`
- [`mutants.mutant`](./mutants.mjs.mdmd.md#symbol-mutant)
<!-- LIVE-DOC:END Dependencies -->
