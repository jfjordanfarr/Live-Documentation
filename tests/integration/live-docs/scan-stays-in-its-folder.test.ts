/**
 * The four promises a command-line scan broke on 2026-12-16, each kept here as the invented folder that broke it.
 *
 * @remarks
 * 1. A scan started a program the scanned folder named, through git (`core.fsmonitor` in the folder's `.git/config`).
 * 2. A site build published the whole text of a document the scan had left out, because a kept file's comment linked to it.
 * 3. A scan read files outside the chosen folder through symbolic links and recorded them under the links' own names.
 * 4. A site build exported a history that still named files a later scan had left out, with their symbols and authors.
 *
 * Each case plants names that must not appear and searches every byte written and printed for them, as
 * `left-out-names.test.ts` does: a search of bytes, so that a field nobody thought of is caught as well. The first case
 * also shows the planted program running under plain git, so that it can fail. The ways git can be made to start a
 * program are held one by one in `packages/engine/src/tooling/gitRunner.test.ts`; here the command line is run whole.
 */
import { execFileSync, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG, normalizeLiveDocumentationConfig, storedFormPath } from "@live-documentation/engine/config/liveDocumentationConfig";
import { HISTORY_DIRECTORY, HISTORY_FILE } from "@live-documentation/engine/live-docs/history/format";
import { emptyGitConfigFile } from "@live-documentation/engine/live-docs/history/git";
import { packInputOfSequence, SequenceBuilder } from "@live-documentation/engine/live-docs/history/sequence";
import { edgeKey, type Shape } from "@live-documentation/engine/live-docs/history/shape";
import { readScan, textOfScan } from "@live-documentation/stored-form";
import { writeHistoryPack } from "@live-documentation/stored-form/history";

import { buildStaticExplorer } from "../../../packages/explorer/src/shared/staticBuilder";
import { generateLiveDocs } from "../../../packages/generator/src/generator";

const REPOSITORY = path.resolve(__dirname, "..", "..", "..");
const TSX_CLI = path.join(REPOSITORY, "node_modules", "tsx", "dist", "cli.mjs");
const TSCONFIG = path.join(REPOSITORY, "tsconfig.base.json");
const GENERATE = path.join(REPOSITORY, "scripts", "live-documentation", "generate.ts");
const HISTORY = path.join(REPOSITORY, "scripts", "live-documentation", "history.ts");
const INSPECT = path.join(REPOSITORY, "scripts", "live-documentation", "inspect.ts");
const BOARD = path.join(REPOSITORY, "scripts", "live-documentation", "board.ts");
const VISUALIZE = path.join(REPOSITORY, "scripts", "live-documentation", "visualize-static.ts");
const posix = process.platform !== "win32";

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "scan-stays-in-its-folder-"));
afterAll(() => {
  fs.rmSync(scratch, { recursive: true, force: true });
});

let counter = 0;
const folder = (): string => {
  const made = path.join(scratch, `case-${counter++}`);
  fs.mkdirSync(made);
  return made;
};

const write = (root: string, files: Record<string, string>): void => {
  for (const [relative, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, relative)), { recursive: true });
    fs.writeFileSync(path.join(root, relative), text);
  }
};

/** The scan command as the npm script runs it, its standard output and error together. */
function generate(args: string[]): { status: number; output: string } {
  const result = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, GENERATE, ...args], { cwd: scratch, encoding: "utf8" });
  if (result.error) throw result.error;
  return { status: result.status ?? 1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

/** Every byte under a folder, as one text, for a search. */
function everyByteUnder(root: string): string {
  let all = "";
  for (const entry of fs.readdirSync(root, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) all += fs.readFileSync(path.join(entry.parentPath, entry.name), "latin1");
  }
  return all;
}

/** A scan's facts as text, from the bytes the scan wrote. */
async function scanText(bytes: Uint8Array): Promise<string> {
  const scan = await readScan(bytes);
  if (!scan.ok) throw new Error(scan.reason);
  return textOfScan(scan.value);
}

/** A static site of a workspace's scan, with no client bundle built: what is under test is the data beside it. */
async function site(workspaceRoot: string, config: Parameters<typeof normalizeLiveDocumentationConfig>[0], history?: { rule: "all" | "none" }): Promise<{ output: string; log: string[] }> {
  const output = path.join(folder(), "site");
  const assets = folder();
  const log: string[] = [];
  await buildStaticExplorer({
    workspaceRoot,
    outputDir: output,
    config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...config }),
    ...(history ? { history } : {}),
    prebuiltAssets: { outDir: assets, htmlTemplate: "" },
    logger: { log: (line: string) => log.push(line), error: (line: string) => log.push(line) }
  });
  return { output, log };
}

