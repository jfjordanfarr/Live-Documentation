# `scripts/live-docs/inspect.communities.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/live-docs/inspect.communities.test.ts`
- File Bytes: 3231
- Generated At: 2026-12-08T20:42:25.365Z

## Authored
### Purpose
CLI parity tests verifying that `live-docs:inspect --communities` exposes the exact deterministic Leiden community partition, modularity score, internal-centrality hub handles, and cross-community reference bundles used by the 3D Explorer.

### Notes
- Added on `2026-12-06` ([Turn 8](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-06/2026-12-06.1.record.md#turn-8)) to uphold CLI/Explorer parity ("One source of facts, one engine").

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
CLI parity tests for `live-docs:inspect --communities`: verifies text and JSON output against the shared
deterministic Leiden engine (`@live-documentation/engine/live-docs/communities`), enforces zero 1-cell embryos and
coarsened recursive sub-communities, and rejects conflicting CLI flag combinations.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawnSync`
- `node:path`
- [`communities.DEFAULT_MIN_MODULARITY`](../../packages/engine/src/live-docs/communities.ts.mdmd.md#symbol-default_min_modularity)
- [`communities.GraphCommunitiesResult`](../../packages/engine/src/live-docs/communities.ts.mdmd.md#symbol-graphcommunitiesresult) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
