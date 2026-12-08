# `scripts/windows-proof/digests.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/windows-proof/digests.ts`
- File Bytes: 6028
- Generated At: 2026-12-08T20:42:25.881Z

## Authored
### Purpose
What each leg of the proof on Windows writes (the SHA-256 of each folder's stored form, under a label saying who scanned it where), how the legs are held to one another, and how a verdict is said so that it can be read without an account. Written on 2026-12-04 for the Windows job ([Turn 1 of the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
- A digest is held only to digests of its own kind: the command line and the page each promise the same bytes for the same folder on any machine, but write different heads (the page records what its list left out and names itself), so a page's digest never equals Node's.
- `say` writes a GitHub annotation in a GitHub run and a plain line elsewhere, escaped as GitHub's toolkit escapes a workflow command. Measured when it was written: a public run's annotations answered an anonymous request, and its log answered 403. GitHub keeps ten annotations of each level from one step.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What each leg of the proof on Windows writes, and how the legs are held to one another: for each folder scanned,
the SHA-256 of the stored form it gave, under a label that says who scanned it where ("node on win32", "page in
msedge on win32"). Node's command line and the scanning page each promise the same bytes for the same folder on any
machine; they write different heads (the page records what its list left out and names itself), so a digest is
held only to digests of its own kind.

And how a result is said so that it can be read where the run's log cannot: GitHub serves a public run's
annotations to anyone (`GET /repos/<owner>/<repo>/check-runs/<id>/annotations`), where its log and its artifacts
ask for an account (measured 2026-12-04: the log answered 403). So every verdict is one annotation line as well as
a line of the log.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `DigestKind` {#symbol-digestkind}
- Type: type
- Source: [source](../../../../scripts/windows-proof/digests.ts#L20)

##### `DigestKind` — Summary
Who wrote a digest: the command line under Node, or the scanning page in a browser.

#### `DigestFile` {#symbol-digestfile}
- Type: interface
- Source: [source](../../../../scripts/windows-proof/digests.ts#L23)

##### `DigestFile` — Summary
One leg's digests, as written to a file.

#### `sha256` {#symbol-sha256}
- Type: function
- Source: [source](../../../../scripts/windows-proof/digests.ts#L33)

##### `sha256` — Summary
The SHA-256 of the bytes, in hex.

#### `Disagreement` {#symbol-disagreement}
- Type: interface
- Source: [source](../../../../scripts/windows-proof/digests.ts#L38)

##### `Disagreement` — Summary
A folder whose digests of one kind are not all the same, with each label's.

#### `Comparison` {#symbol-comparison}
- Type: interface
- Source: [source](../../../../scripts/windows-proof/digests.ts#L45)

##### `Comparison` — Summary
Every folder of every kind, sorted into those the legs agree on, those they do not, and those one leg alone scanned.

#### `compareDigests` {#symbol-comparedigests}
- Type: function
- Source: [source](../../../../scripts/windows-proof/digests.ts#L54)
- Returns: [`Comparison`](#symbol-comparison)

##### `compareDigests` — Summary
Holds every leg's digest of a folder to every other leg's of the same kind.

#### `readDigestFiles` {#symbol-readdigestfiles}
- Type: function
- Source: [source](../../../../scripts/windows-proof/digests.ts#L76)
- Returns: [`DigestFile`](#symbol-digestfile)[]

##### `readDigestFiles` — Summary
Every digest file in the folders and files given, a folder searched to any depth for `*.digests.json`.

#### `writeDigests` {#symbol-writedigests}
- Type: function
- Source: [source](../../../../scripts/windows-proof/digests.ts#L97)

##### `writeDigests` — Summary
Writes a leg's digests, merging into what the same file already holds (the page's cases each add their folder).

#### `say` {#symbol-say}
- Type: function
- Source: [source](../../../../scripts/windows-proof/digests.ts#L117)
- Parameters: `level`: `Level`; `environment`: `NodeJS.ProcessEnv`

##### `say` — Summary
Says a verdict: in a GitHub run, as an annotation that anyone can read through the API; elsewhere, as a plain line.
GitHub keeps at most ten annotations of each level from one step, so a step says its verdicts in few lines.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:crypto` - `createHash`
- `node:fs`
- `node:path` - `path`
<!-- LIVE-DOC:END Dependencies -->
