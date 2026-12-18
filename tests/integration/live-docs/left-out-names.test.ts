/**
 * The oracle for the owner's ruling of 2026-12-03: a file the person left out of a scan is never named anywhere the scan
 * writes or shows; it is only counted ("if it was deliberately excluded, we shouldn't even include its name").
 *
 * @remarks
 * The made folder of `left-out-fixture.ts` is scanned by the command line twice, once by a leave-out list matched
 * without regard to case and once by git's own ignore rules, and every byte each run writes or prints is searched for
 * every planted name of a left-out path: the Live Docs, the graph index, the stored form and its text, the command's
 * whole output, `inspect`'s answers, and what the Explorer's shared graph and Knowledge Sources build from the docs and
 * from the stored form. The check is a search of bytes, not a reading of fields, so that a field nobody thought of is
 * caught as a field everybody knew. The list's truth is git's (`git check-ignore`), never ours.
 *
 * The names the left-out files declare are expected to be found where kept code names them: the promise is about
 * paths, and those names are its limit, asserted so that they are read as a fact and not as a leak.
 *
 * Each reader that tells rows of one name apart (by a reduced parameter list, by what holds the row) has a kept file
 * that writes the type or the holder with the names leading to it, and those names spell a left-out folder. What the
 * scan keeps of those rows is compared whole, so a reader that began to keep any name in front of a type fails here
 * even where the name is no planted one.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { normalizeLiveDocumentationConfig, storedFormPath } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { emptyGitConfigFile } from "@live-documentation/engine/live-docs/history/git";
import { connectionsToLeftOut } from "@live-documentation/engine/live-docs/leftOutPaths";
import { createFileHostLeaveOutSource, createLeaveOutSession, leftOutRecord } from "@live-documentation/engine/tooling/leaveOutModel";
import { NODE_FILE_HOST } from "@live-documentation/engine/tooling/nodeHost";
import { renderStoredFileMarkdown } from "@live-documentation/generator/storedFormExport";
import { graphOf, readScan, textOfScan, type ScanHead } from "@live-documentation/stored-form";

import { scanLeftOutWords, sourcesFacts } from "../../../packages/explorer/src/client/panels/sources-facts";
import { explorerGraphOf } from "../../../packages/explorer/src/shared/graph";
import {
  DECLARED_NAMES,
  KEPT_FILES,
  LEAVE_OUT_LIST,
  LEFT_OUT_FILES,
  PLANTED_PATH_NAMES,
  ROW_FACTS,
  STILL_NAMED,
  writeLeftOutFixture
} from "./left-out-fixture";

const REPOSITORY = path.resolve(__dirname, "..", "..", "..");
const TSX_CLI = path.join(REPOSITORY, "node_modules", "tsx", "dist", "cli.mjs");
const TSCONFIG = path.join(REPOSITORY, "tsconfig.base.json");
const GENERATE = path.join(REPOSITORY, "scripts", "live-documentation", "generate.ts");
const INSPECT = path.join(REPOSITORY, "scripts", "live-documentation", "inspect.ts");
const LEAVE_OUT_CLI = path.join(REPOSITORY, "scripts", "live-documentation", "leave-out.ts");
const DOCS_ROOT = ".live-documentation";

/** Git with the machine's own configuration kept out, names matched without regard to case as on Windows. */
const git = (cwd: string, args: string[], input?: string) => spawnSync("git", ["-c", "core.excludesFile=", "-c", "core.ignorecase=true", ...args], {
  cwd, input, encoding: "utf8", env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: emptyGitConfigFile() }
});

/** A command line script's whole output, its standard output and error together. */
function run(script: string, args: string[], cwd: string, extraEnv?: NodeJS.ProcessEnv): { status: number; output: string } {
  const result = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, script, ...args], {
    cwd, encoding: "utf8", env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: emptyGitConfigFile(), ...extraEnv }
  });
  if (result.error) throw result.error;
  return { status: result.status ?? 1, output: `${result.stdout ?? ""}${result.stderr ?? ""}` };
}

