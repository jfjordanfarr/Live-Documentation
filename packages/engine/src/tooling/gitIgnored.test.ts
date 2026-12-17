import { globSync } from "glob";
import { spawnSync } from "node:child_process";
import nodeFs, { appendFileSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { foldersReadAsEmpty, gitIgnored, gitIgnores, gitSubmodules, liesInNoRepository, type GitIgnoreAnswer } from "./gitIgnored";

const gitIgnoreAnswer = (root: string, paths: readonly string[]): GitIgnoreAnswer | null => gitIgnores(root)?.answer(paths) ?? null;
const foldersGitIgnoresWhole = (root: string): ReadonlySet<string> => gitIgnores(root)?.folders ?? new Set();

/** Whether this disk tells apart two names that differ in case alone, as Linux's do and Windows' and macOS's do not. */
const diskTellsCaseApart = ((): boolean => {
  const probe = mkdtempSync(path.join(tmpdir(), "case-probe-"));
  writeFileSync(path.join(probe, "a"), "");
  const apart = !existsSync(path.join(probe, "A"));
  rmSync(probe, { recursive: true, force: true });
  return apart;
})();

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function workspace(): string {
  const dir = mkdtempSync(path.join(tmpdir(), "slopcop-git-ignored-"));
  tempDirs.push(dir);
  return dir;
}

function git(cwd: string, ...args: string[]): void {
  const result = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${result.stderr}`);
}

describe("gitIgnored", () => {
  it("names what .gitignore and .git/info/exclude ignore, and never a tracked file whatever ignores it", () => {
    const root = workspace();
    git(root, "init", "-q");
    writeFileSync(path.join(root, ".gitignore"), "*.log\n");
    appendFileSync(path.join(root, ".git", "info", "exclude"), "nested/\n");
    mkdirSync(path.join(root, "nested"));
    for (const file of ["a.log", "b.md", "kept.log", "nested/c.md"]) writeFileSync(path.join(root, file), "x\n");
    git(root, "add", "-f", "kept.log");
    expect([...(gitIgnored(root, ["a.log", "b.md", "kept.log", "nested/c.md", "nested"]) ?? [])].sort()).toEqual(["a.log", "nested", "nested/c.md"]);
  });

  it("names nothing outside every repository, where git has no word and the caller's rule for no git judges", () => {
    const root = workspace();
    writeFileSync(path.join(root, ".gitignore"), "*.log\n");
    writeFileSync(path.join(root, "a.log"), "x\n");
    expect(spawnSync("git", ["-C", root, "rev-parse"], { encoding: "utf8" }).status).toBe(128);
    expect(liesInNoRepository(root)).toBe(true);
    expect([...(gitIgnored(root, ["a.log"]) ?? ["no answer"])]).toEqual([]);
  });

  it("handles synthetic paths beneath a regular file without throwing ENOTDIR when probing for nested .git", () => {
    const root = workspace();
    git(root, "init", "-q");
    writeFileSync(path.join(root, ".gitignore"), "secret.ps1\n");
    writeFileSync(path.join(root, "tool.ps1"), "x\n");
    writeFileSync(path.join(root, "secret.ps1"), "x\n");
    const ignores = gitIgnores(root);
    const answer = ignores?.answer(["tool.ps1/index", "tool.ps1/nested/index", "secret.ps1/index"]);
    expect([...(answer?.ignored ?? [])]).toEqual(["secret.ps1/index"]);
    expect([...(answer?.unjudged ?? [])]).toEqual([]);
  });
});

describe("gitIgnoreAnswer", () => {
  function files(root: string, names: readonly string[]): void {
    for (const file of names) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), "x\n");
    }
  }
  const answer = (root: string, paths: readonly string[]): { ignored: string[]; unjudged: string[] } | null => {
    const given = gitIgnoreAnswer(root, paths);
    return given && { ignored: [...given.ignored].sort(), unjudged: [...given.unjudged].sort() };
  };

  it("judges each path by its name, not as a pattern that a tracked file matches", () => {
    const root = workspace();
    git(root, "init", "-q");
    writeFileSync(path.join(root, ".gitignore"), "build/\n*.log\nout/\n");
    // NTFS forbids `*` and `?` in filenames and treats `\` as a path separator; `[1]` still exercises literal pathspecs on Windows.
    const paths = process.platform === "win32"
      ? ["a1/build/x.ts", "a[1]/build/x.ts", "a1.log", "a[1].log"]
      : ["a1/build/x.ts", "a[1]/build/x.ts", "a1.log", "a[1].log", "bc/x.log", "b?/x.log", "ab/out/x.ts", "a\\b/out/x.ts", "a*/out/y.ts"];
    files(root, paths);
    git(root, "add", "-f", ...(process.platform === "win32" ? ["a1/build/x.ts", "a1.log"] : ["a1/build/x.ts", "a1.log", "bc/x.log", "ab/out/x.ts"]));
    // Asked as patterns, the untracked ones matched the tracked ones and were not reported, all but `a*/out/y.ts`.
    const ignored = process.platform === "win32"
      ? ["a[1].log", "a[1]/build/x.ts"]
      : ["a*/out/y.ts", "a[1].log", "a[1]/build/x.ts", "a\\b/out/x.ts", "b?/x.log"];
    expect(answer(root, paths)).toEqual({ ignored, unjudged: [] });
  });

  it("judges a path beginning with a colon as its name, and a folder holding a tracked file as tracked", () => {
    const root = workspace();
    git(root, "init", "-q");
    writeFileSync(path.join(root, ".gitignore"), "abc.ts\n/:(*\n/:!*\nmixed/\n");
    // NTFS forbids `:` in filenames (alternate data streams); keep the colon-prefixed names on POSIX.
    const colonFiles = process.platform === "win32" ? [] : [":abc.ts", ":(x).ts", ":!y.ts"];
    files(root, [...colonFiles, "abc.ts", "mixed/kept.ts", "mixed/other.ts", "plain/a.ts"]);
    git(root, "add", "-f", "mixed/kept.ts");
    // Asked as a pathspec, `:abc.ts` was judged as `abc.ts`, and `:(x).ts` and `:!y.ts` were refused with every path.
    const expectedIgnored = process.platform === "win32"
      ? ["abc.ts", "mixed/other.ts"]
      : [":!y.ts", ":(x).ts", "abc.ts", "mixed/other.ts"];
    expect(answer(root, [...colonFiles, "abc.ts", "mixed", "mixed/kept.ts", "mixed/other.ts", "plain"])).toEqual({
      ignored: expectedIgnored,
      unjudged: []
    });
  });

  function withGitLog<T>(run: (logFile: string) => T): T {
    if (process.platform === "win32") return run("");
    const bin = workspace();
    const logFile = path.join(bin, "git.log");
    const realGit = spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();
    const wrapper = path.join(bin, "git");
    writeFileSync(wrapper, `#!/bin/sh\nprintf "%s" "$PWD" >> "${logFile}"\nfor a in "$@"; do printf "|%s" "$a" >> "${logFile}"; done\nprintf "\\n" >> "${logFile}"\nexec "${realGit}" "$@"\n`, { mode: 0o755 });
    const previousPath = process.env.PATH;
    process.env.PATH = `${bin}${path.delimiter}${previousPath ?? ""}`;
    try {
      return run(logFile);
    } finally {
      if (previousPath === undefined) delete process.env.PATH;
      else process.env.PATH = previousPath;
    }
  }

  it("never invokes git inside a nested repository, submodule, or symlink, and marks their descendants unjudged after outer ignore checks", () => {
    const root = workspace();
    const outside = workspace();
    files(root, [
      "lib/lib.ts", "lib/own.tmp", "lib/x.gen", "lib/excl.ts",
      "nest/n.ts", "nest/own.tmp", "nest/excl.ts",
      "hid/h.ts", "shared/s.ts", "ign/kept.ts",
      "sep/s.ts", "sep/s.tmp",
      "symgit/s.ts",
      "broken/a.ts", "broken/x.log", "broken/x.gen",
      "vendor/lib/a.ts", "vendor/lib/x.log",
      "a[1]/a.ts"
    ]);
    writeFileSync(path.join(root, "lib", ".gitignore"), "*.tmp\n");
    writeFileSync(path.join(root, "nest", ".gitignore"), "*.tmp\n");
    git(path.join(root, "lib"), "init", "-q");
    git(path.join(root, "lib"), "add", "lib.ts", "x.gen", ".gitignore");
    git(path.join(root, "lib"), "-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-qm", "lib");
    appendFileSync(path.join(root, "lib", ".git", "info", "exclude"), "excl.ts\n");
    git(path.join(root, "nest"), "init", "-q");
    appendFileSync(path.join(root, "nest", ".git", "info", "exclude"), "excl.ts\n");
    git(path.join(root, "hid"), "init", "-q");
    git(path.join(root, "a[1]"), "init", "-q");
    const store = path.join(outside, "sep.git");
    git(root, "init", "-q", "--separate-git-dir", store, "sep");
    appendFileSync(path.join(store, "info", "exclude"), "*.tmp\n");
    symlinkSync(store, path.join(root, "symgit", ".git"));
    writeFileSync(path.join(root, "broken", ".git"), "gitdir: nowhere\n");
    git(root, "init", "-q");
    writeFileSync(path.join(root, ".gitignore"), "*.gen\n*.log\nign/\nhid/\n");
    git(root, "add", "lib", ".gitignore", "vendor/lib/a.ts");
    git(root, "add", "-f", "ign/kept.ts");
    git(path.join(root, "vendor", "lib"), "init", "-q");
    appendFileSync(path.join(root, "vendor", "lib", ".git", "info", "exclude"), "a.ts\n");
    symlinkSync(path.join("..", "shared"), path.join(root, "ign", "link"));
    symlinkSync("shared", path.join(root, "open"));

    const marker = path.join(outside, "ran.txt");
    if (process.platform !== "win32") {
      const planted = path.join(outside, "planted.sh");
      writeFileSync(planted, `#!/bin/sh\necho ran > "${marker}"\n`, { mode: 0o755 });
      git(path.join(root, "nest"), "config", "core.fsmonitor", planted);
      git(path.join(root, "lib"), "config", "core.fsmonitor", planted);
    }

    const paths = [
      "lib/lib.ts", "lib/own.tmp", "lib/x.gen", "lib/excl.ts",
      "nest/n.ts", "nest/own.tmp", "nest/excl.ts",
      "hid/h.ts", "ign/link/s.ts", "open/s.ts", "ign/kept.ts",
      "sep/s.ts", "sep/s.tmp", "symgit/s.ts",
      "broken/a.ts", "broken/x.log", "broken/x.gen",
      "vendor/lib/a.ts", "vendor/lib/x.log",
      "a[1]/a.ts"
    ];
    const expected = {
      ignored: ["broken/x.gen", "broken/x.log", "hid/h.ts", "ign/link/s.ts", "vendor/lib/x.log"],
      unjudged: [
        "a[1]/a.ts", "broken/a.ts",
        "lib/excl.ts", "lib/lib.ts", "lib/own.tmp", "lib/x.gen",
        "nest/excl.ts", "nest/n.ts", "nest/own.tmp",
        "open/s.ts",
        "sep/s.tmp", "sep/s.ts",
        "symgit/s.ts",
        "vendor/lib/a.ts"
      ]
    };

    withGitLog((logFile) => {
      expect(answer(root, paths)).toEqual(expected);
      expect(answer(root, [])).toEqual({ ignored: [], unjudged: [] });
      if (logFile !== "") {
        const calls = nodeFs.readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean);
        expect(calls.length).toBeGreaterThan(0);
        for (const call of calls) {
          const tokens = call.split("|").slice(1);
          const cIndex = tokens.indexOf("-C");
          if (cIndex !== -1) expect(path.resolve(tokens[cIndex + 1]), call).toBe(path.resolve(root));
        }
      }
    });
    expect(existsSync(marker)).toBe(false);
  }, 30_000);

  it("marks every path outside when the workspace lies in no repository, even with nested clones, without invoking git", () => {
    const root = workspace();
    const external = workspace();
    files(external, ["repo/e.ts"]);
    git(path.join(external, "repo"), "init", "-q");
    files(root, ["a.ts", "loose/x.cfg", "proj/a.ts", "proj/dist/bundle.js", "sub/inner/y.ts", "bad/b.ts", "hollow/h.ts"]);
    writeFileSync(path.join(root, "proj", ".gitignore"), "dist/\n");
    git(path.join(root, "proj"), "init", "-q");
    git(path.join(root, "sub", "inner"), "init", "-q");
    git(path.join(root, "bad"), "init", "-q");
    appendFileSync(path.join(root, "bad", ".git", "config"), "[broken\n");
    mkdirSync(path.join(root, "hollow", ".git"));
    symlinkSync(path.join(external, "repo"), path.join(root, "linked"));

    const paths = ["a.ts", "loose/x.cfg", "proj/a.ts", "proj/dist/bundle.js", "sub/inner/y.ts", "bad/b.ts", "hollow/h.ts", "linked/e.ts"];
    withGitLog((logFile) => {
      expect(gitIgnoreAnswer(root, paths)).toEqual({ ignored: new Set(), unjudged: new Set(), outside: new Set(paths) });
      expect(foldersGitIgnoresWhole(root).size).toBe(0);
      if (logFile !== "") expect(existsSync(logFile)).toBe(false);
    });
  }, 30_000);

  it("probes nested .git entries with lstatSync without following symlinks and throws on machine failures", () => {
    const root = workspace();
    const outside = workspace();
    files(root, ["proj/a.ts", "dangling/b.ts", "linked/c.ts"]);
    git(root, "init", "-q");
    git(path.join(root, "proj"), "init", "-q");
    git(outside, "init", "-q");
    symlinkSync(path.join(root, "nowhere"), path.join(root, "dangling", ".git"));
    symlinkSync(path.join(outside, ".git"), path.join(root, "linked", ".git"));

    const statSync = nodeFs.statSync;
    const statSpy = vi.spyOn(nodeFs, "statSync").mockImplementation(((...args: unknown[]) => {
      if (String(args[0]).startsWith(root) && String(args[0]).endsWith(".git")) {
        throw new Error(`unexpected statSync on ${String(args[0])}`);
      }
      return Reflect.apply(statSync, nodeFs, args);
    }) as typeof nodeFs.statSync);
    try {
      expect(gitIgnoreAnswer(root, ["dangling/b.ts", "linked/c.ts"])).toEqual({
        ignored: new Set(),
        unjudged: new Set(["dangling/b.ts", "linked/c.ts"]),
        outside: new Set()
      });
    } finally {
      statSpy.mockRestore();
    }

    const probed = path.join(root, "proj", ".git");
    const lstatSync = nodeFs.lstatSync;
    const lstatSpy = vi.spyOn(nodeFs, "lstatSync").mockImplementation(((...args: unknown[]) => {
      if (String(args[0]) === probed) throw Object.assign(new Error(`EMFILE: too many open files, lstat '${probed}'`), { code: "EMFILE", syscall: "lstat", errno: -24 });
      return Reflect.apply(lstatSync, nodeFs, args);
    }) as typeof nodeFs.lstatSync);
    try {
      expect(() => gitIgnoreAnswer(root, ["proj/a.ts"])).toThrow("EMFILE: too many open files, lstat");
    } finally {
      lstatSpy.mockRestore();
    }
  });

  it("reads submodule gitlinks (160000) from the outer index only via gitSubmodules", () => {
    const plain = workspace();
    files(plain, ["a.ts"]);
    expect(gitSubmodules(plain)).toBeNull();

    const root = workspace();
    files(root, ["a.ts", "libs/auth/verify.ts", "vendor/local/x.ts", "a[1]/m.ts"]);
    const commit = (dir: string): string => {
      git(dir, "init", "-q");
      git(dir, "add", ".");
      git(dir, "-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-qm", "init");
      return spawnSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8" }).stdout.trim();
    };
    const authSha = commit(path.join(root, "libs", "auth"));
    const bracketSha = commit(path.join(root, "a[1]"));
    commit(path.join(root, "vendor", "local"));
    git(root, "init", "-q");
    git(root, "add", "a.ts", "libs/auth", "a[1]");

    withGitLog((logFile) => {
      expect(gitSubmodules(root)).toEqual(new Map([["a[1]", bracketSha], ["libs/auth", authSha]]));
      if (logFile !== "") {
        const calls = nodeFs.readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean);
        expect(calls.length).toBe(1);
        expect(calls[0]).toContain(`|-C|${root}|`);
      }
    });
  }, 30_000);
});

