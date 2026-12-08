# `tests/integration/live-docs/scripted-repository.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/integration/live-docs/scripted-repository.ts`
- File Bytes: 23632
- Generated At: 2026-12-08T20:42:27.618Z

## Authored
### Purpose
A small git repository built from a script of seven commits, the subject of the history command's integration test and of the Explorer's history sample: files added, a directory renamed whole, a file renamed above the similarity threshold and one rewritten below it, a file deleted, a symbol added, a content change that moves no symbol; its git isolated, its authors and dates fixed.

### Notes
- Extracted 2026-10-18 from `history.test.ts`, where it was written with C1 of [the change-over-time plan](../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions), so that `scripts/live-docs/visualize-history-sample.ts` can build the same repository into a bundle for the Playwright specs of C4. The test and the sample share one script, so what the specs scrub is what the oracles hold.
- `COLLISION_SCRIPT` (2026-10-18) is a second script of four commits, a helper moved onto the path of a file that died the commit before, built as a third sample bundle for the scrubber spec after the owner found lines leading nowhere in the played history ([Turn 8](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-8)).
- Since 2026-10-20 ([Turn 9](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-9)) the mirror the script commits links documents in its authored words: the main file's doc links the design and a plan written only at the fourth commit, the legacy helper's links its old notes and is retired with them, the main file's doc drops the design at the fifth, and the orphan's doc links the design too, a link that must never count.
- `GROWTH_SCRIPT` and `GROWTH_CONFIG` (November 8, 2026) supply a separate two-commit camera-follow fixture: one root-level TypeScript file on January 1 becomes a 64-file import chain on December 1. The configuration remains in the normal lens, making canonical membership two then 65 documents. The normal history/generator/static build produces its canonical facts; it changes none of the original script's counts or expected steps.
- `veilScript`, `veilShape` and `VEIL_CONFIG` (2026-11-11, as `VEIL_SCRIPT` until 2026-11-22, for [Turn 6 of the November 10 record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-10/2026-11-10.1.record.md#turn-6)) supply a four-commit history large enough that the 3D Structure picture veils: a `big` tree that passes the files a picture draws within skins, a small `wide` tree of ten files and the entry. While `wide` stands `big` is veiled whole; once it is gone `big` is open and the last three innermost directories of its last directory are veiled bubbles within it. Since 2026-11-22 the tree is sized from the limit it is given, which its builder and the browser cases read from the product (`DRAWN_FILES`), and `veilShape` names what it veils. It had been written as 1,050 files against a budget of 1,024 (`big/d20/e2` to `e4`); when the budget became 2,048 that day it veiled nothing, and the two cases over it failed in the day's gate, alone as under load, on a premise that no longer held. At 2,048 it is 2,070 files in 42 directories, the first short of five so that the three left veiled stay side by side (`big/d41/e2` to `e4`); at 1,024 it is the sample as it was. The steps touch a file in each veiled part and delete one, so that the history's emphasis can be checked inside veils.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
A small git repository built from a script of seven commits, the subject
of the history command's integration test and of the Explorer's history
specs: files added, a directory renamed whole, a file renamed above the
similarity threshold and one rewritten below it, a file deleted, a symbol
added, a content change that moves no symbol. Since 2026-10-20 the mirror
it commits links documents in its authored words: a link to a document
written later, which counts from the commit that writes it; a link dropped
from a doc; a link that leaves with its file; and the orphan's link, which
never counts. The repository's git is
isolated from the person's configuration, and its authors and dates are
fixed, so that the sequence it yields is the same on every machine.

Shared by `history.test.ts` and `scripts/live-docs/visualize-history-sample.ts`,
which builds the bundle the Playwright specs scrub (2026-10-18).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `SCRIPTED_CONFIG` {#symbol-scripted_config}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L25)

##### `SCRIPTED_CONFIG` — Summary
The configuration the fixture commits, and the lens its history is read under.

#### `COLLISION_CONFIG` {#symbol-collision_config}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L28)

##### `COLLISION_CONFIG` — Summary
The lens of the second script, whose user file is its entry.

#### `GROWTH_CONFIG` {#symbol-growth_config}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L31)

##### `GROWTH_CONFIG` — Summary
The independent growth sample begins with its first root-level file.

#### `VEIL_CONFIG` {#symbol-veil_config}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L34)

##### `VEIL_CONFIG` — Summary
The veiling sample's lens: its one entry stands apart from the trees it veils.

#### `FIXTURE_GIT_ENV` {#symbol-fixture_git_env}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L37)

##### `FIXTURE_GIT_ENV` — Summary
The fixture's git is isolated from the person's configuration, and its authors and dates are fixed.

#### `MODEL` {#symbol-model}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L120)

##### `MODEL` — Summary
The model, with the factor its size grows by: the same symbols whatever the factor, so a change of it moves nothing in the shape.

#### `ScriptedCommit` {#symbol-scriptedcommit}
- Type: interface
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L154)

##### `ScriptedCommit` — Summary
One commit of the script: its message, its date, and what it does to the tree.

#### `SCRIPT` {#symbol-script}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L170)
- Returns: [`ScriptedCommit`](#symbol-scriptedcommit)[]

##### `SCRIPT` — Summary
The seven commits, oldest first.

#### `git` {#symbol-git}
- Type: function
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L300)

##### `git` — Summary
Runs git in the fixture, isolated from the person's configuration.

#### `COLLISION_SCRIPT` {#symbol-collision_script}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L312)
- Returns: [`ScriptedCommit`](#symbol-scriptedcommit)[]

##### `COLLISION_SCRIPT` — Summary
A second script, of four commits: a helper, its user, a file soon to die and a user of that file; the file dies;
the helper is moved onto the dead file's path, a rename git sees whole, which the second user's unchanged import
then finds; and the first user is touched while the second drops its import. Made 2026-10-18 for the Explorer's
history, whose caches had kept the dead file's object and let the renamed helper collide with it, so that the
lines resolved to the dropped object led nowhere after a play through this repository's history.

#### `GROWTH_SCRIPT` {#symbol-growth_script}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L344)
- Returns: [`ScriptedCommit`](#symbol-scriptedcommit)[]

##### `GROWTH_SCRIPT` — Summary
A separate fixed history grows one root file into a 64-file import chain, to exercise overview reframing.

#### `veilShape` {#symbol-veilshape}
- Type: function
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L381)

##### `veilShape` — Summary
Where the veiling sample veils, for a picture that draws at most `limit` files within its skins: the big tree's
directories, the three innermost directories that stay veiled once the small tree is gone, and the files its steps
touch and delete. The tree is sized from the limit and never from a number written here (2026-11-22): written for a
limit of 1,024 as 1,050 files, it veiled nothing once the product drew 2,048, and the cases over it failed on a
premise that no longer held.

A skin opens its innermost directories ten files at a time while the files shown stay within the limit, so
`floor(limit / 10)` of them open; the tree holds three more than that, which stay veiled. The directories are five
to a directory, and the one that is short of five, when the count does not divide, is the first: a skin opens the
smaller directory first, so the three left veiled are always the last three of the last directory, side by side.

#### `veilScript` {#symbol-veilscript}
- Type: function
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L415)
- Returns: [`ScriptedCommit`](#symbol-scriptedcommit)[]

##### `veilScript` — Summary
A separate history large enough that the 3D Structure picture veils what it cannot draw (2026-11-11), so that the
history's emphasis can be checked inside veils, for a picture that draws at most `limit` files within its skins
(`veilShape`). While `wide` stands, the picture's files pass the limit and the `big` bubble is veiled whole; once
`wide` is gone, `big` is open and the last three innermost directories of its last directory are veiled bubbles
within it. Each step touches one file of a veiled part, and the last deletes one.

#### `CHECKED_CONFIG` {#symbol-checked_config}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L435)

##### `CHECKED_CONFIG` — Summary
The lens of the checked sample, whose main file is its entry.

#### `CHECKED_SCRIPT` {#symbol-checked_script}
- Type: const
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L446)
- Returns: [`ScriptedCommit`](#symbol-scriptedcommit)[]

##### `CHECKED_SCRIPT` — Summary
A third script, of two commits, for what the history must read of any repository and hold itself to (2026-11-19):
a file git tracks although an ignore file names it, which a summary must keep as a checkout does; a module exporting
`$` and `$$`, names of punctuation only, which must be summarized; and a commit that adds a symbol. The test commits
the mirror the generator writes at the head, so that the history's last step can be held to it.

#### `buildRepository` {#symbol-buildrepository}
- Type: function
- Source: [source](../../../../../tests/integration/live-docs/scripted-repository.ts#L462)
- Parameters: `script`: [`ScriptedCommit`](#symbol-scriptedcommit)[]
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `node:child_process` - `execFileSync`
- `node:fs`
- `node:path`
- [`document.renderLiveDoc`](../../../packages/engine/src/live-docs/document.ts.mdmd.md#symbol-renderlivedoc)
- [`git.emptyGitConfigFile`](../../../packages/engine/src/live-docs/history/git.ts.mdmd.md#symbol-emptygitconfigfile)
<!-- LIVE-DOC:END Dependencies -->
