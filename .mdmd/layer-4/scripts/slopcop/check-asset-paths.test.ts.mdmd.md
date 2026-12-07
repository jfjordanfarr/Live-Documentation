# `scripts/slopcop/check-asset-paths.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/slopcop/check-asset-paths.test.ts`
- File Bytes: 2693
- Generated At: 2026-12-07T05:04:56.428Z

## Authored
### Purpose
Locks in the SlopCop asset CLI’s fail/repair workflow with a Vitest harness that replays the curated fixture workspace ([asset audit rollout](../../../../AI-Agent-Workspace/AgentSessionHistory/2025/10/2025-10-25/2025-10-25.md#L4488-L4554)).

### Notes
- Verifies the CLI emits exit code 3 and names removed files when images/videos disappear, matching the regression we committed to catch ([commit briefing](../../../../AI-Agent-Workspace/AgentSessionHistory/2025/10/2025-10-25/2025-10-25.md#L4556-L4568)).
- Restores the fixture to ensure downstream runs stay green, keeping the asset audit opt-in until maintainers flip it on globally ([asset fixture summary](../../../../AI-Agent-Workspace/AgentSessionHistory/2025/10/2025-10-25/2025-10-25.md#L4488-L4554)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `spawnSync`
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- `node:process` - `process`
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
