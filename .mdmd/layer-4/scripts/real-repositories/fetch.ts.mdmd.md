# `scripts/real-repositories/fetch.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/fetch.ts`
- Generated At: 2026-11-27T15:58:58.038Z

## Authored
### Purpose
Fetches one corpus of the standing run: an anonymous, shallow fetch of exactly its pinned commit into a cache folder outside this checkout, kept when it is already there unchanged, and removed and fetched again otherwise. It also says, after a scan, which paths of the checkout differ from its commit, which is how the run shows that a scan wrote nothing into the corpus. Built on 2026-11-27 ([the first table](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md)).

### Notes
- Anonymous by construction, not by the machine's good luck: git runs with an empty global configuration (`GIT_CONFIG_GLOBAL`), no system configuration, no terminal to prompt on, no askpass, and an environment cut to what a fetch needs (`gitEnvironment`, a function of this process's environment and the cache alone). So no credential helper, extra header, user name or rewritten address of this machine's reaches a request, and the only identity sent is git's own user agent.
- Git's home is a folder of the cache, `git-home`, emptied before every command and given as `HOME`, `USERPROFILE` and `XDG_CONFIG_HOME`. At first the machine's `HOME` and `USERPROFILE` were kept, and the root's review of 2026-11-27 found that curl, which git's HTTP transport uses, reads a `.netrc` there and sends its credentials to a host that asks; traced with a decoy home, it did. The home is given rather than dropped, since without one curl looks in the account's own home. `fetch.test.ts` holds it.
- Git is given the C locale (`LC_ALL=C`) and none of the machine's locale variables, since git names the machine's language in every request's `Accept-Language`, from `LANGUAGE` as written or else from the locale of its messages; under C it sends none. `LC_ALL` overrides `LC_MESSAGES` and `LANG` but not `LANGUAGE`, so `LANGUAGE` is never passed (measured, and decided by the root, on 2026-11-27: [the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md#what-was-run-on-what)). Git's messages are English on every machine as a result.
- The checkout is the same bytes on every platform: no line endings converted (`core.autocrlf=false`, `core.eol=lf`), unless the repository's own attributes ask; symbolic links written as plain files (`core.symlinks=false`), so that a link in a corpus cannot point the scan outside it; no hooks (`--template=`). `core.longpaths=true` is for Windows, where it is not yet run.
- Nothing of a corpus is built or run, by the owner's rule: "a build can _do things_".

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `FetchOutcome` {#symbol-fetchoutcome}
- Type: type
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L19)

##### `FetchOutcome` — Summary
What became of a fetch: the folder holding the checkout, or why there is none.

#### `fetchCorpus` {#symbol-fetchcorpus}
- Type: function
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L44)

##### `fetchCorpus` — Summary
Makes sure `<cache>/<name>` holds the corpus's commit exactly as fetched: kept as it is when it already does, with
nothing changed or added, and otherwise removed and fetched again.

#### `pathsChanged` {#symbol-pathschanged}
- Type: function
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L76)

##### `pathsChanged` — Summary
The paths of a checkout that differ from its commit, the untracked among them and, unless asked otherwise, the
ignored: empty when a scan wrote nothing into it. `undefined` when git cannot say.

#### `headOf` {#symbol-headof}
- Type: function
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L83)

##### `headOf` — Summary
The commit a checkout is at, or `undefined` when git cannot say.

#### `gitVersion` {#symbol-gitversion}
- Type: function
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L89)

##### `gitVersion` — Summary
The version git gives of itself, or `undefined` when git cannot be run.

#### `gitEnvironment` {#symbol-gitenvironment}
- Type: function
- Source: [source](../../../../scripts/real-repositories/fetch.ts#L118)
- Returns: `NodeJS.ProcessEnv`
- Parameters: `machine`: `NodeJS.ProcessEnv`

##### `gitEnvironment` — Summary
The environment every git command of the fetch runs with, from this process's and the cache folder alone: the
kept variables of {@link KEPT_ENVIRONMENT}, an empty global configuration, no system configuration, no prompt, no
askpass, and a home of its own that holds nothing (`<cache>/git-home`, as `HOME`, `USERPROFILE` and
`XDG_CONFIG_HOME`). The home is given rather than dropped: without one, curl would look for a `.netrc` in the
account's own home and send the credentials it holds for the host (the root's review of 2026-11-27).

And the C locale, `LC_ALL=C`, with none of the machine's locale variables. Git sends `Accept-Language` from
`LANGUAGE` as written, else from the locale of its messages, which `LC_ALL`, then `LC_MESSAGES`, then `LANG` set,
and sends none when that locale is C. `LC_ALL` overrides the other two; `LANGUAGE` it does not, so it is never
passed. Git's messages are then English too, so the table's reasons read the same on every machine.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawn`
- `node:fs/promises`
- `node:path` - `path`
- `node:process` - `process`
<!-- LIVE-DOC:END Dependencies -->
