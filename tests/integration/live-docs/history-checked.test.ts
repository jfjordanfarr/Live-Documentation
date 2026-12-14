/**
 * Integration tests for the history command over repositories with a generated
 * workspace scan (`CHECKED_SCRIPT`), case-folding lenses, `--keep-workers`
 * cache/pool separation, and commits with thousands of unwritten entries.
 *
 * Lives beside `history.test.ts` so the `SCRIPT` and `CHECKED_SCRIPT` suites
 * run on separate Vitest workers rather than serially on one tail.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import * as zlib from "node:zlib";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { normalizeLiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import { HISTORY_FILE, type HistoryLens } from "../../../packages/engine/src/live-docs/history/format";
import { lensOf } from "../../../packages/engine/src/live-docs/history/lens";
import { withNodeHistoryPack } from "../../../packages/engine/src/live-docs/history/nodeSource";
import type { CommitSummary } from "../../../packages/engine/src/live-docs/history/summary";
import { TEXT_STORE_DIRECTORY } from "../../../packages/engine/src/live-docs/history/textStore";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { computeHistory } from "../../../packages/generator/src/history/computeHistory";
import { memoryByteRangeSource, readHistoryPackFooter } from "../../../packages/stored-form/src/historyPack";
import { buildRepository, CHECKED_CONFIG, CHECKED_SCRIPT, FIXTURE_GIT_ENV, git } from "./scripted-repository";

/**
 * What the repository the command opens answers when asked whether it matches names without regard to case (git's own
 * `core.ignorecase`): its own word unless a case stands another in, as a clone on a disk that folds case would answer.
 */
const ignoresCaseAnswer = vi.hoisted(() => ({ value: undefined as boolean | undefined }));
vi.mock("../../../packages/engine/src/live-docs/history/git", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../packages/engine/src/live-docs/history/git")>();
  return {
    ...actual,
    openGitRepository: async (workspaceRoot: string) => {
      const opened = await actual.openGitRepository(workspaceRoot);
      const answer = ignoresCaseAnswer.value;
      if (answer !== undefined) opened.ignoresCase = async () => answer;
      return opened;
    }
  };
});

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
const tsxLoader = path.join(repoRoot, "node_modules", "tsx", "dist", "loader.mjs");
const tsconfigPath = path.join(repoRoot, "tsconfig.base.json");
const historyScript = path.join(repoRoot, "scripts", "live-documentation", "history.ts");

const temporary: string[] = [];

