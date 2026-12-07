# `packages/explorer/src/client/views/forceGraphDocuments.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/forceGraphDocuments.test.ts`
- File Bytes: 2821
- Generated At: 2026-12-07T05:04:53.449Z

## Authored
### Purpose
Holds the rule of the documents drawn at zero hops (`documentsBesideAsked`): the documents one step from what stands at hop 0, in id order, and none one step from a lone file; the counts of what is left out lose each document drawn, and a count that reaches nothing goes; a file, a document that already stands, or anything beside a bubble's cells is never brought.

### Notes
- Written 2026-11-27 with the rule ([Turn 10 of the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-10)). The browser case `tests/e2e/force-graph-documents.spec.ts` holds what the page draws of it against the bundle.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`forceGraphDocuments.documentsBesideAsked`](./forceGraphDocuments.ts.mdmd.md#symbol-documentsbesideasked)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