/**
 * The faults of the form that re-made git's classification with `git check-ignore --no-index` (2026-11-20, second
 * form), each red there: the listing is git's own classification, and gives git's answer in each.
 */
describe("git's own classification, where re-making it failed", () => {
  const commit = (root: string): void => git(root, "-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-qm", "c");
  function files(root: string, names: readonly string[]): void {
    for (const file of names) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), "x\n");
    }
  }
  const ignored = (root: string, paths: readonly string[]): string[] | null => {
    const found = gitIgnores(root)?.answer(paths).ignored;
    return found ? [...found].sort() : null;
  };

  it("reads a .gitignore that sparse checkout keeps off the disk, from the index", () => {
    const root = workspace();
    git(root, "init", "-q");
    files(root, ["in/a.ts", "out/b.ts"]);
    writeFileSync(path.join(root, "out", ".gitignore"), "*.log\n");
    git(root, "add", ".");
    commit(root);
    git(root, "sparse-checkout", "set", "in");
    files(root, ["out/x.log", "out/y.ts"]);
    expect(ignored(root, ["out/x.log", "out/y.ts", "in/a.ts"])).toEqual(["out/x.log"]);
  });

  it("reads a .gitignore marked skip-worktree and gone from the disk, from the index", () => {
    const root = workspace();
    git(root, "init", "-q");
    files(root, ["sub/a.ts"]);
    writeFileSync(path.join(root, "sub", ".gitignore"), "*.log\nbuild/\n");
    git(root, "add", ".");
    commit(root);
    git(root, "update-index", "--skip-worktree", "sub/.gitignore");
    rmSync(path.join(root, "sub", ".gitignore"));
    files(root, ["sub/x.log", "sub/build/y.ts", "sub/z.ts"]);
    expect(ignored(root, ["sub/x.log", "sub/build/y.ts", "sub/z.ts", "sub/a.ts"])).toEqual(["sub/build/y.ts", "sub/x.log"]);
    expect([...foldersGitIgnoresWhole(root)]).toEqual(["sub/build"]);
  });

  it("takes a tracked file whose folder differs in case on the disk for the tracked file, where core.ignorecase is true", () => {
    const root = workspace();
    git(root, "init", "-q");
    git(root, "config", "core.ignorecase", "true");
    writeFileSync(path.join(root, ".gitignore"), "build/\n");
    files(root, ["Build/a.ts"]);
    git(root, "add", "-f", "Build/a.ts");
    commit(root);
    // As Windows allows a rename of case alone; on this disk the folder is then `build` alone.
    renameSync(path.join(root, "Build"), path.join(root, "build"));
    files(root, ["build/new.ts"]);
    expect(ignored(root, ["build/a.ts", "build/new.ts"])).toEqual(["build/new.ts"]);
    expect([...foldersGitIgnoresWhole(root)]).toEqual([]);
  });

  it("judges a file that took the place of a tracked folder as the file it is", () => {
    const root = workspace();
    git(root, "init", "-q");
    writeFileSync(path.join(root, ".gitignore"), "/x\n");
    files(root, ["x/y.ts"]);
    git(root, "add", "-f", "x/y.ts");
    commit(root);
    rmSync(path.join(root, "x"), { recursive: true });
    writeFileSync(path.join(root, "x"), "x\n");
    expect(ignored(root, ["x"])).toEqual(["x"]);
  });

  it("does not take for ignored a workspace that holds a tracked file inside a folder an outer repository ignores, and answers from two folders deep", () => {
    const outer = workspace();
    git(outer, "init", "-q");
    writeFileSync(path.join(outer, ".gitignore"), "ign/\n");
    files(outer, ["ign/ws/kept.ts", "ign/ws/other.ts", "ign/a/b/ws/c.ts"]);
    git(outer, "add", "-f", "ign/ws/kept.ts");
    const inner = path.join(outer, "ign", "ws");
    expect(ignored(inner, ["."])).toEqual([]);
    expect(ignored(inner, ["kept.ts", "other.ts"])).toEqual(["other.ts"]);
    // Asked from the workspace, or from the repository's top limited to it, git 2.56.1 fails anywhere inside a folder it
    // ignores whole ("directory entry not superset of prefix"; `./` is printed only from that folder itself); asked from
    // the top with no limit, it names `ign/`, so the workspace is ignored whole. Until this form no folder was named
    // there, and the walk was whole.
    const deep = path.join(outer, "ign", "a", "b", "ws");
    expect([...foldersGitIgnoresWhole(deep)]).toEqual([""]);
    expect(ignored(deep, [".", "c.ts"])).toEqual([".", "c.ts"]);
  });

});