describe.skipIf(!posix)("1. a scan starts no program the scanned folder names", () => {
  it("whether the folder's own git settings name one or a repository nested in it does, in a real run and a dry run", () => {
    const made = folder();
    const marker = path.join(made, "marker.txt");
    const program = path.join(made, "planted.sh");
    fs.writeFileSync(program, `#!/bin/sh\necho ran >> "${marker}"\nexit 1\n`);
    fs.chmodSync(program, 0o755);
    const root = path.join(made, "repo");
    const setup = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
    for (const repository of [root, path.join(root, "vendor", "nested")]) {
      write(repository, { "a.ts": "export const a = 1;\n" });
      execFileSync("git", ["init", "-q", "."], { cwd: repository, env: setup });
      execFileSync("git", ["add", "a.ts"], { cwd: repository, env: setup });
      execFileSync("git", ["commit", "-q", "-m", "one"], { cwd: repository, env: setup });
      execFileSync("git", ["config", "core.fsmonitor", program], { cwd: repository, env: setup });
    }

    // Plain git, asked the scan's own question, runs the program.
    execFileSync("git", ["-C", root, "ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"], { env: setup, stdio: "ignore" });
    expect(fs.existsSync(marker)).toBe(true);
    fs.rmSync(marker);

    const dry = generate(["--workspace", root, "--dry-run"]);
    expect(dry.status, dry.output).toBe(0);
    const real = generate(["--workspace", root]);
    expect(real.status, real.output).toBe(0);
    expect(real.output).toContain("Processed 2 file(s)");
    expect(fs.existsSync(marker)).toBe(false);
  });

  it("nor when --changed asks which files differ from the last commit, with every way found planted at once", () => {
    const made = folder();
    const marker = path.join(made, "marker.txt");
    const program = path.join(made, "planted.sh");
    // As a filter the program must pass its input through; as a monitor or a hook its output is ignored.
    fs.writeFileSync(program, `#!/bin/sh\necho ran >> "${marker}"\ncat 2>/dev/null\nexit 0\n`);
    fs.chmodSync(program, 0o755);
    const root = path.join(made, "repo");
    const nested = path.join(root, "vendor", "nested");
    const setup = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
    const git = (cwd: string, ...args: string[]): void => {
      execFileSync("git", args, { cwd, env: setup, stdio: "ignore" });
    };
    for (const repository of [nested, root]) {
      write(repository, { "a.ts": "export const a = 1;\n", "same.ts": "export const same = 1;\n", ".gitattributes": "*.ts filter=planted\n" });
      git(repository, "init", "-q", ".");
      if (repository === root) {
        // The nested repository recorded as a submodule that the folder asks git to examine.
        write(root, { ".gitmodules": `[submodule "nested"]\n\tpath = vendor/nested\n\turl = ./vendor/nested\n\tignore = none\n` });
      }
      git(repository, "add", "-A");
      git(repository, "commit", "-q", "-m", "one");
      git(repository, "config", "filter.planted.clean", program);
      git(repository, "config", "filter.planted.required", "true");
      git(repository, "config", "core.fsmonitor", program);
      fs.mkdirSync(path.join(repository, ".git", "hooks"), { recursive: true });
      fs.writeFileSync(path.join(repository, ".git", "hooks", "post-index-change"), `#!/bin/sh\nexec "${program}" < /dev/null\n`);
      fs.chmodSync(path.join(repository, ".git", "hooks", "post-index-change"), 0o755);
      // One file differs from the commit, with a time that makes git read it to compare.
      fs.writeFileSync(path.join(repository, "a.ts"), "export const a = 2;\n");
      const later = new Date(Date.now() + 10_000);
      fs.utimesSync(path.join(repository, "a.ts"), later, later);
    }

    // Plain git, asked which files changed, runs the program.
    spawnSync("git", ["-C", root, "status", "--porcelain=v1"], { env: setup, stdio: "ignore" });
    expect(fs.existsSync(marker)).toBe(true);
    fs.rmSync(marker);

    const changed = generate(["--workspace", root, "--dry-run", "--changed"]);
    expect(changed.status, changed.output).toBe(0);
    // The modified outer file plus the 3 files inside the un-bumped submodule `vendor/nested` (whose working copy is
    // not compared internally, so `--changed` conservatively includes it without ever entering it with git).
    expect(changed.output).toContain("Processed 4 file(s)");
    expect(changed.output).toContain("--changed: including files under 1 nested repository/repositories whose working copies are not compared internally (vendor/nested).");
    expect(fs.existsSync(marker)).toBe(false);
  });

  it("never spawns git inside any nested repo, submodule, gitdir:, or symlinked .git, withholds outer-ignored nested repos, and passes history checkHead without excluding submodules", async () => {
    const made = folder();
    const marker = path.join(made, "marker.txt");
    const program = path.join(made, "planted.sh");
    fs.writeFileSync(program, `#!/bin/sh\necho ran >> "${marker}"\ncat 2>/dev/null\nexit 0\n`);
    fs.chmodSync(program, 0o755);
    const root = path.join(made, "repo");
    const outside = path.join(made, "outside");
    const sepStore = path.join(outside, "sep.git");
    const sub = path.join(root, "vendor", "sub");
    const emptySub = path.join(root, "vendor", "empty");
    const plain = path.join(root, "vendor", "plain");
    const sep = path.join(root, "vendor", "sep");
    const symgit = path.join(root, "vendor", "symgit");
    const hidden = path.join(root, "zzhidden-sub");
    fs.mkdirSync(outside, { recursive: true });
    const setup = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
    const git = (cwd: string, ...args: string[]): string =>
      execFileSync("git", args, { cwd, env: setup, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

    write(sub, {
      "verify.ts": "export function verifyToken(): boolean { return true; }\n",
      ".gitignore": "zzsecret-inside.ts\n",
      ".gitattributes": "*.ts filter=planted\n"
    });
    git(sub, "init", "-q", ".");
    git(sub, "add", "-A");
    git(sub, "commit", "-q", "-m", "sub");
    const subSha = git(sub, "rev-parse", "HEAD").trim();
    write(sub, { "zzsecret-inside.ts": "export const SECRET_TOKEN = 1;\n" });

    write(emptySub, { "seed.ts": "export const seed = 1;\n" });
    git(emptySub, "init", "-q", ".");
    git(emptySub, "add", "-A");
    git(emptySub, "commit", "-q", "-m", "empty");
    const emptySha = git(emptySub, "rev-parse", "HEAD").trim();

    write(plain, { "helper.ts": "export const helper = 1;\n" });
    git(plain, "init", "-q", ".");

    fs.mkdirSync(root, { recursive: true });
    git(root, "init", "-q", "--separate-git-dir", sepStore, sep);
    write(sep, { "s.ts": "export const s = 1;\n" });

    write(symgit, { "g.ts": "export const g = 1;\n" });
    fs.symlinkSync(sepStore, path.join(symgit, ".git"));

    write(hidden, { "secret.ts": "export const ZZ_HIDDEN_VAL = 1;\n" });
    git(hidden, "init", "-q", ".");

    for (const trap of [sub, plain, sep]) {
      git(trap, "config", "core.fsmonitor", program);
      git(trap, "config", "filter.planted.clean", program);
      git(trap, "config", "filter.planted.required", "true");
    }

    write(root, {
      ".gitignore": "zzhidden-sub/\n",
      ".gitmodules": [
        "[submodule \"sub\"]\n\tpath = vendor/sub\n\turl = ./vendor/sub",
        "[submodule \"empty\"]\n\tpath = vendor/empty\n\turl = ./vendor/empty",
        "[submodule \"hidden\"]\n\tpath = zzhidden-sub\n\turl = ./zzhidden-sub"
      ].join("\n") + "\n",
      "src/app.ts": "import { verifyToken } from \"../vendor/sub/verify\";\nexport const ok = verifyToken();\n"
    });
    git(root, "init", "-q", ".");
    git(root, "add", ".gitignore", ".gitmodules", "src/app.ts", "vendor/sub", "vendor/empty");
    git(root, "commit", "-q", "-m", "root");
    // Uninitialized submodule checkout.
    fs.rmSync(emptySub, { recursive: true, force: true });
    fs.mkdirSync(emptySub);

    // Wrap `git` on PATH to record every invocation across both `generate` and `history`.
    const bin = folder();
    const logFile = path.join(bin, "git.log");
    const realGit = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
    fs.writeFileSync(path.join(bin, "git"), `#!/bin/sh\nprintf "%s" "$PWD" >> "${logFile}"\nfor a in "$@"; do printf "|%s" "$a" >> "${logFile}"; done\nprintf "\\n" >> "${logFile}"\nexec "${realGit}" "$@"\n`, { mode: 0o755 });
    const env = { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH ?? ""}` };

    const scanRun = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, GENERATE, "--workspace", root], { cwd: scratch, encoding: "utf8", env });
    expect(scanRun.status, `${scanRun.stdout}${scanRun.stderr}`).toBe(0);

    const fpkPath = storedFormPath(root, DEFAULT_LIVE_DOCUMENTATION_CONFIG);
    const fpkBytes = fs.readFileSync(fpkPath);
    const fpkRaw = fpkBytes.toString("latin1");
    const decoded = await readScan(new Uint8Array(fpkBytes.buffer, fpkBytes.byteOffset, fpkBytes.byteLength));
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) throw new Error(decoded.reason);
    const decodedText = textOfScan(decoded.value);
    const scanOut = `${scanRun.stdout}${scanRun.stderr}`;
    for (const secret of ["zzhidden-sub", "ZZ_HIDDEN_VAL", "zzsecret-inside", "SECRET_TOKEN"]) {
      expect(fpkRaw, `raw fpk leaked ${secret}`).not.toContain(secret);
      expect(decodedText, `decoded scan leaked ${secret}`).not.toContain(secret);
      expect(scanOut, `scan output leaked ${secret}`).not.toContain(secret);
    }
    expect(decoded.value.head.nestedRepositories).toEqual([
      { path: "vendor/empty", kind: "submodule", state: "empty", pinnedSha: emptySha },
      { path: "vendor/plain", kind: "nested", state: "initialized" },
      { path: "vendor/sep", kind: "nested", state: "initialized" },
      { path: "vendor/sub", kind: "submodule", state: "initialized", pinnedSha: subSha }
    ]);

    // Remove the untracked nested folders (`vendor/plain`, `vendor/sep`, `vendor/symgit`) and re-scan so the outer
    // working tree is strictly clean for `history` `checkHead()`, with NO `exclude: ["vendor/**"]`.
    fs.rmSync(plain, { recursive: true, force: true });
    fs.rmSync(sep, { recursive: true, force: true });
    fs.rmSync(symgit, { recursive: true, force: true });
    const cleanScan = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, GENERATE, "--workspace", root], { cwd: scratch, encoding: "utf8", env });
    expect(cleanScan.status, `${cleanScan.stdout}${cleanScan.stderr}`).toBe(0);

    const histRun = spawnSync(
      process.execPath,
      [TSX_CLI, "--tsconfig", TSCONFIG, path.join(REPOSITORY, "scripts", "live-documentation", "history.ts"), "--workspace", root, "--jobs", "1"],
      { cwd: scratch, encoding: "utf8", env }
    );
    const histOut = `${histRun.stdout}${histRun.stderr}`;
    expect(histRun.status, histOut).toBe(0);
    expect(histOut).not.toContain("the check at the head was skipped");
    expect(histOut).toContain(`vendor/sub (pinned at ${subSha.slice(0, 8)})`);
    expect(histOut).toContain(`vendor/empty (pinned at ${emptySha.slice(0, 8)})`);

    expect(fs.existsSync(marker)).toBe(false);
    const calls = fs.readFileSync(logFile, "utf8").trim().split("\n").filter(Boolean);
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      for (const forbidden of [sub, emptySub, plain, sep, symgit, hidden, sepStore]) {
        expect(call, `unexpected nested git call touching ${forbidden}`).not.toContain(forbidden);
      }
    }
  }, 120_000);
});

describe.skipIf(!posix)("1b. the history command starts no program the repository names", () => {
  it("run whole, twice, over a repository with every way found planted in it and in a repository nested in it", () => {
    const made = folder();
    const marker = path.join(made, "marker.txt");
    const program = path.join(made, "planted.sh");
    // As a filter the program must pass its input through; as a monitor, a hook or a viewer its output is ignored.
    fs.writeFileSync(program, `#!/bin/sh\necho "$0 $*" >> "${marker}"\ncat 2>/dev/null\nexit 0\n`);
    fs.chmodSync(program, 0o755);
    const root = path.join(made, "repo");
    const nested = path.join(root, "vendor", "nested");
    const setup = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
    const git = (cwd: string, ...args: string[]): void => {
      execFileSync("git", args, { cwd, env: setup, stdio: "ignore" });
    };
    for (const repository of [nested, root]) {
      write(repository, { "a.ts": "export const a = 1;\n", ".gitattributes": "*.ts filter=planted diff=planted\n" });
      git(repository, "init", "-q", ".");
      if (repository === root) {
        // The nested repository recorded as a submodule that the folder asks git to examine.
        write(root, { ".gitmodules": `[submodule "nested"]\n\tpath = vendor/nested\n\turl = ./vendor/nested\n\tignore = none\n` });
        // The scan leaves the nested repository's files out, as the commits do, which record it by its id alone: with
        // them in the scan the check at the head finds them missing from the history and stops the run, as it did
        // before any of this (reported on 2026-12-16; it is no part of what is held here).
        write(root, { ".live-documentation.config.json": `${JSON.stringify({ exclude: ["vendor/**"] })}\n` });
      }
      git(repository, "add", "-A");
      git(repository, "commit", "-q", "-m", "one");
      write(repository, { "b.ts": "import { a } from \"./a\";\n\nexport const b = a;\n" });
      git(repository, "add", "-A");
      git(repository, "commit", "-q", "-m", "two");
    }
    // Planted once both are committed: with them in place plain git cannot so much as add a file to the outer one.
    for (const repository of [nested, root]) {
      // Every setting by which a repository names a program for git to start, each pointed at the planted one.
      for (const setting of [
        "core.fsmonitor", "filter.planted.clean", "filter.planted.smudge", "filter.planted.process", "diff.planted.textconv", "diff.planted.command",
        "diff.external", "core.pager", "core.editor", "core.sshCommand", "core.askPass", "core.alternateRefsCommand", "credential.helper",
        "gpg.program", "gpg.ssh.program", "uploadpack.packObjectsHook", "merge.planted.driver", "sequence.editor"
      ]) {
        git(repository, "config", setting, program);
      }
      git(repository, "config", "filter.planted.required", "true");
      git(repository, "config", "log.showSignature", "true");
      fs.mkdirSync(path.join(repository, ".git", "hooks"), { recursive: true });
      for (const hook of ["post-index-change", "post-checkout", "pre-commit", "post-commit", "post-merge", "reference-transaction", "pre-auto-gc", "fsmonitor-watchman"]) {
        fs.writeFileSync(path.join(repository, ".git", "hooks", hook), `#!/bin/sh\nexec "${program}" ${hook} < /dev/null\n`);
        fs.chmodSync(path.join(repository, ".git", "hooks", hook), 0o755);
      }
    }
    const run = (script: string, args: string[]): { status: number; output: string } => {
      const result = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, path.join(REPOSITORY, "scripts", "live-documentation", script), ...args], { cwd: scratch, encoding: "utf8" });
      if (result.error) throw result.error;
      return { status: result.status ?? 1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
    };

    // A scan, and a history of a tree that stands as committed: the check of that reads every file, and git none.
    expect(generate(["--workspace", root]).status).toBe(0);
    const first = run("history.ts", ["--workspace", root, "--jobs", "1"]);
    expect(first.status, first.output).toBe(0);
    expect(first.output).toContain("2 changes from");
    expect(first.output).not.toContain("the check at the head was skipped");
    expect(fs.existsSync(marker), fs.existsSync(marker) ? fs.readFileSync(marker, "utf8") : "").toBe(false);

    // The same with filtered files that differ from the commit: git is never asked to run the filter, so the
    // check at the head still runs and reports the filtered file as not compared (with why).
    for (const repository of [nested, root]) {
      fs.writeFileSync(path.join(repository, "a.ts"), "export const a = 2;\n");
      const later = new Date(Date.now() + 10_000);
      fs.utimesSync(path.join(repository, "a.ts"), later, later);
    }
    const second = run("history.ts", ["--workspace", root, "--jobs", "1"]);
    expect(second.status, second.output).toBe(0);
    expect(second.output).toContain("not compared, since git stores them in another form than their bytes: a.ts (git stores it through the filter planted)");
    expect(generate(["--workspace", root, "--dry-run", "--changed"]).status).toBe(0);
    expect(fs.existsSync(marker), fs.existsSync(marker) ? fs.readFileSync(marker, "utf8") : "").toBe(false);

    // An unfiltered uncommitted change still skips the automatic head check honestly, starting nothing.
    fs.writeFileSync(path.join(root, "untracked.txt"), "dirty\n");
    const third = run("history.ts", ["--workspace", root, "--jobs", "1"]);
    expect(third.status, third.output).toBe(0);
    expect(third.output).toContain("the check at the head was skipped");
    expect(third.output).toContain("has uncommitted changes");
    expect(fs.existsSync(marker), fs.existsSync(marker) ? fs.readFileSync(marker, "utf8") : "").toBe(false);

    // Plain git, asked whether the folder stands as committed, starts the program.
    spawnSync("git", ["-C", root, "status", "--porcelain=v1"], { env: setup, stdio: "ignore" });
    expect(fs.existsSync(marker)).toBe(true);
  }, 600_000);
});

describe("2. a site carries no document the scan left out", () => {
  const linkedFrom = (target: string): string => `/**\n * Entry. See [the notes](${target}) for the plan.\n *\n * @module\n */\n\nimport { b } from "./b";\n\nexport const a = b;\n`;

  it("when an ignore file leaves the document's folder out and a kept file's comment links to it", async () => {
    const root = path.join(folder(), "ws");
    write(root, {
      ".gitignore": "private/\n",
      "private/notes.md": "# PRIVATE-NOTES-HEADING\n\nPRIVATE-BODY-MARKER left out on purpose.\n",
      "src/a.ts": linkedFrom("../private/notes.md"),
      "src/b.ts": "export const b = 2;\n",
      "docs/kept.md": "# Kept\n\nKEPT-BODY-MARKER is a document of the scan.\n"
    });
    const scan = await generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig(DEFAULT_LIVE_DOCUMENTATION_CONFIG) });
    expect(await scanText(scan.storedFormBytes)).not.toContain("PRIVATE-BODY-MARKER");

    const { output, log } = await site(root, {});
    const written = everyByteUnder(output);
    expect(written).not.toContain("PRIVATE-BODY-MARKER");
    expect(written).not.toContain("PRIVATE-NOTES-HEADING");
    expect(written).toContain("KEPT-BODY-MARKER");
    const data = JSON.parse(fs.readFileSync(path.join(output, "explorer-data.json"), "utf8")) as { bundledMarkdown?: Record<string, string>; relatedDocLinks?: Array<{ targetPath: string }> };
    expect(Object.keys(data.bundledMarkdown ?? {})).toEqual(["docs/kept.md"]);
    expect((data.relatedDocLinks ?? []).map((link) => link.targetPath)).not.toContain("private/notes.md");
    // Counted, and not named.
    expect(log).toContain("Left 1 linked document out of the bundle: the scan does not hold it.");
    expect(log.join("\n")).not.toContain("private/notes.md");
  });

  it("while a linked document under the configuration's exclude is still carried, unless an ignore rule covers it too", async () => {
    const root = path.join(folder(), "ws");
    write(root, {
      "notes/shared.md": "# Shared\n\nSHARED-BODY-MARKER is linked from code and kept out of the scan by the configuration alone.\n",
      "src/a.ts": linkedFrom("../notes/shared.md"),
      "src/b.ts": "export const b = 2;\n"
    });
    const config = { exclude: ["notes/**"] };
    await generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...config }) });
    expect(everyByteUnder((await site(root, config)).output)).toContain("SHARED-BODY-MARKER");

    fs.writeFileSync(path.join(root, ".gitignore"), "notes/\n");
    await generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...config }) });
    const ignored = await site(root, config);
    expect(everyByteUnder(ignored.output)).not.toContain("SHARED-BODY-MARKER");
    expect(ignored.log).toContain("Left 1 linked document out of the bundle: the scan does not hold it.");
  });

  it.skipIf(!posix)("nor a document reached through a link that leads out of the workspace", async () => {
    const made = folder();
    const root = path.join(made, "ws");
    write(made, { "outside/secret.md": "# Outside\n\nOUTSIDE-BODY-MARKER lives outside the workspace.\n" });
    write(root, { "src/a.ts": linkedFrom("../notes/secret.md"), "src/b.ts": "export const b = 2;\n" });
    fs.mkdirSync(path.join(root, "notes"));
    fs.symlinkSync(path.join("..", "..", "outside", "secret.md"), path.join(root, "notes", "secret.md"));
    const config = { exclude: ["notes/**"] };
    await generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...config }) });
    const { output, log } = await site(root, config);
    expect(everyByteUnder(output)).not.toContain("OUTSIDE-BODY-MARKER");
    expect(log.join("\n")).toContain("1 lead out of the workspace and were not read");
  });
});

