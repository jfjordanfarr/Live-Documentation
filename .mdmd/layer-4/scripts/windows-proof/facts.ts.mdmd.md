# `scripts/windows-proof/facts.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/windows-proof/facts.ts`
- Entry: command `proof:windows:facts` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 8392
- Generated At: 2026-12-07T05:04:56.501Z

## Authored
### Purpose
The command line's leg of the proof on Windows: every sample folder of this repository scanned by the generator into the stored form three ways (as checked out, CRLF, a long path with spaces), the three held to the same bytes, and the first's digest written for the comparison with another machine; the standing run's own scans of real repositories digested beside them. Written on 2026-12-04 for the Windows job ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- The samples are the page check's set (`tests/page-scan/fixtures.ts`), which reaches every reader.
- Run here on Linux before any Windows run, over all 55 samples: the CRLF copy and the long copy each gave the LF copy's stored form, byte for byte ([the builder's account](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/windows-proof/README.md)). So on Windows a difference would be Windows' own, not the line endings'.
- It scans in its own process through `generateLiveDocs`, as `generate --stored-form-only` does, with a fixed scanner name, so that the digest names only the facts; the standing run's scans go through the command line itself.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `textOf`
- `node:fs`
- `node:os` - `os`
- `node:path` - `path`
- [`generator.generateLiveDocs`](../../packages/generator/src/generator.ts.mdmd.md#symbol-generatelivedocs)
- [`cli.UsageError`](../live-docs/cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](../live-docs/cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](../live-docs/cli.ts.mdmd.md#symbol-runcommand)
- [`cli.typedPath`](../live-docs/cli.ts.mdmd.md#symbol-typedpath)
- [`copies.CopyKind`](./copies.ts.mdmd.md#symbol-copykind) (type-only)
- [`copies.SampleCopy`](./copies.ts.mdmd.md#symbol-samplecopy) (type-only)
- [`copies.copySample`](./copies.ts.mdmd.md#symbol-copysample)
- [`digests.say`](./digests.ts.mdmd.md#symbol-say)
- [`digests.sha256`](./digests.ts.mdmd.md#symbol-sha256)
- [`digests.writeDigests`](./digests.ts.mdmd.md#symbol-writedigests)
- [`FIXTURES`](../../tests/page-scan/fixtures.ts.mdmd.md#symbol-fixtures)
<!-- LIVE-DOC:END Dependencies -->
