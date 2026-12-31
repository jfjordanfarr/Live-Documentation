/** What a repository stood on at each change, read from repositories made for each case. */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { lockedFor, type LockFile } from "../lockFiles";
import { emptyGitConfigFile } from "./git";
import { locksAt, locksIn } from "./locks";

const scratch = mkdtempSync(path.join(os.tmpdir(), "locks-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" } });
const commit = (root: string, words: string): string => { git(root, "add", "-A"); git(root, "commit", "-q", "-m", words); return git(root, "rev-parse", "HEAD").trim(); };
const npm = (versions: Record<string, string>): string => JSON.stringify({ packages: { "": { dependencies: versions }, ...Object.fromEntries(Object.entries(versions).map(([name, version]) => [`node_modules/${name}`, { version }])) } });
const said = (lock: LockFile | null, folder: string, name: string): string | undefined => lock?.packages.get(lockedFor(lock, folder, name) ?? "")?.version;

describe("the lock files of a repository", () => {
  const root = path.join(scratch, "one"), part = path.join(root, "a part"); mkdirSync(part, { recursive: true }); git(root, "init", "-q", "-b", "main");
  writeFileSync(path.join(root, "a.ts"), "a\n"); const first = commit(root, "Begin"); writeFileSync(path.join(root, "package-lock.json"), npm({ web: "1.0.0" })); const second = commit(root, "Lock"); writeFileSync(path.join(root, "package-lock.json"), npm({ web: "2.0.0", small: "1.0.0" })); writeFileSync(path.join(part, "package-lock.json"), npm({ web: "9.0.0" })); const third = commit(root, "Lock more"); writeFileSync(path.join(root, "package-lock.json"), "{ not one"); const fourth = commit(root, "Break it");

  it("are read as they stood at each change, in every folder that is asked about", async () => {
    const { locks, unread } = await locksAt(root, [{ commit: first, folders: ["", "a part"] }, { commit: second, folders: ["", "a part"] }, { commit: third, folders: ["", "a part"] }, { commit: third, folders: ["a part"] }, { commit: third, folders: [] }]);
    expect(locks[0]).toBeNull(); expect(locks[4]).toBeNull(); expect(unread).toEqual([]);
    expect(said(locks[1], "", "web")).toBe("1.0.0"); expect(said(locks[2], "", "web")).toBe("2.0.0"); expect(said(locks[2], "", "small")).toBe("1.0.0"); expect(said(locks[2], "a part", "web")).toBe("9.0.0"); expect(said(locks[3], "", "web")).toBeUndefined(); expect(said(locks[3], "a part", "web")).toBe("9.0.0");
  });
  it("are told apart from one that is there and cannot be read", async () => { expect(await locksAt(root, [{ commit: fourth, folders: [""] }])).toEqual({ locks: [null], unread: ["package-lock.json"] }); });
  it("are found from a folder inside the repository by where that folder lies in it", async () => { const { locks } = await locksAt(part, [{ commit: third, folders: [""] }]); expect(said(locks[0], "", "web")).toBe("9.0.0"); });
  it("are read from the folder as it is now, and never through a link", async () => {
    const now = path.join(scratch, "now"); mkdirSync(path.join(now, "linked"), { recursive: true }); writeFileSync(path.join(now, "package-lock.json"), npm({ web: "3.0.0" })); if (process.platform !== "win32") symlinkSync(path.join(now, "package-lock.json"), path.join(now, "linked", "package-lock.json"));
    const { lock, unread } = await locksIn(now, ["", "linked", "gone"]); expect(said(lock, "", "web")).toBe("3.0.0"); expect(said(lock, "linked", "web")).toBeUndefined(); expect(unread).toEqual([]);
  });
});
