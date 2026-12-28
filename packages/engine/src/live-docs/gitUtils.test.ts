import { execFileSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { detectChangedFiles, filesAgainstLastCommit, gitBlobId } from "./gitUtils";
import { emptyGitConfigFile } from "./history/git";

/**
 * Which files differ from the last commit, answered without git comparing a working file, held against git's own
 * answer: every case asks plain `git status` in the same folder and compares. Where the two differ by design, the case
 * shows git's answer too, so that the difference is a stated one.
 */

const scratch = mkdtempSync(path.join(os.tmpdir(), "changed-files-"));
const posix = process.platform !== "win32";

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

/** Git as a test sets a repository up and as the oracle answers: none of the person's configuration, a fixed author. */
const plainEnvironment: NodeJS.ProcessEnv = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, env: plainEnvironment, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

let counter = 0;

/** A repository of its own for one case; line endings are converted only where the case says so. */
function repository(autocrlf = "false", ...init: string[]): string {
  const root = path.join(scratch, `case-${counter++}`);
  mkdirSync(root);
  git(root, "init", "-q", ...init, ".");
  git(root, "config", "core.autocrlf", autocrlf);
  return root;
}

function write(root: string, name: string, text: string): void {
  mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
  writeFileSync(path.join(root, name), text);
}

/** Writes a file and moves its time on, so that git must read it to compare even where its size is the same. */
function edit(root: string, name: string, text: string): void {
  write(root, name, text);
  const later = new Date(statSync(path.join(root, name)).mtimeMs + 10_000);
  utimesSync(path.join(root, name), later, later);
}

function commitAll(root: string): void {
  git(root, "add", "-A");
  git(root, "commit", "-q", "-m", "one");
}

/** Git's own answer for the folder: every path `git status` names below it, a rename's both, from the folder. */
function byStatus(folder: string): string[] {
  const prefix = git(folder, "rev-parse", "--show-prefix").trim();
  const fields = git(folder, "status", "--porcelain=v1", "-z", "--untracked-files=all", "--", ".").split("\0");
  const names = new Set<string>();
  for (let index = 0; index < fields.length; index += 1) {
    const field = fields[index];
    if (field === "") continue;
    names.add(field.slice(3));
    if (/[RC]/u.test(field.slice(0, 2))) {
      index += 1;
      names.add(fields[index]);
    }
  }
  return [...names].map((name) => name.slice(prefix.length).replace(/\/$/u, "")).sort();
}

async function byReading(folder: string): Promise<string[]> {
  return [...(await detectChangedFiles(folder))].map((name) => name.replace(/\/$/u, "")).sort();
}

describe("the files that differ from the last commit", () => {
  it("are those git status names: edited, new, added, gone, moved, and never one that is ignored or the same", async () => {
    const root = repository();
    write(root, ".gitignore", "*.log\nbuilt/\n");
    for (const name of ["same.ts", "edit-same-size.ts", "edit-longer.ts", "gone.ts", "old.ts", "becomes-a-folder", "a folder/ünï code.ts", "deep/er/still.ts"]) {
      write(root, name, `export const value = "${name}";\n`);
    }
    commitAll(root);
    edit(root, "edit-same-size.ts", `export const value = "EDIT-SAME-SIZE.TS";\n`);
    edit(root, "edit-longer.ts", "export const value = 1;\nexport const more = 2;\n");
    edit(root, "a folder/ünï code.ts", "export const value = 3;\n");
    rmSync(path.join(root, "gone.ts"));
    git(root, "mv", "old.ts", "moved.ts");
    rmSync(path.join(root, "becomes-a-folder"));
    write(root, "becomes-a-folder/inside.ts", "export const inside = 1;\n");
    write(root, "new.ts", "export const fresh = 1;\n");
    write(root, "staged.ts", "export const staged = 1;\n");
    git(root, "add", "staged.ts");
    write(root, "noise.log", "ignored\n");
    write(root, "built/out.js", "ignored\n");

    const read = await byReading(root);
    expect(read).toEqual(byStatus(root));
    expect(read).toEqual(["a folder/ünï code.ts", "becomes-a-folder", "becomes-a-folder/inside.ts", "edit-longer.ts", "edit-same-size.ts", "gone.ts", "moved.ts", "new.ts", "old.ts", "staged.ts"]);
  });

  it("are named from the folder asked about, and none outside it, where the folder lies below its repository's root", async () => {
    const root = repository();
    write(root, "inside/src/a.ts", "export const a = 1;\n");
    write(root, "inside/b.ts", "export const b = 1;\n");
    write(root, "outside/c.ts", "export const c = 1;\n");
    commitAll(root);
    edit(root, "inside/src/a.ts", "export const a = 2;\n");
    edit(root, "outside/c.ts", "export const c = 2;\n");
    write(root, "outside/new.ts", "export const fresh = 1;\n");
    write(root, "inside/new.ts", "export const fresh = 1;\n");

    const read = await byReading(path.join(root, "inside"));
    expect(read).toEqual(byStatus(path.join(root, "inside")));
    expect(read).toEqual(["new.ts", "src/a.ts"]);
    // A folder the last commit does not hold at all: every file in it is new.
    write(root, "later/d.ts", "export const d = 1;\n");
    expect(await byReading(path.join(root, "later"))).toEqual(["d.ts"]);
  });

  it("are every file present where nothing is committed yet", async () => {
    const root = repository();
    write(root, ".gitignore", "*.log\n");
    write(root, "a.ts", "export const a = 1;\n");
    write(root, "b.ts", "export const b = 1;\n");
    write(root, "noise.log", "ignored\n");
    git(root, "add", "a.ts");

    const read = await byReading(root);
    expect(read).toEqual(byStatus(root));
    expect(read).toEqual([".gitignore", "a.ts", "b.ts"]);
  });

  it("agree with git status over seeded histories of edits, removals, additions and moves", async () => {
    for (const seed of [1, 2, 3]) {
      let state = seed * 2654435761;
      const random = (below: number): number => {
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        // The high bits: the low ones repeat so soon that a move staged by git never came up (until 2026-12-28).
        return Math.floor(state / 2 ** 32 * below);
      };
      const root = repository();
      write(root, ".gitignore", "skip-*\n");
      const names = Array.from({ length: 40 }, (_unused, index) => `d${index % 5}/f${index}.ts`);
      for (const name of names) {
        write(root, name, `export const value = ${random(1000)};\n`);
      }
      commitAll(root);
      for (const name of names) {
        switch (random(8)) {
          case 0: edit(root, name, `export const value = ${random(1000)}; // edited\n`); break;
          case 1: rmSync(path.join(root, name)); break;
          case 2: renameSync(path.join(root, name), path.join(root, `${name}.moved.ts`)); break;
          case 3: git(root, "mv", name, `${name}.staged.ts`); break;
          case 4: write(root, `${path.dirname(name)}/skip-${random(1000)}.ts`, "ignored\n"); break;
          case 5: write(root, `${name}.new.ts`, "export const fresh = 1;\n"); break;
          default: break;
        }
      }
      const read = await byReading(root);
      expect(read, `seed ${seed}`).toEqual(byStatus(root));
      expect(read.length, `seed ${seed}`).toBeGreaterThan(10);
    }
    // It starts git more than fifty times. GitHub's Windows machine once took longer than the usual five seconds for fewer.
  }, 30_000);

  it("are found in a repository whose ids are SHA-256", async () => {
    let root: string;
    try {
      root = repository("false", "--object-format=sha256");
    } catch {
      return; // A git that makes no such repository.
    }
    write(root, "a.ts", "export const a = 1;\n");
    write(root, "b.ts", "export const b = 1;\n");
    commitAll(root);
    edit(root, "a.ts", "export const a = 2;\n");
    expect(await byReading(root)).toEqual(byStatus(root));
    expect(await byReading(root)).toEqual(["a.ts"]);
  });

  it.runIf(posix)("compare a link by the path it names, and never read through it", async () => {
    const root = repository();
    const outside = path.join(scratch, `outside-${counter++}.txt`);
    writeFileSync(outside, "one\n");
    write(root, "a.ts", "export const a = 1;\n");
    write(root, "b.ts", "export const b = 1;\n");
    symlinkSync("a.ts", path.join(root, "kept"));
    symlinkSync("a.ts", path.join(root, "turned"));
    symlinkSync(outside, path.join(root, "out"));
    symlinkSync("a.ts", path.join(root, "made-a-file"));
    commitAll(root);
    rmSync(path.join(root, "turned"));
    symlinkSync("b.ts", path.join(root, "turned"));
    // What the link out of the folder names changes; the link does not.
    writeFileSync(outside, "two, and longer\n");
    rmSync(path.join(root, "made-a-file"));
    write(root, "made-a-file", "a.ts");

    const read = await byReading(root);
    expect(read).toEqual(byStatus(root));
    expect(read).toEqual(["made-a-file", "turned"]);
  });

  it("hold a text file unchanged that git wrote out with other line endings, and changed once it is edited", async () => {
    // As a clone on Windows stands by default: LF stored, CRLF written out by git itself.
    const converting = repository("true");
    for (const name of ["text.ts", "edited.ts", "rewritten.ts"]) {
      write(converting, name, "export const a = 1;\nexport const b = 2;\n");
    }
    write(converting, "data.bin", "one\ntwo\0three\n");
    commitAll(converting);
    for (const name of ["text.ts", "edited.ts", "rewritten.ts", "data.bin"]) {
      rmSync(path.join(converting, name));
    }
    git(converting, "checkout", "--", ".");
    expect(readFileSync(path.join(converting, "text.ts"), "utf8")).toBe("export const a = 1;\r\nexport const b = 2;\r\n");
    expect(byStatus(converting)).toEqual([]);
    expect(await byReading(converting)).toEqual([]);

    edit(converting, "edited.ts", "export const a = 1;\r\nexport const b = 3;\r\n");
    // Not text, so git converts nothing in it: the same bytes with CRLF are another file.
    edit(converting, "data.bin", "one\r\ntwo\0three\r\n");
    expect(await byReading(converting)).toEqual(byStatus(converting));
    expect(await byReading(converting)).toEqual(["data.bin", "edited.ts"]);

    // A stated difference: line endings alone rewritten after git wrote the file. Git status names the file by its
    // size and reads no further, though git's own comparison of the contents finds nothing; here it is unchanged.
    edit(converting, "rewritten.ts", "export const a = 1;\nexport const b = 2;\n");
    expect(byStatus(converting)).toEqual(["data.bin", "edited.ts", "rewritten.ts"]);
    expect(git(converting, "diff", "--stat", "--", "rewritten.ts")).toBe("");
    expect(await byReading(converting)).toEqual(["data.bin", "edited.ts"]);

    // Where git converts nothing, other line endings are other bytes.
    const plain = repository("false");
    write(plain, "text.ts", "export const a = 1;\nexport const b = 2;\n");
    commitAll(plain);
    edit(plain, "text.ts", "export const a = 1;\r\nexport const b = 2;\r\n");
    expect(await byReading(plain)).toEqual(byStatus(plain));
    expect(await byReading(plain)).toEqual(["text.ts"]);
  });

  it("differ from git status in stated ways: a staged change undone, the executable bit alone, a nested repository", async () => {
    const root = repository();
    write(root, "undone.ts", "export const a = 1;\n");
    write(root, "tool.sh", "#!/bin/sh\n");
    commitAll(root);
    const nested = path.join(root, "nested");
    mkdirSync(nested);
    git(nested, "init", "-q", ".");
    write(nested, "inner.ts", "export const inner = 1;\n");
    git(nested, "add", "inner.ts");
    git(nested, "commit", "-q", "-m", "inner");
    git(root, "add", "nested");
    git(root, "commit", "-q", "-m", "two");

    edit(root, "undone.ts", "export const a = 2;\n");
    git(root, "add", "undone.ts");
    edit(root, "undone.ts", "export const a = 1;\n");
    if (posix) chmodSync(path.join(root, "tool.sh"), 0o755);
    edit(nested, "inner.ts", "export const inner = 2;\n");

    const pinnedSha = git(nested, "rev-parse", "HEAD").trim();
    expect(byStatus(root)).toEqual(posix ? ["nested", "tool.sh", "undone.ts"] : ["nested", "undone.ts"]);
    // Un-bumped submodule stays out of `changed` and is reported honestly in `notCompared` with its pinned SHA.
    const against = await filesAgainstLastCommit(root);
    expect([...against.changed]).toEqual([]);
    expect([...against.notCompared]).toEqual([["nested", `separate repository (working copy not compared; pinned at ${pinnedSha.slice(0, 8)})`]]);
    expect(await byReading(root)).toEqual(["nested"]);

    // A staged 160000 bump moves `nested` into `changed`.
    git(nested, "add", "inner.ts");
    git(nested, "commit", "-q", "-m", "inner-2");
    git(root, "add", "nested");
    const bumped = await filesAgainstLastCommit(root);
    expect([...bumped.changed]).toEqual(["nested"]);
    expect(bumped.notCompared.has("nested")).toBe(false);

    // Removing the staged 160000 entry also puts `nested` in `changed`.
    git(root, "rm", "-f", "--cached", "-q", "nested");
    const removed = await filesAgainstLastCommit(root);
    expect([...removed.changed]).toEqual(["nested"]);
    expect(removed.notCompared.has("nested")).toBe(false);
  });

  it.runIf(posix)("say a file was not compared, and why, where git stores another form of it than its bytes: no filter is run to find out", async () => {
    // As Git LFS stores a pointer in place of a large file. Whether such a file stands as committed only the filter
    // could say, and the filter is the folder's program.
    const root = repository();
    git(root, "config", "filter.upper.clean", "tr a-z A-Z");
    write(root, ".gitattributes", "*.txt filter=upper\n*.utf16 working-tree-encoding=UTF-16LE\n*.id ident\n");
    write(root, "filtered.txt", "stored in capitals\n");
    write(root, "edited.txt", "stored in capitals too\n");
    write(root, "kept.id", "$Id$\n");
    write(root, "plain.ts", "export const a = 1;\n");
    commitAll(root);
    expect(git(root, "cat-file", "blob", "HEAD:filtered.txt")).toBe("STORED IN CAPITALS\n");
    // Git itself writes the `$Id$` line out with the file's id in it.
    rmSync(path.join(root, "kept.id"));
    git(root, "checkout", "--", "kept.id");
    expect(readFileSync(path.join(root, "kept.id"), "utf8")).toMatch(/^\$Id: [0-9a-f]{40} \$\n$/u);
    edit(root, "edited.txt", "edited, and stored in capitals\n");
    edit(root, "plain.ts", "export const a = 2;\n");

    expect(byStatus(root)).toEqual(["edited.txt", "plain.ts"]);
    const against = await filesAgainstLastCommit(root);
    expect([...against.changed]).toEqual(["plain.ts"]);
    expect(new Map([...against.notCompared].sort())).toEqual(new Map([
      ["edited.txt", "git stores it through the filter upper"],
      ["filtered.txt", "git stores it through the filter upper"],
      ["kept.id", "git stores it with its $Id$ line rewritten"]
    ]));
    // For --changed each counts as changed: a regeneration, and no file wrongly called unchanged.
    expect(await byReading(root)).toEqual(["edited.txt", "filtered.txt", "kept.id", "plain.ts"]);

    // A file of such a kind whose bytes are the stored ones is simply unchanged.
    write(root, "pointer.txt", "ALREADY IN CAPITALS\n");
    git(root, "add", "pointer.txt");
    git(root, "commit", "-q", "-m", "two");
    expect((await filesAgainstLastCommit(root)).notCompared.has("pointer.txt")).toBe(false);
  });

  it("hold line endings as the file's own attributes say git does, whatever core.autocrlf says", async () => {
    const root = repository("false");
    write(root, ".gitattributes", "*.crlf text eol=crlf\n*.auto text=auto\n*.bin -text\n");
    for (const name of ["written.crlf", "edited.crlf", "written.auto", "data.bin", "plain.ts"]) {
      write(root, name, "one\ntwo\n");
    }
    commitAll(root);
    // Git writes the first out with CRLF by its attribute; the others are rewritten with CRLF by hand.
    for (const name of ["written.crlf", "edited.crlf"]) rmSync(path.join(root, name));
    git(root, "checkout", "--", ".");
    expect(readFileSync(path.join(root, "written.crlf"), "utf8")).toBe("one\r\ntwo\r\n");
    expect(await byReading(root)).toEqual(byStatus(root));
    expect(await byReading(root)).toEqual([]);

    edit(root, "edited.crlf", "one\r\nthree\r\n");
    edit(root, "data.bin", "one\r\ntwo\r\n");
    edit(root, "plain.ts", "one\r\ntwo\r\n");
    expect(await byReading(root)).toEqual(byStatus(root));
    // Text by its attribute and really edited; not text, so other bytes; and no attribute where git converts nothing.
    expect(await byReading(root)).toEqual(["data.bin", "edited.crlf", "plain.ts"]);

    // Text by `text=auto`, line endings alone rewritten: unchanged here, as under core.autocrlf (git status names it by its size).
    edit(root, "written.auto", "one\r\ntwo\r\n");
    expect(git(root, "diff", "--stat", "--", "written.auto")).toBe("");
    expect(await byReading(root)).toEqual(["data.bin", "edited.crlf", "plain.ts"]);
  });

  it("read only the folders and files asked about, and name only what lies in them", async () => {
    const root = repository();
    write(root, "packages/a/src/one.ts", "export const one = 1;\n");
    write(root, "packages/a/src/same.ts", "export const same = 1;\n");
    write(root, "packages/b/two.ts", "export const two = 1;\n");
    write(root, "elsewhere/three.ts", "export const three = 1;\n");
    write(root, "settings.json", "{}\n");
    commitAll(root);
    edit(root, "packages/a/src/one.ts", "export const one = 2;\n");
    edit(root, "packages/b/two.ts", "export const two = 2;\n");
    edit(root, "elsewhere/three.ts", "export const three = 2;\n");
    edit(root, "settings.json", "{ }\n");
    write(root, "packages/a/new.ts", "export const fresh = 1;\n");
    write(root, "elsewhere/new.ts", "export const fresh = 1;\n");
    // A file outside what is asked about that cannot be read is never opened.
    if (posix) chmodSync(path.join(root, "elsewhere/three.ts"), 0o000);

    const against = await filesAgainstLastCommit(root, { within: ["packages/a", "settings.json"] });
    expect([...against.changed].sort()).toEqual(["packages/a/new.ts", "packages/a/src/one.ts", "settings.json"]);
    expect(against.notCompared.size).toBe(0);
    if (posix) chmodSync(path.join(root, "elsewhere/three.ts"), 0o644);
  });

  it("give bytes the id git gives them as a blob", () => {
    const root = repository();
    write(root, "a.ts", "export const a = 1;\n");
    commitAll(root);
    const id = git(root, "rev-parse", "HEAD:a.ts").trim();
    expect(gitBlobId(Buffer.from("export const a = 1;\n"), id)).toBe(id);
    expect(gitBlobId(Buffer.from("export const a = 1;\n"))).toBe(id);
    expect(gitBlobId(Buffer.from("export const a = 2;\n"), id)).not.toBe(id);
  });

  it("fail where git cannot say what is committed, rather than calling the folder unchanged", async () => {
    const outside = path.join(scratch, `no-repository-${counter++}`);
    mkdirSync(outside);
    writeFileSync(path.join(outside, ".git"), "gitdir: /missing/changed-files-git-directory\n");
    await expect(detectChangedFiles(outside)).rejects.toThrow(/Cannot use --changed.*Git status failed/u);
  });
});
