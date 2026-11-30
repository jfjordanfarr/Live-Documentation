# The old branches and worktrees, compared with the day's branch

_A record of 2026-11-30 (the dev day of 2026-11-29): historical. As written it removed nothing and decided nothing; its last section tells what was removed later that day, at the owner's word._

Besides `main` and the day's own, the working copy held 34 local branches from earlier days when this was measured, and ten worktrees of theirs taking about 14 GB (the volume had 880 GB free, so room is not the reason to act). Before any of them is removed, each was compared with the day's branch, `day/2026-11-29` at `9f0449acc`, by [compare.mjs](compare.mjs); its output is [compared.txt](compared.txt). The two worktrees of builders at work that night were left out.

## What was compared

For every file a branch changed since it left the day's history, one of three things is true: the day's branch holds the same content; it held exactly that content at some commit since and has changed it (landed, and changed since); or it never held the file in that form. A commit is also counted as having an equal patch on the day's branch or not, as `git cherry` tells it.

## What it shows

- **Six branches hold nothing the day's branch lacks:** the earlier days' own, `day/2026-11-21` to `day/2026-11-27`.
- **Fifteen builders' branches hold only content that landed,** the same or changed since. None has a worktree: the branches ending `a069f07f046ffe1b6`, `a0dee84f8896c6bcc`, `a1a7e0784afb85ebe`, `a2817030dfed1ffd7`, `a355833c53ded4750`, `a39ded1f924ab596a`, `a39ff401bf2db4069`, `a4bcc8d5e1325a566`, `a4efa650656a29c17`, `a51bc54c8f6c6e9fa`, `a677d1c6e44f076b6`, `a6faa9508e0419bae`, `a7a79bbb208b33499`, `a85e3b36f033509fc` and `ae558e5dc7eec3dd2`. Their commits are not ancestors of the day's branch, so git does not call them merged; their content is there.
- **Thirteen branches hold files the day's branch never held in that form,** and all ten worktrees are among them: `history-fast-joined` (1 file), `press-landing` (8), `trial/still-pointer` (43), and the builders' branches ending `a0b2c5b5a7e70e933` (9), `a1379fe6a36711cb1` (9), `a2b35813d4764cac9` (9), `a3ede7b7e878b89ba` (49), `a44cc0ec97fd43b94` (48), `a60d7d862eb837be2` (10), `ac4457f22534d6432` (4), `ac88c01156dbab6d0` (1), `af60447013c08530c` (1) and `afabd6e49523ee996` (48). The files and each branch's commits are listed at the end of [compared.txt](compared.txt).

## What it does not show

"Never in that form" is not "lost". A change that landed after a further round, or through a merge whose conflicts were resolved, stands on the day's branch in another form; a trial built for comparison was never meant to land; a probe's record may have been rewritten before it was committed. Telling these apart takes reading each of the thirteen against the record of its day, and that was not done. Nothing was removed.

## Follow-up, 2026-11-30: the fifteen removed at the owner's word

Asked whether the fifteen builders' branches that hold only landed content might be removed, the owner answered on 2026-11-30 ([Turn 10](../../2026-11-29.1.record.md#turn-10)): "Yes please, let's clean up." Before removing them root ran [compare.mjs](compare.mjs) again against the day's branch as it then stood (`1a8081e1e`): the same fifteen, each with no file the day's branch never held and no worktree. They were then removed, one `git branch -D` each, at 14:14 UTC. [removed.txt](removed.txt) lists each branch with its last commit and that commit's date, so that any can be named again from its commit while git still holds the objects.

Left as they were: the six earlier day branches, which the question did not cover, and the thirteen branches that hold files never landed in that form, with their ten worktrees.