/** Every file under `folder`, by path relative to it, with its bytes read as text. */
function everyFile(folder: string): Record<string, string> {
  const found: Record<string, string> = {};
  const walk = (relative: string): void => {
    for (const entry of fs.readdirSync(path.join(folder, relative), { withFileTypes: true })) {
      const child = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(child);
      else found[child] = fs.readFileSync(path.join(folder, child)).toString("latin1");
    }
  };
  walk("");
  return found;
}

/** One planted name found in one surface, with the text around it. */
interface Find { surface: string; name: string; context: string }

/** Each of `names` found in each surface, at every place it stands; empty when none is. */
function finds(surfaces: Record<string, string>, names: readonly string[] = PLANTED_PATH_NAMES): Find[] {
  const found: Find[] = [];
  for (const [surface, text] of Object.entries(surfaces)) {
    const lower = text.toLowerCase();
    for (const name of names) {
      for (let at = lower.indexOf(name.toLowerCase()); at !== -1; at = lower.indexOf(name.toLowerCase(), at + 1)) {
        found.push({ surface, name, context: text.slice(Math.max(0, at - 40), at + name.length + 20).replace(/\s+/gu, " ") });
      }
    }
  }
  return found;
}

/** A find as a failing test prints it: `surface: name in «context»`. */
const told = (find: Find): string => `${find.surface}: ${find.name} in «${find.context}»`;

/** {@link finds}, each as a failing test prints it. */
const leaks = (surfaces: Record<string, string>): string[] => finds(surfaces).map(told);

/** What one scan of the fixture wrote and printed, and what the Explorer builds from it, by surface. */
interface Scanned {
  workspace: string;
  surfaces: Record<string, string>;
  docs: Record<string, string>;
  /** The scan as the workspace reads it, and as its stored form alone gives it. */
  graph: LiveDocGraph;
  stored: LiveDocGraph;
  /** The stored scan's head (including its `leftOut` record) and 64-char content name. */
  head: ScanHead;
  name: string;
}

/** Scans the fixture at `workspace` with `generateArgs`: what the command printed and wrote, and each file's export. */
async function written(workspace: string, generateArgs: string[]): Promise<Scanned> {
  const generated = run(GENERATE, ["--workspace", workspace, "--verbose", ...generateArgs], REPOSITORY);
  expect(generated.status, generated.output).toBe(0);
  const surfaces: Record<string, string> = { "generate's output": generated.output };
  for (const [relative, text] of Object.entries(everyFile(path.join(workspace, DOCS_ROOT)))) {
    surfaces[`${DOCS_ROOT}/${relative}`] = text;
  }
  const config = normalizeLiveDocumentationConfig({});
  const bytes = fs.readFileSync(storedFormPath(workspace, config));
  surfaces["the stored form's bytes"] = bytes.toString("latin1");
  const read = await readScan(bytes);
  if (!read.ok) throw new Error(read.reason);
  surfaces["the stored form's text"] = textOfScan(read.value);
  const docs: Record<string, string> = {};
  const exportLocation = { root: "", extension: ".md" };
  for (const file of read.value.files) {
    const markdown = renderStoredFileMarkdown(file, exportLocation);
    docs[`source/${file.codePath}.md`] = markdown;
    surfaces[`exported/${file.codePath}.md`] = markdown;
  }
  const graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
  return { workspace, surfaces, docs, graph, stored: graphOf(read.value), head: read.value.head, name: read.value.name };
}

