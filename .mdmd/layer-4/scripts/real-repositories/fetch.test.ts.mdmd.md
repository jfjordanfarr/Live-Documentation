# `scripts/real-repositories/fetch.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/real-repositories/fetch.test.ts`
- Generated At: 2026-11-27T15:54:19.543Z

## Authored
### Purpose
Holds that the standing run's fetch (`fetch.ts`) carries nothing of the machine it runs on: git is given a home of its own in the cache and none of the machine's homes, configuration or askpass (`gitEnvironment`), and a fetch from a host that asks for credentials sends none of a decoy home's `.netrc` and none of its `.gitconfig`'s headers.

### Notes
- Written for the root's review of 2026-11-27, which found that the fetcher kept the machine's `HOME`, where curl reads a `.netrc`. The second case failed against that fetcher, the decoy's invented login arriving at the host; it passes since the mend ([the record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/real-repositories/README.md#what-was-run-on-what)).
- No network: the host is a server of the test's own on 127.0.0.1 that answers every request by asking for credentials, so a credential the home held would be sent. The fetch fails, as it must; what the case reads is what the host was sent.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs`
- `node:http` - `http`
- `node:net` - `AddressInfo` (type-only)
- `node:os` - `os`
- `node:path` - `path`
- [`fetch.fetchCorpus`](./fetch.ts.mdmd.md#symbol-fetchcorpus)
- [`fetch.gitEnvironment`](./fetch.ts.mdmd.md#symbol-gitenvironment)
<!-- LIVE-DOC:END Dependencies -->
