# `scripts/real-repositories/fetch.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/real-repositories/fetch.test.ts`
- File Bytes: 11374
- Generated At: 2026-12-07T05:04:56.359Z

## Authored
### Purpose
Holds that the standing run's fetch (`fetch.ts`) carries nothing of the machine it runs on: git is given a home of its own in the cache, the C locale, and none of the machine's homes, locale variables, configuration or askpass (`gitEnvironment`), and a fetch from a host that asks for credentials sends none of a decoy home's `.netrc`, none of its `.gitconfig`'s headers, and no `Accept-Language` though this process is set to a language of its own.

### Notes
- Written for the root's review of 2026-11-27, which found that the fetcher kept the machine's `HOME`, where curl reads a `.netrc`. The second case failed against that fetcher, the decoy's invented login arriving at the host; it passes since the mend. The locale's cases were added the same day, at the root's word that a request should not say what language the machine is set to; against the fetcher before that mend the host received `en-US, *;q=0.9` ([the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md#what-was-run-on-what)).
- No network: the host is a server of the test's own on 127.0.0.1 that answers every request by asking for credentials, so a credential the home held would be sent. The fetch fails, as it must; what the case reads is what the host was sent.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawnSync`
- `node:fs`
- `node:http` - `http`
- `node:net` - `AddressInfo` (type-only)
- `node:os` - `os`
- `node:path` - `path`
- [`fetch.fetchCorpus`](./fetch.ts.mdmd.md#symbol-fetchcorpus)
- [`fetch.gitEnvironment`](./fetch.ts.mdmd.md#symbol-gitenvironment)
- [`fetch.gitVersion`](./fetch.ts.mdmd.md#symbol-gitversion)
- [`fetch.headOf`](./fetch.ts.mdmd.md#symbol-headof)
- [`fetch.pathsChanged`](./fetch.ts.mdmd.md#symbol-pathschanged)
- [`fetch.withFetchLock`](./fetch.ts.mdmd.md#symbol-withfetchlock)
<!-- LIVE-DOC:END Dependencies -->
