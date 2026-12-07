# `scripts/windows-proof/windows-proof.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/windows-proof/windows-proof.test.ts`
- File Bytes: 7591
- Generated At: 2026-12-07T05:04:56.526Z

## Authored
### Purpose
Holds the proof on Windows' own helpers: the CRLF conversion to git's rule, the three copies, the comparison of digests by kind, and the escaping of an annotation. Written on 2026-12-04 with them ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- What the proof proves is not here: that is the Windows job's run. These cases hold only that the copies are what they claim to be, so that a same-bytes verdict on Windows rests on a real CRLF copy and a real long path.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:os` - `os`
- `node:path` - `path`
- [`compare.incompleteExpectedLegs`](./compare.ts.mdmd.md#symbol-incompleteexpectedlegs)
- [`copies.LONG_PATH_LENGTH`](./copies.ts.mdmd.md#symbol-long_path_length)
- [`copies.copySample`](./copies.ts.mdmd.md#symbol-copysample)
- [`copies.withCrlf`](./copies.ts.mdmd.md#symbol-withcrlf)
- [`digests.DigestFile`](./digests.ts.mdmd.md#symbol-digestfile) (type-only)
- [`digests.compareDigests`](./digests.ts.mdmd.md#symbol-comparedigests)
- [`digests.say`](./digests.ts.mdmd.md#symbol-say)
- `vitest` - `afterEach`, `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