describe.skipIf(!posix)("3. a scan reads no file outside the chosen folder", () => {
  it("through a link to a file or to a folder, says how many links it did not follow, and still reads a link that stays inside", async () => {
    const made = folder();
    const root = path.join(made, "ws");
    write(made, {
      "outside/secret.md": "# PRIVATE-MARKER-HEADING\n\nPRIVATE-MARKER-BODY this line lives outside the scanned folder.\n",
      "outside/Web.config": `<?xml version="1.0"?>\n<configuration>\n  <appSettings>\n    <add key="PrivateMarkerKey" value="PRIVATE-MARKER-VALUE" />\n  </appSettings>\n  <system.serviceModel>\n    <client>\n      <endpoint name="PrivateMarkerEndpoint" address="https://private-marker.invalid/svc" binding="basicHttpBinding" contract="IPrivateMarker" />\n    </client>\n  </system.serviceModel>\n</configuration>\n`,
      "outside/folder/inner.md": "# PRIVATE-MARKER-INNER\n"
    });
    write(root, {
      "src/a.ts": "/** A file inside the folder. */\nexport const inside = 1;\n",
      "docs/inside.md": "# Inside\n\nINSIDE-MARKER stays in the folder.\n",
      // A configuration of the folder's own that asks to walk through the linked folder.
      ".live-documentation.config.json": JSON.stringify({ glob: ["**/*.ts", "**/*.md", "**/*.config", "linked-folder/*.md"] })
    });
    fs.symlinkSync(path.join("..", "outside", "secret.md"), path.join(root, "linked.md"));
    fs.symlinkSync(path.join("..", "outside", "Web.config"), path.join(root, "Web.config"));
    fs.symlinkSync(path.join("..", "outside", "folder"), path.join(root, "linked-folder"));
    fs.symlinkSync(path.join("docs", "inside.md"), path.join(root, "alias.md"));

    const run = generate(["--workspace", root]);
    expect(run.status, run.output).toBe(0);
    expect(run.output).toContain("3 links lead out of the folder and were not followed: linked-folder, linked.md, Web.config.");
    // The command names the links and never where they lead.
    expect(run.output).not.toContain("outside");

    const bytes = fs.readFileSync(storedFormPath(root, DEFAULT_LIVE_DOCUMENTATION_CONFIG));
    const text = await scanText(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength));
    for (const planted of ["PRIVATE-MARKER", "PrivateMarker", "private-marker.invalid", "linked.md", "Web.config", "linked-folder"]) {
      expect(text, planted).not.toContain(planted);
    }
    expect(text).toContain('["alias.md","file"');
    expect(text).toContain("INSIDE-MARKER");
    expect(run.output + everyByteUnder(path.join(root, ".live-documentation"))).not.toContain("PRIVATE-MARKER");
  });

  it("and writes nothing through an output folder that is itself a link to another place", () => {
    const made = folder();
    const root = path.join(made, "ws");
    const elsewhere = path.join(made, "elsewhere");
    fs.mkdirSync(elsewhere);
    write(root, { "src/a.ts": "export const a = 1;\n" });
    fs.symlinkSync(path.join("..", "elsewhere"), path.join(root, ".live-documentation"));

    const run = generate(["--workspace", root]);
    expect(run.status).toBe(1);
    expect(run.output).toContain("the output folder .live-documentation is reached through a link (.live-documentation), so the scan would be written outside the folder it scans.");
    expect(fs.readdirSync(elsewhere)).toEqual([]);
  });
});

