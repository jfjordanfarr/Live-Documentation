# `scripts/real-repositories/table.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/real-repositories/table.test.ts`
- Generated At: 2026-11-27T15:15:40.437Z

## Authored
### Purpose
Holds the standing run's cut of a message and its table (`table.ts`): a message keeps only its first line and is marked when cut, a crash's later lines never reach the table, an awkward path does not split a table's line, and the Markdown is the same when rendered from the JSON beside it.

### Notes
- The crash case carries a second line that looks like source text, and the case checks it is absent from the whole table, not only from its row.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`table.CorpusResult`](./table.ts.mdmd.md#symbol-corpusresult) (type-only)
- [`table.MESSAGE_LIMIT`](./table.ts.mdmd.md#symbol-message_limit)
- [`table.RunReport`](./table.ts.mdmd.md#symbol-runreport) (type-only)
- [`table.cutMessage`](./table.ts.mdmd.md#symbol-cutmessage)
- [`table.renderTable`](./table.ts.mdmd.md#symbol-rendertable)
<!-- LIVE-DOC:END Dependencies -->
