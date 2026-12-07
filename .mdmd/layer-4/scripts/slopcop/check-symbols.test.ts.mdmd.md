# `scripts/slopcop/check-symbols.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/slopcop/check-symbols.test.ts`
- File Bytes: 2659
- Generated At: 2026-12-07T05:04:56.442Z

## Authored
### Purpose
Exercises the `slopcop:symbols` CLI end to end so healthy workspaces exit cleanly and drifted headings surface duplicate/missing-anchor issues ([fixture harness](../../../../AI-Agent-Workspace/AgentSessionHistory/2025/10/2025-10-25/2025-10-25.md#L5400-L5480)).

### Notes
- Copies the dedicated fixture, runs the CLI, corrupts headings/anchors, and expects exit code 3 with both issue kinds before restoring the workspace ([fail→repair validation](../../../../AI-Agent-Workspace/AgentSessionHistory/2025/10/2025-10-25/2025-10-25.md#L6048-L6073)).
- Keeps the audit opt-in by proving the CLI works independently of the root config toggle, supporting the staged rollout we discussed for symbol lint ([rollout plan](../../../../AI-Agent-Workspace/AgentSessionHistory/2025/10/2025-10-25/2025-10-25.md#L6068-L6069)).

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
