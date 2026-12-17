/**
 * The files an audit reads: what its patterns match in the workspace, less what git ignores, found without reading the
 * folders git ignores whole.
 *
 * @remarks
 * The audits match their patterns over the whole workspace and leave out what git ignores, so that a checkout's ignored
 * copies of the repository, builds and caches are never audited. Until 2026-11-20 the walk read every one of those
 * folders file by file only to throw the files away: in the main checkout, with its builders' worktrees under
 * `.claude/worktrees/`, the markdown audit took 19.5 s where a clean worktree took 2.1 s. Now git is asked what it
 * ignores (`gitIgnores` in the engine, where discovery asks the same) before the walk, which reads the folders it
 * ignores whole as empty, and again after it, to judge the files found; where a folder left unread is not ignored whole
 * by the second listing, the walk is made again by it. Git is never invoked inside a nested repository or through a
 * symlink (since 2026-12-17): for `unjudged` paths (beneath a nested `.git` or a symlink) and `outside` paths (in a
 * workspace outside any repository), plain-text `.gitignore` files across the folder hierarchy are consulted via
 * `leftOutByIgnoreRules`; where outer git itself cannot answer, the walk is whole and every file found is read. Either
 * `unjudged` paths or an unanswered outer git call is told to `warn`. An unreadable folder stops the audit unless outer
 * git or a plain-text `.gitignore` rule ignores the folder itself, when it is passed over as its files would have been.
 * This module was the helpers' first home, under `scripts/`, so that the audits' first change moved no key of the
 * history's cache.
 *
 * The records of the measurements and the cases: the probe of 2026-11-20 under
 * `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/walk-prune/`.
 *
 * @module
 */
import { globSync } from "glob";
import path from "node:path";

import { machineFailure } from "@live-documentation/engine/live-docs/processMark";
import { foldersReadAsEmpty, gitIgnores, leftOutByIgnoreRules, type GitUnanswered } from "@live-documentation/engine/tooling/gitIgnored";

/**
 * The files the patterns match under `workspaceRoot` and git does not ignore, as absolute paths, sorted; every file
 * they match when git cannot answer. Each pattern is matched by itself, with `ignoreGlobs` left out of the walk, as the
 * audits always matched them.
 */
export function auditedFiles(
  workspaceRoot: string,
  patterns: readonly string[],
  ignoreGlobs: readonly string[],
  warn: (message: string) => void = (message) => console.warn(message)
): string[] {
  // A folder whose read fails for a cause of the machine's, by its workspace-relative path, with the failure.
  let unreadable = new Map<string, NodeJS.ErrnoException>();
  const walk = (unread: ReadonlySet<string> | undefined): Map<string, string> => {
    unreadable = new Map();
    const fs = foldersReadAsEmpty(workspaceRoot, unread ?? new Set(), (error) => {
      if (machineFailure(error) && error.code !== "ENOENT") unreadable.set(path.relative(workspaceRoot, path.resolve(workspaceRoot, error.path ?? "")).split(path.sep).join("/"), error);
    });
    const discovered = new Map<string, string>();
    for (const pattern of patterns) {
      for (const match of globSync(pattern, { cwd: workspaceRoot, ignore: [...ignoreGlobs], nodir: true, dot: true, fs })) {
        const absolute = path.resolve(workspaceRoot, match);
        discovered.set(absolute, path.relative(workspaceRoot, absolute).split(path.sep).join("/"));
      }
    }
    return discovered;
  };
  let unanswered: GitUnanswered | undefined;
  const told = (why: GitUnanswered): void => {
    unanswered = why;
  };
  const pruning = gitIgnores(workspaceRoot, told);
  let discovered = walk(pruning?.folders);
  // Judged by a listing taken after the walk, as discovery judges; where a folder left unread is not ignored whole by
  // it, or it fails, the walk is made again with its folders unread, or whole.
  const judging = pruning && gitIgnores(workspaceRoot, told);
  const unread = [...(pruning?.folders ?? [])];
  if (unread.length > 0 && judging?.answer(unread).ignored.size !== unread.length) discovered = walk(judging?.folders);
  if (!judging && unanswered) {
    warn(`git could not be asked what it ignores in ${workspaceRoot}${pruning ? " after the walk" : ""} (${unanswered.reason}): every file found is audited.`);
  }
  // An unreadable folder is passed over when outer git ignores it or (for unjudged/outside folders) a plain-text
  // `.gitignore` rule ignores the folder itself; any other stops the audit, keeping the system's failure as its cause.
  const folders = judging?.answer([...unreadable.keys()]);
  const plainFolderCandidates = folders ? [...folders.unjudged, ...folders.outside] : [];
  const plainIgnoredFolders = plainFolderCandidates.length > 0
    ? leftOutByIgnoreRules(workspaceRoot, plainFolderCandidates, { folders: true })
    : undefined;
  const kept = [...unreadable].find(([relative]) => !folders?.ignored.has(relative) && !plainIgnoredFolders?.has(relative));
  if (kept) {
    throw new Error(`cannot read the folder ${path.resolve(workspaceRoot, kept[0])} (${kept[1].message}), and the audit cannot tell that everything in it would be left out: make it readable, name it in the audit's ignore globs, or ignore the folder itself in .gitignore (or the repository's git).`, { cause: kept[1] });
  }
  const answer = judging?.answer([...discovered.values()]);
  const plainFileCandidates = answer ? [...answer.unjudged, ...answer.outside] : [];
  const plainIgnoredFiles = plainFileCandidates.length > 0
    ? leftOutByIgnoreRules(workspaceRoot, plainFileCandidates)
    : undefined;
  if (answer && answer.unjudged.size > 0) {
    const [first] = answer.unjudged;
    warn(`git cannot say what it ignores of ${answer.unjudged.size} file(s), such as ${first}, reached through a link or in a nested repository: plain-text .gitignore files are read instead (files ignored only via a nested repository's .git/info/exclude are still audited).`);
  }
  return [...discovered.keys()].filter((absolute) => {
    const relative = discovered.get(absolute) ?? "";
    return !answer?.ignored.has(relative) && !plainIgnoredFiles?.has(relative);
  }).sort();
}