// A private, short temporary folder for this file's trees and tsx socket, shared with no other run on the machine.
const privateTemporary = fs.mkdtempSync(path.join(os.tmpdir(), "lhc-"));
const originalTempEnv = { TMPDIR: process.env.TMPDIR, TMP: process.env.TMP, TEMP: process.env.TEMP };
process.env.TMPDIR = privateTemporary;
process.env.TMP = privateTemporary;
process.env.TEMP = privateTemporary;
afterAll(() => {
  for (const [key, value] of Object.entries(originalTempEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  for (const folder of temporary) {
    fs.rmSync(folder, { recursive: true, force: true });
  }
  fs.rmSync(privateTemporary, { recursive: true, force: true });
});

interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

function runCli(script: string, args: string[], env = process.env): CliResult {
  const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", tsconfigPath, script, ...args], { encoding: "utf8", env });
  if (result.error) {
    throw result.error;
  }
  return { exitCode: result.status ?? 0, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

describe("the history over a repository with a generated workspace scan", () => {
  let checked: string;
  let ids: string[];
  let history: string;
  let first: CliResult;

  beforeAll(async () => {
    checked = fs.mkdtempSync(path.join(os.tmpdir(), "history-checked-"));
    temporary.push(checked);
    ids = buildRepository(checked, CHECKED_SCRIPT);
    const checkedConfig = normalizeLiveDocumentationConfig(CHECKED_CONFIG);
    await generateLiveDocs({ workspaceRoot: checked, config: checkedConfig, cache: false, logger: { info: () => undefined, warn: () => undefined, error: () => undefined } });
    history = path.join(checked, ".mdmd", "history");
    first = runCli(historyScript, ["--workspace", checked, "--jobs", "2", "--check-head"]);
  });

  const lensKeyOf = async (folder = history): Promise<string> =>
    withNodeHistoryPack(path.join(folder, HISTORY_FILE), async (reader) => reader.head.lens.key);

  const summaryOf = async (commit: string): Promise<CommitSummary> => {
    const lens = await lensKeyOf();
    return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(history, lens, `${commit}.json.gz`))).toString("utf8")) as CommitSummary;
  };

  it("keeps a file git tracks though an ignore file names it, as a checkout of the commit does", async () => {
    expect(first.exitCode, first.stderr).toBe(0);
    const s0 = await summaryOf(ids[0]);
    expect(s0.files.map((file) => file.path)).toContain("src/table.ts");
    // The oracle: git itself, asked of the commit, tracks it.
    expect(git(checked, ["ls-tree", "-r", "--name-only", ids[0]]).split("\n")).toContain("src/table.ts");
    expect(s0.files.find((file) => file.path === "src/main.ts")?.dependencies.map((line) => line.to)).toContain("src/table.ts");
  });

  it("summarizes a module exporting $ and $$, each under an anchor of its own", async () => {
    expect((await summaryOf(ids[0])).files.find((file) => file.path === "src/select.ts")?.symbols.map((symbol) => [symbol.name, symbol.slug])).toEqual([
      ["$", "symbol-~24"],
      ["$$", "symbol-~24~24"]
    ]);
  });

  it("holds the last step to <root>/scan.fpk when asked and when the working tree is clean at HEAD, and skips when dirty or absent", () => {
    // The configuration, the ignore file and the three modules, each scanned.
    const headShort = ids[ids.length - 1].slice(0, 8);
    expect(first.stdout).toMatch(/Checked: the last step's 5 files, \d+ symbols with their words, and \d+ links/u);
    expect(first.stdout).toContain(`match .mdmd/scan.fpk at ${headShort}, read afresh.`);

    // Unasked with a clean working tree and a current scan: applies automatically.
    const unaskedClean = runCli(historyScript, ["--workspace", checked, "--jobs", "1"]);
    expect(unaskedClean.exitCode, unaskedClean.stderr).toBe(0);
    expect(unaskedClean.stdout).toContain(`match .mdmd/scan.fpk at ${headShort}, read afresh.`);

    // Unasked when a tracked file has uncommitted edits: skips cleanly and explains why.
    const mainFile = path.join(checked, "src", "main.ts");
    const savedMain = fs.readFileSync(mainFile, "utf8");
    fs.appendFileSync(mainFile, "\n// dirty\n");
    try {
      const unaskedDirty = runCli(historyScript, ["--workspace", checked, "--jobs", "1"]);
      expect(unaskedDirty.exitCode, unaskedDirty.stderr).toBe(0);
      expect(unaskedDirty.stdout).toContain("Not checked: the check at the head was skipped:");
      expect(unaskedDirty.stdout).toContain("uncommitted changes");
    } finally {
      fs.writeFileSync(mainFile, savedMain, "utf8");
    }

    // Without a scan on disk: unasked skips cleanly, while --check-head refuses and names `live-documentation:generate`.
    const clone = fs.mkdtempSync(path.join(os.tmpdir(), "history-noscan-"));
    temporary.push(clone);
    git(os.tmpdir(), ["clone", "--quiet", checked, clone]);
    const unaskedNoScan = runCli(historyScript, ["--workspace", clone, "--jobs", "1"]);
    expect(unaskedNoScan.exitCode, unaskedNoScan.stderr).toBe(0);
    expect(unaskedNoScan.stdout).toContain("Not checked: the check at the head was skipped: no scan stands at .mdmd/scan.fpk");
    const askedNoScan = runCli(historyScript, ["--workspace", clone, "--jobs", "1", "--check-head"]);
    expect(askedNoScan.exitCode).toBe(1);
    expect(askedNoScan.stderr).toContain("no scan stands there");
    expect(askedNoScan.stderr).toContain("npm run live-documentation:generate");
  });

  it("refuses a last step that differs from a stale <root>/scan.fpk, naming the difference", () => {
    const stale = fs.mkdtempSync(path.join(os.tmpdir(), "history-stale-"));
    temporary.push(stale);
    git(os.tmpdir(), ["clone", "--quiet", checked, stale]);
    // Carry over the older scan from `checked`, then advance the source without regenerating `scan.fpk`.
    fs.mkdirSync(path.join(stale, ".mdmd"), { recursive: true });
    fs.copyFileSync(path.join(checked, ".mdmd", "scan.fpk"), path.join(stale, ".mdmd", "scan.fpk"));
    fs.appendFileSync(path.join(stale, "src", "select.ts"), "\n/** Selects the last of many. */\nexport function last(queries: string[]): string {\n  return queries[queries.length - 1];\n}\n");
    git(stale, ["commit", "--quiet", "-am", "Select the last of many"]);
    const refused = runCli(historyScript, ["--workspace", stale, "--jobs", "2", "--check-head"]);
    expect(refused.exitCode).toBe(1);
    expect(refused.stderr).toContain("the history's last step is not the graph of .mdmd/scan.fpk at");
    expect(refused.stderr).toContain("the symbols of src/select.ts differ");
    expect(refused.stderr).toContain("npm run live-documentation:generate");
  });

  it("appends onto history.fpk preserving prefix bytes when the line grows, matches --rederive semantically, and derives whole when unrecorded or rewritten", async () => {
    const grown = fs.mkdtempSync(path.join(os.tmpdir(), "history-grown-"));
    temporary.push(grown);
    git(os.tmpdir(), ["clone", "--quiet", checked, grown]);
    const written = path.join(grown, ".mdmd", "history");
    const packPath = path.join(written, HISTORY_FILE);

    // The pack records the tool's checkout revision, which can change between two CLI runs.
    // Give the generator its installed identity while Git can still see the fixture's own repository.
    const packages = fs.realpathSync(path.join(repoRoot, "packages"));
    const env = { ...process.env, GIT_CEILING_DIRECTORIES: packages };
    const run = (...args: string[]) => runCli(historyScript, ["--workspace", grown, "--jobs", "2", ...args], env);

    const snapshotPack = async () =>
      withNodeHistoryPack(packPath, async (reader) => {
        const shapes = [];
        const rows = [];
        for (let s = 0; s <= reader.stepCount; s += 1) {
          const sh = await reader.shapeAt(s);
          const rw = await reader.rowsAt(s);
          shapes.push({ files: [...sh.files.entries()].sort(), edges: [...sh.edges.entries()].sort(), docLinks: [...sh.docLinks].sort() });
          rows.push([...rw.entries()].sort());
        }
        const words: Record<string, Array<[number, string]>> = {};
        for (const dir of reader.wordsDirectories) {
          words[dir] = [...(await reader.wordsForDirectory(dir)).entries()];
        }
        return { head: reader.head, commits: reader.commits, shapes, rows, words };
      });

    const once = run();
    expect(once.exitCode, once.stderr).toBe(0);
    expect(once.stderr).toContain("every step replayed to the shape and the rows it was derived from, 1 steps");
    const earlierBytes = fs.readFileSync(packPath);
    const earlierFooter = await readHistoryPackFooter(memoryByteRangeSource(new Uint8Array(earlierBytes)));
    expect(earlierFooter.ok).toBe(true);
    const earlierRecord = fs.readFileSync(path.join(written, "history-resume.json"), "utf8");

    // The line grows by a change of the source -> pure append-only continuation!
    fs.appendFileSync(path.join(grown, "src", "select.ts"), "\n/** Selects the last of many. */\nexport function last(queries: string[]): string {\n  return queries[queries.length - 1];\n}\n");
    git(grown, ["commit", "--quiet", "-am", "Select the last of many"]);
    const went = run();
    expect(went.exitCode, went.stderr).toBe(0);
    expect(went.stderr).toContain("went on from the sequence the last run wrote, its 2 changes replayed when it was written, and replayed the 1 new steps");
    expect(went.stdout).toContain("1 regenerated");
    const appendedBytes = fs.readFileSync(packPath);
    if (went.stderr.includes("compacted history.fpk")) {
      // Auto-compaction fired because superseded bytes on this tiny 2-commit pack exceeded the threshold.
      expect(appendedBytes.byteLength).toBeGreaterThan(0);
    } else if (earlierFooter.ok) {
      expect(appendedBytes.subarray(0, earlierFooter.value.footer.indexOffset).equals(earlierBytes.subarray(0, earlierFooter.value.footer.indexOffset))).toBe(true);
    }
    const continuedSnapshot = await snapshotPack();
    const manifest = JSON.parse(fs.readFileSync(path.join(packages, "generator", "package.json"), "utf8")) as { version: string };
    expect(continuedSnapshot.head.lens.generator).toEqual({
      version: manifest.version, code: null, commit: null, modified: null, unicode: process.versions.unicode ?? null
    });

    // Missing or mismatched record -> fresh derivation produces semantically identical pack (and identical fresh bytes).
    fs.rmSync(path.join(written, "history-resume.json"));
    const unrecorded = run();
    expect(unrecorded.stderr).toContain("the sequence the last run wrote was not gone on from: no record of how it was made stands beside it");
    expect(await snapshotPack()).toEqual(continuedSnapshot);
    const freshBytes = fs.readFileSync(packPath);

    fs.writeFileSync(path.join(written, "history-resume.json"), earlierRecord);
    const misrecorded = run();
    expect(misrecorded.stderr).toContain("the sequence the last run wrote was not gone on from: it is not the sequence its record describes");
    expect(fs.readFileSync(packPath).equals(freshBytes)).toBe(true);

    const whole = run("--rederive");
    expect(whole.exitCode, whole.stderr).toBe(0);
    expect(whole.stderr).toContain("every step replayed to the shape and the rows it was derived from, 2 steps; the sequence the last run wrote was not gone on from: asked with --rederive");
    expect(fs.readFileSync(packPath).equals(freshBytes)).toBe(true);
    expect(await snapshotPack()).toEqual(continuedSnapshot);

    // The last change rewritten: the pack names a change the line no longer holds, so every step is derived.
    git(grown, ["reset", "--quiet", "--hard", "HEAD~1"]);
    fs.appendFileSync(path.join(grown, "src", "select.ts"), "\n/** Selects the first of many. */\nexport function first(queries: string[]): string {\n  return queries[0];\n}\n");
    git(grown, ["commit", "--quiet", "-am", "Select the first of many"]);
    const rewritten = run();
    expect(rewritten.exitCode, rewritten.stderr).toBe(0);
    expect(rewritten.stderr).toContain("the sequence the last run wrote was not gone on from: its changes are not the first of the changes sampled now");
    const rederivedBytes = fs.readFileSync(packPath);
    expect(run("--rederive").exitCode).toBe(0);
    expect(fs.readFileSync(packPath).equals(rederivedBytes)).toBe(true);
  }, 180_000);

  it("summarizes again a change whose text is missing or changed, rather than failing every later run", async () => {
    const lens = await lensKeyOf();
    const store = path.join(history, lens, TEXT_STORE_DIRECTORY);
    const s0 = await summaryOf(ids[0]);
    const named = s0.files.find((file) => file.path === "src/main.ts")!.symbols[0].text!;
    const gone = path.join(store, named.slice(0, 2), named);
    const changed = s0.files.find((file) => file.path === "src/table.ts")!.symbols[0].text!;
    fs.rmSync(gone);
    fs.writeFileSync(path.join(store, changed.slice(0, 2), changed), "words someone changed");
    const mended = runCli(historyScript, ["--workspace", checked, "--jobs", "2"]);
    expect(mended.exitCode, mended.stderr).toBe(0);
    expect(mended.stderr).toContain("are summarized again, since their summaries do not read or name texts the store lacks or holds changed");
    expect(mended.stdout).toMatch(/[1-9]\d* regenerated/u);
    expect(fs.existsSync(gone)).toBe(true);
    expect(fs.readFileSync(path.join(store, changed.slice(0, 2), changed), "utf8")).not.toBe("words someone changed");
  });

  it("embeds prose inside history.fpk WORDS_PART frames and prunes retired legacy JSON history artifacts", async () => {
    // Plant retired legacy artifacts and verify a run prunes them cleanly.
    fs.writeFileSync(path.join(history, "history.json"), "{}");
    const legacyWords = path.join(history, "history-words-0123456789abcdef");
    fs.mkdirSync(legacyWords, { recursive: true });
    fs.writeFileSync(path.join(legacyWords, "0.json"), "{}");
    const run = runCli(historyScript, ["--workspace", checked, "--jobs", "1", "--rederive"]);
    expect(run.exitCode, run.stderr).toBe(0);
    expect(fs.existsSync(path.join(history, "history.json"))).toBe(false);
    expect(fs.readdirSync(history).filter((name) => name.startsWith("history-words"))).toEqual([]);
    await withNodeHistoryPack(path.join(history, HISTORY_FILE), async (reader) => {
      expect(reader.wordsDirectories.length).toBeGreaterThan(0);
      const srcWords = await reader.wordsForDirectory("src");
      expect(srcWords.size).toBeGreaterThan(0);
    });
  });

  it("removes what a stopped run left half written, and refuses to write beside a run that holds the folder", async () => {
    const lens = await lensKeyOf();
    const leftover = path.join(history, lens, `${ids[0]}.json.gz.4242.partial`);
    fs.writeFileSync(leftover, "half");
    const host = createHash("sha256").update(os.hostname()).digest("hex").slice(0, 12);
    // This test's own process holds a claim, as another run on this machine would.
    const live = path.join(history, `run.${host}.${process.pid}.test.lock`);
    fs.writeFileSync(live, "");
    const refused = runCli(historyScript, ["--workspace", checked, "--jobs", "1"]);
    fs.rmSync(live);
    expect(refused.exitCode).toBe(1);
    expect(refused.stderr).toContain(`another history run (process ${process.pid}`);
    expect(fs.existsSync(leftover)).toBe(true);
    // A claim whose process has ended, and one a run on another machine left, are removed.
    fs.writeFileSync(path.join(history, `run.${host}.${2 ** 22 + 1}.dead.lock`), "");
    fs.writeFileSync(path.join(history, "run.0123456789ab.42.elsewhere.lock"), "");
    const resumed = runCli(historyScript, ["--workspace", checked, "--jobs", "1"]);
    expect(resumed.exitCode, resumed.stderr).toBe(0);
    expect(resumed.stderr).toContain(`the claim of process ${2 ** 22 + 1}, which has ended`);
    expect(resumed.stderr).toContain("the claim of a run on another machine");
    expect(resumed.stderr).toContain("removed 1 files a stopped run left half written");
    expect(fs.existsSync(leftover)).toBe(false);
    expect(fs.readdirSync(history).filter((name) => name.endsWith(".lock"))).toEqual([]);
  });

  // Windows `child.kill("SIGINT")` calls `TerminateProcess` without delivering a catchable `SIGINT` to the child process.
  it.skipIf(process.platform === "win32")("removes its claim and its scratch trees when a signal stops it", async () => {
    const lens = await lensKeyOf();
    for (const commit of ids) fs.rmSync(path.join(history, lens, `${commit}.json.gz`));
    // A temporary folder of the run's own: the system's is shared by every history run on the machine, another
    // builder's or another test file's, whose trees until 2026-11-19 read here as this run's leftovers three times in ten.
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "history-signal-"));
    temporary.push(scratch);
    const trees = (): string[] => fs.readdirSync(scratch).filter((name) => name.startsWith("live-docs-history-"));
    // The command itself under tsx's loader, not tsx's command line, so that the process signalled and waited for is the
    // one that cleans up, not a wrapper that relays the signal and exits on its own.
    const child = spawn(process.execPath, ["--import", pathToFileURL(tsxLoader).href, historyScript, "--workspace", checked, "--jobs", "2"], {
      env: { ...process.env, TMPDIR: scratch, TMP: scratch, TEMP: scratch, TSX_TSCONFIG_PATH: tsconfigPath },
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stderr = "";
    child.stderr.setEncoding("utf8");
    const exited = new Promise<number | null>((resolve) => child.on("exit", (code) => resolve(code)));
    try {
      // Stopped once its summarizing processes are at work, its trees written and its claim held.
      await new Promise<void>((resolve, reject) => {
        child.once("exit", (code) => reject(new Error(`child exited before regenerating (exit ${code}): ${stderr}`)));
        child.stderr.on("data", (text: string) => {
          stderr += text;
          if (stderr.includes("to regenerate")) resolve();
        });
      });
      const deadline = Date.now() + 10_000;
      while (trees().length === 0 && child.exitCode === null && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 15));
      }
      expect(trees().length, "the run's trees stand when the signal comes").toBeGreaterThan(0);
      child.kill("SIGINT");
      expect(await exited).toBe(130);
    } finally {
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGKILL");
        await exited;
      }
    }
    expect(fs.readdirSync(history).filter((name) => name.endsWith(".lock"))).toEqual([]);
    expect(trees()).toEqual([]);
    // The next run regenerates what the stopped one did not finish.
    const mended = runCli(historyScript, ["--workspace", checked, "--jobs", "2"]);
    expect(mended.exitCode, mended.stderr).toBe(0);
  }, 120_000);

  it("stops when asked before the cache is whole, writes no history, and keeps beside the current lens only the newest whole one", async () => {
    const lens = await lensKeyOf();
    // Two older lenses: one a whole history was written from, and one a run never finished.
    const whole = path.join(history, "0123456789abcdef");
    const partial = path.join(history, "fedcba9876543210");
    fs.mkdirSync(whole, { recursive: true });
    fs.writeFileSync(path.join(whole, "whole.json"), JSON.stringify({ head: "abc", changes: 3, at: "2026-11-01T00:00:00.000Z" }));
    fs.mkdirSync(partial, { recursive: true });
    fs.rmSync(path.join(history, lens, `${ids[1]}.json.gz`));
    fs.rmSync(path.join(history, HISTORY_FILE));
    const stopped = runCli(historyScript, ["--workspace", checked, "--jobs", "1", "--stop-after", "0", "--remove-superseded"]);
    expect(stopped.exitCode, stopped.stderr).toBe(3);
    expect(stopped.stdout).toContain(`History incomplete: stopped after 0 minutes, as asked: the cache at .mdmd/history/${lens} holds 1 of the 2 changes sampled`);
    expect(fs.existsSync(path.join(history, HISTORY_FILE))).toBe(false);
    expect(fs.existsSync(whole)).toBe(true);
    expect(fs.existsSync(partial)).toBe(false);
    // Once the current lens is whole, the other lens's cache goes, and the current one is marked whole.
    const done = runCli(historyScript, ["--workspace", checked, "--jobs", "1", "--remove-superseded"]);
    expect(done.exitCode, done.stderr).toBe(0);
    expect(fs.existsSync(whole)).toBe(false);
    expect(JSON.parse(fs.readFileSync(path.join(history, lens, "whole.json"), "utf8"))).toMatchObject({ head: ids[ids.length - 1], changes: 2 });
  });
});

