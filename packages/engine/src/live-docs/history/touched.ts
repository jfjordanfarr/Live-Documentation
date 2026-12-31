/**
 * Every change a repository ever took, but its merges: when, in what words, and which files came, changed and left with how
 * many of their lines. The history command follows the mainline and keeps what the code says at each step; this tells the
 * smaller steps between, and how large each was, from git's stored trees alone.
 */
import os from "node:os";

import { historyGit, spawnHistoryGit } from "./git";

/** A file and how many of its lines were touched; none for one that is not text. */
export type TouchedFile = [path: string, lines: number];
/** One change. */
export interface Change { at: number; words: string; came: TouchedFile[]; changed: TouchedFile[]; left: TouchedFile[] }

const ASK = ["diff-tree", "--stdin", "-r", "--root", "--raw", "--numstat", "-z", "--no-renames", "--no-ext-diff", "--no-textconv", "--format=%x01%cI%x02%s"];

/** What git wrote for {@link ASK}, one change after another in the order they were asked for. */
export function readChanges(text: string): Change[] {
  return text.split("\x01").slice(1).map(entry => {
    const end = entry.indexOf("\0"), [date, words] = (end < 0 ? entry : entry.slice(0, end)).split("\x02"), parts = (end < 0 ? "" : entry.slice(end + 1)).replace(/^\n/u, "").split("\0"), fate = new Map<string, string>(), lines = new Map<string, number>();
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i]; if (part.startsWith(":")) { fate.set(parts[++i], part.split(" ")[4][0]); continue; }
      const [more, less, ...at] = part.split("\t"); if (at.length) lines.set(at.join("\t"), (Number(more) || 0) + (Number(less) || 0));
    }
    const one: Change = { at: Date.parse(date), words: words ?? "", came: [], changed: [], left: [] };
    for (const [at, how] of fate) (how === "A" ? one.came : how === "D" ? one.left : one.changed).push([at, lines.get(at) ?? 0]);
    return one;
  });
}

/** Asks one git for some changes by their ids. */
const ask = (folder: string, ids: readonly string[]): Promise<Change[]> => new Promise((done, fail) => {
  const git = spawnHistoryGit(ASK, { cwd: folder }), parts: Buffer[] = [], said: Buffer[] = [];
  git.stdout.on("data", (part: Buffer) => parts.push(part)); git.stderr.on("data", (part: Buffer) => said.push(part)); git.on("error", fail); git.stdin.on("error", () => undefined);
  git.on("close", code => { if (code === 0) done(readChanges(Buffer.concat(parts).toString("utf8"))); else fail(new Error(`git diff-tree ended with ${code}: ${Buffer.concat(said).toString("utf8").trim()}`)); });
  git.stdin.end(`${ids.join("\n")}\n`);
});

/**
 * Every change but the merges up to the last commit of the repository a folder lies in, oldest first, and the folder's own path
 * in it, ending in a slash, or nothing where it is its root. Counting lines is slow, so several gits count at once.
 */
export async function changesOf(folder: string): Promise<{ inside: string; changes: Change[] }> {
  const inside = (await historyGit(["rev-parse", "--show-prefix"], { cwd: folder })).trim(), ids = (await historyGit(["rev-list", "--reverse", "--no-merges", "HEAD"], { cwd: folder })).split("\n").filter(Boolean);
  const hands = Math.max(1, Math.min(14, os.availableParallelism() - 2)), share = Math.max(1, Math.ceil(ids.length / hands / 4)), told: Change[][] = [], jobs = Array.from({ length: Math.ceil(ids.length / share) }, (_, i) => i);
  await Promise.all(Array.from({ length: hands }, async () => { for (let i = jobs.shift(); i !== undefined; i = jobs.shift()) told[i] = await ask(folder, ids.slice(i * share, (i + 1) * share)); }));
  return { inside, changes: told.flat() };
}