/** {@link written}, and then `inspect`'s answers and the Explorer's projections of the scan. */
async function scan(workspace: string, generateArgs: string[]): Promise<Scanned> {
  const scanned = await written(workspace, generateArgs);
  const { surfaces, graph } = scanned;
  for (const [name, each] of [["the workspace scan", graph], ["the stored form", scanned.stored]] as const) {
    const projected = explorerGraphOf(each);
    surfaces[`the Explorer's graph of ${name}`] = JSON.stringify(projected);
    surfaces[`Knowledge Sources of ${name}`] = JSON.stringify(sourcesFacts(each, { references: projected.stats.references }));
  }
  for (const kept of Object.keys(KEPT_FILES)) {
    for (const direction of ["outbound", "inbound"]) {
      const asked = run(INSPECT, ["--workspace", workspace, "--from", kept, "--direction", direction, "--json"], workspace);
      surfaces[`inspect --from ${kept} --direction ${direction}`] = asked.output;
    }
  }
  for (const question of [["--reachable"], ["--groups"]]) {
    const asked = run(INSPECT, ["--workspace", workspace, ...question, "--json"], workspace);
    expect(asked.status, asked.output).toBe(0);
    surfaces[`inspect ${question.join(" ")}`] = asked.output;
  }
  return scanned;
}

/** What the scan keeps of each row of `file`, in the file's order: its name as written, what holds it, its reduced list. */
function rowFacts(graph: LiveDocGraph, file: string): Array<{ name: string; holder: string | null; parameters: string | null }> {
  return (graph.files[file]?.symbols ?? []).map((row) => ({
    name: row.name.replace(/ \([^()]* overload \d+\)$/u, ""),
    holder: row.owner ?? null,
    parameters: row.reducedParameters ?? null
  }));
}

/** The rows of `facts` that share their name with another: the rows a holder or a reduced list is kept for. */
function sharingAName<Row extends { name: string }>(facts: Row[]): Row[] {
  return facts.filter((row) => facts.filter((other) => other.name === row.name).length > 1);
}

const made: string[] = [];
afterAll(() => {
  for (const folder of made) fs.rmSync(folder, { recursive: true, force: true });
});

