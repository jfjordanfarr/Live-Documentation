/** The changes between the steps of a history, read from repositories made for each case. */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { emptyGitConfigFile } from "./git";
import { changesOf } from "./touched";

const scratch = mkdtempSync(path.join(os.tmpdir(), "touched-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let hour = 0;
const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid", GIT_COMMITTER_DATE: `2026-01-01T${String(hour).padStart(2, "0")}:00:00Z` } });
const commit = (root: string, words: string): void => { hour++; git(root, "add", "-A"); git(root, "commit", "-q", "-m", words); };

/** A name that git quotes, for its letter and its tab; Windows lets no file have a tab in its name. */
const ODD = process.platform === "win32" ? "a folder/ü tab.ts" : "a folder/ü\ttab.ts";

describe("the changes of a repository", () => {
  it("are told oldest first, each with what came, changed and left and how many lines of each, but no merge", async () => {
    const root = path.join(scratch, "whole"); mkdirSync(path.join(root, "a folder"), { recursive: true }); git(root, "init", "-q", "-b", "main");
    writeFileSync(path.join(root, "one.ts"), "1\n2\n3\n"); writeFileSync(path.join(root, ODD), "x\n"); commit(root, "Begin");
    git(root, "checkout", "-q", "-b", "side"); writeFileSync(path.join(root, "side.ts"), "s\n"); commit(root, "On the side");
    git(root, "checkout", "-q", "main"); writeFileSync(path.join(root, "one.ts"), "1\ntwo\n3\n4\n"); rmSync(path.join(root, ODD)); writeFileSync(path.join(root, "picture.bin"), Buffer.from([0, 1, 2, 0, 255])); commit(root, "Change: one, and more");
    hour++; git(root, "merge", "-q", "--no-ff", "-m", "Merge side", "side");
    const { inside, changes } = await changesOf(root);
    expect(inside).toBe("");
    expect(changes.map(({ words }) => words)).toEqual(["Begin", "On the side", "Change: one, and more"]);
    expect(changes[0]).toEqual({ at: Date.parse("2026-01-01T01:00:00Z"), words: "Begin", came: [[ODD, 1], ["one.ts", 3]], changed: [], left: [] });
    expect(changes[2]).toMatchObject({ came: [["picture.bin", 0]], changed: [["one.ts", 3]], left: [[ODD, 1]] });
  });

  it("are the whole repository's from a folder inside it, with where that folder lies", async () => {
    const root = path.join(scratch, "part"); mkdirSync(path.join(root, "in/here"), { recursive: true }); git(root, "init", "-q");
    writeFileSync(path.join(root, "in/here/a.ts"), "a\n"); commit(root, "Begin");
    const { inside, changes } = await changesOf(path.join(root, "in/here"));
    expect(inside).toBe("in/here/"); expect(changes[0].came).toEqual([["in/here/a.ts", 1]]);
  });
});