/**
 * Git's `core.ignorecase` keys the lens where it is true, and the command hands the lens to every worker. The worker's
 * end of the route is held in `history-workers.test.ts` and the pool's task in `regenerate.test.ts`; this holds the
 * command's: what the repository answers reaches the sequence's lens (the review of the cache's key, 2026-11-20, which
 * cut the route at both ends with every unit test of the history green).
 */
describe("the history over a repository that matches names without regard to case", () => {
  it("keys its lens with it where the repository says so, and leaves the lens as it was where it does not", async () => {
    const here = fs.mkdtempSync(path.join(privateTemporary, "case-"));
    fs.mkdirSync(path.join(here, "src"));
    fs.writeFileSync(path.join(here, "src", "a.ts"), "/** A. */\nexport const a = 1;\n");
    for (const args of [["init", "--quiet", "-b", "main"], ["add", "--all"], ["commit", "--quiet", "-m", "One file"]]) execFileSync("git", args, { cwd: here, env: FIXTURE_GIT_ENV });
    process.env.TSX_TSCONFIG_PATH = tsconfigPath;
    const lensWhen = async (ignoresCase: boolean): Promise<HistoryLens> => {
      ignoresCaseAnswer.value = ignoresCase;
      try {
        const run = await computeHistory({ workspace: here, sampling: { rule: "every-commit" }, jobs: 1, keepIndex: false, authors: true, progress: () => undefined });
        return run.head.lens;
      } finally {
        ignoresCaseAnswer.value = undefined;
      }
    };
    const folding = await lensWhen(true);
    const telling = await lensWhen(false);
    expect(folding.ignoresCase).toBe(true);
    expect(folding.key).toBe(lensOf(folding.generator, folding.configuration, { ignoresCase: true }).key);
    expect(folding.key).not.toBe(telling.key);
    // Where the repository tells case apart, the lens is the one made before the setting was keyed.
    expect(telling).toEqual(lensOf(telling.generator, telling.configuration));
  }, 300_000);
});

