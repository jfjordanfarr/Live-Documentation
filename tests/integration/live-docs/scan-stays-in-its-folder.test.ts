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
import { packInputOfSequence, SequenceBuilder } from "@live-documentation/engine/live-docs/history/sequence";
import type { Shape } from "@live-documentation/engine/live-docs/history/shape";
import { readScan, textOfScan } from "@live-documentation/stored-form";
import { writeHistoryPack } from "@live-documentation/stored-form/history";

import { buildStaticExplorer } from "../../../packages/explorer/src/shared/staticBuilder";
import { generateLiveDocs } from "../../../packages/generator/src/generator";

const REPOSITORY = path.resolve(__dirname, "..", "..", "..");
const TSX_CLI = path.join(REPOSITORY, "node_modules", "tsx", "dist", "cli.mjs");
const TSCONFIG = path.join(REPOSITORY, "tsconfig.base.json");
const GENERATE = path.join(REPOSITORY, "scripts", "live-documentation", "generate.ts");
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
    const setup = { ...process.env, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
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
    const setup = { ...process.env, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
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
    // The one file of the folder that differs; the nested repository is not looked into.
    expect(changed.output).toContain("Processed 1 file(s)");
    expect(fs.existsSync(marker)).toBe(false);
  });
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
    const setup = { ...process.env, GIT_CONFIG_GLOBAL: os.devNull, GIT_CONFIG_NOSYSTEM: "1", GIT_AUTHOR_NAME: "Ada", GIT_AUTHOR_EMAIL: "ada@example.invalid", GIT_COMMITTER_NAME: "Ada", GIT_COMMITTER_EMAIL: "ada@example.invalid" };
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
});
