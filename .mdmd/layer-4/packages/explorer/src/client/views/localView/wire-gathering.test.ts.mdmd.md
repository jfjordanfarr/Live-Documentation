# `packages/explorer/src/client/views/localView/wire-gathering.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/wire-gathering.test.ts`
- File Bytes: 6401
- Generated At: 2026-12-07T05:04:54.880Z

## Authored
### Purpose

Vitest cases for the overview band's gathering: pairs once each way with their members and counts, a file's wires to itself left out, the back flag, a pinned symbol's own wires including a self-reference only with both ends pinned, the width's bounds and growth, and the accessible description.

### Notes

Written with the module in the far bands' second milestone (2026-11-06, [Turn 3](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/2026-11-06.1.record.md#turn-3)). The wires are a miniature of the still picture's: three references from one spec to the subject, two of them from named symbols and one from the file, a reference each way between the subject and the spec, and a self-reference.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.LocalEdge`](./types.ts.mdmd.md#symbol-localedge) (type-only)
- [`wire-gathering.GATHERED_WIDTH`](./wire-gathering.ts.mdmd.md#symbol-gathered_width)
- [`wire-gathering.NODE_HUB`](./wire-gathering.ts.mdmd.md#symbol-node_hub)
- [`wire-gathering.gatherWires`](./wire-gathering.ts.mdmd.md#symbol-gatherwires)
- [`wire-gathering.gatheredCount`](./wire-gathering.ts.mdmd.md#symbol-gatheredcount)
- [`wire-gathering.gatheredDescription`](./wire-gathering.ts.mdmd.md#symbol-gathereddescription)
- [`wire-gathering.gatheredWidth`](./wire-gathering.ts.mdmd.md#symbol-gatheredwidth)
- [`wire-gathering.hubLine`](./wire-gathering.ts.mdmd.md#symbol-hubline)
- [`wire-gathering.ownWires`](./wire-gathering.ts.mdmd.md#symbol-ownwires)
- [`wire-gathering.wireDescription`](./wire-gathering.ts.mdmd.md#symbol-wiredescription)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
