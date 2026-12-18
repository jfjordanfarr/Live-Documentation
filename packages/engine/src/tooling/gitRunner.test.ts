import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { detectChangedFiles, execFileAsync, filesAgainstLastCommit } from "../live-docs/gitUtils";
import { emptyGitConfigFile, historyGit } from "../live-docs/history/git";
import { gitIgnores, gitIgnoresCase } from "./gitIgnored";
import { GIT_ENVIRONMENT, gitEnvironment, refusalOf, runGit, runGitSync, spawnGit } from "./gitRunner";

/**
 * The scanned folder is read, never run: each way a repository's own files can make git start a program from a
 * read-only question, reproduced as it was found on 2026-12-16 and held shut. Every case first shows the planted
 * program running under plain git, so that the case can fail, and then that it does not run when the product asks.
 * The ways that need git to compare a working file are shut by never asking: the runner refuses the question.
 */

const repositoryRoot = path.resolve(__dirname, "..", "..", "..", "..");
const scratch = mkdtempSync(path.join(os.tmpdir(), "git-runner-"));
const posix = process.platform !== "win32";

afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

/** Git as a test sets a repository up: none of the person's configuration, a fixed author. */
const setupEnvironment: NodeJS.ProcessEnv = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
const git = (cwd: string, ...args: string[]): string => execFileSync("git", args, { cwd, env: setupEnvironment, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

let counter = 0;

/** A folder of its own for one case, with a program that leaves a marker when anything starts it. */
function planted(): { folder: string; program: string; ran: () => boolean; reset: () => void } {
  const folder = path.join(scratch, `case-${counter++}`);
  mkdirSync(folder);
  const marker = path.join(folder, "marker.txt");
  const program = path.join(folder, "planted.sh");
  // As a filter the program must pass its input through; as a monitor or a hook its output is ignored.
  writeFileSync(program, `#!/bin/sh\necho ran >> "${marker}"\ncat 2>/dev/null\nexit 0\n`);
  chmodSync(program, 0o755);
  return { folder, program, ran: () => existsSync(marker), reset: () => rmSync(marker, { force: true }) };
}

/** A repository of one committed file. */
function repository(folder: string, name = "repo"): string {
  const root = path.join(folder, name);
  mkdirSync(root);
  git(root, "init", "-q", ".");
  writeFileSync(path.join(root, "a.ts"), "export const a = 1;\n");
  git(root, "add", "a.ts");
  git(root, "commit", "-q", "-m", "one");
  return root;
}

/** Changes a file's contents without changing its size, and its time, so that git must read it to compare. */
function edit(file: string, text: string): void {
  writeFileSync(file, text);
  const later = new Date(statSync(file).mtimeMs + 10_000);
  utimesSync(file, later, later);
}

describe("every start of git", () => {
  /** Every module of the product, tests aside: the packages' sources and the command-line scripts. */
  function productModules(): string[] {
    const found: string[] = [];
    const visit = (folder: string): void => {
      for (const entry of readdirSync(path.join(repositoryRoot, folder), { withFileTypes: true })) {
        const relative = `${folder}/${entry.name}`;
        if (entry.isDirectory()) visit(relative);
        else if (/\.(?:ts|mts|mjs)$/u.test(entry.name) && !/\.test\.(?:ts|mts|mjs)$/u.test(entry.name)) found.push(relative);
      }
    };
    for (const name of readdirSync(path.join(repositoryRoot, "packages"))) {
      if (existsSync(path.join(repositoryRoot, "packages", name, "src"))) visit(`packages/${name}/src`);
    }
    visit("scripts/live-documentation");
    return found.sort();
  }

  it("is made by the runner and by no other module of the product, so that a start added elsewhere fails here", () => {
    const starts: Record<string, number> = {};
    for (const module of productModules()) {
      const text = readFileSync(path.join(repositoryRoot, module), "utf8");
      const count = text.match(/(?<![.\w$])(?:execFile|execFileSync|spawn|spawnSync|exec|execSync|fork)\s*\(\s*["'`]git["'`]/gu)?.length ?? 0;
      if (count > 0) starts[module] = count;
    }
    // The three ways a call is made.
    expect(starts).toEqual({ "packages/engine/src/tooling/gitRunner.ts": 3 });
  });

  it("can start a process at all from a short list of modules, each for its reason", () => {
    const importers = productModules().filter((module) => /^import\s[^;]*\bfrom\s+["'](?:node:)?child_process["']/mu.test(readFileSync(path.join(repositoryRoot, module), "utf8")));
    expect(importers).toEqual([
      // A wrapper for any command; git goes to the runner (held below).
      "packages/engine/src/live-docs/gitUtils.ts",
      // Types only.
      "packages/engine/src/live-docs/history/git.ts",
      "packages/engine/src/tooling/gitIgnored.ts",
      "packages/engine/src/tooling/gitRunner.ts",
      // The history's own workers, which run this tool's code.
      "packages/generator/src/history/regenerate.ts",
      // Runs this tool's own commands in turn.
      "scripts/live-documentation/run-all.ts"
    ]);
    for (const typesOnly of ["packages/engine/src/live-docs/history/git.ts", "packages/engine/src/tooling/gitIgnored.ts"]) {
      expect(readFileSync(path.join(repositoryRoot, typesOnly), "utf8")).toMatch(/^import type \{[^}]*\} from "node:child_process";$/mu);
    }
  });

  it("sets the same things whichever way a call is made, after any settings the caller or the person already gave", async () => {
    const given = { GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: "core.ignorecase", GIT_CONFIG_VALUE_0: "true" };
    const env = gitEnvironment(given, {});
    expect(env).toMatchObject({ ...GIT_ENVIRONMENT, GIT_CONFIG_COUNT: "3", GIT_CONFIG_KEY_0: "core.ignorecase", GIT_CONFIG_KEY_1: "core.fsmonitor", GIT_CONFIG_VALUE_1: "false", GIT_CONFIG_KEY_2: "core.hooksPath" });
    // Asked of git itself: the caller's setting still holds, and the monitor is off, for a call made each way.
    const root = repository(planted().folder);
    git(root, "config", "core.fsmonitor", "true");
    const asked = ["config", "--get", "core.fsmonitor"];
    expect(runGitSync(asked, { cwd: root, env: given }).stdout.trim()).toBe("false");
    expect((await runGit(asked, { cwd: root, env: given })).stdout.trim()).toBe("false");
    expect((await execFileAsync("git", asked, { cwd: root, env: given })).stdout.trim()).toBe("false");
    expect((await historyGit(asked, { cwd: root, env: given })).trim()).toBe("false");
    expect(runGitSync(["config", "--get", "core.ignorecase"], { cwd: root, env: given }).stdout.trim()).toBe("true");
  });

  it("asks only the questions on its list, each in the form the product gives it", () => {
    const id = "a".repeat(40);
    const asked: string[][] = [
      ["-C", "x", "rev-parse", "--show-toplevel"],
      ["-C", "x", "rev-parse", "--path-format=absolute", "--git-common-dir"],
      ["rev-parse", "--quiet", "--verify", "HEAD^{commit}"],
      ["rev-parse", "--local-env-vars"],
      ["-C", "x", "config", "--type=bool", "--get", "core.ignorecase"],
      ["config", "--default=false", "--get", "core.autocrlf"],
      ["--literal-pathspecs", "-C", "x", "ls-files", "-z", "--stage", "--others", "--exclude-standard", "--", "folder", ".git"],
      ["-C", "x", "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"],
      ["ls-files", "--stage", "-z"],
      ["ls-tree", "-r", "-z", "HEAD", "--", "packages/engine", "tsconfig.base.json"],
      ["ls-tree", "-r", "-z", "--full-tree", id],
      ["cat-file", "--batch"],
      ["cat-file", "blob", id],
      ["rev-list", "--first-parent", "--reverse", "--format=%x1e%H%x1f%P%x1f%cI%x1f%an%x1f%s", "HEAD"],
      ["for-each-ref", "--format=%(objectname) %(*objectname)", "refs/tags"],
      ["read-tree", id],
      ["diff-tree", "-r", "--no-ext-diff", "--name-status", "-z", "-M50%", "-l0", id, "b".repeat(64)],
      ["check-attr", "-z", "--stdin", "filter", "text", "eol", "working-tree-encoding", "ident"],
      ["-C", "x", "--version"]
    ];
    for (const args of asked) {
      expect(refusalOf(args), `git ${args.join(" ")}`).toBeUndefined();
    }
  });

  it("refuses, before git is started, every question that would have git read a file of the folder, and every form it does not use", async () => {
    const id = "a".repeat(40);
    const refused: string[][] = [
      // Git compares working files, through the folder's filters and into its nested repositories.
      ["status", "--porcelain=v1"],
      ["-C", "x", "status", "--ignore-submodules=all", "--porcelain=v1", "-z"],
      ["hash-object", "--", "file"],
      ["diff", "--name-status", id, id],
      ["diff", "--name-only"],
      ["diff-files"],
      ["diff-index", "HEAD"],
      ["ls-files", "--modified"],
      ["ls-files", "-m"],
      ["read-tree", "-u", id],
      ["read-tree", "--reset", id],
      ["checkout", "--", "."],
      // An object printed through the folder's programs.
      ["cat-file", "--textconv", `${id}:a.ts`],
      ["cat-file", "--filters", `${id}:a.ts`],
      ["log", "--show-signature", "-1"],
      ["show", id],
      ["rev-list", "--format=%G?", "HEAD"],
      ["for-each-ref", "--format=%(signature)", "refs/tags"],
      // A setting written, or one that would override what every call sets aside.
      ["config", "core.fsmonitor", "true"],
      ["config", "--get-regexp", "^filter\\."],
      ["-c", "core.fsmonitor=true", "rev-parse", "HEAD"],
      ["-c", "diff.relative=false", "diff-tree", "-r", id, id],
      ["--config-env=core.fsmonitor=X", "rev-parse", "HEAD"],
      ["--exec-path=/tmp", "rev-parse", "HEAD"],
      // A value that is no whole id, which git could read as something else.
      ["read-tree", "main"],
      ["read-tree", "abc1234"],
      ["ls-tree", "-r", "--output=/tmp/x", "HEAD"],
      ["diff-tree", "-r", "--name-status", "HEAD~1", "HEAD"],
      ["diff-tree", "-r", "--name-status", id],
      ["diff-tree", "-p", id, id],
      ["cat-file", "blob", "HEAD:secret"],
      ["rev-parse", "--verify", "refs/heads/main"],
      // Paths git would read for their magic, and attributes that are not asked for.
      ["ls-files", "-z", "--", ":(exclude)x"],
      ["check-attr", "-z", "--stdin", "diff"],
      ["check-attr", "-z", "filter", "--", "a.ts"],
      // Anything else, a command added later among it.
      ["fetch"],
      ["some-command-added-later"],
      []
    ];
    for (const args of refused) {
      expect(refusalOf(args), `git ${args.join(" ")}`).toBeTypeOf("string");
    }
    // Each way of calling refuses the same, and says what was asked.
    const root = repository(planted().folder);
    const status = ["status", "--porcelain=v1"];
    expect(() => runGitSync(status, { cwd: root })).toThrow(/does not ask git this: git status --porcelain=v1 \(the command status\)/u);
    expect(() => spawnGit(status, { cwd: root })).toThrow(/does not ask git this/u);
    await expect(runGit(status, { cwd: root })).rejects.toThrow(/does not ask git this/u);
    await expect(execFileAsync("git", status, { cwd: root })).rejects.toThrow(/does not ask git this/u);
    await expect(historyGit(["-C", root, ...status], { cwd: root })).rejects.toThrow(/does not ask git this/u);
  });

  it("is asked nothing else by the scan's own modules, as they are written", () => {
    // What git ignores, and what changed: each call's arguments as written, a quoted one as it stands, a name for a
    // value as a value, the attributes asked for as one of them, and any other list spread into it left out.
    for (const module of ["packages/engine/src/tooling/gitIgnored.ts", "packages/engine/src/live-docs/gitUtils.ts"]) {
      const text = readFileSync(path.join(repositoryRoot, module), "utf8");
      const calls = [...text.matchAll(/(?:runGitSync|runGit|spawnGit|ask)\(\s*\[([^\]]*)\]/gu)].map((match) =>
        [...match[1].matchAll(/"([^"]*)"|(\.\.\.[\w.]+)|([\w.]+)/gu)]
          .filter((part) => part[2] === undefined || part[2] === "...ATTRIBUTES")
          .map((part) => (part[2] === "...ATTRIBUTES" ? "filter" : part[1] ?? "a-value"))
      );
      expect(calls.length, module).toBeGreaterThan(3);
      for (const args of calls) {
        expect(refusalOf(args), `${module}: git ${args.join(" ")}`).toBeUndefined();
      }
    }
  });
});

describe.skipIf(!posix)("a scanned folder cannot make git start a program", () => {
  it("by naming a file-system monitor, in the folder or in a repository nested in it, when a scan asks what git ignores", () => {
    const { folder, program, ran, reset } = planted();
    const root = repository(folder);
    writeFileSync(path.join(root, ".gitignore"), "dist/\n");
    mkdirSync(path.join(root, "dist"));
    writeFileSync(path.join(root, "dist", "out.ts"), "");
    const nested = repository(root, "vendor");
    git(root, "config", "core.fsmonitor", program);
    git(nested, "config", "core.fsmonitor", program);

    // Plain git runs it, for the very question the scan asks.
    execFileSync("git", ["-C", root, "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], { env: setupEnvironment });
    expect(ran()).toBe(true);
    reset();

    const ignores = gitIgnores(root);
    expect(ignores?.answer(["dist/out.ts", "a.ts", "vendor/a.ts"]).ignored).toEqual(new Set(["dist/out.ts"]));
    gitIgnoresCase(root);
    expect(ran()).toBe(false);
  });

  it("by naming a file-system monitor, when --changed asks what changed", async () => {
    const { folder, program, ran, reset } = planted();
    const root = repository(folder);
    git(root, "config", "core.fsmonitor", program);
    edit(path.join(root, "a.ts"), "export const a = 2;\n");

    // Plain git runs it, for a question --changed asks: the names in the index and of what is untracked.
    execFileSync("git", ["-C", root, "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { env: setupEnvironment });
    expect(ran()).toBe(true);
    reset();

    expect(await detectChangedFiles(root)).toEqual(new Set(["a.ts"]));
    expect(ran()).toBe(false);
  });

  it("by a hook that runs when git rewrites its index, or writes one of the history command's own", async () => {
    const { folder, program, ran, reset } = planted();
    const root = repository(folder);
    const hook = path.join(root, ".git", "hooks", "post-index-change");
    mkdirSync(path.dirname(hook), { recursive: true });
    writeFileSync(hook, `#!/bin/sh\nexec "${program}" < /dev/null\n`);
    chmodSync(hook, 0o755);
    const touch = (): void => {
      const later = new Date(statSync(path.join(root, "a.ts")).mtimeMs + 10_000);
      utimesSync(path.join(root, "a.ts"), later, later);
    };

    touch();
    execFileSync("git", ["-C", root, "status", "--porcelain=v1"], { env: setupEnvironment });
    expect(ran()).toBe(true);
    reset();

    touch();
    const index = statSync(path.join(root, ".git", "index")).mtimeMs;
    expect(await detectChangedFiles(root)).toEqual(new Set());
    expect(ran()).toBe(false);
    // Nothing was rewritten either.
    expect(statSync(path.join(root, ".git", "index")).mtimeMs).toBe(index);

    // An index that must be written, as the history command writes one for each commit's tree: the hook runs under
    // plain git whatever locks are optional, and does not run where the hooks folder is an empty one.
    const own = path.join(folder, "own.index");
    execFileSync("git", ["-C", root, "read-tree", "HEAD"], { env: { ...setupEnvironment, GIT_INDEX_FILE: own, GIT_OPTIONAL_LOCKS: "0" } });
    expect(ran()).toBe(true);
    reset();
    rmSync(own);
    await historyGit(["-C", root, "read-tree", "HEAD"], { cwd: root, env: { GIT_INDEX_FILE: own } });
    expect(existsSync(own)).toBe(true);
    expect(ran()).toBe(false);
  });

  it("by a filter of its own configuration, required or not, written there or in a file that configuration includes: the file is named as not compared", async () => {
    for (const how of ["written", "included"] as const) {
      const { folder, program, ran, reset } = planted();
      const root = repository(folder);
      writeFileSync(path.join(root, ".gitattributes"), "*.ts filter=planted\n");
      if (how === "written") {
        git(root, "config", "filter.planted.clean", program);
        git(root, "config", "filter.planted.required", "true");
      } else {
        writeFileSync(path.join(folder, "more.config"), `[filter "planted"]\n\tprocess = ${program}\n\tclean = ${program}\n`);
        git(root, "config", "include.path", path.join(folder, "more.config"));
      }
      edit(path.join(root, "a.ts"), "export const a = 2;\n");

      execFileSync("git", ["-C", root, "status", "--porcelain=v1"], { env: setupEnvironment, stdio: ["ignore", "pipe", "ignore"] });
      expect(ran(), how).toBe(true);
      reset();

      edit(path.join(root, "a.ts"), "export const a = 3;\n");
      const against = await filesAgainstLastCommit(root);
      // Its bytes differ, and whether it stands as committed only the folder's own program could say.
      expect(against.notCompared, how).toEqual(new Map([["a.ts", "git stores it through the filter planted"]]));
      expect([...against.changed], how).toEqual([".gitattributes"]);
      expect((await detectChangedFiles(root)).has("a.ts"), how).toBe(true);
      expect(ran(), how).toBe(false);
    }
  });

  it("by a filter of a repository nested in it, even where the folder's own .gitmodules asks for the nested one to be examined", async () => {
    for (const how of ["recorded", "examined by .gitmodules", "examined by configuration"] as const) {
      const { folder, program, ran, reset } = planted();
      const root = repository(folder);
      const nested = repository(root, "vendor");
      writeFileSync(path.join(nested, ".gitattributes"), "*.ts filter=planted\n");
      git(nested, "add", ".gitattributes");
      git(nested, "commit", "-q", "-m", "attributes");
      git(nested, "config", "filter.planted.clean", program);
      // The folder records the nested repository as git does one added whole.
      execFileSync("git", ["-C", root, "add", "vendor"], { env: setupEnvironment, stdio: "ignore" });
      git(root, "commit", "-q", "-m", "vendor");
      if (how === "examined by .gitmodules") {
        writeFileSync(path.join(root, ".gitmodules"), `[submodule "vendor"]\n\tpath = vendor\n\turl = ./vendor\n\tignore = none\n`);
      } else if (how === "examined by configuration") {
        writeFileSync(path.join(root, ".gitmodules"), `[submodule "vendor"]\n\tpath = vendor\n\turl = ./vendor\n`);
        git(root, "config", "submodule.vendor.ignore", "none");
      }
      edit(path.join(nested, "a.ts"), "export const a = 2;\n");

      // Plain git runs it. Where the folder asks for the nested repository to be examined, it runs even with the
      // setting that would have left submodules alone: that setting is a default, and the folder's word overrides it.
      const settings = how === "recorded" ? [] : ["-c", "diff.ignoreSubmodules=all"];
      execFileSync("git", ["-C", root, ...settings, "status", "--porcelain=v1"], { env: setupEnvironment });
      expect(ran(), how).toBe(true);
      reset();

      edit(path.join(nested, "a.ts"), "export const a = 3;\n");
      const against = await filesAgainstLastCommit(root);
      // The nested repository is not looked into, and its path is not named.
      expect([...against.changed].filter((name) => name.startsWith("vendor")), how).toEqual([]);
      expect(ran(), how).toBe(false);
    }
  });

  it("nor does a filter the person installed for themselves run, since git compares no file", async () => {
    const { folder, program, ran } = planted();
    const root = repository(folder);
    writeFileSync(path.join(root, ".gitattributes"), "*.ts filter=mine\n");
    const personal = path.join(folder, "personal.config");
    writeFileSync(personal, `[filter "mine"]\n\tclean = ${program}\n`);
    edit(path.join(root, "a.ts"), "export const a = 2;\n");
    const before = process.env.GIT_CONFIG_GLOBAL;
    process.env.GIT_CONFIG_GLOBAL = personal;
    try {
      expect((await filesAgainstLastCommit(root)).notCompared.get("a.ts")).toBe("git stores it through the filter mine");
      expect((await detectChangedFiles(root)).has("a.ts")).toBe(true);
    } finally {
      if (before === undefined) delete process.env.GIT_CONFIG_GLOBAL;
      else process.env.GIT_CONFIG_GLOBAL = before;
    }
    expect(ran()).toBe(false);
  });
});
