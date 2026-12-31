import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { detectChangedFiles, filesAgainstLastCommit } from "../live-docs/gitUtils";
import { emptyGitConfigFile, historyGit, openGitRepository } from "../live-docs/history/git";
import { changesOf } from "../live-docs/history/touched";
import { gitIgnores, gitIgnoresCase } from "./gitIgnored";
import { GIT_ENVIRONMENT, gitEnvironment, refusalOf, resolveGitExecutable, runGit, runGitSync, spawnGit, validateNearestGitEntry } from "./gitRunner";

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
  const folder = path.join(scratch, `case ${counter++}`);
  mkdirSync(folder);
  const marker = path.join(folder, "marker.txt");
  const script = path.join(folder, "planted.sh");
  // As a filter the program must pass its input through; as a monitor or a hook its output is ignored.
  writeFileSync(script, '#!/bin/sh\necho ran >> "${0%/*}/marker.txt"\ncat 2>/dev/null\nexit 0\n');
  chmodSync(script, 0o755);
  // Git treats monitor and filter settings as shell commands. Quote the whole path even when TMPDIR has spaces.
  const program = `'${script.replaceAll("'", "'\"'\"'")}'`;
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

  it("never passes bare \"git\" or shell: true in any product module, and resolves git through the runner's three calls", () => {
    const bareGit: Record<string, number> = {};
    const shellTrue: string[] = [];
    for (const module of productModules()) {
      const text = readFileSync(path.join(repositoryRoot, module), "utf8");
      const count = text.match(/(?<![.\w$])(?:execFile|execFileSync|spawn|spawnSync|exec|execSync|fork)\s*\(\s*["'`]git["'`]/gu)?.length ?? 0;
      if (count > 0) bareGit[module] = count;
      const withoutComments = text.replace(/\/\*[\s\S]*?\*\//gu, "").replace(/^\s*\/\/.*$/gmu, "");
      if (/\bshell\s*:\s*true\b/u.test(withoutComments)) shellTrue.push(module);
    }
    expect(bareGit).toEqual({});
    expect(shellTrue).toEqual([]);
    const runnerText = readFileSync(path.join(repositoryRoot, "packages/engine/src/tooling/gitRunner.ts"), "utf8");
    const runnerCalls = runnerText.match(/(?<![.\w$])(?:execFile|spawn|spawnSync)\s*\(/gu) ?? [];
    expect(runnerCalls.length).toBe(3);
  });

  it("can import or reference node:child_process at all only from a short reviewed list of modules", () => {
    // Matches static imports, import type, require(), and dynamic import() of `child_process` / `node:child_process`.
    const referencers = productModules().filter((module) =>
      /["'](?:node:)?child_process["']/u.test(readFileSync(path.join(repositoryRoot, module), "utf8"))
    );
    expect(referencers).toEqual([
      // Types only.
      "packages/engine/src/live-docs/history/git.ts",
      "packages/engine/src/tooling/gitIgnored.ts",
      // The one git runner.
      "packages/engine/src/tooling/gitRunner.ts",
      // The history's own workers, which run this tool's code.
      "packages/generator/src/history/regenerate.ts",
      // Runs this tool's own commands in turn.
      "scripts/live-documentation/run-all.ts"
    ]);
    for (const typesOnly of ["packages/engine/src/live-docs/history/git.ts", "packages/engine/src/tooling/gitIgnored.ts"]) {
      const text = readFileSync(path.join(repositoryRoot, typesOnly), "utf8");
      const matches = text.match(/["'](?:node:)?child_process["']/gu) ?? [];
      expect(matches.length, typesOnly).toBe(1);
      expect(text).toMatch(/^import type \{[^}]*\} from "node:child_process";$/mu);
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
      ["rev-list", "--reverse", "--no-merges", "HEAD"],
      ["diff-tree", "--stdin", "-r", "--root", "--raw", "--numstat", "-z", "--no-renames", "--no-ext-diff", "--no-textconv", "--format=%x01%cI%x02%s"],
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
      // Lines counted through a program that an attribute of the folder names.
      ["diff-tree", "--stdin", "-r", "--numstat", "--no-ext-diff"],
      ["diff-tree", "-r", "--numstat", "--no-textconv", id, id],
      ["diff-tree", "--stdin", "-r", "HEAD"],
      ["diff-tree", "--stdin", "-r", "--format=%G?"],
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

  it("by an attribute that names a program to read a file through, when a scene asks how many lines each change touched", async () => {
    const { folder, program, ran, reset } = planted();
    const root = repository(folder);
    writeFileSync(path.join(root, ".gitattributes"), "*.ts diff=planted\n");
    git(root, "config", "diff.planted.textconv", program);
    git(root, "config", "diff.planted.command", program);
    edit(path.join(root, "a.ts"), "export const a = 2;\n");
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "second");
    reset();

    // Plain git runs it when it is asked what a change says.
    execFileSync("git", ["-C", root, "log", "-p", "--ext-diff"], { env: setupEnvironment });
    expect(ran()).toBe(true);
    reset();

    expect((await changesOf(root)).changes.at(-1)).toMatchObject({ words: "second", changed: [["a.ts", 2]] });
    expect(ran()).toBe(false);
  });

  it("by a hook that runs when git rewrites its index, or writes one of the history command's own", async () => {
    const { folder, program, ran, reset } = planted();
    const root = repository(folder);
    const hook = path.join(root, ".git", "hooks", "post-index-change");
    mkdirSync(path.dirname(hook), { recursive: true });
    writeFileSync(hook, `#!/bin/sh\nexec ${program} < /dev/null\n`);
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
        const included = path.join(folder, "more.config");
        git(root, "config", "--file", included, "filter.planted.process", program);
        git(root, "config", "--file", included, "filter.planted.clean", program);
        git(root, "config", "include.path", included);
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
    git(root, "config", "--file", personal, "filter.mine.clean", program);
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

describe("git binary resolution and .git entry validation", () => {
  it("skips empty, relative, in-workspace, and symlinked-into-workspace PATH entries when resolving git", async () => {
    const base = path.join(scratch, `resolve-git-${counter++}`);
    const ws = path.join(base, "ws");
    const wsBin = path.join(ws, "bin");
    const outsideBin = path.join(base, "outside-bin");
    const linkBin = path.join(base, "link-bin");
    mkdirSync(wsBin, { recursive: true });
    mkdirSync(outsideBin, { recursive: true });
    mkdirSync(linkBin, { recursive: true });
    const binName = process.platform === "win32" ? "git.exe" : "git";
    const plantFake = (file: string): void => {
      writeFileSync(file, "#!/bin/sh\necho fake\n");
      if (posix) chmodSync(file, 0o755);
    };
    const wsGit = path.join(ws, binName);
    const wsSubGit = path.join(wsBin, binName);
    const outsideGit = path.join(outsideBin, binName);
    plantFake(wsGit);
    plantFake(wsSubGit);
    plantFake(outsideGit);
    if (posix) symlinkSync(wsGit, path.join(linkBin, binName));

    const blockedOnly = ["", ".", "./bin", "..", ws, wsBin, ...(posix ? [linkBin] : [])].join(path.delimiter);
    expect(resolveGitExecutable({ cwd: ws, env: { PATH: blockedOnly } })).toBeUndefined();
    expect(resolveGitExecutable({ workspaceRoot: ws, env: { PATH: blockedOnly } })).toBeUndefined();
    expect(resolveGitExecutable({ args: ["-C", ws, "--version"], env: { PATH: blockedOnly } })).toBeUndefined();

    // When no qualifying git exists, runGitSync returns ENOENT without throwing, runGit rejects, and spawnGit throws.
    const syncRes = runGitSync(["--version"], { cwd: ws, env: { PATH: blockedOnly } });
    expect((syncRes.error as NodeJS.ErrnoException | undefined)?.code).toBe("ENOENT");
    await expect(runGit(["--version"], { cwd: ws, env: { PATH: blockedOnly } })).rejects.toThrow(/ENOENT/u);
    expect(() => spawnGit(["--version"], { cwd: ws, env: { PATH: blockedOnly } })).toThrow(/ENOENT/u);

    // Once a valid outside entry follows the blocked entries, that exact absolute path is chosen.
    const withOutside = `${blockedOnly}${path.delimiter}${outsideBin}`;
    expect(resolveGitExecutable({ cwd: ws, env: { PATH: withOutside } })).toBe(outsideGit);
    expect(resolveGitExecutable({ args: ["-C", ws, "--version"], env: { PATH: withOutside } })).toBe(outsideGit);
  });

  it.skipIf(process.platform !== "win32")("never executes a planted git.exe sitting inside the scanned folder on Windows", () => {
    const base = path.join(scratch, `win-git-${counter++}`);
    mkdirSync(base, { recursive: true });
    copyFileSync(process.execPath, path.join(base, "git.exe"));
    mkdirSync(path.join(base, ".git"));
    const withEmptyPath = runGitSync(["rev-parse", "--is-inside-work-tree"], { cwd: base, workspaceRoot: base, env: { PATH: "" } });
    expect((withEmptyPath.error as NodeJS.ErrnoException | undefined)?.code).toBe("ENOENT");
    expect(`${withEmptyPath.stdout}${withEmptyPath.stderr}`).not.toContain("Cannot find module");
    const withSystemPath = runGitSync(["rev-parse", "--is-inside-work-tree"], { cwd: base, workspaceRoot: base });
    expect(`${withSystemPath.stdout}${withSystemPath.stderr}`).not.toContain("Cannot find module");
  });

  it("refuses a planted .git file pointing at another repository while accepting a real git worktree", async () => {
    const base = path.join(scratch, `gitdir-${counter++}`);
    mkdirSync(base);
    const victim = repository(base, "victim");
    const hostile = path.join(base, "hostile");
    mkdirSync(hostile);
    writeFileSync(path.join(hostile, ".git"), `gitdir: ${path.join(victim, ".git")}\n`);
    writeFileSync(path.join(hostile, "x.ts"), "export const x = 1;\n");

    expect(validateNearestGitEntry(hostile, {}).kind).toBe("refused");
    expect(validateNearestGitEntry(path.join(hostile, "nested"), {}).kind).toBe("refused");
    let why: string | undefined;
    expect(gitIgnores(hostile, (info) => { why = info.reason; })).toBeNull();
    expect(why).toContain("linked worktree");
    expect(gitIgnoresCase(hostile)).toBe(false);
    await expect(detectChangedFiles(hostile)).rejects.toThrow(/linked worktree/u);
    await expect(openGitRepository(hostile)).rejects.toThrow(/untrusted \.git entry/u);

    // A `.git` directory whose `commondir` redirects to another repository is refused too.
    const spoofed = path.join(base, "spoofed");
    mkdirSync(path.join(spoofed, ".git"), { recursive: true });
    writeFileSync(path.join(spoofed, ".git", "commondir"), `${path.join(victim, ".git")}\n`);
    expect(validateNearestGitEntry(spoofed, {}).kind).toBe("refused");

    if (posix) {
      const sym = path.join(base, "sym");
      mkdirSync(sym);
      symlinkSync(path.join(victim, ".git"), path.join(sym, ".git"));
      expect(validateNearestGitEntry(sym, {}).kind).toBe("refused");

      // A real `.git/` directory whose `objects`, `refs`, or `refs/heads/main` is a symlink into another repo is refused.
      for (const [label, linkRel, targetRel] of [
        ["objects-link", "objects", "objects"],
        ["refs-link", "refs", "refs"],
        ["ref-leaf-link", "refs/heads/main", "refs/heads"]
      ] as const) {
        const dir = path.join(base, label);
        const dotGit = path.join(dir, ".git");
        mkdirSync(path.join(dotGit, "refs", "heads"), { recursive: true });
        mkdirSync(path.join(dotGit, "objects"), { recursive: true });
        writeFileSync(path.join(dotGit, "HEAD"), "ref: refs/heads/main\n");
        const linkPath = path.join(dotGit, ...linkRel.split("/"));
        rmSync(linkPath, { recursive: true, force: true });
        symlinkSync(path.join(victim, ".git", ...targetRel.split("/")), linkPath);
        const checked = validateNearestGitEntry(dir, {});
        expect(checked.kind, label).toBe("refused");
        await expect(openGitRepository(dir), label).rejects.toThrow(/symbolic link/u);
      }
    }

    // `.git/objects/info/alternates` pointing outside the repo and non-empty `http-alternates` are refused.
    const altDir = repository(base, "alt-repo");
    const altInfo = path.join(altDir, ".git", "objects", "info");
    mkdirSync(altInfo, { recursive: true });
    writeFileSync(path.join(altInfo, "alternates"), `${path.join(victim, ".git", "objects")}\n`);
    expect(validateNearestGitEntry(altDir, {}).kind).toBe("refused");
    await expect(openGitRepository(altDir)).rejects.toThrow(/outside the repository/u);

    rmSync(path.join(altInfo, "alternates"), { force: true });
    writeFileSync(path.join(altInfo, "http-alternates"), "https://example.invalid/objects\n");
    expect(validateNearestGitEntry(altDir, {}).kind).toBe("refused");
    rmSync(path.join(altInfo, "http-alternates"), { force: true });
    expect(validateNearestGitEntry(altDir, {}).kind).toBe("valid");

    // A real linked worktree pointing back to its `.git` file is accepted everywhere.
    const worktree = path.join(base, "wt");
    git(victim, "worktree", "add", "-q", "-b", "wt-branch", worktree);
    try {
      const checked = validateNearestGitEntry(worktree, {});
      expect(checked.kind).toBe("valid");
      expect(gitIgnores(worktree)).not.toBeNull();
      expect(await detectChangedFiles(worktree)).toEqual(new Set());
      const opened = await openGitRepository(worktree);
      expect((await opened.mainline()).length).toBe(1);
    } finally {
      git(victim, "worktree", "remove", "--force", worktree);
    }
  });
});
