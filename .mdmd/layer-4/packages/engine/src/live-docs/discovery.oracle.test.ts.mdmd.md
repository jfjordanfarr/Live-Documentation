# `packages/engine/src/live-docs/discovery.oracle.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/engine/src/live-docs/discovery.oracle.test.ts`
- File Bytes: 28167
- Generated At: 2026-12-08T22:05:35.724Z

## Authored
### Purpose
Discovery held to a second view of git, not to the listing discovery reads: over thirty small repositories made at random from seeds, with the default glob and no `exclude`, the files discovery documents are exactly the files on the disk, by a plain walk, less what `git status --porcelain -z --ignored -uall` calls ignored and less the documents, and the documents it finds are exactly such documents; over fifteen more with a submodule and a nested repository in them, each repository's files are judged by its own status. A failure names its seed, and `ORACLE_SEED=<n>` runs that seed alone.

### Notes
- Written on 2026-11-20 after an independent review compared discovery with git over 3,700 random repositories by hand and found that `git check-ignore`, which read each path as a wildcard pattern, kept an ignored `a[1].log` beside a tracked `a1.log`; the review's harness was not kept, and this one is ([the review's findings, mended](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/walk-prune/README.md#judging-every-path-by-its-name-the-reviews-findings-mended)). Its first oracle was `git ls-files --cached --others --exclude-standard`, close kin of what the code came to read; the same day it was rewritten to hold discovery to `git status` and the disk ([the third form](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/walk-prune/README.md#reading-gits-own-listing-the-third-form)).
- The generator makes on purpose what random names never make: beside each name with a wildcard the plain name the wildcard matches as a pattern, tracked more often than not; top-level names beginning with `:`; a tracked `.gitignore` marked skip-worktree and deleted; a file in the place of a tracked folder; a tracked folder whose case differs on the disk where `core.ignorecase` is true. Against the code of the second form, three of the thirty plain seeds and thirteen of the fifteen nested ones are red; none against the third.
- After the review of the third form the nested property also holds a nested repository whose `.git` is a file, a folder holding a `.git` below which the outer index has a tracked or intent-to-add entry, and a folder whose `.git` names no repository, the last two judged by the outer status; and the patterns gained folder negations and a slash or `**` inside. Names that differ in case alone are made only where the disk tells case apart. Against the code of `6aced5fc4`, all fifteen nested seeds are red. Its header says which case catches folders in the listing left unjudged, which the main property, behind the pruning, cannot ([its review](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/walk-prune/README.md#the-review-of-the-third-form-mended)).
- In the seventh round, the same day, a third property: fifteen workspaces that lie in no repository, a folder of clones, with random files outside every repository judged by the workspace's own `.gitignore` alone, two repositories within, each judged by its own status and each holding a tracked `x.cfg` that `.gitignore` names and a `z.only` its own exclude names, and two folders holding a `.git` git cannot answer for, judged by `.gitignore` alone. All fifteen are red against the code before ([the seventh round](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/walk-prune/README.md#several-clones-in-one-scan-and-the-machines-failures-the-seventh-round)). After the reviewer's second look it also puts a working clone, at one depth or two, below each of four folders whose git does not answer, the reviewer's eight shapes; all fifteen are red against the seventh round's code ([its record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/walk-prune/README.md#an-unreadable-folder-stops-the-scan-only-where-its-files-would-be-kept)).
- The deviations from git that remain are named in its header: a case twin of a tracked file where `core.ignorecase` is true, a `.GIT` folder in another case, and the files beyond a link to a folder, held by the written cases of `discovery.test.ts` and `gitIgnored.test.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Discovery held to git itself, over small repositories made at random from a seed. The oracle is not the listing
discovery reads (`git ls-files --others --ignored --directory`) but another of git's own accounts, `git status
--porcelain -z --ignored -uall`, which names every ignored file one by one: with the default glob and no `exclude`,
the files discovery documents are exactly the files on the disk, read by a plain walk of the folders, less what
status calls ignored and less the documents, and the documents it finds are exactly the documents on the disk less
what status calls ignored. A failure names its seed, and `ORACLE_SEED=<n>` runs that seed alone.

What the repositories hold: tracked and untracked files, `.gitignore` files at every depth with negations,
`.git/info/exclude`, folders ignored whole and in part, names with `[ ] * ? \`, spaces and other alphabets, beside
each wildcard name the plain name it matches as a pattern (tracked more often than not), top-level names beginning
with `:` (`:abc`, `:(x)`, `:!y`), files force-added under ignored folders, a tracked file gone from the disk, case
twins with `core.ignorecase` true and false (made only where the disk tells case apart), patterns that name a
folder's contents but not the folder, folder negations, and a slash or `**` inside a pattern; and, made on purpose
since random names never make them, a tracked `.gitignore` marked skip-worktree and deleted, a file in the place of
a tracked folder, and a tracked folder whose case differs on the disk where `core.ignorecase` is true. Nested
repositories have a property of their own: a submodule, a plain nested repository and one whose `.git` is a file,
each judged by its own status, the outer status deciding only whether its folder is ignored; and beside them two
folders that hold a `.git` and are the outer repository's own, as git has them, judged by the outer status: one
below which the outer index holds a tracked or an intent-to-add entry, one whose `.git` names no repository, and,
where the disk tells case apart and `core.ignorecase` is true, a tracked folder renamed in case alone. Two nested
repositories git takes for repositories of their own but whose git refuses to answer, one whose configuration does
not parse and one whose owner git does not trust (git's `GIT_TEST_ASSUME_DIFFERENT_OWNER`, with `safe.directory`
naming every other repository and no global or system configuration), have no word of git's: their files are
expected judged by the workspace's own `.gitignore` alone, the rule for no git, read here with the same `leaveOut`
matcher discovery reads it with (held to `git check-ignore` by `leaveOut.oracle.test.ts`); each holds an `x.refused`
that `.gitignore` names, so that every seed sees them.
A third property makes workspaces that lie in no repository, a folder of clones: random files outside every
repository, judged by the workspace's own `.gitignore` alone; two repositories within it, at the top and below a
plain folder, each judged by its own status, each holding a tracked `x.cfg` that `.gitignore` names and a `z.only`
its own exclude names; and a folder whose git's configuration does not parse and one whose `.git` names no
repository, judged by `.gitignore` alone (2026-11-20); and below four folders whose git does not answer (an unknown
format, a configuration that does not parse, a `.git` file naming nothing, an empty `.git`), a working clone at one
depth or two, judged by its own status, with a `dist/out.ts` its `.gitignore` names.

What the main property cannot see: the folders git ignores whole are left unread, so a file below one never reaches
the judging, and with folders in the listing never judged it still passes all thirty seeds. The nested property
catches that, in six of its fifteen, as do the written cases of links, of nested repositories inside ignored
folders and of a folder made during the walk.

The deviations from git that are known and remain, left out of the repositories made here: a case twin of a tracked
file where `core.ignorecase` is true, which git takes for the tracked file itself while discovery documents both
names, as the disk holds both; a folder `.GIT` in another case, which git takes for its store where
`core.ignorecase` is true and discovery walks; and the files beyond a link to a folder, whose links git judges and
whose contents git never sees (held by their own cases in `discovery.test.ts` and `gitIgnored.test.ts`). The record
of 2026-11-20 under `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/walk-prune/` says why.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `execFileSync`, `spawnSync`
- `node:fs` - `appendFileSync`, `cpSync`, `existsSync`, `mkdirSync`, `mkdtempSync`, `readFileSync`, `readdirSync`, `realpathSync`, `renameSync`, `rmSync`, `statSync`, `unlinkSync`, `writeFileSync`
- `node:os` - `os`
- `node:path` - `path`
- [`liveDocumentationConfig.normalizeLiveDocumentationConfig`](../config/liveDocumentationConfig.ts.mdmd.md#symbol-normalizelivedocumentationconfig)
- [`discovery.discoverDocuments`](./discovery.ts.mdmd.md#symbol-discoverdocuments)
- [`discovery.discoverTargetFiles`](./discovery.ts.mdmd.md#symbol-discovertargetfiles)
- [`leaveOut.fromGitignores`](../tooling/leaveOut.ts.mdmd.md#symbol-fromgitignores)
- [`leaveOut`](../tooling/leaveOut.ts.mdmd.md#symbol-leaveout-function)
- `vitest` - `afterAll`, `afterEach`, `describe`, `expect`, `it`, `vi`
<!-- LIVE-DOC:END Dependencies -->