describe("a path the person left out of a scan is never named, only counted", () => {
  let byList: Scanned;
  let byGit: Scanned;

  beforeAll(async () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "left-out-names-"));
    made.push(top);

    // The list given to the command, matched without regard to case.
    const listed = path.join(top, "listed");
    writeLeftOutFixture(listed);
    const list = path.join(top, "leave-out.txt");
    fs.writeFileSync(list, LEAVE_OUT_LIST, "utf8");
    byList = await scan(listed, ["--leave-out", list, "--ignore-case"]);

    // The same lines as the repository's own `.gitignore`, judged by git, in a repository made on Windows.
    const repository = path.join(top, "repository");
    writeLeftOutFixture(repository);
    fs.writeFileSync(path.join(repository, ".gitignore"), LEAVE_OUT_LIST, "utf8");
    expect(git(repository, ["init", "-q", "."]).status).toBe(0);
    expect(git(repository, ["config", "core.ignorecase", "true"]).status).toBe(0);
    byGit = await scan(repository, []);
  }, 600_000);

  it("plants only names git itself leaves out, and keeps every kept file", () => {
    const repository = path.join(byGit.workspace);
    const paths = [...Object.keys(LEFT_OUT_FILES), ...Object.keys(KEPT_FILES)];
    const asked = git(repository, ["check-ignore", "--no-index", "-z", "--stdin"], paths.join("\0") + "\0");
    expect(asked.status === 0 || asked.status === 1, asked.stderr).toBe(true);
    const ignored = new Set(asked.stdout.split("\0").filter(Boolean));
    expect([...ignored].sort()).toEqual(Object.keys(LEFT_OUT_FILES).sort());
    // Each planted name names a left-out path and no kept one.
    for (const name of PLANTED_PATH_NAMES) {
      expect(Object.keys(LEFT_OUT_FILES).some((file) => file.toLowerCase().includes(name.toLowerCase())), name).toBe(true);
      expect(Object.keys(KEPT_FILES).some((file) => file.toLowerCase().includes(name.toLowerCase())), name).toBe(false);
    }
  });

  it("writes and prints no left-out path, by a leave-out list matched without regard to case", () => {
    expect(Object.keys(byList.docs).length).toBe(Object.keys(KEPT_FILES).length);
    expect(leaks(byList.surfaces)).toEqual([]);
  });

  it("writes and prints no left-out path, by git's own ignore rules", () => {
    expect(leaks(byGit.surfaces)).toEqual([]);
  });

  it("still names what left-out files declare where kept code names it, and a broken reference the list cannot match", () => {
    for (const scanned of [byList, byGit]) {
      for (const { name, doc } of DECLARED_NAMES) {
        expect(scanned.docs[`source/${doc}.md`], `${name} in ${doc}`).toContain(name);
      }
      expect(scanned.docs["source/App/main.ts.md"]).toContain(STILL_NAMED);
    }
  });

  it("counts in their place the connections of each kept file that lead to files left out", () => {
    for (const scanned of [byList, byGit]) {
      const counts = Object.fromEntries(Object.values(scanned.graph.files)
        .map((file) => [file.codePath, connectionsToLeftOut(file.dependencies)])
        .filter(([, count]) => count !== 0));
      // The markup's master page and two controls; the other page's code-behind; two dot-sourced scripts and a module;
      // and the TypeScript's import (a value and a type, one path), re-export, extensionless import and the import of a
      // path a `!` line does not keep. The project file, the configuration and the SQL's `:r` are not read as connections.
      // The C++ file's include of a left-out header, the C# `using`, the Java import and the Python import are four more.
      expect(counts).toEqual({
        "App/Default.aspx": 3,
        "App/Other.aspx": 1,
        "App/Main.ps1": 3,
        "App/main.ts": 4,
        "App/members.cpp": 1,
        "App/Usings.cs": 1,
        "com/acme/app/Loader.java": 1,
        "App/imports.py": 1
      });
      expect(sourcesFacts(scanned.graph, { references: 0 }).shape.leftOut).toEqual({ connections: 15, files: 8 });
    }
  });

  it("keeps of each row that shares a name only its holder and its types' own names, never the names written in front of them", () => {
    for (const scanned of [byList, byGit]) {
      for (const [file, rows] of Object.entries(ROW_FACTS)) {
        expect(sharingAName(rowFacts(scanned.graph, file)), file).toEqual(rows);
      }
    }
    // The canaries do write the names in front: a fixture that stopped writing them would prove nothing.
    for (const file of Object.keys(ROW_FACTS)) expect(KEPT_FILES[file], file).toMatch(/zzleftout/iu);
    // Compact Ruby `class Zzleftout::DeclaredSampi` keeps only `DeclaredSampi` with no holder.
    for (const scanned of [byList, byGit]) {
      expect(rowFacts(scanned.graph, "App/holders.rb").find((row) => row.name === "DeclaredSampi")).toEqual({
        name: "DeclaredSampi",
        holder: null,
        parameters: null
      });
    }
  });

  it("omits files whose cached raw facts name a left-out path from extraction-v1.json while keeping clean files cached", () => {
    for (const scanned of [byList, byGit]) {
      const cache = JSON.parse(scanned.surfaces[`${DOCS_ROOT}/cache/extraction-v1.json`]) as { entries: Record<string, unknown> };
      for (const omitted of ["App/Loaders.cs", "App/holders.rs", "App/Usings.cs", "com/acme/app/Loader.java", "App/imports.py", "App/qualified.cpp"]) {
        expect(cache.entries, omitted).not.toHaveProperty(omitted);
      }
      expect(cache.entries).toHaveProperty("App/Default.aspx.cs");
      expect(cache.entries).toHaveProperty("zzsecret/Kept.ts");
    }
  });

  it("records in the stored form's head what the leave-out list left out, matching leftOutRecord and a hand count", async () => {
    const expected = [
      { reason: "leave-out list", count: 3, detail: "6 patterns (case-insensitive)" },
      { reason: "leave-out list, folders not looked inside", count: 3, detail: "3 folders" }
    ];
    expect(byList.head.leftOut).toEqual(expected);

    const session = createLeaveOutSession({
      source: createFileHostLeaveOutSource(NODE_FILE_HOST, byList.workspace),
      list: LEAVE_OUT_LIST,
      ignoreCase: true,
      ownOutput: [DOCS_ROOT],
      yieldEveryMs: 0
    });
    try {
      const evaluated = await session.evaluate({ yieldEveryMs: 0 });
      expect(byList.head.leftOut).toEqual(leftOutRecord(evaluated, { ownOutput: false }));
    } finally {
      session.dispose();
    }

    const headText = JSON.stringify(byList.head.leftOut).toLowerCase();
    for (const name of PLANTED_PATH_NAMES) expect(headText, name).not.toContain(name.toLowerCase());
    for (const line of LEAVE_OUT_LIST.split("\n").filter((each) => each.trim() && !each.startsWith("#"))) {
      expect(headText, line).not.toContain(line.toLowerCase());
    }
  });

  it("records in the stored form's head what git's ignore rules left out when no list is given", () => {
    expect(byGit.head.leftOut).toEqual([
      { reason: "git ignore", count: 3, detail: "" },
      { reason: "git ignore, folders not looked inside", count: 3, detail: "3 folders" }
    ]);
    expect(byGit.head.leftOut.map(scanLeftOutWords)).toEqual([
      { row: "left-out-git-ignore", label: "Left out by Git ignore rules", value: "3 files left out" },
      { row: "left-out-git-ignore-folders", label: "Left out by Git ignore rules", value: "3 folders left out whole, not looked inside" }
    ]);
  });
});