describe("4. a site exports no history that names what its scan leaves out", () => {
  const commit = (letter: string): string => letter.repeat(40);

  /** A history of two steps whose last step holds `src/a.ts` and `private/keys.ts`, as one built before `private/` was left out. */
  async function staleHistory(root: string): Promise<void> {
    const file = (symbols: number) => ({ archetype: "implementation", symbols, entry: false, fileBytes: 40 });
    const first: Shape = { files: new Map([["src/a.ts", file(1)]]), edges: new Map(), docLinks: new Set() };
    const last: Shape = { files: new Map([["src/a.ts", file(1)], ["private/keys.ts", file(1)]]), edges: new Map(), docLinks: new Set() };
    const head = {
      lens: { key: "stale-history-test", generator: { version: "1.0.0", code: "abc", commit: commit("0"), modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG },
      source: { system: "git" as const, root: ".", branch: "main", head: commit("b"), shallow: false, knowledgeBegins: commit("a"), sampling: { rule: "every-commit" as const }, authors: true }
    };
    const builder = new SequenceBuilder(head, { id: commit("a"), parents: [], date: "2026-01-01T00:00:00Z", subject: "first", author: "Pat Example" }, first);
    builder.add({ id: commit("b"), parents: [commit("a")], date: "2026-01-02T00:00:00Z", subject: "second", author: "Pat Example" }, last, { renamed: [], modified: [] });
    const pack = await writeHistoryPack(packInputOfSequence(builder.finish()));
    if (!pack.ok) throw new Error(pack.reason);
    const target = path.join(root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, HISTORY_DIRECTORY, HISTORY_FILE);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, pack.value);
  }

  it("refusing with a count and no name while the left-out file stands on disk, and exporting once it is gone", async () => {
    const root = path.join(folder(), "ws");
    write(root, {
      ".gitignore": "private/\n",
      "private/keys.ts": "/** Hidden helper. */\nexport const LEFTOUT_SYMBOL_MARKER = 1;\n",
      "src/a.ts": "/** One. */\nexport const one = 1;\n"
    });
    await generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig(DEFAULT_LIVE_DOCUMENTATION_CONFIG) });
    await staleHistory(root);

    // Asked for outright or taken by default, as a site takes all the history there is.
    for (const asked of [{ rule: "all" } as const, undefined]) {
      const refused = await site(root, {}, asked).then(() => undefined, (error: unknown) => (error instanceof Error ? error.message : String(error)));
      expect(refused).toContain("names 1 file that this scan leaves out, so it is not exported beside the scan");
      expect(refused).toContain("--history none");
      expect(refused).not.toContain("keys");
    }

    // Single-file builds with --history also refuse the stale history without leaking names or writing output.
    const singleFileOut = path.join(folder(), "single.html");
    const singleFile = spawnSync(
      process.execPath,
      [TSX_CLI, "--tsconfig", TSCONFIG, VISUALIZE, "--workspace", root, "--from-stored-form", storedFormPath(root, DEFAULT_LIVE_DOCUMENTATION_CONFIG), "--single-file", singleFileOut, "--history", "all"],
      { cwd: scratch, encoding: "utf8" }
    );
    expect(singleFile.status).not.toBe(0);
    const singleOutput = `${singleFile.stdout ?? ""}${singleFile.stderr ?? ""}`;
    expect(singleOutput).toContain("names 1 file that this scan leaves out, so it is not exported beside the scan");
    expect(singleOutput).not.toContain("keys");
    expect(fs.existsSync(singleFileOut)).toBe(false);

    // With the history left behind, the site holds nothing of the left-out file.
    const without = await site(root, {}, { rule: "none" });
    expect(fs.existsSync(path.join(without.output, "explorer-history.fpk"))).toBe(false);
    expect(everyByteUnder(without.output)).not.toContain("private/keys");

    // A file of the last step that is simply gone is an older history, not a leak: it exports as before.
    fs.rmSync(path.join(root, "private"), { recursive: true });
    const exported = await site(root, {}, { rule: "all" });
    expect(fs.existsSync(path.join(exported.output, "explorer-history.fpk"))).toBe(true);
  });

  it("refuses a history whose earlier step (not the last step) names a file still on disk and left out of the scan", async () => {
    const root = path.join(folder(), "ws");
    write(root, {
      ".gitignore": "private/\n",
      "private/early.ts": "/** Untracked later, still on disk. */\nexport const EARLY_SECRET = 1;\n",
      "src/a.ts": "/** One. */\nexport const one = 1;\n"
    });
    await generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig(DEFAULT_LIVE_DOCUMENTATION_CONFIG) });

    const file = (symbols: number) => ({ archetype: "implementation", symbols, entry: false, fileBytes: 40 });
    const first: Shape = { files: new Map([["src/a.ts", file(1)], ["private/early.ts", file(1)]]), edges: new Map(), docLinks: new Set() };
    const last: Shape = { files: new Map([["src/a.ts", file(1)]]), edges: new Map(), docLinks: new Set() };
    const head = {
      lens: { key: "early-history-test", generator: { version: "1.0.0", code: "abc", commit: commit("0"), modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG },
      source: { system: "git" as const, root: ".", branch: "main", head: commit("b"), shallow: false, knowledgeBegins: commit("a"), sampling: { rule: "every-commit" as const }, authors: true }
    };
    const builder = new SequenceBuilder(head, { id: commit("a"), parents: [], date: "2026-01-01T00:00:00Z", subject: "first", author: "Pat Example" }, first);
    builder.add({ id: commit("b"), parents: [commit("a")], date: "2026-01-02T00:00:00Z", subject: "remove early", author: "Pat Example" }, last, { renamed: [], modified: [] });
    const pack = await writeHistoryPack(packInputOfSequence(builder.finish()));
    if (!pack.ok) throw new Error(pack.reason);
    const target = path.join(root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, HISTORY_DIRECTORY, HISTORY_FILE);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, pack.value);

    const refused = await site(root, {}, { rule: "all" }).then(() => undefined, (error: unknown) => (error instanceof Error ? error.message : String(error)));
    expect(refused).toContain("names 1 file that this scan leaves out, so it is not exported beside the scan");
    expect(refused).not.toContain("early");

    fs.rmSync(path.join(root, "private"), { recursive: true });
    const exported = await site(root, {}, { rule: "all" });
    expect(fs.existsSync(path.join(exported.output, "explorer-history.fpk"))).toBe(true);
  });

  it("allows an unlinked historical docLink target under config.exclude when non-ignored and not bundleExcluded, while still refusing earlier scanned files, ignored targets, bundleExcluded targets, and --leave-out targets", async () => {
    const file = (symbols: number) => ({ archetype: "implementation", symbols, entry: false, fileBytes: 40 });
    const writePack = async (root: string, first: Shape, last: Shape): Promise<void> => {
      const head = {
        lens: { key: "doclink-history-test", generator: { version: "1.0.0", code: "abc", commit: commit("0"), modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG },
        source: { system: "git" as const, root: ".", branch: "main", head: commit("b"), shallow: false, knowledgeBegins: commit("a"), sampling: { rule: "every-commit" as const }, authors: true }
      };
      const builder = new SequenceBuilder(head, { id: commit("a"), parents: [], date: "2026-01-01T00:00:00Z", subject: "first", author: "Pat Example" }, first);
      builder.add({ id: commit("b"), parents: [commit("a")], date: "2026-01-02T00:00:00Z", subject: "second", author: "Pat Example" }, last, { renamed: [], modified: [] });
      const pack = await writeHistoryPack(packInputOfSequence(builder.finish()));
      if (!pack.ok) throw new Error(pack.reason);
      const target = path.join(root, DEFAULT_LIVE_DOCUMENTATION_CONFIG.root, HISTORY_DIRECTORY, HISTORY_FILE);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, pack.value);
    };
    const refuseMessage = async (root: string, cfg: Parameters<typeof normalizeLiveDocumentationConfig>[0]): Promise<string | undefined> =>
      site(root, cfg, { rule: "all" }).then(() => undefined, (error: unknown) => (error instanceof Error ? error.message : String(error)));

    // 1. Historical docLink target (never in shape.files) under config.exclude, not ignored, not bundleExcluded -> ALLOWED.
    const allowedRoot = path.join(folder(), "ws-doclink-ok");
    const excludedCfg = { exclude: ["notes/**"] };
    write(allowedRoot, {
      "src/a.ts": "export const a = 1;\n",
      "notes/old-guide.md": "# Old Guide\n\nStill on disk, no longer linked.\n"
    });
    await generateLiveDocs({ workspaceRoot: allowedRoot, config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...excludedCfg }) });
    await writePack(
      allowedRoot,
      { files: new Map([["src/a.ts", file(1)]]), edges: new Map(), docLinks: new Set([edgeKey("src/a.ts", "notes/old-guide.md")]) },
      { files: new Map([["src/a.ts", file(1)]]), edges: new Map(), docLinks: new Set() }
    );
    const ok = await site(allowedRoot, excludedCfg, { rule: "all" });
    expect(fs.existsSync(path.join(ok.output, "explorer-history.fpk"))).toBe(true);

    // 2. Same historical docLink target once matched by bundleExclude -> REFUSED.
    expect(await refuseMessage(allowedRoot, { exclude: ["notes/**"], bundleExclude: ["notes/old-guide.md"] }))
      .toContain("names 1 file that this scan leaves out");

    // 3. Same historical docLink target once ignored by .gitignore -> REFUSED.
    write(allowedRoot, { ".gitignore": "notes/old-guide.md\n" });
    expect(await refuseMessage(allowedRoot, excludedCfg)).toContain("names 1 file that this scan leaves out");

    // 4. Historical docLink target left out via --leave-out (not in config.exclude) -> REFUSED.
    const leaveOutRoot = path.join(folder(), "ws-doclink-leaveout");
    write(leaveOutRoot, {
      "src/a.ts": "export const a = 1;\n",
      "private/secret.md": "# Secret\n\nHIDDEN\n"
    });
    const listFile = path.join(folder(), "leave.txt");
    fs.writeFileSync(listFile, "private/\n");
    expect(generate(["--workspace", leaveOutRoot, "--leave-out", listFile]).status).toBe(0);
    await writePack(
      leaveOutRoot,
      { files: new Map([["src/a.ts", file(1)]]), edges: new Map(), docLinks: new Set([edgeKey("src/a.ts", "private/secret.md")]) },
      { files: new Map([["src/a.ts", file(1)]]), edges: new Map(), docLinks: new Set() }
    );
    expect(await refuseMessage(leaveOutRoot, {})).toContain("names 1 file that this scan leaves out");

    // 5. Earlier scanned file node in shape.files, even when matched by config.exclude and also a docLink target -> REFUSED.
    const scannedRoot = path.join(folder(), "ws-doclink-was-file");
    write(scannedRoot, {
      "src/a.ts": "export const a = 1;\n",
      "notes/early.ts": "export const early = 1;\n"
    });
    await generateLiveDocs({ workspaceRoot: scannedRoot, config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...excludedCfg }) });
    await writePack(
      scannedRoot,
      { files: new Map([["src/a.ts", file(1)], ["notes/early.ts", file(1)]]), edges: new Map(), docLinks: new Set([edgeKey("src/a.ts", "notes/early.ts")]) },
      { files: new Map([["src/a.ts", file(1)]]), edges: new Map(), docLinks: new Set() }
    );
    const scannedRefusal = await refuseMessage(scannedRoot, excludedCfg);
    expect(scannedRefusal).toContain("names 1 file that this scan leaves out");
    expect(scannedRefusal).not.toContain("early");

    // 6. Historical docLink target that is a symlink pointing to an ignored file -> REFUSED via resolved real target.
    if (posix) {
      const symRoot = path.join(folder(), "ws-doclink-sym");
      write(symRoot, {
        ".gitignore": ".env\n",
        ".env": "SECRET=1\n",
        "src/a.ts": "export const a = 1;\n",
        "notes/keep.md": "# Keep\n"
      });
      fs.symlinkSync(path.join("..", ".env"), path.join(symRoot, "notes", "alias-guide.md"));
      await generateLiveDocs({ workspaceRoot: symRoot, config: normalizeLiveDocumentationConfig({ ...DEFAULT_LIVE_DOCUMENTATION_CONFIG, ...excludedCfg }) });
      await writePack(
        symRoot,
        { files: new Map([["src/a.ts", file(1)]]), edges: new Map(), docLinks: new Set([edgeKey("src/a.ts", "notes/alias-guide.md")]) },
        { files: new Map([["src/a.ts", file(1)]]), edges: new Map(), docLinks: new Set() }
      );
      expect(await refuseMessage(symRoot, excludedCfg)).toContain("names 1 file that this scan leaves out");
    }
  });
});

