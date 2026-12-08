# `tests/integration/live-docs/kept-name-kinds.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/kept-name-kinds.test.ts`
- File Bytes: 778
- Generated At: 2026-12-08T20:42:27.510Z

## Authored
### Purpose
Holds the two lists of words a kept name's dependency line may give for the kind of opening it names equal: the engine's (`KEPT_NAME_KINDS` in `openings.ts`), read when the graph is derived from the Live Docs, and the stored form's, read when its graph is derived from its own encoding. The stored form does not depend on the engine, so the list is written twice and this test is what keeps them one. Written on 2026-12-04, when a kept name first said its kind so that a join of several scans matches like to like ([the day's record, turn 1](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)).

### Notes
Why the kinds exist, and what they cost and decide, is in [the service-proxies probe, its third milestone](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md) and in [Openings](../../../../layer-3/openings.mdmd.md). A word added to one list and not the other fails here before a kept name reads differently in the page and on the command line.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The words a kept name's line gives for the kind of opening it names are one list, though two packages read them: the
engine's graph from the Live Docs and the stored form's graph from its own encoding, which does not depend on the
engine. Since 2026-12-04 (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/service-proxies/README.md`).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@live-documentation/stored-form` - `KEPT_NAME_KINDS`
- [`openings.KEPT_NAME_KINDS`](../../../packages/engine/src/live-docs/openings.ts.mdmd.md#symbol-kept_name_kinds)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
