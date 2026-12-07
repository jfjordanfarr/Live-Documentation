# `scripts/workspace-sources.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/workspace-sources.test.ts`
- File Bytes: 4069
- Generated At: 2026-12-07T05:04:56.529Z

## Authored
### Purpose
Holds every import of a workspace package, wherever the repository's code makes one, to a mapping in [the base TypeScript configuration](../tsconfig.base.json.mdmd.md) onto that package's own source, so that a fresh checkout runs every command after `npm ci` with nothing built first. A package left out is found through its manifest, whose `dist/` only a build makes, and a working copy built once never shows it.

### Notes
- Written on 2026-12-04 ([Turn 1 of the December 4 session](../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)), after the stored form had gone without a mapping from 2026-11-22 and every push to `main` from 2026-11-29 had failed CI and the Pages build on it while the gate passed here ([the probe](../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/public-ci-red/README.md)). Run against the commit before the mend, it fails and names `@live-documentation/stored-form`.
- It reads the imports as text (`from`, `import(` and `require(` followed by a package's name), outside the session records, whose probes are not commands. It is the cheap form of the check: a whole fresh checkout running the gate takes as long as the gate, and is what the probe did once by hand. A second case keeps it from passing on a scan that found nothing.
- It stands in `scripts/` because the unit project runs `scripts/**/*.test.ts`, as [the devcontainer's test](./devcontainer.test.ts.mdmd.md) does.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `execFileSync`
- `node:fs` - `readFileSync`
- `node:path` - `path`
- `typescript` - `ts`
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
