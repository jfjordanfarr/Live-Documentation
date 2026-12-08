# `packages/engine/src/tooling/compareText.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/tooling/compareText.ts`
- File Bytes: 1361
- Generated At: 2026-12-08T20:42:22.403Z

## Authored
### Purpose
The one order the engine sorts names, labels and paths by, alphabetical without regard to case and then by code unit, so that the docs list their lines in the same order on every machine and every Node.

### Notes
- Written 2026-11-19 after [the independent review of the history's data](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/history-data-review/README.md) found that the engine sorted with `localeCompare`, whose order is the collation of the ICU data Node was built with and of the process's locale: the history's summaries keep the docs' order, and two runs of one generator could have differed. Every `localeCompare` of the engine became this function in one commit; this repository's mirror kept its order line for line.
- Case is folded with `toLowerCase`, which depends on the version of Unicode the runtime lowers by; the history's lens keys on that version (`generatorIdentity.ts`).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The one order the engine sorts names, labels and paths by: alphabetical
without regard to case, then, between two texts that differ only in case,
by UTF-16 code unit, as JavaScript's `<` compares strings.

Until 2026-11-19 the engine sorted with `localeCompare`, whose order is the
runtime's collation: it depends on the ICU data Node was built with and on
the locale of the process, so that the same source could list its docs'
lines in another order on another machine or another Node, and the
history's summaries, which keep that order, could differ between two runs
of one generator. This order depends on the text and on the version of
Unicode the runtime lowers letters by, which the history's lens keys on.
Case is folded first so that a doc still reads alphabetically, `paymentForm`
before `PaymentsEnabled`, as it did; where the old collation ordered
punctuation, digits and letters by other rules, the order is now that of
their code units.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `compareText` {#symbol-comparetext}
- Type: function
- Source: [source](../../../../../../packages/engine/src/tooling/compareText.ts#L23)

##### `compareText` — Summary
Negative when `a` sorts before `b`, positive when after, 0 only when they are the same text.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