describe("what a scan's head records of what it left out", () => {
  const readHeadAndName = async (workspace: string): Promise<{ head: ScanHead; name: string; files: string[] }> => {
    const bytes = fs.readFileSync(storedFormPath(workspace, normalizeLiveDocumentationConfig({})));
    const read = await readScan(bytes);
    if (!read.ok) throw new Error(read.reason);
    return { head: read.value.head, name: read.value.name, files: read.value.files.map((file) => file.codePath) };
  };

  it("keeps --leave-out --dry-run, --check, and repeated generate runs identical even when the output folder did not exist before", async () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "left-out-roundtrip-"));
    made.push(top);
    const folder = path.join(top, "fresh");
    writeLeftOutFixture(folder);
    const list = path.join(top, "leave-out.txt");
    fs.writeFileSync(list, LEAVE_OUT_LIST, "utf8");
    const scanFile = storedFormPath(folder, normalizeLiveDocumentationConfig({}));

    // Dry run before any output folder exists writes nothing and succeeds.
    const dryRun = run(GENERATE, ["--workspace", folder, "--leave-out", list, "--ignore-case", "--dry-run"], REPOSITORY);
    expect(dryRun.status, dryRun.output).toBe(0);
    expect(fs.existsSync(scanFile)).toBe(false);

    // First real scan creates `.live-documentation/scan.fpk` without recording own output in head.leftOut.
    const firstRun = run(GENERATE, ["--workspace", folder, "--leave-out", list, "--ignore-case"], REPOSITORY);
    expect(firstRun.status, firstRun.output).toBe(0);
    const first = await readHeadAndName(folder);
    expect(first.head.leftOut).toEqual([
      { reason: "leave-out list", count: 3, detail: "6 patterns (case-insensitive)" },
      { reason: "leave-out list, folders not looked inside", count: 3, detail: "3 folders" }
    ]);
    expect(first.head.leftOut.some((entry) => entry.reason.startsWith("own output"))).toBe(false);

    // `--check` right after the first scan must pass even though `.live-documentation/` now exists on disk.
    const check = run(GENERATE, ["--workspace", folder, "--leave-out", list, "--ignore-case", "--check"], REPOSITORY);
    expect(check.status, check.output).toBe(0);

    // Running generate a second time produces the exact same scan content name and head record.
    const secondRun = run(GENERATE, ["--workspace", folder, "--leave-out", list, "--ignore-case"], REPOSITORY);
    expect(secondRun.status, secondRun.output).toBe(0);
    const second = await readHeadAndName(folder);
    expect(second.name).toBe(first.name);
    expect(second.head.leftOut).toEqual(first.head.leftOut);
  }, 120_000);

  it("tallies both git ignore and configuration exclude in no-list scans, ignores own output, and passes --check", async () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "left-out-nolist-"));
    made.push(top);
    const repo = path.join(top, "repo");
    fs.mkdirSync(path.join(repo, "src"), { recursive: true });
    fs.mkdirSync(path.join(repo, "ignored-dir"), { recursive: true });
    fs.mkdirSync(path.join(repo, "vendor"), { recursive: true });
    fs.writeFileSync(path.join(repo, ".gitignore"), ".live-documentation/\nignored-dir/\n*.tmp\n", "utf8");
    fs.writeFileSync(
      path.join(repo, ".live-documentation.config.json"),
      JSON.stringify({ exclude: ["vendor/**", "src/skip.ts"] }, null, 2),
      "utf8"
    );
    fs.writeFileSync(path.join(repo, "src/keep.ts"), "export const keep = 1;\n", "utf8");
    fs.writeFileSync(path.join(repo, "src/skip.ts"), "export const skip = 2;\n", "utf8");
    fs.writeFileSync(path.join(repo, "src/noise.tmp"), "temp\n", "utf8");
    fs.writeFileSync(path.join(repo, "ignored-dir/secret.ts"), "export const secret = 3;\n", "utf8");
    fs.writeFileSync(path.join(repo, "vendor/third-party.ts"), "export const vendor = 4;\n", "utf8");
    expect(git(repo, ["init", "-q", "."]).status).toBe(0);

    const generated = run(GENERATE, ["--workspace", repo], REPOSITORY);
    expect(generated.status, generated.output).toBe(0);
    const scanResult = await readHeadAndName(repo);
    expect(scanResult.files).toEqual([".gitignore", ".live-documentation.config.json", "src/keep.ts"]);
    expect(scanResult.head.leftOut).toEqual([
      { reason: "git ignore", count: 1, detail: "" },
      { reason: "git ignore, folders not looked inside", count: 1, detail: "1 folder" },
      { reason: "configuration exclude", count: 1, detail: "2 patterns" },
      { reason: "configuration exclude, folders not looked inside", count: 1, detail: "1 folder" }
    ]);
    expect(scanResult.head.leftOut.map(scanLeftOutWords)).toEqual([
      { row: "left-out-git-ignore", label: "Left out by Git ignore rules", value: "1 file left out" },
      { row: "left-out-git-ignore-folders", label: "Left out by Git ignore rules", value: "1 folder left out whole, not looked inside" },
      { row: "left-out-config-exclude", label: "Left out by configuration exclude", value: "1 file left out" },
      { row: "left-out-config-exclude-folders", label: "Left out by configuration exclude", value: "1 folder left out whole, not looked inside" }
    ]);

    // `.live-documentation/` now exists and is git-ignored; `--check` must still see the exact same scan.
    const checked = run(GENERATE, ["--workspace", repo, "--check"], REPOSITORY);
    expect(checked.status, checked.output).toBe(0);
  }, 120_000);

  it("formats 1,234 left-out folders with English grouping regardless of system locale", async () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "left-out-locale-"));
    made.push(top);
    const folder = path.join(top, "many");
    fs.mkdirSync(path.join(folder, "src"), { recursive: true });
    fs.writeFileSync(path.join(folder, "src/keep.ts"), "export const keep = 1;\n", "utf8");
    for (let index = 0; index < 1234; index += 1) {
      fs.mkdirSync(path.join(folder, `out-${String(index).padStart(4, "0")}`));
    }
    const list = path.join(top, "leave-out.txt");
    fs.writeFileSync(list, "out-*/\n", "utf8");

    const generated = run(
      GENERATE,
      ["--workspace", folder, "--leave-out", list, "--no-cache"],
      REPOSITORY,
      { LC_ALL: "de_DE.UTF-8", LANG: "de_DE.UTF-8", LANGUAGE: "de" }
    );
    expect(generated.status, generated.output).toBe(0);
    const scanResult = await readHeadAndName(folder);
    expect(scanResult.head.leftOut).toEqual([
      { reason: "leave-out list, folders not looked inside", count: 1234, detail: "1,234 folders" }
    ]);

    // Also prove directly under a mocked German default `toLocaleString()` that `leftOutRecord` never shifts.
    const session = createLeaveOutSession({
      source: createFileHostLeaveOutSource(NODE_FILE_HOST, folder),
      list: "out-*/\n",
      ignoreCase: true,
      ownOutput: [DOCS_ROOT],
      yieldEveryMs: 0
    });
    const plain = Number.prototype.toLocaleString;
    const spy = vi.spyOn(Number.prototype, "toLocaleString").mockImplementation(function (this: number, locales?: Intl.LocalesArgument, options?: Intl.NumberFormatOptions) {
      return plain.call(this, locales ?? "de-DE", options);
    });
    try {
      expect((1234).toLocaleString()).toBe("1.234");
      expect(leftOutRecord(await session.evaluate({ yieldEveryMs: 0 }), { ownOutput: false })).toEqual([
        { reason: "leave-out list, folders not looked inside", count: 1234, detail: "1,234 folders" }
      ]);
    } finally {
      spy.mockRestore();
      session.dispose();
    }
  }, 120_000);

  it("matches leave-out's default case rule (case-insensitive on Windows, case-sensitive elsewhere) and honors explicit flags", async () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "left-out-case-"));
    made.push(top);
    const folder = path.join(top, "ws");
    fs.mkdirSync(path.join(folder, "src"), { recursive: true });
    fs.mkdirSync(path.join(folder, "ZZCaseFold"), { recursive: true });
    fs.writeFileSync(path.join(folder, "src/keep.ts"), "export const keep = 1;\n", "utf8");
    fs.writeFileSync(path.join(folder, "src/file.gen.ts"), "export const gen = 2;\n", "utf8");
    fs.writeFileSync(path.join(folder, "src/file.log"), "log\n", "utf8");
    fs.writeFileSync(path.join(folder, "ZZCaseFold/item.ts"), "export const item = 3;\n", "utf8");
    const list = path.join(top, "leave-out.txt");
    fs.writeFileSync(list, "zzcasefold/\n*.GEN.ts\n*.log\n", "utf8");

    const defaultIgnoreCase = process.platform === "win32";
    const preview = run(LEAVE_OUT_CLI, ["--workspace", folder, "--leave-out", list], REPOSITORY);
    expect(preview.status, preview.output).toBe(0);
    expect(preview.output).toContain(`names matched ${defaultIgnoreCase ? "without" : "with"} regard to case`);

    const byDefault = run(GENERATE, ["--workspace", folder, "--leave-out", list, "--no-cache"], REPOSITORY);
    expect(byDefault.status, byDefault.output).toBe(0);
    const defaultScan = await readHeadAndName(folder);
    if (defaultIgnoreCase) {
      expect(defaultScan.files).toEqual(["src/keep.ts"]);
      expect(defaultScan.head.leftOut).toEqual([
        { reason: "leave-out list", count: 2, detail: "3 patterns (case-insensitive)" },
        { reason: "leave-out list, folders not looked inside", count: 1, detail: "1 folder" }
      ]);
    } else {
      expect(defaultScan.files).toEqual(["ZZCaseFold/item.ts", "src/file.gen.ts", "src/keep.ts"]);
      expect(defaultScan.head.leftOut).toEqual([
        { reason: "leave-out list", count: 1, detail: "3 patterns (case-sensitive)" }
      ]);
    }

    // Explicit `--ignore-case` and `--case-sensitive` work identically on every platform.
    const insensitive = run(GENERATE, ["--workspace", folder, "--leave-out", list, "--ignore-case", "--no-cache"], REPOSITORY);
    expect(insensitive.status, insensitive.output).toBe(0);
    const insensitiveScan = await readHeadAndName(folder);
    expect(insensitiveScan.files).toEqual(["src/keep.ts"]);
    expect(insensitiveScan.head.leftOut).toEqual([
      { reason: "leave-out list", count: 2, detail: "3 patterns (case-insensitive)" },
      { reason: "leave-out list, folders not looked inside", count: 1, detail: "1 folder" }
    ]);

    const sensitive = run(GENERATE, ["--workspace", folder, "--leave-out", list, "--case-sensitive", "--no-cache"], REPOSITORY);
    expect(sensitive.status, sensitive.output).toBe(0);
    const sensitiveScan = await readHeadAndName(folder);
    expect(sensitiveScan.files).toEqual(["ZZCaseFold/item.ts", "src/file.gen.ts", "src/keep.ts"]);
    expect(sensitiveScan.head.leftOut).toEqual([
      { reason: "leave-out list", count: 1, detail: "3 patterns (case-sensitive)" }
    ]);

    // Both CLI commands share the exact Windows default rule (`process.platform === "win32"`).
    expect(fs.readFileSync(GENERATE, "utf8")).toContain('process.platform === "win32"');
    expect(fs.readFileSync(LEAVE_OUT_CLI, "utf8")).toContain('process.platform === "win32"');
  }, 120_000);
  it("purges previously cached raw facts when a new leave-out rule is added, on both full and --changed rescans", async () => {
    const top = fs.mkdtempSync(path.join(os.tmpdir(), "left-out-cache-purge-"));
    made.push(top);
    const repo = path.join(top, "repo");
    fs.mkdirSync(path.join(repo, "App"), { recursive: true });
    fs.mkdirSync(path.join(repo, "zzleftout"), { recursive: true });
    fs.writeFileSync(path.join(repo, "App/Loaders.cs"), KEPT_FILES["App/Loaders.cs"], "utf8");
    fs.writeFileSync(path.join(repo, "App/Other.ts"), "export const other = 1;\n", "utf8");
    fs.writeFileSync(path.join(repo, "zzleftout/CanaryPhi.cs"), LEFT_OUT_FILES["zzleftout/CanaryPhi.cs"], "utf8");
    expect(git(repo, ["init", "-q", "."]).status).toBe(0);
    expect(git(repo, ["config", "user.email", "test@example.com"]).status).toBe(0);
    expect(git(repo, ["config", "user.name", "Test"]).status).toBe(0);
    expect(git(repo, ["add", "."]).status).toBe(0);
    expect(git(repo, ["commit", "-q", "-m", "initial"]).status).toBe(0);

    const cachePath = path.join(repo, DOCS_ROOT, "cache", "extraction-v1.json");
    const list = path.join(top, "leave-out.txt");
    fs.writeFileSync(list, "", "utf8");
    expect(run(GENERATE, ["--workspace", repo, "--leave-out", list, "--ignore-case"], REPOSITORY).status).toBe(0);
    expect(JSON.parse(fs.readFileSync(cachePath, "utf8")).entries).toHaveProperty("App/Loaders.cs");

    // Add `zzleftout/` to the leave-out list and touch only `App/Other.ts`; `--changed` must still purge `App/Loaders.cs`.
    fs.writeFileSync(list, "zzleftout/\n", "utf8");
    fs.writeFileSync(path.join(repo, "App/Other.ts"), "export const other = 2;\n", "utf8");
    const changed = run(GENERATE, ["--workspace", repo, "--leave-out", list, "--ignore-case", "--changed"], REPOSITORY);
    expect(changed.status, changed.output).toBe(0);
    const afterChangedText = fs.readFileSync(cachePath, "utf8");
    expect(afterChangedText.toLowerCase()).not.toContain("zzleftout");
    expect(afterChangedText.toLowerCase()).not.toContain("canaryphi");
    expect(JSON.parse(afterChangedText).entries).not.toHaveProperty("App/Loaders.cs");

    // Full warm rescan after seeding the cache again also purges the entry and emits a clean scan.
    fs.writeFileSync(list, "", "utf8");
    expect(run(GENERATE, ["--workspace", repo, "--leave-out", list, "--ignore-case"], REPOSITORY).status).toBe(0);
    expect(JSON.parse(fs.readFileSync(cachePath, "utf8")).entries).toHaveProperty("App/Loaders.cs");
    fs.writeFileSync(list, "zzleftout/\n", "utf8");
    const full = await written(repo, ["--leave-out", list, "--ignore-case"]);
    expect(leaks(full.surfaces)).toEqual([]);
  }, 120_000);
});
