# `scripts/real-repositories/corpora.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/real-repositories/corpora.ts`
- File Bytes: 8230
- Generated At: 2026-12-08T20:42:25.729Z

## Authored
### Purpose
The rules of the standing run's pinned list (`corpora.json`), and its types: a list that breaks a rule is refused whole, with every problem named, before anything is fetched. Built on 2026-11-27 for the first task of [the work item](../../../../AI-Agent-Workspace/Work/proven-on-real-repositories.md).

### Notes
- Each rule keeps a pin a pin. A commit is forty hexadecimal digits, since the fetch asks for exactly that commit and a short id or a branch name would move. An address is `https://` with no user, password, query or fragment, since a fetch carries nothing of this project or its owner. A name is lower-case letters, digits and hyphens, and distinct, so distinct without regard to case too, because it names the corpus's cache folder and Windows folds case. A field the rules do not know is refused, so that a misspelt one is not silently ignored.
- Pure, so that `corpora.test.ts` can hold every rule and the committed list to them without a fetch.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The pinned list of public repositories the standing run scans (`corpora.json`), and its rules.

A list that breaks a rule is refused whole, with every problem named, before anything is fetched: a corpus whose
commit is a branch name or a short id would not be pinned, and a name in capitals could differ from another only by
case, and share its cache folder on Windows. Pure: it reads nothing and imports nothing.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `RunLimits` {#symbol-runlimits}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/corpora.ts#L12)

##### `RunLimits` — Summary
The machine the run imitates: the owner's work machine of 8 GB (2026-11-19), and how long a scan may take.

#### `Corpus` {#symbol-corpus}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/corpora.ts#L22)

##### `Corpus` — Summary
One public repository, pinned to one commit.

#### `CorpusList` {#symbol-corpuslist}
- Type: interface
- Source: [source](../../../../scripts/real-repositories/corpora.ts#L38)

##### `CorpusList` — Summary
The whole list: the limits and the corpora, in the order they are run.

#### `CorpusListReading` {#symbol-corpuslistreading}
- Type: type
- Source: [source](../../../../scripts/real-repositories/corpora.ts#L45)

##### `CorpusListReading` — Summary
The list, or every problem that refuses it.

#### `readCorpusList` {#symbol-readcorpuslist}
- Type: function
- Source: [source](../../../../scripts/real-repositories/corpora.ts#L57)
- Returns: [`CorpusListReading`](#symbol-corpuslistreading)

##### `readCorpusList` — Summary
Reads a parsed `corpora.json` against its rules: every field present and of its form, no field the rules do not
know (so that a misspelt one is not silently ignored), names distinct and in lower case (so distinct without regard
to case), and each commit named once per address and folder.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
