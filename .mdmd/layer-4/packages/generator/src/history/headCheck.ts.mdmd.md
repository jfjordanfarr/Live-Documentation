# `packages/generator/src/history/headCheck.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/generator/src/history/headCheck.ts`
- File Bytes: 18168
- Generated At: 2026-12-08T22:32:18.069Z

## Authored
### Purpose
The check at the head: the history's last step, replayed through every step from its base, compared field by field with the graph read afresh from the Live Docs committed at the commit the history ends at, so that a fault anywhere between the generator and the replay shows as a named difference.

### Notes
- Written 2026-11-19 after [the independent review](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/history-data-review/README.md) found that the rows' side of the check ran the committed graph through the same `summarizeGraph` and `rowsOfSummary` that made the summaries, so a fault in them would have been found on both sides alike. The committed side is now read here from the doc reader's model: each symbol's heading, anchor, kind, flags, type names and description's sections, each dependency line's label and qualifiers, the entries, re-exported anchors, citing documents and authored block, and the links from the graph's resolved edges. Texts are compared by their words, never by the hash or id they are stored under.
- What the two sides share is the doc reader (`readLiveDocGraph`) and the meaning of the fields compared.
- When the check applies is `computeHistory.ts`'s rule, `HEAD_CHECK_RULE`: when asked with `--check-head`, or when the generator runs unmodified from the head under the workspace's own configuration.