/**
 * Workers kept from change to change (`--keep-workers`, `keepWorkers`) key the lens where they are, since they are not
 * yet shown to make the summaries a fresh process makes (a ruling of 2026-11-20). The pool's end, which reads the lens,
 * is held in `regenerate.test.ts`, and the command's summaries made both ways in `history-workers.test.ts`; this holds
 * that what the command is asked reaches the sequence's lens, and that without it the lens is the one made before.
 */
describe("the history with workers kept and without", () => {
  it("keys its lens with them where they are kept, and leaves the lens as it was where they are not", async () => {
    const here = fs.mkdtempSync(path.join(privateTemporary, "kept-"));
    fs.mkdirSync(path.join(here, "src"));
    fs.writeFileSync(path.join(here, "src", "a.ts"), "/** A. */\nexport const a = 1;\n");
    for (const args of [["init", "--quiet", "-b", "main"], ["add", "--all"], ["commit", "--quiet", "-m", "One file"]]) execFileSync("git", args, { cwd: here, env: FIXTURE_GIT_ENV });
    process.env.TSX_TSCONFIG_PATH = tsconfigPath;
    const lensWhen = async (keepWorkers: boolean): Promise<HistoryLens> =>
      (await computeHistory({ workspace: here, sampling: { rule: "every-commit" }, jobs: 1, keepIndex: false, authors: true, keepWorkers, progress: () => undefined })).head.lens;
    const kept = await lensWhen(true);
    const apart = await lensWhen(false);
    expect(kept.keepWorkers).toBe(true);
    expect(apart.keepWorkers).toBeUndefined();
    expect(kept.ignoresCase).toBe(apart.ignoresCase);
    expect(kept.key).toBe(lensOf(kept.generator, kept.configuration, { ignoresCase: kept.ignoresCase, keepWorkers: true }).key);
    expect(kept.key).not.toBe(apart.key);
    expect(apart).toEqual(lensOf(apart.generator, apart.configuration, { ignoresCase: apart.ignoresCase }));
  }, 300_000);

  // The two ways key two lenses for one code, and neither supersedes the other: until 2026-11-21 a run either way with
  // --remove-superseded removed the other way's cache as an older lens's.
  it("keeps the same code's cache under the other way when asked to remove superseded caches, and removes an older code's", async () => {
    const here = fs.mkdtempSync(path.join(privateTemporary, "twins-"));
    fs.mkdirSync(path.join(here, "src"));
    fs.writeFileSync(path.join(here, "src", "a.ts"), "/** A. */\nexport const a = 1;\n");
    for (const args of [["init", "--quiet", "-b", "main"], ["add", "--all"], ["commit", "--quiet", "-m", "One file"]]) execFileSync("git", args, { cwd: here, env: FIXTURE_GIT_ENV });
    process.env.TSX_TSCONFIG_PATH = tsconfigPath;
    let lines: string[] = [];
    const run = (keepWorkers: boolean, removeSuperseded: boolean) => {
      lines = [];
      return computeHistory({ workspace: here, sampling: { rule: "every-commit" }, jobs: 1, keepIndex: false, authors: true, keepWorkers, removeSuperseded, progress: (line) => lines.push(line) });
    };
    const apart = path.join(here, (await run(false, false)).cache);
    const kept = path.join(here, (await run(true, false)).cache);
    const older = path.join(path.dirname(apart), "0123456789abcdef");
    for (const keepWorkers of [false, true]) {
      fs.mkdirSync(older, { recursive: true });
      fs.writeFileSync(path.join(older, "whole.json"), JSON.stringify({ head: "abc", changes: 1, at: "2026-11-01T00:00:00.000Z" }));
      const result = await run(keepWorkers, true);
      expect(fs.existsSync(older), `keepWorkers ${keepWorkers}`).toBe(false);
      expect([fs.existsSync(apart), fs.existsSync(kept)], `keepWorkers ${keepWorkers}`).toEqual([true, true]);
      expect(result.superseded.map((cache) => cache.lens)).toEqual(["0123456789abcdef"]);
      // The twin is listed with its size in words of its own, never as superseded.
      const twin = path.relative(here, keepWorkers ? apart : kept).split(path.sep).join("/");
      expect(lines.filter((line) => line.includes(twin))).toEqual([expect.stringMatching(new RegExp(`^kept ${twin}, the same code's cache under the other way of running workers: \\d`, "u"))]);
    }
  }, 300_000);

  // Each way's processes take their own memory, and until 2026-11-21 one record beside the caches, taken by whichever
  // lens ran last, sized the next run's pool and restarted the other way's count. Within one way a new lens, the first
  // run after a change of the code, takes its way's record over, as the record of one way was always kept.
  it("sizes each way's pool by its own record, alternating the ways resets neither, and a new lens takes its way's record", async () => {
    const here = fs.mkdtempSync(path.join(privateTemporary, "pools-"));
    fs.mkdirSync(path.join(here, "src"));
    let commits = 0;
    const commit = (): void => {
      commits += 1;
      fs.writeFileSync(path.join(here, "src", `f${commits}.ts`), `/** F${commits}. */\nexport const f${commits} = ${commits};\n`);
      const steps = commits === 1 ? [["init", "--quiet", "-b", "main"], ["add", "--all"], ["commit", "--quiet", "-m", "One"]] : [["add", "--all"], ["commit", "--quiet", "-m", `Change ${commits}`]];
      for (const args of steps) execFileSync("git", args, { cwd: here, env: FIXTURE_GIT_ENV });
    };
    process.env.TSX_TSCONFIG_PATH = tsconfigPath;
    // No `--jobs`, so that the pool is sized by the record and the run says by which peak.
    const run = async (keepWorkers: boolean): Promise<{ cache: string; lines: string[] }> => {
      const lines: string[] = [];
      const result = await computeHistory({ workspace: here, sampling: { rule: "every-commit" }, keepIndex: false, authors: true, keepWorkers, progress: (line) => lines.push(line) });
      return { cache: path.join(here, result.cache), lines };
    };
    const MEBIBYTE = 1024 ** 2;
    type Record = { lens: string; peakMemory: number; changes: number };
    let file = "";
    const records = () => JSON.parse(fs.readFileSync(file, "utf8")) as { "one change a worker": Record; "workers kept": Record };
    const write = (value: unknown): void => fs.writeFileSync(file, JSON.stringify(value));
    const sizedAt = (lines: string[]): string | undefined => lines.map((line) => / at ([^ ]+ [KMG]?B) a process, as measured here/u.exec(line)?.[1]).find((size) => size !== undefined);

    commit();
    const apartCache = (await run(false)).cache;
    const apart = path.basename(apartCache);
    const kept = path.basename((await run(true)).cache);
    file = path.join(path.dirname(apartCache), "pool.json");
    expect([records()["one change a worker"].lens, records()["workers kept"].lens]).toEqual([apart, kept]);
    write({ "one change a worker": { lens: apart, peakMemory: 111 * MEBIBYTE, changes: 5 }, "workers kept": { lens: kept, peakMemory: 3 * 1024 * MEBIBYTE, changes: 7 } });
    commit();
    const first = await run(false);
    expect(sizedAt(first.lines)).toBe("111.0 MB");
    expect(records()["one change a worker"].changes).toBe(6);
    expect(records()["workers kept"]).toEqual({ lens: kept, peakMemory: 3 * 1024 * MEBIBYTE, changes: 7 });
    const second = await run(true);
    expect(sizedAt(second.lines)).toBe("3.00 GB");
    expect(records()["workers kept"].changes).toBe(8);
    expect(records()["one change a worker"].changes).toBe(6);

    // Within one way, a record another lens made: the run is sized by it, and its small measure does not lower it.
    write({ ...records(), "one change a worker": { lens: "0123456789abcdef", peakMemory: 4 * 1024 * MEBIBYTE, changes: 900 } });
    commit();
    const carried = await run(false);
    expect(sizedAt(carried.lines)).toBe("4.00 GB");
    expect(records()["one change a worker"]).toEqual({ lens: apart, peakMemory: 4 * 1024 * MEBIBYTE, changes: 1 });
    expect(records()["workers kept"].changes).toBe(8);

    // A file of the shape before, one record for both ways, is no record, and the next measure writes over it.
    write({ lens: apart, peakMemory: 222 * MEBIBYTE, changes: 9 });
    commit();
    const before = await run(false);
    expect(sizedAt(before.lines)).toBeUndefined();
    expect(before.lines.some((line) => line.includes("before any was measured here"))).toBe(true);
    expect(Object.keys(records())).toEqual(["one change a worker"]);
  }, 300_000);
});