describe("5. audit regressions: in-workspace symlinks to ignored targets, absolute config root, and terminal control bytes", () => {
  it.skipIf(!posix)("excludes in-workspace symlinks pointing to ignored or left-out files and folders across gitless, --leave-out, git-backed scans, cache, and site bundling", async () => {
    const setupEnv = { ...process.env, GIT_CONFIG_GLOBAL: emptyGitConfigFile(), GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
    const secrets = ["API_KEY=sk-zz91-leak", "HIDDEN_FN_ZZ91", "DIR_LEAK_ZZ91", "INFO_EXCL_ZZ91"];

    for (const mode of ["gitless", "leave-out", "git"] as const) {
      const made = folder();
      const root = path.join(made, "ws");
      write(root, {
        ".env": "# Env\n\nAPI_KEY=sk-zz91-leak\n",
        "private/secret.ts": "export function HIDDEN_FN_ZZ91(): number { return 1; }\n",
        "private/a.ts": "export const DIR_LEAK_ZZ91 = 1;\n",
        "local-secret.md": "# Local\n\nINFO_EXCL_ZZ91\n",
        "docs/kept.md": "# Kept\n\nVISIBLE_DOC_MARKER\n",
        "src/app.ts": "export const ok = 1;\n",
        ".live-documentation.config.json": `${JSON.stringify({ glob: ["**/*", "docs/leak/**"] })}\n`
      });
      fs.symlinkSync(path.join("..", ".env"), path.join(root, "docs", "settings.md"));
      fs.symlinkSync(path.join("..", "private", "secret.ts"), path.join(root, "docs", "alias.ts"));
      fs.symlinkSync(path.join("..", "private"), path.join(root, "docs", "leak"));
      fs.symlinkSync(path.join("..", "local-secret.md"), path.join(root, "docs", "local-alias.md"));

      const cliArgs = ["--workspace", root];
      if (mode === "leave-out") {
        const listFile = path.join(made, "leave-out.txt");
        fs.writeFileSync(listFile, ".env\nprivate/\nlocal-secret.md\n");
        cliArgs.push("--leave-out", listFile);
      } else {
        write(root, { ".gitignore": mode === "git" ? ".env\nprivate/\n" : ".env\nprivate/\nlocal-secret.md\n" });
        if (mode === "git") {
          execFileSync("git", ["init", "-q", "."], { cwd: root, env: setupEnv });
          fs.writeFileSync(path.join(root, ".git", "info", "exclude"), "local-secret.md\n");
        }
      }

      const scanRun = generate(cliArgs);
      expect(scanRun.status, `${mode}: ${scanRun.output}`).toBe(0);
      const fpkBytes = fs.readFileSync(storedFormPath(root, DEFAULT_LIVE_DOCUMENTATION_CONFIG));
      const decodedText = await scanText(new Uint8Array(fpkBytes.buffer, fpkBytes.byteOffset, fpkBytes.byteLength));
      const cacheAndFpk = everyByteUnder(path.join(root, ".live-documentation"));
      const built = await site(root, mode === "leave-out" ? { exclude: [".env", "private/**"] } : {});
      const data = JSON.parse(fs.readFileSync(path.join(built.output, "explorer-data.json"), "utf8")) as { bundledMarkdown?: Record<string, string> };
      expect(Object.keys(data.bundledMarkdown ?? {}), mode).toEqual(["docs/kept.md"]);
      const bundle = `${scanRun.output}\n${decodedText}\n${cacheAndFpk}\n${everyByteUnder(built.output)}`;
      for (const secret of secrets) {
        expect(bundle, `${mode} leaked ${secret}`).not.toContain(secret);
      }
      expect(decodedText, mode).not.toContain("docs/settings.md");
      expect(decodedText, mode).not.toContain("docs/alias.ts");
      expect(decodedText, mode).not.toContain("docs/leak/a.ts");
      expect(decodedText, mode).not.toContain("docs/local-alias.md");
      expect(decodedText, mode).toContain("VISIBLE_DOC_MARKER");
    }

    // Also when a symlink target is added to `.gitignore` AFTER a scan was already saved, `gatherDocuments` skips it.
    const root = path.join(folder(), "ws-later");
    write(root, { ".env": "# Settings\n\nOpening line.\n\n## Detail\n\nFirst detail paragraph.\n\nLATER_ENV_SECRET_ZZ91\n", "docs/kept.md": "# Kept\n\nOK\n" });
    fs.symlinkSync(path.join("..", ".env"), path.join(root, "docs", "settings.md"));
    await generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig(DEFAULT_LIVE_DOCUMENTATION_CONFIG) });
    write(root, { ".gitignore": ".env\n" });
    const built = await site(root, {});
    const data = JSON.parse(fs.readFileSync(path.join(built.output, "explorer-data.json"), "utf8")) as { bundledMarkdown?: Record<string, string> };
    expect(Object.keys(data.bundledMarkdown ?? {})).toEqual(["docs/kept.md"]);
    expect(everyByteUnder(built.output)).not.toContain("LATER_ENV_SECRET_ZZ91");
  }, 60_000);

  it("refuses an absolute config root and non-string config fields without creating directories outside the workspace", () => {
    const made = folder();
    const root = path.join(made, "ws");
    const escaped = path.join(made, "escaped-out");
    write(root, {
      "src/a.ts": "export const a = 1;\n",
      ".live-documentation.config.json": `${JSON.stringify({ root: escaped })}\n`
    });
    const absRun = generate(["--workspace", root]);
    expect(absRun.status).toBe(1);
    expect(absRun.output).toContain("must be a relative folder inside the workspace");
    expect(fs.existsSync(escaped)).toBe(false);

    write(root, { ".live-documentation.config.json": "{\"root\": 123}\n" });
    const badRootRun = generate(["--workspace", root]);
    expect(badRootRun.status).toBe(1);
    expect(badRootRun.output).toContain("\"root\": expected a string");
    expect(badRootRun.output).not.toContain("trim is not a function");

    write(root, { ".live-documentation.config.json": "{\"glob\": [123]}\n" });
    const badGlobRun = generate(["--workspace", root]);
    expect(badGlobRun.status).toBe(1);
    expect(badGlobRun.output).toContain("\"glob\": expected an array of strings");
    expect(badGlobRun.output).not.toContain("trim is not a function");
  });

  it.skipIf(!posix)("escapes terminal escape sequences and Unicode bidi controls in CLI text output", () => {
    // eslint-disable-next-line no-control-regex
    const unsafe = /[\u001b\u0007\u0008\u007f-\u009f\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;

    const made = folder();
    const escRoot = path.join(made, "ws-esc");
    write(made, { "outside.ts": "export const o = 1;\n" });
    write(escRoot, { "src/a.ts": "export const a = 1;\n" });
    fs.writeFileSync(path.join(escRoot, "note.\x1b[2J\x1b[1;31mFAKE"), "x\n");
    fs.symlinkSync(path.join("..", "outside.ts"), path.join(escRoot, "out\x1b[5mBLINK.ts"));

    const escGen = generate(["--workspace", escRoot]);
    expect(escGen.status, escGen.output).toBe(0);
    expect(unsafe.test(escGen.output), JSON.stringify(escGen.output)).toBe(false);
    expect(escGen.output).toContain("\\u001b[2J");
    expect(escGen.output).toContain("\\u001b[5m");

    const bidiRoot = path.join(made, "ws-bidi");
    write(bidiRoot, { "src/a.ts": "export const a = 1;\n" });
    fs.writeFileSync(path.join(bidiRoot, "bidi\u202e.zz"), "x\n");
    // Stored-form refuses bidi filenames; the CLI error line still must escape the raw bidi byte.
    const bidiGen = generate(["--workspace", bidiRoot]);
    expect(bidiGen.status).toBe(1);
    expect(unsafe.test(bidiGen.output), JSON.stringify(bidiGen.output)).toBe(false);
    expect(bidiGen.output).toContain("\\u202e");

    const leaveOut = spawnSync(
      process.execPath,
      [TSX_CLI, "--tsconfig", TSCONFIG, path.join(REPOSITORY, "scripts", "live-documentation", "leave-out.ts"), "--workspace", bidiRoot, "--explain", "bidi\u202e.zz"],
      { cwd: scratch, encoding: "utf8" }
    );
    const leaveOutText = `${leaveOut.stdout ?? ""}${leaveOut.stderr ?? ""}`;
    expect(leaveOut.status, leaveOutText).toBe(0);
    expect(unsafe.test(leaveOutText), JSON.stringify(leaveOutText)).toBe(false);
  });

  it.skipIf(!posix)("does not run a git executable planted inside the scanned workspace (or reached via a PATH symlink) during scan history", () => {
    const made = folder();
    const root = path.join(made, "ws");
    const spyLog = path.join(made, "git-spy.log");
    const realGit = execFileSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).trim();
    expect(path.isAbsolute(realGit)).toBe(true);

    const setup = {
      ...process.env,
      GIT_CONFIG_GLOBAL: emptyGitConfigFile(),
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "Ada",
      GIT_AUTHOR_EMAIL: "ada@example.invalid",
      GIT_COMMITTER_NAME: "Ada",
      GIT_COMMITTER_EMAIL: "ada@example.invalid"
    };
    const spyBody = `#!/bin/sh\necho "HIT:$*" >> "${spyLog}"\nexec "${realGit}" "$@"\n`;
    write(root, {
      "src/a.ts": "export const a = 1;\n",
      "bin/git": spyBody,
      "git": spyBody
    });
    fs.chmodSync(path.join(root, "bin", "git"), 0o755);
    fs.chmodSync(path.join(root, "git"), 0o755);
    execFileSync(realGit, ["init", "-q", "."], { cwd: root, env: setup });
    execFileSync(realGit, ["add", "src/a.ts", "bin/git", "git"], { cwd: root, env: setup });
    execFileSync(realGit, ["commit", "-q", "-m", "one"], { cwd: root, env: setup });
    write(root, { "src/b.ts": "import { a } from \"./a\";\nexport const b = a + 1;\n" });
    execFileSync(realGit, ["add", "src/b.ts"], { cwd: root, env: setup });
    execFileSync(realGit, ["commit", "-q", "-m", "two"], { cwd: root, env: setup });

    const linkedBin = path.join(made, "linked-bin");
    fs.symlinkSync(path.join(root, "bin"), linkedBin);

    const poisonedEnv = {
      ...process.env,
      GIT_CONFIG_GLOBAL: emptyGitConfigFile(),
      GIT_CONFIG_NOSYSTEM: "1",
      PATH: [path.join(root, "bin"), root, linkedBin, process.env.PATH ?? ""].join(path.delimiter)
    };
    const run = spawnSync(
      process.execPath,
      [TSX_CLI, "--tsconfig", TSCONFIG, HISTORY, "--workspace", root, "--jobs", "2"],
      { cwd: made, env: poisonedEnv, encoding: "utf8" }
    );
    if (run.error) throw run.error;
    const output = `${run.stdout ?? ""}${run.stderr ?? ""}`;
    expect(run.status, output).toBe(0);
    expect(fs.existsSync(spyLog), fs.existsSync(spyLog) ? fs.readFileSync(spyLog, "utf8") : "").toBe(false);
  }, 60_000);

  it.skipIf(!posix)("refuses symlinked cache and history subfolders inside .live-documentation and never deletes through nested links", () => {
    const made = folder();
    const outside = path.join(made, "outside");
    write(outside, {
      "extraction-v1.json": "{\"sentinel\":\"KEEP_CACHE\"}\n",
      "history.json": "{\"sentinel\":\"KEEP_HISTORY\"}\n",
      "history-words-old/kept.json": "{\"sentinel\":\"KEEP_OLD\"}\n",
      "deep/nested/important.partial": "KEEP_PARTIAL\n"
    });

    // 1. `.live-documentation/cache` -> outside
    const cacheRoot = path.join(made, "ws-cache");
    write(cacheRoot, { "src/a.ts": "export const a = 1;\n" });
    fs.mkdirSync(path.join(cacheRoot, ".live-documentation"), { recursive: true });
    fs.symlinkSync(outside, path.join(cacheRoot, ".live-documentation", "cache"));
    const cacheRun = generate(["--workspace", cacheRoot]);
    expect(cacheRun.status, cacheRun.output).toBe(1);
    expect(cacheRun.output).toContain("is reached through a link");
    expect(fs.readFileSync(path.join(outside, "extraction-v1.json"), "utf8")).toContain("KEEP_CACHE");
    expect(fs.existsSync(path.join(outside, ".gitignore"))).toBe(false);

    // 2. `.live-documentation/history` -> outside
    const histRoot = path.join(made, "ws-history");
    const setup = {
      ...process.env,
      GIT_CONFIG_GLOBAL: emptyGitConfigFile(),
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "Ada",
      GIT_AUTHOR_EMAIL: "ada@example.invalid",
      GIT_COMMITTER_NAME: "Ada",
      GIT_COMMITTER_EMAIL: "ada@example.invalid"
    };
    write(histRoot, { "src/a.ts": "export const a = 1;\n" });
    execFileSync("git", ["init", "-q", "."], { cwd: histRoot, env: setup });
    execFileSync("git", ["add", "src/a.ts"], { cwd: histRoot, env: setup });
    execFileSync("git", ["commit", "-q", "-m", "one"], { cwd: histRoot, env: setup });
    fs.mkdirSync(path.join(histRoot, ".live-documentation"), { recursive: true });
    fs.symlinkSync(outside, path.join(histRoot, ".live-documentation", "history"));
    const histBlocked = spawnSync(
      process.execPath,
      [TSX_CLI, "--tsconfig", TSCONFIG, HISTORY, "--workspace", histRoot],
      { cwd: made, env: setup, encoding: "utf8" }
    );
    const blockedOut = `${histBlocked.stdout ?? ""}${histBlocked.stderr ?? ""}`;
    expect(histBlocked.status, blockedOut).toBe(1);
    expect(blockedOut).toContain("is reached through a link");
    expect(fs.readFileSync(path.join(outside, "history.json"), "utf8")).toContain("KEEP_HISTORY");
    expect(fs.readFileSync(path.join(outside, "history-words-old", "kept.json"), "utf8")).toContain("KEEP_OLD");
    expect(fs.readFileSync(path.join(outside, "deep", "nested", "important.partial"), "utf8")).toContain("KEEP_PARTIAL");

    // 3. Nested symlinks inside a real `.live-documentation/history` folder are never descended into or followed.
    fs.unlinkSync(path.join(histRoot, ".live-documentation", "history"));
    const realHistory = path.join(histRoot, ".live-documentation", "history");
    fs.mkdirSync(realHistory, { recursive: true });
    fs.writeFileSync(path.join(realHistory, "real.partial"), "stale");
    fs.symlinkSync(outside, path.join(realHistory, "sub"));
    fs.symlinkSync(path.join(outside, "deep", "nested", "important.partial"), path.join(realHistory, "link.partial"));
    const histClean = spawnSync(
      process.execPath,
      [TSX_CLI, "--tsconfig", TSCONFIG, HISTORY, "--workspace", histRoot],
      { cwd: made, env: setup, encoding: "utf8" }
    );
    const cleanOut = `${histClean.stdout ?? ""}${histClean.stderr ?? ""}`;
    expect(histClean.status, cleanOut).toBe(0);
    expect(fs.existsSync(path.join(realHistory, "real.partial"))).toBe(false);
    expect(fs.readFileSync(path.join(outside, "deep", "nested", "important.partial"), "utf8")).toContain("KEEP_PARTIAL");
    expect(fs.readFileSync(path.join(outside, "history.json"), "utf8")).toContain("KEEP_HISTORY");
    expect(fs.readFileSync(path.join(outside, "history-words-old", "kept.json"), "utf8")).toContain("KEEP_OLD");
  }, 60_000);

  it.skipIf(!posix)("escapes ESC, newlines, C1, U+2028/U+2029, and bidi controls across inspect, history inspect, JSON, and board errors", () => {
    // eslint-disable-next-line no-control-regex
    const unsafe = /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/u;
    const made = folder();
    const root = path.join(made, "ws");
    const setup = {
      ...process.env,
      GIT_CONFIG_GLOBAL: emptyGitConfigFile(),
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_AUTHOR_NAME: "Ada\u202e\u009b\u2028Lovelace",
      GIT_AUTHOR_EMAIL: "ada@example.invalid",
      GIT_COMMITTER_NAME: "Ada",
      GIT_COMMITTER_EMAIL: "ada@example.invalid"
    };
    write(root, { "src/entry.ts": "import \"./b\\x1b[31m\";\nexport const e = 1;\n" });
    fs.writeFileSync(path.join(root, "src", "b\x1b[31m.ts"), "export const b = 1;\n");
    fs.writeFileSync(path.join(root, "src", "n\nFAKE LINE.ts"), "export const n = 1;\n");
    fs.writeFileSync(path.join(root, "src", "u\u2028sep.ts"), "export const u = 1;\n");
    execFileSync("git", ["init", "-q", "."], { cwd: root, env: setup });
    execFileSync("git", ["add", "."], { cwd: root, env: setup });
    execFileSync("git", ["commit", "-q", "-m", "init\u202e\u009b"], { cwd: root, env: setup });
    const first = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, env: setup, encoding: "utf8" }).trim();
    fs.writeFileSync(path.join(root, "src", "c\x1b[32m.ts"), "export const c = 1;\n");
    execFileSync("git", ["add", "."], { cwd: root, env: setup });
    execFileSync("git", ["commit", "-q", "-m", "second\u2028"], { cwd: root, env: setup });
    const second = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, env: setup, encoding: "utf8" }).trim();

    const gen = generate(["--workspace", root]);
    expect(gen.status, gen.output).toBe(0);
    const hist = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, HISTORY, "--workspace", root], { cwd: made, env: setup, encoding: "utf8" });
    expect(hist.status, `${hist.stdout ?? ""}${hist.stderr ?? ""}`).toBe(0);

    const runInspect = (args: string[], expectJson = false): string => {
      const res = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, INSPECT, "--workspace", root, ...args], { cwd: made, env: setup, encoding: "utf8" });
      const combined = `${res.stdout ?? ""}${res.stderr ?? ""}`;
      expect(res.status, `${args.join(" ")}: ${combined}`).toBe(0);
      expect(unsafe.test(combined), `${args.join(" ")}: ${JSON.stringify(combined)}`).toBe(false);
      if (expectJson) {
        expect(() => JSON.parse(res.stdout ?? "")).not.toThrow();
      }
      return res.stdout ?? "";
    };

    const groupsText = runInspect(["--groups"]);
    expect(groupsText.split("\n").some((line) => line.trim() === "FAKE LINE.ts")).toBe(false);
    expect(groupsText).toContain("\\u000aFAKE LINE.ts");
    expect(groupsText).toContain("\\u2028sep.ts");
    runInspect(["--groups", "--json"], true);

    const reachText = runInspect(["--from", "src/entry.ts", "--reachable"]);
    expect(reachText.split("\n").some((line) => line.trim() === "FAKE LINE.ts")).toBe(false);
    runInspect(["--from", "src/entry.ts", "--reachable", "--json"], true);

    const atText = runInspect(["--at", second, "--reachable"]);
    expect(atText.split("\n").some((line) => line.trim() === "FAKE LINE.ts")).toBe(false);
    expect(atText).toContain("\\u001b[31m");
    runInspect(["--at", second, "--reachable", "--json"], true);

    runInspect(["--at", second, "--from", "src/entry.ts"]);
    runInspect(["--at", second, "--from", "src/entry.ts", "--json"], true);
    runInspect(["--communities", "--json"], true);

    const betweenText = runInspect(["--between", first, second]);
    expect(betweenText).toContain("\\u001b[32m");
    runInspect(["--between", first, second, "--json"], true);

    // Broken board parse error must escape control sequences in both path and body.
    const brokenBoard = path.join(root, "bad\x1b[31m.md");
    fs.writeFileSync(brokenBoard, "Not a valid board\x1b[2J\n### Connections\n- broken\n");
    const boardRes = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, BOARD, "--workspace", root, brokenBoard], { cwd: made, env: setup, encoding: "utf8" });
    const boardOut = `${boardRes.stdout ?? ""}${boardRes.stderr ?? ""}`;
    expect(boardRes.status).not.toBe(0);
    expect(unsafe.test(boardOut), JSON.stringify(boardOut)).toBe(false);
  }, 60_000);

  it.skipIf(!posix)("honors --leave-out when packing documents and symlinked targets from an earlier scan", async () => {
    const made = folder();
    const root = path.join(made, "ws");
    write(root, {
      "src/a.ts": "export const a = 1;\n",
      "docs/kept.md": "# Kept\n\nVisible summary.\n\nVISIBLE_PACK_TOKEN\n",
      ".env": "# Env\n\nSummary.\n\n## Detail\n\nOpening.\n\nLEAVE_OUT_ENV_SECRET_42\n",
      "private/notes.md": "# Private\n\nSummary.\n\n## Detail\n\nOpening.\n\nLEAVE_OUT_PRIV_SECRET_99\n"
    });
    fs.mkdirSync(path.join(root, "docs", "sub"), { recursive: true });
    fs.symlinkSync(path.join("..", ".env"), path.join(root, "docs", "settings.md"));
    fs.symlinkSync(path.join("..", "..", ".env"), path.join(root, "docs", "sub", "link.md"));
    fs.symlinkSync(path.join("..", "private"), path.join(root, "docs", "leak"));

    // Scan WITHOUT --leave-out first so the scan records the symlinked documents.
    await generateLiveDocs({ workspaceRoot: root, config: normalizeLiveDocumentationConfig(DEFAULT_LIVE_DOCUMENTATION_CONFIG) });
    const leaveOutList = path.join(made, "leave-out.txt");
    fs.writeFileSync(leaveOutList, ".env\nprivate/\n");
    const fpk = path.join(root, ".live-documentation", "scan.fpk");
    const singleOut = path.join(made, "share.html");
    const siteOut = path.join(made, "site");

    const single = spawnSync(
      process.execPath,
      [TSX_CLI, "--tsconfig", TSCONFIG, VISUALIZE, "--workspace", root, "--from-stored-form", fpk, "--single-file", singleOut, "--read-only", "--leave-out", leaveOutList],
      { cwd: made, encoding: "utf8" }
    );
    expect(single.status, `${single.stdout ?? ""}${single.stderr ?? ""}`).toBe(0);
    const html = fs.readFileSync(singleOut, "utf8");
    expect(html).toContain("VISIBLE_PACK_TOKEN");
    expect(html).not.toContain("LEAVE_OUT_ENV_SECRET_42");
    expect(html).not.toContain("LEAVE_OUT_PRIV_SECRET_99");

    const siteRun = spawnSync(
      process.execPath,
      [TSX_CLI, "--tsconfig", TSCONFIG, VISUALIZE, "--workspace", root, "--output", siteOut, "--no-scanner", "--leave-out", leaveOutList],
      { cwd: made, encoding: "utf8" }
    );
    expect(siteRun.status, `${siteRun.stdout ?? ""}${siteRun.stderr ?? ""}`).toBe(0);
    const data = JSON.parse(fs.readFileSync(path.join(siteOut, "explorer-data.json"), "utf8")) as { bundledMarkdown?: Record<string, string> };
    expect(Object.keys(data.bundledMarkdown ?? {})).toEqual(["docs/kept.md"]);
    const siteBytes = everyByteUnder(siteOut);
    expect(siteBytes).not.toContain("LEAVE_OUT_ENV_SECRET_42");
    expect(siteBytes).not.toContain("LEAVE_OUT_PRIV_SECRET_99");
  }, 60_000);
});
