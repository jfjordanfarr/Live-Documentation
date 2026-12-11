/**
 * Shared test harness for proving that bringing a history working tree forward
 * (`WorkingTree.bringTo`) produces the exact same tree as writing it anew
 * (`writeStoredTree`), byte for byte, mode for mode, and folder for folder.
 *
 * Extracted so sample-workspace and repository-history suites run on separate
 * Vitest workers without competing on one Node event loop or libuv thread pool.
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { expect } from "vitest";

import type { LiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import { openGitRepository, writeStoredTree } from "../../../packages/engine/src/live-docs/history/git";
import type { WorkingTree } from "../../../packages/engine/src/live-docs/history/versionControl";
import { treeOptions } from "../../../packages/generator/src/history/summarizeChange";
import { FIXTURE_GIT_ENV } from "./scripted-repository";

/** Runs git synchronously inside a fixture or repository using the deterministic fixture environment. */
export function git(repository: string, args: string[]): string {
  return execFileSync("git", args, { cwd: repository, env: FIXTURE_GIT_ENV, encoding: "utf8", maxBuffer: 1 << 28 }).trim();
}

/** Stages everything in `repository`, commits with `message`, and returns the resulting commit SHA. */
export function commitAll(repository: string, message: string): string {
  git(repository, ["add", "--all", "--force"]);
  git(repository, ["commit", "--quiet", "--allow-empty", "-m", message]);
  return git(repository, ["rev-parse", "HEAD"]);
}

/** Every entry under a folder, by its path relative to it: a folder, or a file with its executable bit and the hash of its bytes. */
export function snapshot(folder: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const entry of fs.readdirSync(folder, { recursive: true, withFileTypes: true })) {
    const file = path.join(entry.parentPath, entry.name);
    const relative = path.relative(folder, file).split(path.sep).join("/");
    if (entry.isDirectory()) found.set(relative, "folder");
    else if (entry.isFile()) found.set(relative, `file ${(fs.statSync(file).mode & 0o111) !== 0 ? "executable" : "plain"} ${createHash("sha256").update(fs.readFileSync(file)).digest("hex")}`);
    else found.set(relative, "other");
  }
  return found;
}

/** The tree written anew for a change, as the oracle: what stands, and what was left out. */
async function writtenAnew(privateTemporary: string, repository: string, change: string, configuration: LiveDocumentationConfig): Promise<{ entries: Map<string, string>; unwritten: unknown[] }> {
  const directory = path.join(fs.mkdtempSync(path.join(privateTemporary, "anew-")), "tree");
  fs.mkdirSync(directory);
  // The git directory as the command finds it: in a linked worktree, as this repository's checkout may be, `.git` is a file.
  const store = git(repository, ["rev-parse", "--path-format=absolute", "--git-common-dir"]).trim();
  const unwritten = await writeStoredTree(store, change, directory, treeOptions(configuration, directory));
  const entries = snapshot(directory);
  fs.rmSync(path.dirname(directory), { recursive: true, force: true });
  return { entries, unwritten };
}

/** Brings a tree along the changes, each brought tree held to the one written anew, with `between` run over each tree before the next. */
export async function holdAlong(
  privateTemporary: string,
  repository: string,
  changes: readonly string[],
  configuration: LiveDocumentationConfig,
  between: (tree: WorkingTree) => Promise<void>
): Promise<{ forward: number; clashes: number }> {
  const versionControl = await openGitRepository(repository);
  const folder = fs.mkdtempSync(path.join(privateTemporary, "along-"));
  let forward = 0;
  // The changes whose tree written anew meets a name this disk takes for another's (on Windows and macOS, `A.ts` beside
  // `a.ts`), where a tree is rightly not brought forward: the counts hold on a disk that folds case and on one that does not.
  let clashes = 0;
  const directory = path.join(folder, "tree00");
  let tree = await versionControl.workingTree(changes[0], directory, treeOptions(configuration, directory));
  try {
    for (let index = 1; index < changes.length; index += 1) {
      await between(tree);
      const before = tree.root;
      const [, oracle] = await Promise.all([
        tree.bringTo(changes[index], treeOptions(configuration, tree.root)).then((nextTree) => {
          tree = nextTree;
          return nextTree;
        }),
        writtenAnew(privateTemporary, repository, changes[index], configuration)
      ]);
      if (tree.broughtForward) forward += 1;
      if ((oracle.unwritten as Array<{ reason: string }>).some((entry) => entry.reason.includes("on this disk, which takes the two names for one"))) clashes += 1;
      const brought = snapshot(tree.root);
      const label = `${changes[index - 1].slice(0, 8)} -> ${changes[index].slice(0, 8)}`;
      expect([...brought.keys()].filter((entry) => !oracle.entries.has(entry)), `${label}: entries the brought tree holds and the new one does not`).toEqual([]);
      expect([...oracle.entries.keys()].filter((entry) => !brought.has(entry)), `${label}: entries the new tree holds and the brought one does not`).toEqual([]);
      for (const [entry, value] of oracle.entries) expect(brought.get(entry), `${label}: ${entry}`).toBe(value);
      expect(tree.unwritten, `${label}: the entries left out`).toEqual(oracle.unwritten);
      // A tree brought forward stays in its folder; one written anew stands in a fresh folder of a name as long, and the
      // old one, which nothing here holds, is gone at once. Nothing else stands there but the tree's index.
      const name = path.basename(tree.root);
      if (tree.broughtForward) expect(tree.root, `${label}: the tree's folder`).toBe(before);
      else expect(name, `${label}: the fresh folder's name`).toHaveLength(path.basename(before).length);
      expect(fs.readdirSync(folder).sort(), `${label}: the folder holding the trees`).toEqual([name, `${name}.index`]);
    }
  } finally {
    await tree.remove();
    fs.rmSync(folder, { recursive: true, force: true });
  }
  return { forward, clashes };
}

/** Creates a private temporary directory for a forward-tree suite, to be removed in `afterAll`. */
export function makePrivateTemporary(prefix = "lf-"): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}