/**
 * A repository whose one commit leaves thousands of entries out of its tree, made with `git hash-object` and `git
 * mktree`: a tree `vendor` of symbolic links out of the tree, which the history does not follow.
 */
describe("the history over a commit whose tree leaves thousands of entries out", () => {
  it("completes, names every entry not read, and keeps the list where a person finds it after the run", async () => {
    const repository = fs.mkdtempSync(path.join(os.tmpdir(), "history-unwritten-"));
    temporary.push(repository);
    const run = (args: string[], input?: string): string => execFileSync("git", args, { cwd: repository, env: FIXTURE_GIT_ENV, input, encoding: "utf8", maxBuffer: 1 << 28 }).trim();
    run(["init", "--quiet", "-b", "main"]);
    const files = path.join(repository, "..", `${path.basename(repository)}-blobs`);
    temporary.push(files);
    fs.mkdirSync(files);
    const names = Array.from({ length: 3000 }, (_, index) => `module-with-a-long-name-${String(index).padStart(5, "0")}.ts`);
    names.forEach((name, index) => fs.writeFileSync(path.join(files, name), `/elsewhere/${index}.ts`));
    const ids = run(["hash-object", "-w", "--stdin-paths"], names.map((name) => path.join(files, name)).join("\n")).split("\n");
    const vendor = run(["mktree"], names.map((name, index) => `120000 blob ${ids[index]}\t${name}\n`).join(""));
    const kept = run(["hash-object", "-w", "--stdin"], "/** Kept. */\nexport const kept = 1;\n");
    const root = run(["mktree"], `100644 blob ${kept}\tkept.ts\n040000 tree ${vendor}\tvendor\n`);
    const commit = run(["commit-tree", root, "-m", "A tree that leaves thousands of entries out"], undefined);
    run(["update-ref", "refs/heads/main", commit]);

    const result = runCli(historyScript, ["--workspace", repository, "--jobs", "1"]);
    expect(result.exitCode, result.stderr.slice(-2000)).toBe(0);
    // Every entry not read is said, not the first few.
    expect(result.stderr.split("\n").filter((line) => line.includes("it is a symbolic link out of the tree"))).toHaveLength(3000);
    expect(result.stderr).toContain("3000 files at 1 commits were not written into their trees and so not read");
    // Where the run says the list is: the history folder under the default docs root, since this repository configures none.
    const listed = /The list is (\S+)/u.exec(result.stderr)![1];
    const history = path.dirname(path.join(repository, listed));
    const list = fs.readFileSync(path.join(repository, listed), "utf8").split("\n").filter((line) => line !== "" && !line.startsWith("#"));
    expect(list).toHaveLength(3000);
    expect(list[0]).toBe(`${commit}\t"vendor/${names[0]}"\tit is a symbolic link out of the tree, which the history does not follow`);
    const lensKey = await withNodeHistoryPack(path.join(history, HISTORY_FILE), async (reader) => reader.head.lens.key);
    const summary = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(history, lensKey, `${commit}.json.gz`))).toString("utf8")) as CommitSummary;
    expect(summary.unwritten).toHaveLength(3000);
    expect(summary.files.map((file) => file.path)).toEqual(["kept.ts"]);
  }, 300_000);
});