- Since 2026-11-20 ([the record of making a run fast](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/history-rebuild-fast/README.md)) the committed docs are read from git's object store (`committedLiveDocGraph`): the docs under the base layer, a doc that is a link followed through the commit's own listing as the tree writer follows it, each parsed as `readLiveDocGraph` parses a doc on disk. Before, the head's whole tree was written to read them, 5 to 7 s of every run at this repository's head. A name the disk would take for another's, or could not hold, is read here under its own name, as the commit stores it. The module starts git, so the lens's guard lists it among the unkeyed modules that do, with the reason that nothing it reads reaches a summary.
- Mended the same day after [an independent review](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/history-rebuild-fast/README.md#the-independent-review-and-its-mends): the first form read the targets of the links among the docs alone, where following a link needs the target of every link it meets, so a doc that was a link to a link outside the base layer, or reached through a folder that is a link, read as a link to nothing and the check failed falsely; now every link of the listing is read, as the tree writer reads them. And since the summaries' side still comes from the tree writer, which leaves out names the committed docs can hold (a name Windows reserves such as `aux.ts`, on Windows; names a folding disk takes for one; a name that is not UTF-8), the check now compares no committed file the head's summary lists as left out (`leftOutAtHead`), nor a link to or from it, and its line names each with why. The generator mirrors source names, so such docs can stand. The listing and the batch reader repeat two of `git.ts`'s readers, which keys the lens: they are to be folded into it at the next change that moves the lens anyway.
- The review's second pass found the passing-over too broad: a file whose doc alone was left out was passed over whole, though the history read its source, so a symbol the replay lost went unreported. Only a file whose source was left out is passed over now. The limit, said in `leftOutAtHead`'s comment: what is passed over comes from the history's own account of what its tree left out, so a fault of the tree's writer that drops an entry and reports it is passed over too, named with its reason; no weaker than the check before the whole change, which dropped such entries from both sides silently.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The check at the head: the history's last step, replayed through every
step from its base, held to the graph read afresh from the Live Docs
committed at the commit the history ends at.

The two sides are read apart. The replayed side is the sequence's own: its
shape, its rows and the texts its rows name. The committed side is read here
straight from each committed doc as the doc reader gives it, field by field:
a symbol's heading, anchor, kind, flags, type names and description; a
dependency line's label, its qualifiers and the symbols taken; the entries,
re-exported anchors, citing documents and authored block; and every link
from the graph's resolved edges. None of it passes through the summary or
the rows' reading of a summary (`summarizeGraph`, `rowsOfSummary`), nor
through the hashes the texts are stored under. Until 2026-11-19 the rows'
side ran the committed graph through those very functions, so that a fault
in them would have been found on both sides alike.

What the two sides still share is the doc reader (`readLiveDocGraph`), which
read the generator's docs into the index every summary was made from and
reads the committed docs here, and the meaning of the fields compared.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `committedLiveDocGraph` {#symbol-committedlivedocgraph}
- Type: function
- Source: [source](../../../../../../packages/generator/src/history/headCheck.ts#L57)
- Parameters: `location`: [`DocLocation`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-doclocation)

##### `committedLiveDocGraph` — Summary
The graph of the Live Docs committed at a commit, read from git's object store: every file of the commit's tree under
the docs root's base layer whose name ends in the docs' extension, a regular or an executable file, or a symbolic link
that leads through the commit's own listing to one ({@link followLink}, given the target of every link of the listing,
as the history's tree writer gives it), each blob's bytes read as UTF-8 and parsed as `readLiveDocGraph` parses a doc
on disk.

##### `committedLiveDocGraph` — Remarks
Until 2026-11-20 the commit's whole tree was written to a scratch folder for this, as each commit's tree is written
for its summary, and the docs read back from the disk: 5 to 7 s of every run at this repository's head, almost all
of it the writing of files the check never reads. What the disk could change, the object store does not: a name the
tree writer leaves out of a tree (one Windows reserves, a name two entries share on a disk that folds case or
normalization, one that is not UTF-8) is read here under its own name, as the commit stores it. The check compares
no such file ({@link leftOutAtHead}). For the first form of this reader the independent review of 2026-11-20 found
that only the targets of the links among the docs were read, so that a doc that is a link to a link outside the base
layer, or reached through a folder that is a link, was taken for a link to nothing.

The listing and the batch reader repeat two of `git.ts`'s readers, which this module does not import because that
file keys the history's lens and an edit of it would derive every summary again; they are to be folded into it at the
next change that moves the lens anyway.

#### `ReplayedMoment` {#symbol-replayedmoment}
- Type: interface
- Source: [source](../../../../../../packages/generator/src/history/headCheck.ts#L125)

##### `ReplayedMoment` — Summary
A moment of the history, as replayed: its shape and its rows.

#### `leftOutAtHead` {#symbol-leftoutathead}
- Type: function
- Source: [source](../../../../../../packages/generator/src/history/headCheck.ts#L151)
- Parameters: `committed`: [`LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph); `leftOut`: `ReadonlyMap`

##### `leftOutAtHead` — Summary
The committed files the check at the head does not compare, each with why: those whose source the history did not read
at the head, by one of the head summary's own lists, which the caller hands one at a time: the entries its tree did
not hold (`unwritten`), or the files the generator could not map (`unmapped`, passed over since a review of
2026-11-20; a person's workspace keeps such a file's doc of an earlier day, the history's tree does not). The tree
writer leaves out names the committed docs can hold (a name Windows reserves, such as `aux.ts`, on Windows; two names
one on a disk that folds case or normalization; a name that is not UTF-8), so comparing them would fail the check where
the history is right. The check that read the committed docs from git's object store compared them until the
independent review of 2026-11-20; the one before it wrote the head's tree to the same disk, which left the same names
out of both sides.

A file whose doc alone was left out is compared as any other: the history read its source, so a difference in what
the doc alone carries is reported. Until the review's second pass a doc's own path left out passed its whole file
over, a symbol the replay had lost included; in the real cases the source and the doc are left out together.

The limit: what is passed over comes from the history's own account of what its tree left out. A fault of the tree's
writer that drops an entry and reports it is passed over too, though named with its reason in the check's line; that
is no weaker than the check before the whole change, which dropped such entries from both sides and said nothing.

##### `leftOutAtHead` — Parameters
- `leftOut`: Each file of one list the history did not read at the head, by its path, with why.

#### `headDifferences` {#symbol-headdifferences}
- Type: function
- Source: [source](../../../../../../packages/generator/src/history/headCheck.ts#L166)
- Parameters: `replayed`: [`ReplayedMoment`](#symbol-replayedmoment); `committed`: [`LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph); `notCompared`: `ReadonlySet`

##### `headDifferences` — Summary
Where a replayed moment differs from a graph derived from committed Live Docs, in words.

##### `headDifferences` — Parameters
- `notCompared`: The files left out of the comparison ({@link leftOutAtHead}), with every link to or from them.
- `textOf`: The text the replayed rows name by an id.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:path` - `path`
- [`liveDocumentationConfig.isDocumentArchetype`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-isdocumentarchetype)
- [`document.LiveDocSyntaxError`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-livedocsyntaxerror)
- [`document.parseLiveDoc`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-parselivedoc)
- [`graph.DocLocation`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-doclocation) (type-only)
- [`graph.GraphFile`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile) (type-only)
- [`graph.LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graph.deriveLiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-derivelivedocgraph)
- [`graph.fileAt`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-fileat)
- [`graph.linkTarget`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-linktarget-function)
- [`git.followLink`](../../../engine/src/live-docs/history/git.ts.mdmd.md#symbol-followlink)
- [`git.historyGit`](../../../engine/src/live-docs/history/git.ts.mdmd.md#symbol-historygit)
- [`git.spawnHistoryGit`](../../../engine/src/live-docs/history/git.ts.mdmd.md#symbol-spawnhistorygit)
- [`rows.FileRows`](../../../engine/src/live-docs/history/rows.ts.mdmd.md#symbol-filerows) (type-only)
- [`rows.RowLink`](../../../engine/src/live-docs/history/rows.ts.mdmd.md#symbol-rowlink) (type-only)
- [`Rows`](../../../engine/src/live-docs/history/rows.ts.mdmd.md#symbol-rows) (type-only)
- [`rows.compareLinks`](../../../engine/src/live-docs/history/rows.ts.mdmd.md#symbol-comparelinks)
- [`rows.linksOf`](../../../engine/src/live-docs/history/rows.ts.mdmd.md#symbol-linksof)
- [`Shape`](../../../engine/src/live-docs/history/shape.ts.mdmd.md#symbol-shape) (type-only)
- [`relatedDocs.excluded`](../../../engine/src/live-docs/relatedDocs.ts.mdmd.md#symbol-excluded)
<!-- LIVE-DOC:END Dependencies -->
