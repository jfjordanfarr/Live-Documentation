# `scripts/real-repositories/corpora.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `scripts/real-repositories/corpora.test.ts`
- File Bytes: 5245
- Generated At: 2026-12-07T05:04:56.292Z

## Authored
### Purpose
Holds the pinned list's rules (`corpora.ts`): the committed `corpora.json` keeps them, each corpus at a full commit, and a list breaking any one rule is refused with the field named, all problems at once.

### Notes
- Each refusal starts from a list that keeps every rule and breaks one, so a case fails only for the rule it names.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`corpora.committed`](./corpora.json.mdmd.md)
- [`corpora.readCorpusList`](./corpora.ts.mdmd.md#symbol-readcorpuslist)
<!-- LIVE-DOC:END Dependencies -->
