# `packages/engine/src/live-docs/history/git.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/history/git.ts`
- File Bytes: 63663
- Generated At: 2026-12-08T20:42:22.166Z

## Authored
### Purpose
The seam's git implementation, through the `git` executable on the local clone: the first-parent mainline with its committer dates, a commit's tree written as the repository stores it, its blob bytes, with an index of its own and nothing registered, `diff --name-status -M50%` for the renames and the content changes, the tags' commits and the shallow flag; and the parsers of git's output.

### Notes
- Written 2026-10-17 for C1 and C13 of [the plan](../../../../../../../.mdmd/layer-3/change-over-time.mdmd.md). The executable, never `.git` by hand: a `.git` can be a file pointing elsewhere and a pack is deltas (the plan's failed ideas).
- Each call states what its reading depends on, so that a person's git configuration does not change the history: `-z` for paths holding any character, `diff.relative=false`, `-l0` so that git weighs every rename however large the commit (its default limit would read a large rename as deaths and births without a word), and no hook of the repository runs, so that no checkout runs a stranger's code: a tree is written from `ls-tree` and `cat-file --batch`, which run none (until 2026-11-19 a worktree's checkout, with `core.hooksPath` set to the null device).
- Since a later edit of 2026-11-19 ([the independent review](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/history-data-review/README.md)) a tree holds each file's blob bytes as stored, written by this module: no attributes, the commit's or anyone's, no line-ending conversion and no filter, so Git LFS's pointers stay pointers and the tree depends on the commit alone, whatever the person's checkout, configuration or version of git. `checkout-index` had applied the attributes of the person's current checkout, not the commit's: a commit without attributes came out with CRLF because today's head asked for them, which `git.test.ts` now holds against a real checkout of that commit. `--attr-source` would read the commit's own attributes, but only from git 2.42, and still with `.git/info/attributes`, the person's global attributes file and the filters their configuration names. Before that, a tree was checked out with `core.autocrlf=false` whatever the person's setting: on the dev box the global `core.autocrlf=true` checked the fixture's files out with CRLF, which the integration test met as a committed doc the grammar refused (2026-10-17). Git LFS was told to leave its pointers (`GIT_LFS_SKIP_SMUDGE`), since its smudge filter would fetch from a remote; a file kept in LFS is read as its pointer, now because no filter runs.
- The date is the committer's, when the change entered the mainline; the author's name is as git records it (C8).
- A workspace below the repository's top level is refused rather than read: its history is the repository's, and a mainline limited to its folder would miss what changes it from outside, such as a root `.gitignore`.
- Since 2026-11-19 ([Turn 37 of November 18](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-37), the cost of the history's rebuild) a tree is no worktree: the commit's tree is read into an index of its own beside the tree, `<tree>.index`, so that nothing is registered with the repository and trees are made at once. The generator asks git what a tree tracks and ignores (`gitIgnored`), so the tree gives a process run in it the repository, the tree and its index (`environment`), with the person's own git configuration set aside: without them a tracked file a `.gitignore` names, as `.vscode/settings.json`, was left out. Over the same 48 commits of this repository the summaries and their texts were identical to those the worktrees gave, and eight processes regenerated them in 281 s against 332, four in 378 s against 551, on a machine other builders were also using. Until then git named a worktree's record after its folder's name, so each scratch tree needed a distinct folder name, and registry changes were serialized within a history run: Git reads sibling worktree metadata during removal, and concurrent teardown can remove a sibling's `commondir` while it is being read. Duplicate removal requests share one promise, as they still do. This follows the owner's [October 23 failure report](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-23/2026-10-23.1.record.md#history-failure-investigation), reproduced with three simultaneous removals in a disposable repository.
- Since [the second review](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/history-data-review/second-review.md) of 2026-11-19 this writer writes nothing outside the tree's folder whatever a commit holds (the generator that then ran in the tree could, until a later edit of that day, through a link at or along the docs root; see the decision): a tree holding both a link `a` and a tree `a/` had written a file through the link. Since [the third review](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Probes/history-data-review/third-review.md) the disk itself is asked before each entry (`placeEntry` over a `TreeDisk`, the real one `realDisk`): every folder above it is made a level at a time and must be a folder, never a link or a file, and nothing may stand at its name, so the disk's own rule of names decides, case, Unicode normalization and NTFS short names included; a folding rule of this module's, tried first, missed `s` and `ſ`, composed and decomposed `é`, and `LONGNA~1`. A name the disk cannot hold (`ENAMETOOLONG` and its kin) or that is not UTF-8 leaves that entry out rather than failing the commit. Every entry left out is returned (`UnwrittenEntry`), the first of a clashing pair written, and the summary names it. A failure while blobs were still asked for once killed the parent with an uncaught EPIPE; the reader's pipes and exit now settle into one rejection. Blobs are streamed to disk chunk by chunk, and every call sets `GIT_NO_REPLACE_OBJECTS`, so replacement objects, which are local state, never stand in for a commit's own.
- Since the [independent review](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/engine-round-review/README.md) of the engine round (2026-11-19) every name of a commit's tree stands: a file the caller says no reader reads is written empty (`contentless`), and a symbolic link is never on the disk, but written as a copy of the file it leads to when it leads through the commit's own listing to a file of the tree (`followLink`, chains of up to eight links, a cycle named), and otherwise left out and named, as one out of the tree, to a folder, to nothing, or at or above the docs root (a link beneath it to a file is copied, since a later edit of that day), its target followed one path part at a time. For one day before, no link was written at all, and the files and documents links stood for dropped out of the history ([the decision](../../../../../../../.mdmd/layer-3/architectural-decisions.mdmd.md#every-name-of-a-commits-tree-stands-and-the-bundles-exclusions-apply-where-summaries-are-read-recorded-2026-11-19)).
- Since 2026-11-20 ([the record of that day](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/history-rebuild-fast/README.md)) a tree can be brought to another commit (`WorkingTree.bringTo`, `bringTreeForward`), for the history's workers that live across commits: in its own folder, the new commit's plan (`planTree`, every rule above that asks only the listing) compared with what was written for the last, every entry that differs in blob, mode or emptiness removed with every folder no entry of the new commit lies in, the docs root removed whole, the rest written as a tree written anew writes it, and one walk after (`holdsOnly`), by name and by each file's stamp, its size, modification time, mode and identity when the writer left it. Wherever the disk refuses a name, a removal or a write (the removals go through the tree's disk seam, `TreeDisk.remove`, so a test refuses them by name), a folder or a file is not as written, or the walk finds anything else, the tree is written anew in a fresh folder beside it, its name as long, and the old folder is left for whoever removes the folder above. `history-tree-forward.test.ts` holds a tree brought forward to the tree written anew; each of its cases went red with the guard it holds taken out. Until the review of the same day the folder was renamed for every commit, and a refused rename made the fall-back remove the very folder the disk held.
- Since that review the tree's writer names the repository by its git directory (`openGitStore`, `GIT_DIR` on every call), handed by the command, which found it with `openGitRepository` in the person's environment: a worker's environment is bare, and git looking for a repository another user owns refuses it unless the person's configuration names it `safe.directory`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The version-control seam's first implementation: git, read through the
`git` executable on the local clone.

The executable, never `.git` by hand, since a `.git` can be a file pointing
elsewhere and a pack is deltas (the plan's failed ideas); never a remote,
never credentials. The mainline is the head's first parents, oldest first
(`rev-list --first-parent --reverse`); the renames and the content changes
between two changes are git's own word (`diff --name-status -M50%`), with no
limit on the renames it may weigh so that a large change is never read as
deaths and births for want of time. Each call states the options its
reading depends on, so that a person's own configuration of git does not
change what the history says.

A working tree is a change's tracked files as the repository stores them:
each blob's bytes from the object store (`ls-tree` and `cat-file --batch`),
written by this module with nothing converted. No attributes apply, the
change's own or anyone's, no `core.autocrlf` and no filter, so Git LFS's
pointers stay pointers; the bytes depend on the change alone, never on the
person's checkout, configuration or version of git. Until 2026-11-19 the
files were written by `checkout-index`, which applied the attributes of the
person's current checkout rather than the change's: a change without
attributes came out with CRLF endings because today's head asked for them.
The change's tree is also read into an index of its own beside the
directory, registering nothing with the repository, so that a process in
the tree can ask git what it tracks ({@link WorkingTree.environment}).

Nothing is written outside the tree's folder whatever the commit holds.
No symbolic link is ever written: a link to a file of the tree is written as
a copy of that file, any other is left out and named (since 2026-11-19).
The disk itself is asked, without following a link, once for each folder,
so that an entry beneath a file, one whose name the disk already holds by
its own rule of names (case, normalization, short names), or one whose name
the disk or the platform cannot hold is left out and named, and the summary
says it was not read; a third review found that a folding rule of this
module's own missed what APFS and NTFS take for one name. Every name of the
commit stands; a file the caller says no reader reads is written empty.
Blobs are streamed to disk rather than held whole; every failure of the
reader ends in one rejection; and every call reads the commit as stored,
the repository's replacement objects set aside.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `emptyGitConfigFile` {#symbol-emptygitconfigfile}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L71)

##### `emptyGitConfigFile` — Summary
An empty file that Git accepts for `GIT_CONFIG_GLOBAL` and `core.excludesFile` on every platform.
On POSIX this is `/dev/null` (`os.devNull`); on Windows Git rejects `\\.\nul` (`os.devNull`) with
`Invalid argument`, so a per-thread empty file in the temporary folder is created once and removed on exit.

#### `openGitRepository` {#symbol-opengitrepository}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L96)

##### `openGitRepository` — Summary
The git repository whose top level is `workspaceRoot`, as the history
command's version control.

##### `openGitRepository` — Exceptions
- _Unknown_: When `workspaceRoot` is not in a git repository, or is a folder below its top level: the history of a repository is read whole.

#### `openGitStore` {#symbol-opengitstore}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L120)

##### `openGitStore` — Summary
The trees of the repository whose git directory is `store` (its common one, which holds every object), for a process
handed it: every call names the repository by `GIT_DIR`, so git never looks for one and never checks a folder's owner,
and the process needs none of the person's configuration, whose `safe.directory` a bare environment cannot see. Until
2026-11-20 these calls were `git -C <top level>`, and a worker could not open a repository that needed one.

#### `HISTORY_GIT_ENVIRONMENT` {#symbol-history_git_environment}
- Type: const
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L339)

##### `HISTORY_GIT_ENVIRONMENT` — Summary
What every git call of the history command sets, in one place, the command's own (the mainline, the renames, the check
at the head, the lens's reading of this tool's checkout), the tree writer's and those of a process in the tree, whose
environment is made from it: git stays on the local clone, a partial clone's missing object failing the call rather
than being fetched (`GIT_NO_LAZY_FETCH`) and nothing ever asking for credentials at a terminal
(`GIT_TERMINAL_PROMPT`); and a commit is read as stored, the repository's replacement objects (`refs/replace`), local
state no other clone shares, set aside (`GIT_NO_REPLACE_OBJECTS`). Until 2026-11-20 the command's own calls set only
the last, so that rename detection in a partial clone without blobs could fetch them from its remote.

#### `historyGit` {#symbol-historygit}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L346)

##### `historyGit` — Summary
Runs git as every call of the history command runs it, with {@link HISTORY_GIT_ENVIRONMENT} over the process's own
environment and `env`, and returns what it writes. A guard holds that no module of the history command starts git
otherwise (`git.test.ts`, "every git call of the history command").

#### `spawnHistoryGit` {#symbol-spawnhistorygit}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L351)
- Returns: `ChildProcessWithoutNullStreams`

##### `spawnHistoryGit` — Summary
Starts `git` with `args` as {@link historyGit} runs it, its three streams piped, for a reader fed through its input.

#### `UnwrittenEntry` {#symbol-unwrittenentry}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L362)

##### `UnwrittenEntry` — Summary
An entry of a change's tree that was not written into its working tree, and why.

#### `DiskEntry` {#symbol-diskentry}
- Type: type
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L368)

##### `DiskEntry` — Summary
What a path under a tree's folder is on the disk, read without following a link.

#### `TreeDisk` {#symbol-treedisk}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L374)

##### `TreeDisk` — Summary
The disk a tree is written to, as the writer asks it, by paths relative to the tree's folder: the real disk
({@link realDisk}), or in a test a stand-in that treats names as one as APFS or NTFS do, or refuses as Windows does.

#### `realDisk` {#symbol-realdisk}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L387)
- Returns: [`TreeDisk`](#symbol-treedisk)

##### `realDisk` — Summary
The real disk under a folder.

#### `placeEntry` {#symbol-placeentry}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L446)
- Parameters: `disk`: [`TreeDisk`](#symbol-treedisk); `platform`: `NodeJS.Platform`

##### `placeEntry` — Summary
Prepares the place of one entry on the disk, asking the disk at each step: every folder above it, one level at a
time, must be a folder (made where absent) and never a link or a file, and nothing may stand where the entry goes.
Whether two names are one is the disk's own rule, case, Unicode normalization and short names included, never a
rule of this module's.

##### `placeEntry` — Returns
Why the entry cannot be written, or undefined where it can.

#### `FileStamp` {#symbol-filestamp}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L509)

##### `FileStamp` — Summary
A file as `lstat` describes it: its size, its modification and change times, its mode and its identity on the disk.

##### `FileStamp` — Remarks
What a stamp cannot see: a rewrite at the same size, in place, within one tick of the disk's clock, which leaves every
field as it was. A tick is coarse on Linux before 6.13 (a few milliseconds, the kernel's timer), on FAT and exFAT (two
seconds for the modification time, and no change time), on NTFS within one tick of the system's clock, and on a network
share that caches a file's attributes; this machine's (Linux 6.18) is fine, and the independent review of 2026-11-20
saw none of 2,000 immediate same-size rewrites go unseen. The trust rests on this: nothing in the product writes a
kept file, a file outside the docs root, between the writer leaving the tree and the walk (the generator writes only
under the docs root; `history-tree-forward.test.ts` holds that, over every sample workspace, no file outside the docs
root has another stamp after the generator ran). The stamps catch what something else does there, a person's
scanner say, where the disk's clock lets them.

#### `sameStamp` {#symbol-samestamp}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L527)
- Parameters: `a`: [`FileStamp`](#symbol-filestamp); `b`: [`FileStamp`](#symbol-filestamp)

##### `sameStamp` — Summary
Whether two stamps describe the same file as it stood: every field the same.

#### `LinkEnd` {#symbol-linkend}
- Type: type
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L548)

##### `LinkEnd` — Summary
Where a symbolic link of a commit's tree leads, read through the tree's own listing and never through the disk.

#### `followLink` {#symbol-followlink}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L561)
- Returns: [`LinkEnd`](#symbol-linkend)
- Parameters: `listing`: `ReadonlyMap`; `targets`: `ReadonlyMap`

##### `followLink` — Summary
Follows a symbolic link of a commit's tree to what it names, through the commit's own listing and as the disk would:
one part of the path at a time, a link met on the way followed before the next part, so that a `..` after a link
climbs from where the link leads (`l -> a/b/../z.txt` with `a/b -> ../x/y` reads `x/z.txt`). Up to {@link LINK_HOPS}
links are followed. A link that reaches a regular file of the tree gives that file's mode and blob; any other gives
the reason it is not followed.

##### `followLink` — Parameters
- `link`: The link's repository-relative path.
- `listing`: Every entry of the commit's tree by its path: its mode and object id.
- `targets`: Each link's target as its blob holds it, by the link's path.

#### `writeStoredTree` {#symbol-writestoredtree}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L672)
- Parameters: `options`: [`WorkingTreeOptions`](./versionControl.ts.mdmd.md#symbol-workingtreeoptions)

##### `writeStoredTree` — Summary
Writes every entry of a change's tree under `directory` as the repository stores it: a file's blob bytes, executable
where its mode says so, streamed to disk as git gives them; an empty folder where another repository's commit
stands, as a checkout leaves a submodule it has not initialized; an empty file where the caller asks for its name
without its content (`contentless`); and, for a symbolic link that leads through the commit's own listing to a file
of the tree ({@link followLink}), a copy of that file, so that no link is ever on the disk and a reader finds at the
link's path what it finds in a checkout.

Nothing is ever written outside `directory`, and no entry stops the tree. An entry is left out, and returned with the
reason, when it is a symbolic link out of the tree, to a folder or to nothing, in a chain that does not end, or at
or above the docs root the caller names (until 2026-11-19 links were written as links, and a link at the
docs root carried the generator's writes and pruning outside the scratch folder; for one day after, no link was
written at all, and the files and documents links stood for dropped out of the history); when its path would leave
the directory or name a `.git`; when the platform cannot hold its name; when the disk, asked once for each folder
({@link placeEntry}), has a file where one of its folders goes, or already holds something at its name, as a disk
that takes `A` and `a`, or `s` and `ſ`, for one name may; or when the disk cannot hold its name. Of two entries that
clash, the first in the tree's order is written.

##### `writeStoredTree` — Parameters
- `disk`: The disk, asked; the real one under `directory` unless a test stands one in.

##### `writeStoredTree` — Returns
The entries not written, in the tree's order.

#### `WrittenEntries` {#symbol-writtenentries}
- Type: type
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L682)
- Returns: `ReadonlyMap`

##### `WrittenEntries` — Summary
What the writer left on the disk of a change's tree: every entry it wrote, by its repository-relative path.

#### `WrittenTree` {#symbol-writtentree}
- Type: interface
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L685)

##### `WrittenTree` — Summary
A tree as the writer left it: the entries left out, in the tree's order, and those written.

#### `writeTreeAnew` {#symbol-writetreeanew}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L691)
- Parameters: `options`: [`WorkingTreeOptions`](./versionControl.ts.mdmd.md#symbol-workingtreeoptions)

##### `writeTreeAnew` — Summary
{@link writeStoredTree}, with what it wrote, which {@link bringTreeForward} starts from.

#### `bringTreeForward` {#symbol-bringtreeforward}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L853)
- Parameters: `previous`: [`WrittenEntries`](#symbol-writtenentries); `options`: [`WorkingTreeOptions`](./versionControl.ts.mdmd.md#symbol-workingtreeoptions)

##### `bringTreeForward` — Summary
Brings a tree the writer wrote for one change to another change in place, so that it holds what {@link
 * writeStoredTree} writes for that change into an empty folder: file for file, byte for byte, mode for mode, and
nothing else. The two changes' plans are compared, not git's word between the commits, so that the tree's own rules
stay their single source and a link whose target changed, or a file written empty, is seen as the entry it writes.
Every entry the old tree holds otherwise than the new change's plan writes it (another blob, mode or emptiness, or
not at all) is removed, and so is every folder no entry of the new change lies in, the deepest first; the docs root,
where the generator wrote and pruned, is removed whole; then every entry the plan writes and the old tree does not
hold so is written, in the tree's order, the disk asked before each as for a tree written anew.

##### `bringTreeForward` — Remarks
A tree written anew settles a clash of two names the disk takes for one by the tree's order, the first written; a
tree brought forward could settle it otherwise, since the name standing may be the later one. So wherever the disk
refuses an entry the listing did not, or a folder that should be empty is not, or something the old tree held is
not there, the tree is not brought forward and the caller writes it anew: a tree brought forward never holds an
entry the disk refused. The generator writes only under the docs root (the record of 2026-11-20,
`Probes/history-rebuild-fast`, and `history-tree-forward.test.ts`, which holds a tree brought forward to the tree
written anew with the generator run between).

##### `bringTreeForward` — Parameters
- `previous`: What the writer wrote of the old change, as this function or {@link writeTreeAnew} returned it.
On Windows a tree holding a name with `~` and a digit is not brought forward (since 2026-11-20, finding 6 of that
day's independent review; reasoned from how NTFS gives short names, and not run on Windows). A disk that makes 8.3
short names gives `ABCDEF~1.TXT` to whichever long name of that stem it meets first, so which long name holds it, and
whether an entry literally named `ABCDEF~1.TXT` is refused as the same name, depends on the order the names were
made. A tree written anew makes them in the tree's order; a tree brought forward made its kept names for an earlier
change, so the disk could refuse there what it accepts anew, or the reverse, and the two trees differ. Its limits,
recorded and not mended: it keys on the platform of the process, not on the disk, so a process on Linux writing its
tree onto an NTFS volume that makes short names is not covered; and a short name spelled inside a source file (an
import of `ABCDEF~1.TS`, say) is outside it, since it looks only at the tree's names.

##### `bringTreeForward` — Returns
The new change's tree as written, or why it was not brought forward (`writtenAnew`), the folder then in no
state to be read.

#### `parseMainline` {#symbol-parsemainline}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L1125)
- Returns: [`MainlineChange`](./versionControl.ts.mdmd.md#symbol-mainlinechange)[]

##### `parseMainline` — Summary
The changes of `git rev-list --format` with the mainline's format, oldest first as listed.

#### `parseTags` {#symbol-parsetags}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L1137)

##### `parseTags` — Summary
The changes the tags of `git for-each-ref --format='%(objectname) %(*objectname)'` name: an annotated tag's peeled change, a light tag's own.

#### `parseNameStatus` {#symbol-parsenamestatus}
- Type: function
- Source: [source](../../../../../../../packages/engine/src/live-docs/history/git.ts#L1149)
- Returns: [`VersionChanges`](./versionControl.ts.mdmd.md#symbol-versionchanges)

##### `parseNameStatus` — Summary
The renames and content changes of `git diff --name-status -z`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `ChildProcessWithoutNullStreams`, `spawn`
- `node:crypto` - `randomUUID`
- `node:fs` - `lstatSync`, `promises`, `rmSync`, `writeFileSync`
- `node:os` - `os`
- `node:path` - `path`
- [`gitUtils.execFileAsync`](../gitUtils.ts.mdmd.md#symbol-execfileasync)
- [`versionControl.MainlineChange`](./versionControl.ts.mdmd.md#symbol-mainlinechange) (type-only)
- [`versionControl.MainlineEnd`](./versionControl.ts.mdmd.md#symbol-mainlineend) (type-only)
- [`versionControl.VersionChanges`](./versionControl.ts.mdmd.md#symbol-versionchanges) (type-only)
- [`VersionControl`](./versionControl.ts.mdmd.md#symbol-versioncontrol) (type-only)
- [`versionControl.WorkingTree`](./versionControl.ts.mdmd.md#symbol-workingtree) (type-only)
- [`versionControl.WorkingTreeOptions`](./versionControl.ts.mdmd.md#symbol-workingtreeoptions) (type-only)
- [`pathUtils.NAME_FAILURES`](../../tooling/pathUtils.ts.mdmd.md#symbol-name_failures)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../../../../layer-3/architectural-decisions.mdmd.md)
- [`.mdmd/layer-3/change-over-time.mdmd.md`](../../../../../../layer-3/change-over-time.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
