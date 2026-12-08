# `scripts/layout-lab/dev-day.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/layout-lab/dev-day.ts`
- File Bytes: 1601
- Generated At: 2026-12-08T20:42:25.193Z

## Authored
### Purpose
Finds where a maintainer command writes dated evidence: the open dev day's directory in the agent session history.

### Notes
- The function was the layout lab's own, written when the archive moved on 2026-11-18 ([where things are](../../../../AI-Agent-Workspace/AgentSessionHistory/README.md#where-things-are)). It was moved here on 2026-11-30 so that the motion sheet finds the day the same way, not by a second implementation ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)).
- The open dev day is the newest day directory that holds a session's record. A dev day can run past midnight, so the clock does not choose the folder; the record names it. When no day holds a record, today's date (UTC) is used.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Where a maintainer command writes dated evidence: the open dev day's directory in the agent session
history. Written for the layout lab, and shared since 2026-11-30 with the motion sheet, so that the two find the day
one way.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `openDevDay` {#symbol-opendevday}
- Type: const
- Source: [source](../../../../scripts/layout-lab/dev-day.ts#L16)

##### `openDevDay` — Summary
The open dev day's directory in the agent session history: the newest day directory that holds a session's record,
or today's (UTC) when none does. A dev day runs past midnight, so the clock does not choose it; the record names it.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:fs` - `readdirSync`
- `node:path` - `path`
<!-- LIVE-DOC:END Dependencies -->
