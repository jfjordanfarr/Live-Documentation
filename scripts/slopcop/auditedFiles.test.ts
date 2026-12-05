import childProcess, { spawnSync } from "node:child_process";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { machineFailure } from "@live-documentation/engine/live-docs/processMark";
import { gitIgnores } from "@live-documentation/engine/tooling/gitIgnored";

import { auditedFiles } from "./auditedFiles";

/**
 * Every case names the files it expects, written out from what git itself says of the repository it makes (`git
 * status --ignored`). Until the review of the third form (2026-11-20) each case was also held to an oracle, the old
 * full walk judged by `withoutGitIgnored`; since that judging came to read the very listing the audits read, the
 * oracle graded the code by itself, and it is gone: the written lists are the cases' only measure.
 */
const foldersGitIgnoresWhole = (root: string): ReadonlySet<string> => gitIgnores(root)?.folders ?? new Set();

const folders: string[] = [];
// The variables a case sets, restored one by one: the process's own environment is the one git is started with.
const environment = { PATH: process.env.PATH, GIT_CONFIG_GLOBAL: process.env.GIT_CONFIG_GLOBAL };
afterEach(() => {
  for (const folder of folders.splice(0)) fs.rmSync(folder, { recursive: true, force: true });
  for (const [name, value] of Object.entries(environment)) {
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

function workspace(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "audited-files-"));
  folders.push(root);
  return root;
}

function write(root: string, files: Record<string, string>): void {
  for (const [relative, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
    fs.writeFileSync(path.join(root, relative), text);
  }
}

function git(root: string, ...args: string[]): void {
  const result = spawnSync("git", ["-C", root, "-c", "user.email=test@example.com", "-c", "user.name=test", ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
}

/** The audited files as workspace-relative paths. */
function audited(root: string, patterns = ["**/*.md"], ignoreGlobs = ["**/node_modules/**"]): string[] {
  return auditedFiles(root, patterns, ignoreGlobs).map((file) => path.relative(root, file).split(path.sep).join("/"));
}

describe("auditedFiles", () => {
  it("never reads a folder git ignores whole, and reads one that holds a tracked file", () => {
    const root = workspace();
    write(root, { ".gitignore": "build/\nmixed/\n", "README.md": "", "build/deep/a.md": "", "mixed/kept.md": "", "mixed/sub/b.md": "" });
    git(root, "init", "-q");
    git(root, "add", "-f", "mixed/kept.md");
    // Every folder the shortened walk reads, it reads through the file system it hands glob, which reads the others
    // with `fs.readdirSync`; a walk that shortened nothing would read none through it, and is red here too.
    const read = new Set<string>();
    const readdirSync = fs.readdirSync;
    const spy = vi.spyOn(fs, "readdirSync").mockImplementation(((...args: unknown[]) => {
      read.add(path.relative(root, String(args[0])).split(path.sep).join("/"));
      return Reflect.apply(readdirSync, fs, args);
    }) as unknown as typeof fs.readdirSync);
    let files: string[];
    try {
      files = auditedFiles(root, ["**/*.md"], ["**/.git/**"]);
    } finally {
      spy.mockRestore();
    }
    expect(files).toEqual([path.join(root, "README.md"), path.join(root, "mixed", "kept.md")]);
    expect([...read].sort()).toEqual(["", "mixed"]);
  });

  it("leaves out what every kind of excludes file ignores, keeps a tracked file inside an ignored folder, and walks no folder git ignores whole", () => {
    const root = workspace();
    const globalExcludes = path.join(workspace(), "excludes");
    fs.writeFileSync(globalExcludes, "global/\n");
    const globalConfig = path.join(path.dirname(globalExcludes), "gitconfig");
    // Git parses backslashes in gitconfig values as escape sequences, so write forward slashes on Windows.
    fs.writeFileSync(globalConfig, `[core]\n\texcludesFile = ${globalExcludes.split(path.sep).join("/")}\n`);
    process.env.GIT_CONFIG_GLOBAL = globalConfig;
    write(root, {
      ".gitignore": "build/\nmixed/\n*.log.md\n",
      "build/a.md": "", "build/deep/b.md": "",
      "mixed/kept.md": "", "mixed/dropped.md": "", "mixed/sub/c.md": "",
      "only-logs/x.log.md": "",
      "part/x.log.md": "", "part/kept.md": "",
      "sub/.gitignore": "local/\n", "sub/local/d.md": "", "sub/kept.md": "",
      "excluded/e.md": "", "global/g.md": "", "README.md": ""
    });
    git(root, "init", "-q");
    fs.appendFileSync(path.join(root, ".git", "info", "exclude"), "excluded/\n");
    git(root, "add", "-f", "mixed/kept.md");

    expect(audited(root)).toEqual(["README.md", "mixed/kept.md", "part/kept.md", "sub/kept.md"]);
    // A folder that holds a tracked file is walked, and what is ignored inside it is named by itself.
    expect([...foldersGitIgnoresWhole(root)].sort()).toEqual(["build", "excluded", "global", "mixed/sub", "only-logs", "sub/local"]);
  });

  it("does not walk a nested repository or a worktree inside an ignored folder, and walks one inside a folder git does not ignore as before", () => {
    const root = workspace();
    write(root, { ".gitignore": "ignored/\n", "README.md": "", "ignored/nested/n.md": "", "open/nested/m.md": "", "open/nested/.gitignore": "build/\n", "open/nested/build/out.md": "" });
    git(root, "init", "-q");
    git(root, "add", ".gitignore", "README.md");
    git(root, "commit", "-qm", "first");
    git(path.join(root, "ignored", "nested"), "init", "-q");
    git(path.join(root, "open", "nested"), "init", "-q");
    git(root, "worktree", "add", "-q", "--detach", "ignored/worktree");

    // Git reads the nested repository's own .gitignore for the paths it is given, as it did before.
    expect(audited(root)).toEqual(["README.md", "open/nested/m.md"]);
    expect([...foldersGitIgnoresWhole(root)]).toEqual(["ignored"]);
  });

  it("reads names with spaces, glob characters, other alphabets and a newline as names", () => {
    const root = workspace();
    // NTFS forbids `*` and control characters (`\n`) in filenames; test spaces, glob brackets/braces, and non-ASCII there.
    const odd = process.platform === "win32" ? "a [b]{c,d} é" : "a [b]*{c,d} é\nf";
    write(root, { ".gitignore": "/odd*\n", [`odd ${odd}/x.md`]: "", [`kept ${odd}/y.md`]: "", "[b]/z.md": "" });
    git(root, "init", "-q");

    expect(audited(root)).toEqual(["[b]/z.md", `kept ${odd}/y.md`]);
    expect([...foldersGitIgnoresWhole(root)]).toEqual([`odd ${odd}`]);
  });

  it("follows git's case rule where git matches names without regard to case, and exactly where it does not", () => {
    for (const ignoreCase of [true, false]) {
      const root = workspace();
      write(root, { ".gitignore": "Build/\n", "build/a.md": "", "README.md": "" });
      git(root, "init", "-q");
      git(root, "config", "core.ignorecase", String(ignoreCase));
      expect(audited(root)).toEqual(ignoreCase ? ["README.md"] : ["README.md", "build/a.md"]);
    }
  });

  it("judges each path by its name, a name a tracked file's wildcard pattern would match among them", () => {
    const root = workspace();
    const posixOnly: Record<string, string> = process.platform === "win32"
      ? {}
      : { "b?/out/x.md": "", "a\\b/out/x.md": "", "a\\b/.gitignore": "out/\n" };
    write(root, { ".gitignore": "build/\n*.log.md\n", "a1/build/x.md": "", "a[1]/build/x.md": "", "a1.log.md": "", "a[1].log.md": "", "bc/out/x.md": "", "ab/out/x.md": "", "ab/.gitignore": "out/\n", ...posixOnly, "kept.md": "" });
    git(root, "init", "-q");
    git(root, "add", "-f", "a1/build/x.md", "a1.log.md", "bc/out/x.md", "ab/out/x.md");
    fs.appendFileSync(path.join(root, ".git", "info", "exclude"), "out/\n");
    // Asked as patterns, `a[1]/build/x.md` matched the tracked `a1/build/x.md` and was kept, and so each of the others.
    expect(audited(root)).toEqual(["a1.log.md", "a1/build/x.md", "ab/out/x.md", "bc/out/x.md", "kept.md"]);
  });

  it("judges a submodule's files by the submodule's own git", () => {
    const root = workspace();
    write(root, { ".gitignore": "build/\n*.gen.md\n", "build/a.md": "", "module/b.md": "", "module/.gitignore": "own.md\n", "module/own.md": "", "module/mine.md": "", "module/x.gen.md": "", "module/build/c.md": "", "README.md": "" });
    git(path.join(root, "module"), "init", "-q");
    git(path.join(root, "module"), "add", "b.md", "x.gen.md", ".gitignore");
    git(path.join(root, "module"), "commit", "-qm", "module");
    fs.appendFileSync(path.join(root, "module", ".git", "info", "exclude"), "mine.md\n");
    git(root, "init", "-q");
    git(root, "add", "module");

    // The outer `build/` and `*.gen.md` reach no file of the submodule; its own `.gitignore` and `.git/info/exclude` do.
    // Until this form `module/build/c.md` and the tracked `module/x.gen.md` were dropped, and `module/mine.md` read.
    expect(audited(root)).toEqual(["README.md", "module/b.md", "module/build/c.md", "module/x.gen.md"]);
  });

  it("asks of a path through a link to a folder as its link: ignored with the link, else read", () => {
    const root = workspace();
    write(root, { ".gitignore": "build/\n", "src/real/r.md": "", "README.md": "", "build/kept.md": "" });
    fs.mkdirSync(path.join(root, "open"));
    const linkDir = (target: string, linkPath: string): void => {
      if (process.platform !== "win32") {
        fs.symlinkSync(target, linkPath);
        return;
      }
      try {
        fs.symlinkSync(target, linkPath, "dir");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "EPERM") throw error;
        fs.symlinkSync(path.resolve(path.dirname(linkPath), target), linkPath, "junction");
      }
    };
    linkDir(path.join("..", "src", "real"), path.join(root, "build", "link"));
    linkDir(path.join("..", "src", "real"), path.join(root, "open", "link"));
    git(root, "init", "-q");
    // A tracked file keeps `build` from being a folder git ignores whole, so that the walk finds what is under its link.
    git(root, "add", "-f", "build/kept.md");
    fs.appendFileSync(path.join(root, ".git", "info", "exclude"), "*.md\n!README.md\n!src/**\n");

    // `*/**/*.md` follows both links; git judges no path beyond one, so `build/link/r.md` goes with the ignored
    // `build/link`, and `open/link/r.md`, whose link git does not ignore, is read as every file is that git cannot judge.
    expect(audited(root, ["*/**/*.md"])).toEqual(["build/kept.md", "open/link/r.md", "src/real/r.md"]);
    expect(audited(root)).toEqual(["README.md", "build/kept.md", "src/real/r.md"]);
    // The run is told of the file git cannot judge, and only of it.
    const warnings: string[] = [];
    auditedFiles(root, ["**/*.md"], [], (message) => warnings.push(message));
    expect(warnings).toEqual([]);
    auditedFiles(root, ["*/**/*.md"], [], (message) => warnings.push(message));
    expect(warnings).toEqual([expect.stringMatching(/^git cannot say what it ignores of 1 file\(s\), such as open\/link\/r\.md, .*: they are audited\.$/u)]);
  });

  it.skipIf(process.platform === "win32")("judges a folder or a file whose path begins with a colon by its name", () => {
    const root = workspace();
    write(root, { ".gitignore": "build/\n/:*\n!/:kept.md\n", "build/a.md": "", "README.md": "", ":(bad)/c.md": "", ":!x.md": "", ":kept.md": "" });
    git(root, "init", "-q");

    // Until 2026-11-20 git refused `:(bad)/c.md`, and the audit then read every file found.
    expect(audited(root)).toEqual([":kept.md", "README.md"]);
    expect([...foldersGitIgnoresWhole(root)].sort()).toEqual([":(bad)", "build"]);
  });

  it("reads nothing of a workspace that lies inside a folder an outer repository ignores", () => {
    const outer = workspace();
    write(outer, { ".gitignore": "inner/\n", "inner/a.md": "", "inner/sub/b.md": "", ...(process.platform === "win32" ? {} : { "inner/:(bad).md": "" }) });
    git(outer, "init", "-q");
    const root = path.join(outer, "inner");
    // Git names the workspace itself (`./`), and it reads as empty.
    expect(audited(root)).toEqual([]);
    expect([...foldersGitIgnoresWhole(root)]).toEqual([""]);
  });

  it("judges by git's listing taken after the walk a folder a build makes while the walk runs", () => {
    const root = workspace();
    write(root, { ".gitignore": "dist/\n", "README.md": "" });
    git(root, "init", "-q");
    // A stand-in for a build: the walk's first read of a folder makes `dist/` and a file in it, after the listing that
    // shortens the walk and before the one that judges it.
    const readdirSync = fs.readdirSync;
    let built = false;
    const spy = vi.spyOn(fs, "readdirSync").mockImplementation(((...args: unknown[]) => {
      if (!built) {
        built = true;
        write(root, { "dist/out.md": "" });
      }
      return Reflect.apply(readdirSync, fs, args);
    }) as unknown as typeof fs.readdirSync);
    try {
      expect(audited(root)).toEqual(["README.md"]);
    } finally {
      spy.mockRestore();
    }
  });

  it("walks whole and reads every file where the listing fails, before the walk or after it, and says so", () => {
    const root = workspace();
    write(root, { ".gitignore": "build/\n", "build/a.md": "", "excluded/e.md": "", "README.md": "" });
    git(root, "init", "-q");
    fs.appendFileSync(path.join(root, ".git", "info", "exclude"), "excluded/\n");
    // A git whose listing fails, as one whose output passes the buffer would, from the `after`-th listing on.
    const toPosix = (file: string): string => path.relative(root, file).split(path.sep).join("/");
    if (process.platform === "win32") {
      // On Windows spawnSync("git", ...) without a shell ignores shell shims on PATH, so intercept git ls-files directly.
      const originalSpawnSync = childProcess.spawnSync;
      let calls = 0;
      let failAfter = 0;
      childProcess.spawnSync = ((command: string, args?: readonly string[], options?: unknown) => {
        if (command === "git" && Array.isArray(args) && args.includes("ls-files")) {
          const current = calls;
          calls += 1;
          if (current >= failAfter) {
            return { pid: 0, output: [null, "", ""], stdout: "", stderr: "", status: 128, signal: null };
          }
        }
        return Reflect.apply(originalSpawnSync, childProcess, [command, args, options]);
      }) as typeof childProcess.spawnSync;
      syncBuiltinESMExports();
      try {
        for (const after of [0, 1]) {
          calls = 0;
          failAfter = after;
          const warnings: string[] = [];
          expect(auditedFiles(root, ["**/*.md"], [], (message) => warnings.push(message)).map(toPosix), `failing after ${after}`).toEqual(["README.md", "build/a.md", "excluded/e.md"]);
          expect(warnings, `failing after ${after}`).toEqual([expect.stringMatching(after === 0 ? /what it ignores in \S+ \(git exited with 128\): every file/u : /what it ignores in \S+ after the walk \(git exited with 128\)/u)]);
        }
      } finally {
        childProcess.spawnSync = originalSpawnSync;
        syncBuiltinESMExports();
      }
      return;
    }
    const bin = workspace();
    const real = spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
    const count = path.join(bin, "count");
    fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\nfor a in "$@"; do if [ "$a" = ls-files ]; then n=$(cat "${count}"); echo $((n + 1)) > "${count}"; [ "$n" -ge "$GIT_FAILS_AFTER" ] && exit 128; fi; done\nexec "${real}" "$@"\n`, { mode: 0o755 });
    process.env.PATH = `${bin}${path.delimiter}${process.env.PATH ?? ""}`;
    try {
      for (const after of ["0", "1"]) {
        fs.writeFileSync(count, "0");
        process.env.GIT_FAILS_AFTER = after;
        const warnings: string[] = [];
        // The walk the first listing shortened, which left `excluded/` unread, is made again whole where the second fails.
        expect(auditedFiles(root, ["**/*.md"], [], (message) => warnings.push(message)).map(toPosix), `failing after ${after}`).toEqual(["README.md", "build/a.md", "excluded/e.md"]);
        expect(warnings, `failing after ${after}`).toEqual([expect.stringMatching(after === "0" ? /what it ignores in \S+ \(git exited with 128\): every file/u : /what it ignores in \S+ after the walk \(git exited with 128\)/u)]);
      }
    } finally {
      delete process.env.GIT_FAILS_AFTER;
    }
  });

  it("judges each repository's files by its own git in a workspace that lies in no repository, reads the rest, and warns of nothing", () => {
    const root = workspace();
    write(root, { ".gitignore": "*.cfg.md\n", "README.md": "", "loose.cfg.md": "", "proj/.gitignore": "dist/\n", "proj/a.md": "", "proj/settings.cfg.md": "", "proj/dist/b.md": "" });
    git(path.join(root, "proj"), "init", "-q");
    git(path.join(root, "proj"), "add", ".gitignore", "a.md", "settings.cfg.md");
    // Git's own word first: no repository at the workspace; `proj` ignores `dist/`.
    expect(spawnSync("git", ["-C", root, "rev-parse"], { encoding: "utf8" }).status).toBe(128);
    expect(spawnSync("git", ["-C", path.join(root, "proj"), "status", "--porcelain", "--ignored", "-uall"], { encoding: "utf8" }).stdout).toBe("A  .gitignore\nA  a.md\nA  settings.cfg.md\n!! dist/b.md\n");
    const warnings: string[] = [];
    // Until this round every file found was read: `proj/dist/b.md`, which `proj` ignores, among them.
    expect(auditedFiles(root, ["**/*.md"], [], (message) => warnings.push(message)).map((file) => path.relative(root, file).split(path.sep).join("/"))).toEqual(["README.md", "loose.cfg.md", "proj/a.md", "proj/settings.cfg.md"]);
    expect(warnings).toEqual([]);
  });

  it("finds a file tracked during the walk in a folder the first listing left unread, by walking again", () => {
    const root = workspace();
    write(root, { ".gitignore": "gen/\n", "README.md": "", "gen/out.md": "" });
    git(root, "init", "-q");
    const listing = (): string => spawnSync("git", ["-C", root, "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], { encoding: "utf8" }).stdout;
    expect(listing()).toBe("gen/\0");
    const readdirSync = fs.readdirSync;
    let added = false;
    const spy = vi.spyOn(fs, "readdirSync").mockImplementation(((...args: unknown[]) => {
      if (!added) {
        added = true;
        git(root, "add", "-f", "gen/out.md");
      }
      return Reflect.apply(readdirSync, fs, args);
    }) as unknown as typeof fs.readdirSync);
    let files: string[];
    try {
      files = audited(root);
    } finally {
      spy.mockRestore();
    }
    expect(listing()).toBe("");
    expect(files).toEqual(["README.md", "gen/out.md"]);
  });

  it("stops the walk where a folder cannot be read for a cause of the machine's", () => {
    const root = workspace();
    write(root, { "README.md": "", "docs/a.md": "" });
    git(root, "init", "-q");
    const readdirSync = fs.readdirSync;
    const spy = vi.spyOn(fs, "readdirSync").mockImplementation(((...args: unknown[]) => {
      const folder = String(args[0]);
      if (path.relative(root, folder) === "docs") throw Object.assign(new Error(`EMFILE: too many open files, scandir '${folder}'`), { code: "EMFILE", syscall: "scandir", path: folder });
      return Reflect.apply(readdirSync, fs, args);
    }) as unknown as typeof fs.readdirSync);
    try {
      // Until this round glob read `docs` as empty, and `docs/a.md` went unaudited in silence.
      expect(() => audited(root)).toThrow(`cannot read the folder ${path.join(root, "docs")} (EMFILE: too many open files, scandir '${path.join(root, "docs")}'), and the audit cannot tell that everything in it would be left out: make it readable, name it in the audit's ignore globs, or, where it lies in a repository, have that repository's git ignore the folder itself.`);
    } finally {
      spy.mockRestore();
    }
  });

  it("passes over an unreadable folder that its own repository's git ignores, with or without a repository around, and stops at one it would read", () => {
    const locked = new Set<string>();
    const readdirSync = fs.readdirSync;
    const lockFolder = (folder: string): void => {
      locked.add(path.resolve(folder));
      if (process.platform !== "win32") fs.chmodSync(folder, 0);
    };
    const spy = process.platform === "win32"
      ? vi.spyOn(fs, "readdirSync").mockImplementation(((...args: unknown[]) => {
          const folder = String(args[0]);
          if (locked.has(path.resolve(folder))) throw Object.assign(new Error(`EACCES: permission denied, scandir '${folder}'`), { code: "EACCES", syscall: "scandir", path: folder });
          return Reflect.apply(readdirSync, fs, args);
        }) as unknown as typeof fs.readdirSync)
      : undefined;
    try {
      for (const around of [true, false]) {
        const root = workspace();
        write(root, { "README.md": "", "proj/a.md": "", "proj/.gitignore": "pgdata/\n", "proj/pgdata/b.md": "" });
        if (around) git(root, "init", "-q");
        git(path.join(root, "proj"), "init", "-q");
        lockFolder(path.join(root, "proj", "pgdata"));
        // The system's word, and git's: the folder cannot be read, and the clone's own rules ignore it unread.
        expect(() => fs.readdirSync(path.join(root, "proj", "pgdata"))).toThrow(/EACCES/u);
        expect(spawnSync("git", ["-C", path.join(root, "proj"), "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], { encoding: "utf8" })).toMatchObject({ stdout: "pgdata/\0", stderr: "" });
        // Until this round the audit stopped there.
        expect(audited(root), `around: ${around}`).toEqual(["README.md", "proj/a.md"]);
      }
      const root = workspace();
      write(root, { "README.md": "", "docs/a.md": "" });
      git(root, "init", "-q");
      lockFolder(path.join(root, "docs"));
      let stopped: unknown;
      try {
        audited(root);
      } catch (error) {
        stopped = error;
      }
      expect(stopped).toMatchObject({ message: expect.stringMatching(/^cannot read the folder .*docs \(EACCES: permission denied, scandir .*\), and the audit cannot tell that everything in it would be left out: make it readable, name it in the audit's ignore globs, or, where it lies in a repository, have that repository's git ignore the folder itself\.$/u) });
      expect(machineFailure(stopped)).toBe(true);
      // The audit's own ignore globs leave it unread.
      expect(audited(root, ["**/*.md"], ["docs/**"])).toEqual(["README.md"]);
    } finally {
      spy?.mockRestore();
      if (process.platform !== "win32") {
        for (const folder of locked) fs.chmodSync(folder, 0o755);
      }
    }
  });

  it("stops at an unreadable folder in no repository though the workspace's .gitignore names it, and says git is a way past it only within a repository", () => {
    const root = workspace();
    write(root, { "README.md": "", ".gitignore": "pgdata/\n", "pgdata/b.md": "" });
    const target = path.join(root, "pgdata");
    const readdirSync = fs.readdirSync;
    const spy = process.platform === "win32"
      ? vi.spyOn(fs, "readdirSync").mockImplementation(((...args: unknown[]) => {
          const folder = String(args[0]);
          if (path.resolve(folder) === path.resolve(target)) throw Object.assign(new Error(`EACCES: permission denied, scandir '${folder}'`), { code: "EACCES", syscall: "scandir", path: folder });
          return Reflect.apply(readdirSync, fs, args);
        }) as unknown as typeof fs.readdirSync)
      : undefined;
    if (process.platform !== "win32") fs.chmodSync(target, 0);
    try {
      // The system's word, and git's: the folder cannot be read, and no repository holds the workspace.
      expect(() => fs.readdirSync(target)).toThrow(/EACCES/u);
      expect(spawnSync("git", ["-C", root, "rev-parse", "--show-toplevel"], { encoding: "utf8" }).status).not.toBe(0);
      // The audits read no `.gitignore` of their own, so the root one cannot pass it over; the reviewer's run of
      // 2026-11-20, where the message still told a person to have git ignore it.
      expect(() => audited(root)).toThrow(`cannot read the folder ${target} (EACCES: permission denied, scandir '${target}'), and the audit cannot tell that everything in it would be left out: make it readable, name it in the audit's ignore globs, or, where it lies in a repository, have that repository's git ignore the folder itself.`);
    } finally {
      spy?.mockRestore();
      if (process.platform !== "win32") fs.chmodSync(target, 0o755);
    }
  });

  it("walks everything where git cannot answer: outside a repository, and with no git on the path", () => {
    const root = workspace();
    write(root, { ".gitignore": "build/\n", "build/a.md": "", "README.md": "" });
    expect(audited(root)).toEqual(["README.md", "build/a.md"]);
    expect(foldersGitIgnoresWhole(root).size).toBe(0);

    git(root, "init", "-q");
    process.env.PATH = workspace();
    expect(foldersGitIgnoresWhole(root).size).toBe(0);
    expect(audited(root)).toEqual(["README.md", "build/a.md"]);
  });
});