describe("foldersGitIgnoresWhole", () => {
  const searchPath = process.env.PATH;
  afterEach(() => {
    process.env.PATH = searchPath;
  });

  it("names each folder git ignores whole once, descends into one that holds a tracked file, and reads a path beginning with a colon as a name", () => {
    const root = workspace();
    git(root, "init", "-q");
    writeFileSync(path.join(root, ".gitignore"), "build/\nmixed/\n*.log\n/:*\nempty/\n");
    // NTFS forbids `:` in folder names; keep `:(bad)` on POSIX while still covering every other folder rule on Windows.
    const colonFolder = process.platform === "win32" ? [] : [":(bad)/c.txt"];
    for (const file of ["build/a/b.txt", "mixed/kept.txt", "mixed/dropped.txt", "mixed/sub/c.txt", "logs/x.log", "part/y.log", "part/kept.txt", ...colonFolder]) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), "x\n");
    }
    mkdirSync(path.join(root, "empty"));
    git(root, "add", "-f", "mixed/kept.txt");

    // `logs/` holds only what is ignored; an empty ignored folder is named too, and holds nothing to walk.
    const expectedWhole = process.platform === "win32"
      ? ["build", "empty", "logs", "mixed/sub"]
      : [":(bad)", "build", "empty", "logs", "mixed/sub"];
    expect([...foldersGitIgnoresWhole(root)].sort()).toEqual(expectedWhole);
    // From a folder inside the workspace, the folders are named from there.
    expect([...foldersGitIgnoresWhole(path.join(root, "mixed"))]).toEqual(["sub"]);
    // From an ignored folder, git names the folder itself (`./`): the workspace's own path.
    expect([...foldersGitIgnoresWhole(path.join(root, "build"))]).toEqual([""]);
  });

  it("names none outside a repository, or with no git on the path", () => {
    const root = workspace();
    mkdirSync(path.join(root, "build"));
    writeFileSync(path.join(root, "build", "a.txt"), "x\n");
    writeFileSync(path.join(root, ".gitignore"), "build/\n");
    expect(foldersGitIgnoresWhole(root).size).toBe(0);
    git(root, "init", "-q");
    expect([...foldersGitIgnoresWhole(root)]).toEqual(["build"]);
    process.env.PATH = workspace();
    expect(foldersGitIgnoresWhole(root).size).toBe(0);
  }, 30_000);
});

describe("foldersReadAsEmpty", () => {
  it("hides the named folders' contents from glob, and no other folder's", () => {
    const root = workspace();
    for (const file of ["skip/a.md", "skip/deep/b.md", "skipped/c.md", "keep/skip/d.md"]) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), "");
    }
    const unread = foldersReadAsEmpty(root, new Set(["skip"]));
    expect(globSync("**/*.md", { cwd: root, fs: unread, posix: true }).sort()).toEqual(["keep/skip/d.md", "skipped/c.md"]);
  });

  // Two such folders can only be made where the disk tells case apart; on a disk that folds case there is one.
  it.runIf(diskTellsCaseApart)("tells apart two folders whose names differ in case alone, where the disk does", () => {
    const root = workspace();
    for (const file of ["Skip/a.md", "skip/b.md"]) {
      mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
      writeFileSync(path.join(root, file), "");
    }
    expect(globSync("**/*.md", { cwd: root, fs: foldersReadAsEmpty(root, new Set(["Skip"])), posix: true })).toEqual(["skip/b.md"]);
  });
});
