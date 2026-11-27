# `scripts/real-repositories/fetch.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/fetch.ts`
- Generated At: 2026-11-27T15:15:40.427Z

## Authored
### Purpose
Fetches one corpus of the standing run: an anonymous, shallow fetch of exactly its pinned commit into a cache folder outside this checkout, kept when it is already there unchanged, and removed and fetched again otherwise. It also says, after a scan, which paths of the checkout differ from its commit, which is how the run shows that a scan wrote nothing into the corpus. Built on 2026-11-27 ([the first table](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md)).

### Notes
- Anonymous by construction, not by the machine's good luck: git runs with an empty global configuration (`GIT_CONFIG_GLOBAL`), no system configuration, no terminal to prompt on, no askpass, and an environment cut to what a fetch needs. So no credential helper, extra header, user name or rewritten address of this machine's reaches a request, and the only identity sent is git's own user agent.
- The checkout is the same bytes on every platform: no line endings converted (`core.autocrlf=false`, `core.eol=lf`), unless the repository's own attributes ask; symbolic links written as plain files (`core.symlinks=false`), so that a link in a corpus cannot point the scan outside it; no hooks (`--template=`). `core.longpaths=true` is for Windows, where it is not yet run.
- Nothing of a corpus is built or run, by the owner's rule: "a build can _do things_".

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `FetchOutcome` {#symbol-fetchoutcome}
- Type: type
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L18)

##### `FetchOutcome` — Summary
What became of a fetch: the folder holding the checkout, or why there is none.

#### `fetchCorpus` {#symbol-fetchcorpus}
- Type: function
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L39)

##### `fetchCorpus` — Summary
Makes sure `<cache>/<name>` holds the corpus's commit exactly as fetched: kept as it is when it already does, with
nothing changed or added, and otherwise removed and fetched again.

#### `pathsChanged` {#symbol-pathschanged}
- Type: function
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L71)

##### `pathsChanged` — Summary
The paths of a checkout that differ from its commit, the untracked among them and, unless asked otherwise, the
ignored: empty when a scan wrote nothing into it. `undefined` when git cannot say.

#### `headOf` {#symbol-headof}
- Type: function
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L78)

##### `headOf` — Summary
The commit a checkout is at, or `undefined` when git cannot say.

#### `gitVersion` {#symbol-gitversion}
- Type: function
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L84)

##### `gitVersion` — Summary
The version git gives of itself, or `undefined` when git cannot be run.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawn`
- `node:fs/promises`
- `node:path` - `path`
- `node:process` - `process`
<!-- LIVE-DOC:END Dependencies -->
