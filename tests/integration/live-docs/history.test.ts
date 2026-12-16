/**
 * The history command over a small repository built from a script of commits
 * (`scripted-repository.ts`), held to oracles it does not produce: the
 * generator's own index at every commit, regenerated here; git's own
 * `diff --name-status -M50%` between consecutive commits; the directory
 * renamed whole; and what `inspect --at` and `inspect --between` answer from
 * the sequence.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { normalizeLiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import { readLiveDocGraph } from "../../../packages/engine/src/live-docs/graphFiles";
import { HISTORY_FILE, HISTORY_VERSION, type HistoryHead } from "../../../packages/engine/src/live-docs/history/format";
import { openGitRepository } from "../../../packages/engine/src/live-docs/history/git";
import { withNodeHistoryPack } from "../../../packages/engine/src/live-docs/history/nodeSource";
import { linksOf, type RowLink, type Rows } from "../../../packages/engine/src/live-docs/history/rows";
import { changeAt, seek, timelineOfReader } from "../../../packages/engine/src/live-docs/history/sequence";
import { edgeKey, type Shape } from "../../../packages/engine/src/live-docs/history/shape";
import { sectionsOfDescription, type CommitSummary, type SummaryFile } from "../../../packages/engine/src/live-docs/history/summary";
import { readText, TEXT_STORE_DIRECTORY } from "../../../packages/engine/src/live-docs/history/textStore";
import { textsOfFile } from "../../../packages/engine/src/live-docs/history/words";
import { buildDocCoverageMap, buildTestCoverageMap, resolveLinkEndpoint } from "../../../packages/explorer/src/client/graph-helpers";
import { relatedDocLinksOf, snapshotGraphOf } from "../../../packages/explorer/src/client/history/snapshot";
import { explorerGraphOf } from "../../../packages/explorer/src/shared/graph";
import { buildStaticExplorer } from "../../../packages/explorer/src/shared/staticBuilder";
import type { StaticExplorerData } from "../../../packages/explorer/src/shared/staticExplorerData";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { computeHistory } from "../../../packages/generator/src/history/computeHistory";
import type { HistoryPackReader } from "../../../packages/stored-form/src/historyPack";
import { buildRepository, git, MODEL, SCRIPT, SCRIPTED_CONFIG as CONFIG } from "./scripted-repository";

/**
 * The identity of the code that reads summaries into a sequence, as an in-process run of the command takes it: this
 * repository's own unless a case stands another in, as the code on disk would be were it edited during a run.
 */
const codeIdentity = vi.hoisted(() => ({ value: undefined as string | undefined }));
vi.mock("../../../packages/generator/src/history/generatorIdentity", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../../packages/generator/src/history/generatorIdentity")>();
  return {
    ...actual,
    // The damage tests compare entire packs. Keep the first CLI run's recorded revision even if this checkout advances.
    generatorIdentity: async () => ({ ...(await actual.generatorIdentity()), commit: packHead.lens.generator.commit }),
    sequenceCodeIdentity: async () => codeIdentity.value ?? (await actual.sequenceCodeIdentity())
  };
});

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
const tsconfigPath = path.join(repoRoot, "tsconfig.base.json");
const historyScript = path.join(repoRoot, "scripts", "live-documentation", "history.ts");
const inspectScript = path.join(repoRoot, "scripts", "live-documentation", "inspect.ts");

let repository: string;
let commits: string[];
let historyFile: string;
let packHead: HistoryHead;
let packPaths: readonly string[];
let firstRun: CliResult;
let secondRun: CliResult;
const temporary: string[] = [];

async function withPack<T>(filePath: string, fn: (reader: HistoryPackReader) => Promise<T>): Promise<T> {
  return withNodeHistoryPack(filePath, async (reader) => {
    await reader.ensureAllShapeChunks();
    return fn(reader);
  });
}

/**
 * A temporary folder of this file's own, for every folder it makes and every history command it runs: the system's
 * is shared by every history run on the machine, another test file's or another person's, and until 2026-11-19 their
 * trees read here as this file's leftovers and a tidy of theirs removed this file's trees mid-run. Short, since tsx
 * makes its socket in it.
 */
const privateTemporary = fs.mkdtempSync(path.join(os.tmpdir(), "lh-"));
const originalTempEnv = { TMPDIR: process.env.TMPDIR, TMP: process.env.TMP, TEMP: process.env.TEMP };
process.env.TMPDIR = privateTemporary;
process.env.TMP = privateTemporary;
process.env.TEMP = privateTemporary;
afterAll(() => {
  for (const [key, value] of Object.entries(originalTempEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  fs.rmSync(privateTemporary, { recursive: true, force: true });
});

interface CliResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

beforeAll(async () => {
  repository = fs.mkdtempSync(path.join(os.tmpdir(), "history-fixture-"));
  temporary.push(repository);
  commits = buildRepository(repository, SCRIPT);
  firstRun = runCli(historyScript, ["--workspace", repository, "--jobs", "3", "--keep-index"]);
  if (firstRun.exitCode !== 0) {
    throw new Error(`the history command failed: ${firstRun.stderr}`);
  }
  historyFile = path.join(repository, ".mdmd", "history", HISTORY_FILE);
  await withPack(historyFile, async (reader) => {
    packHead = reader.head as unknown as HistoryHead;
    packPaths = reader.paths;
  });
  secondRun = runCli(historyScript, ["--workspace", repository, "--jobs", "1", "--keep-index"]);
});

afterAll(() => {
  for (const folder of temporary) {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});

describe("the history command over a scripted repository", () => {
  it("samples every commit of the mainline, oldest first, under one lens", async () => {
    await withPack(historyFile, async (reader) => {
      expect(packHead.version).toBe(HISTORY_VERSION);
      expect(reader.commits.map((c) => c.id)).toEqual(commits);
      expect(packHead.source).toMatchObject({ system: "git", root: ".", branch: "main", head: commits[commits.length - 1], shallow: false, knowledgeBegins: commits[0], authors: true });
      expect(packHead.source.sampling).toEqual({ rule: "every-commit" });
      expect(packHead.lens.configuration.entryPoints).toEqual(["src/app/main.ts"]);
      expect(reader.commits[1]).toMatchObject({ author: "Ada Fixture", subject: "Rename the core to the engine", parents: [commits[0]] });
      expect(Date.parse(reader.commits[1].date)).toBe(Date.parse(SCRIPT[1].date));
    });
  });

  it("reproduces, by replay, the generator's own index (including fileBytes) at every commit, regenerated independently here", async () => {
    await withPack(historyFile, async (reader) => {
      for (let step = 0; step < commits.length; step += 1) {
        const { shape: expected, symbols, links } = await regeneratedShape(repository, commits[step]);
        const replayed = await reader.shapeAt(step);
        const rows = (await reader.rowsAt(step)) as unknown as Rows;
        expect(sortedFiles(replayed), `files at step ${step}`).toEqual(sortedFiles(expected));
        expect(sortedEdges(replayed), `edges at step ${step}`).toEqual(sortedEdges(expected));
        // The rows: each file's symbols in the doc's order, and every link between two files, from symbol or file to symbol or file.
        expect(new Map([...rows].map(([file, entry]) => [file, entry.symbols.map((symbol) => [symbol.name, symbol.slug, symbol.kind])])), `symbols at step ${step}`).toEqual(symbols);
        expect(linksOf(rows).map(linkWords).sort(), `links at step ${step}`).toEqual(links);
      }
    });
  });

  it("holds every step's renames and modified files to git's own diff between the two commits", async () => {
    await withPack(historyFile, async (reader) => {
      const timeline = timelineOfReader(reader);
      for (let step = 1; step < commits.length; step += 1) {
        const git = nameStatus(repository, commits[step - 1], commits[step]);
        const before = seek(timeline, step - 1);
        const after = seek(timeline, step);
        const change = changeAt(timeline, step);
        const visible = git.renamed.filter(([from, to]) => before.files.has(from) && after.files.has(to));
        expect(change.renamed, `renames at step ${step}`).toEqual(visible);
        for (const modified of change.modified) {
          expect(git.modified, `modified at step ${step}`).toContain(modified);
        }
      }
    });
    const rewrite = nameStatus(repository, commits[2], commits[3]);
    expect(rewrite.renamed).toEqual([]);
    expect(rewrite.deleted).toContain("lib/big.ts");
    expect(rewrite.added).toContain("lib/huge.ts");
    // The screen's rename lies between the thresholds, so a reading at any other than git's 50% would differ here.
    expect(nameStatus(repository, commits[1], commits[2]).renamed).toEqual([["src/app/view.ts", "src/app/screen.ts"]]);
    expect(nameStatus(repository, commits[1], commits[2], "-M90%").renamed).toEqual([]);
  });

  it("reads each step as the script wrote it, including bytes-only growth without symbol resize", async () => {
    await withPack(historyFile, async (reader) => {
      const timeline = timelineOfReader(reader);
      const steps = commits.map((_, step) => changeAt(timeline, step));
      expect(steps[1].renamed).toEqual([
        ["src/core/model.ts", "src/engine/model.ts"],
        ["src/core/util.ts", "src/engine/util.ts"]
      ]);
      expect(steps[1].modified).toEqual(["src/app/main.ts", "src/app/view.ts"]);
      expect(steps[1].edgesAdded).toEqual([]);
      expect(steps[1].edgesRemoved).toEqual([]);
      expect(steps[2].renamed).toEqual([["src/app/view.ts", "src/app/screen.ts"]]);
      expect(steps[2].modified).toEqual(["src/app/main.ts"]);
      expect(steps[3].born.map(([file]) => file)).toEqual(["docs/later.md", "lib/huge.ts"]);
      expect(steps[3].dead).toEqual(["lib/big.ts"]);
      expect(steps[3].renamed).toEqual([]);
      expect(steps[3].modified).toEqual(["src/app/main.ts"]);
      expect(steps[3].edgesAdded).toEqual([["src/app/main.ts", "lib/huge.ts", 1]]);
      expect(steps[3].edgesRemoved).toEqual([["src/app/main.ts", "lib/big.ts"]]);
      expect(steps[4].dead).toEqual(["docs/old-notes.md", "lib/legacy.ts"]);
      expect(steps[4].modified).toEqual(["src/app/main.ts"]);
      expect(steps[4].edgesRemoved).toEqual([["src/app/main.ts", "lib/legacy.ts"]]);
      expect(steps[5].resized).toEqual([["src/engine/util.ts", 3]]);
      expect(steps[5].modified).toEqual(["src/engine/util.ts"]);
      expect(steps[6].modified).toEqual(["src/engine/model.ts"]);
      expect(steps[6].resized).toEqual([]);
      expect(steps[6].bytesChanged.length).toBe(1);
      expect(steps[6].bytesChanged[0][0]).toBe("src/engine/model.ts");
      expect(steps[6].bytesChanged[0][1]!).toBeGreaterThan(seek(timeline, 5).files.get("src/engine/model.ts")!.fileBytes!);
      expect(seek(timeline, 0).files.get("src/app/main.ts")?.entry).toBe(true);
    });
  });

  it("carries the documents each commit's source descriptions linked to, only those that stood then", async () => {
    await withPack(historyFile, async (reader) => {
      const timeline = timelineOfReader(reader);
      const main = "src/app/main.ts";
      const links = (step: number): string[] => [...seek(timeline, step).docLinks].map((key) => key.replace("\u0000", " -> ")).sort();
      const early = [`lib/legacy.ts -> docs/old-notes.md`, `${main} -> docs/design.md`];
      // The plan is linked from the first commit and written at the fourth: it counts from there.
      expect(links(0)).toEqual(early);
      expect(links(1)).toEqual(early);
      expect(links(2)).toEqual(early);
      expect(links(3)).toEqual([...early, `${main} -> docs/later.md`].sort());
      // The legacy helper's link leaves with it, and the main file drops the design link.
      for (const step of [4, 5, 6]) expect(links(step), `step ${step}`).toEqual([`${main} -> docs/later.md`]);
      expect(changeAt(timeline, 3).docLinksAdded).toEqual([[main, "docs/later.md"]]);
      expect(changeAt(timeline, 4).docLinksRemoved).toEqual([["lib/legacy.ts", "docs/old-notes.md"], [main, "docs/design.md"]]);
      // main.ts was edited in Git to drop the design link and legacy import, so it stays in modified.
      expect(changeAt(timeline, 4).modified).toEqual([main]);
    });
  });

  it("names the directory renamed whole, and no other", async () => {
    await withPack(historyFile, async (reader) => {
      const timeline = timelineOfReader(reader);
      const renamed = commits.map((_, step) => changeAt(timeline, step).directoriesRenamed);
      expect(renamed[1]).toEqual([["src/core", "src/engine"]]);
      expect(renamed.filter((pairs, step) => step !== 1 && pairs.length > 0)).toEqual([]);
    });
  });

  it("regenerates nothing the second time, and writes the same pack", () => {
    expect(secondRun.exitCode, secondRun.stderr).toBe(0);
    expect(firstRun.stdout).toContain(`${commits.length} regenerated`);
    expect(secondRun.stdout).toContain("0 regenerated");
    expect(secondRun.stderr).not.toContain("regenerated:");
    const cache = path.join(repository, ".mdmd", "history", packHead.lens.key);
    for (const commit of commits) {
      expect(fs.existsSync(path.join(cache, `${commit}.json.gz`))).toBe(true);
      expect(fs.existsSync(path.join(cache, `${commit}.index.json.gz`))).toBe(true);
    }
  });

  it("keeps each commit's rows and symbol descriptions once each by hash", async () => {
    const cache = path.join(repository, ".mdmd", "history", packHead.lens.key);
    const summary = (step: number): CommitSummary => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(cache, `${commits[step]}.json.gz`))).toString("utf8")) as CommitSummary;
    const first = summary(0);
    const file = (path: string): SummaryFile => first.files.find((entry) => entry.path === path)!;
    const store = path.join(cache, TEXT_STORE_DIRECTORY);
    // Mirror-era authored blocks are retired: summaries hold no mirror-authored prose or unread markers.
    expect(file("src/app/main.ts").authored).toBeUndefined();
    expect(file("lib/big.ts").unread).toBeUndefined();
    expect(file("src/core/model.ts").authored).toBeUndefined();
    expect(file("src/core/model.ts").unread).toBeUndefined();
    // Its rows are the generator's own, in order, each symbol description named by hash.
    expect(file("src/core/model.ts").symbols.map((symbol) => [symbol.name, symbol.kind])).toEqual([["Model", "interface"], ["makeModel", "function"]]);
    expect(file("src/core/model.ts").symbols[1].references).toEqual([{ role: "returns", type: "Model", to: "src/core/model.ts", toSymbol: file("src/core/model.ts").symbols[0].slug }]);
    expect(sectionsOfDescription(await readText(store, file("src/core/model.ts").symbols[1].text!))[0]).toEqual({ title: "Summary", body: ["Makes a model."] });
    expect(file("src/app/main.ts").dependencies.map((line) => [line.label, line.to])).toEqual(expect.arrayContaining([["big", "lib/big.ts"], ["model.makeModel", "src/core/model.ts"]]));
    // A text unchanged across the commits is stored once: the store holds fewer texts than the summaries name.
    const named = commits.flatMap((_, step) => summary(step).files.flatMap((entry) => [entry.authored, ...entry.symbols.map((symbol) => symbol.text)])).filter((hash): hash is string => hash !== undefined);
    const stored = fs.readdirSync(store, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile());
    expect(new Set(named).size).toBe(stored.length);
    expect(stored.length).toBeLessThan(named.length);
  });

  it("lists the caches of other lenses with their sizes at every run, and removes them only when asked", () => {
    const history = path.join(repository, ".mdmd", "history");
    const stale = path.join(history, "0123456789abcdef");
    fs.mkdirSync(path.join(stale, "texts", "ab"), { recursive: true });
    fs.writeFileSync(path.join(stale, "texts", "ab", "old"), "x".repeat(2048));
    const listed = runCli(historyScript, ["--workspace", repository, "--jobs", "1", "--keep-index"]);
    expect(listed.exitCode, listed.stderr).toBe(0);
    expect(listed.stderr).toContain("kept .mdmd/history/0123456789abcdef, the cache of a lens that is not the current one: 2.0 KB");
    expect(listed.stdout).toContain("The caches of 1 other lenses hold 2.0 KB; --remove-superseded removes them.");
    expect(fs.existsSync(stale)).toBe(true);
    const removed = runCli(historyScript, ["--workspace", repository, "--jobs", "1", "--keep-index", "--remove-superseded"]);
    expect(removed.exitCode, removed.stderr).toBe(0);
    expect(removed.stderr).toContain("removed .mdmd/history/0123456789abcdef");
    expect(fs.existsSync(stale)).toBe(false);
    // The current lens's cache and the record of the pool stay.
    expect(fs.existsSync(path.join(history, packHead.lens.key))).toBe(true);
    expect(JSON.parse(fs.readFileSync(path.join(history, "pool.json"), "utf8"))).toMatchObject({ "one change a worker": { lens: packHead.lens.key, peakMemory: expect.any(Number) } });
  });

  it("checks a commit out as the repository stores it, whatever the person's git would convert", async () => {
    const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "history-seam-"));
    temporary.push(scratch);
    const personalConfig = path.join(scratch, "gitconfig");
    fs.writeFileSync(personalConfig, "[core]\n\tautocrlf = true\n", "utf8");
    const saved = process.env.GIT_CONFIG_GLOBAL;
    process.env.GIT_CONFIG_GLOBAL = personalConfig;
    try {
      const tree = await (await openGitRepository(repository)).workingTree(commits[0], path.join(scratch, "tree"));
      try {
        expect(fs.readFileSync(path.join(tree.root, "src", "core", "model.ts"), "utf8")).toBe(MODEL(1));
      } finally {
        await tree.remove();
      }
      expect(fs.existsSync(path.join(scratch, "tree"))).toBe(false);
    } finally {
      if (saved === undefined) {
        delete process.env.GIT_CONFIG_GLOBAL;
      } else {
        process.env.GIT_CONFIG_GLOBAL = saved;
      }
    }
  });

  it("leaves no worktree registered in the repository and keeps its history out of git", () => {
    const worktrees = git(repository, ["worktree", "list", "--porcelain"]).split("\n").filter((line) => line.startsWith("worktree "));
    expect(worktrees).toHaveLength(1);
    expect(git(repository, ["status", "--porcelain", "--untracked-files=all"]).split("\n").filter(Boolean).filter((line) => line.includes(".mdmd/history"))).toEqual([]);
  });
});

/**
 * The command run in this process over the scripted repository, its cache whole, so that a case can stand in the code's
 * identity and read every line of progress: the key a run goes on under, which for a change that shows only at early
 * steps is the only guard (the replay's guard looks at the last moment alone), and the record's damage (the
 * independent review of 2026-11-20).
 */
describe("the key and the record a run goes on from", () => {
  const history = (): string => path.join(repository, ".mdmd", "history");
  const written = (): Buffer => fs.readFileSync(path.join(history(), HISTORY_FILE));
  // A function, since the repository is made only once the cases run.
  const recordFile = (): string => path.join(history(), "history-resume.json");

  /** One run of the command in this process, under the code identity given (this repository's when none), and its progress. */
  async function run(identity?: string, meanwhile?: string): Promise<string> {
    const lines: string[] = [];
    codeIdentity.value = identity;
    // A summarizing process loads the packages' sources, as under the command's tsx, not what was last built.
    process.env.TSX_TSCONFIG_PATH = tsconfigPath;
    try {
      await computeHistory({
        workspace: repository,
        sampling: { rule: "every-commit" },
        jobs: 2,
        keepIndex: true,
        authors: true,
        progress: (line) => {
          lines.push(line);
          // The code on disk changed once the run is under way.
          if (meanwhile !== undefined) codeIdentity.value = meanwhile;
        }
      });
    } finally {
      codeIdentity.value = undefined;
    }
    return lines.join("\n");
  }

  const summaryAt = (step: number): CommitSummary => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(history(), packHead.lens.key, `${commits[step]}.json.gz`))).toString("utf8")) as CommitSummary;
  const textsOf = (summary: CommitSummary): Set<string> => new Set(summary.files.flatMap((file) => [file.authored, ...file.symbols.map((symbol) => symbol.text)]).filter((hash): hash is string => hash !== undefined));
  /** A text the base names and the head does not, named by the fewest commits: the view's description, named by the first two. */
  function earlyText(): { hash: string; steps: number[] } {
    const named = commits.map((_, step) => textsOf(summaryAt(step)));
    const early = [...named[0]].filter((hash) => !named[commits.length - 1].has(hash)).map((hash) => ({ hash, steps: named.flatMap((texts, step) => (texts.has(hash) ? [step] : [])) }));
    return early.sort((a, b) => a.steps.length - b.steps.length)[0];
  }

  it("keys its record with the code that began the run, so that code changed during a run is not gone on from", async () => {
    await run();
    await run("the code at the start", "the code changed meanwhile");
    // The next run, under the code as it now stands, finds the record another code's and derives every step.
    const next = await run("the code changed meanwhile");
    expect(next).toContain("the sequence the last run wrote was not gone on from: it was read from the summaries under another lens, by other code or under another configuration");
    expect(await run("the code changed meanwhile")).toContain("went on from the sequence the last run wrote");
  }, 120_000);

  it("derives every step again after an edit of the configuration that changes only early steps, and says why", async () => {
    // The legacy helper's notes are linked only until the fifth commit: excluding them from the bundle changes the first
    // four steps and leaves the last moment as it was, which the replay's guard alone would pass. First a record under
    // this repository's own code, whatever the last case left, which the next run goes on from.
    await run();
    expect(await run()).toContain("went on from the sequence the last run wrote");
    const configFile = path.join(repository, ".live-documentation.config.json");
    const saved = fs.readFileSync(configFile, "utf8");
    const links = async (step: number): Promise<string[]> =>
      withPack(path.join(history(), HISTORY_FILE), async (reader) => [...(await reader.shapeAt(step)).docLinks].map((key) => key.replace("\u0000", " -> ")));
    const lastBefore = await links(commits.length - 1);
    expect(await links(0)).toContain("lib/legacy.ts -> docs/old-notes.md");
    fs.writeFileSync(configFile, `${JSON.stringify({ ...(JSON.parse(saved) as object), bundleExclude: ["docs/old-notes.md"] }, null, 2)}\n`, "utf8");
    try {
      const edited = await run();
      expect(edited).toContain("0 to regenerate");
      expect(edited).toContain("the sequence the last run wrote was not gone on from: it was read from the summaries under another lens, by other code or under another configuration");
      expect(await links(0)).not.toContain("lib/legacy.ts -> docs/old-notes.md");
      expect(await links(commits.length - 1)).toEqual(lastBefore);
    } finally {
      fs.writeFileSync(configFile, saved, "utf8");
    }
    expect(await run()).toContain("not gone on from: it was read from the summaries under another lens, by other code or under another configuration");
  }, 120_000);

  it("mends a damaged text by summarizing again the change that first named it, though the head does not name it", async () => {
    // A record under this repository's own code, whatever the last case left.
    await run();
    const { hash, steps } = earlyText();
    expect(steps[0]).toBe(0);
    const file = path.join(history(), packHead.lens.key, TEXT_STORE_DIRECTORY, hash.slice(0, 2), hash);
    const before = written();
    fs.rmSync(file);
    const mended = await run();
    expect(mended).toContain(`1 changes are summarized again, since their summaries do not read or name texts the store lacks or holds changed: ${commits[0].slice(0, 8)}`);
    expect(mended).toContain("went on from the sequence the last run wrote");
    expect(fs.existsSync(file)).toBe(true);
    expect(written().equals(before)).toBe(true);
  }, 120_000);

  it("does not believe a record that is not the shape it must be, nor one whose own hash is not its fields', and derives every step", async () => {
    // A record under this repository's own code, whatever the last case left.
    await run();
    const before = written();
    fs.writeFileSync(recordFile(), "null");
    expect(await run()).toContain("the sequence the last run wrote was not gone on from: its record does not read");
    expect(written().equals(before)).toBe(true);
    // A text's hash changed in the record, as damage leaves it: it names a text no summary writes.
    const { hash } = earlyText();
    const body = JSON.parse(fs.readFileSync(recordFile(), "utf8")) as { texts: string[] };
    body.texts[body.texts.indexOf(hash)] = createHash("sha256").update("a text no summary writes").digest("hex");
    fs.writeFileSync(recordFile(), JSON.stringify(body));
    expect(await run()).toContain("the sequence the last run wrote was not gone on from: its record does not read");
    expect(written().equals(before)).toBe(true);
  }, 120_000);

  it("falls back once to deriving every step where a run that goes on meets damage summarizing again does not mend", async () => {
    // A record under this repository's own code, whatever the last case left.
    await run();
    const before = written();
    // The same damage with the record's own hash made to match, as a fault of the writer would leave it.
    const { hash } = earlyText();
    const body = JSON.parse(fs.readFileSync(recordFile(), "utf8")) as { format: string; key: string; indexSha256: string; packBytes: number; texts: string[]; firstNamed: number[]; unwritten: string[][]; unmapped: string[][]; check: string };
    body.texts[body.texts.indexOf(hash)] = createHash("sha256").update("a text no summary writes").digest("hex");
    body.check = createHash("sha256").update(JSON.stringify([body.format, body.key, body.indexSha256, body.packBytes, body.texts, body.firstNamed, body.unwritten, body.unmapped])).digest("hex");
    fs.writeFileSync(recordFile(), JSON.stringify(body));
    const fell = await run();
    // Said by what the damage was: the summary made again reads, and the record names a text it does not write.
    expect(fell).toContain(`changes summarized again did not mend what a run going on met: the record of the sequence the last run wrote still names texts that the summaries of ${commits[0].slice(0, 8)} do not write; every step is derived again`);
    expect(fell).not.toContain("still do not read");
    expect(fell).toContain("the sequence the last run wrote was not gone on from: a run that went on from it met damage that summarizing again did not mend");
    expect(written().equals(before)).toBe(true);
    // The record the fallback wrote is sound: the next run goes on from it.
    expect(await run()).toContain("went on from the sequence the last run wrote");
  }, 120_000);
});

describe("the bundle's history", () => {
  it("carries the window the exporter asks for as explorer-history.fpk, re-based on its first commit, and matches live HEAD backing marks", async () => {
    const output = fs.mkdtempSync(path.join(os.tmpdir(), "history-bundle-"));
    temporary.push(output);
    const config = normalizeLiveDocumentationConfig(CONFIG);
    await generateLiveDocs({ workspaceRoot: repository, config, logger: { info: () => undefined, warn: () => undefined, error: () => undefined } });
    const quiet = { log: () => undefined, error: () => undefined };

    await buildStaticExplorer({ workspaceRoot: repository, outputDir: output, config, history: { rule: "last", count: 3 }, logger: quiet });
    const data = JSON.parse(fs.readFileSync(path.join(output, "explorer-data.json"), "utf8")) as StaticExplorerData;
    expect(data.history).toMatchObject({ file: "explorer-history.fpk", head: { window: { rule: "last", count: 3 }, commits: 3, first: { id: commits[4] }, last: { id: commits[6] } } });
    expect(fs.existsSync(path.join(output, "explorer-history.json"))).toBe(false);
    expect(fs.existsSync(path.join(output, "explorer-history-words"))).toBe(false);

    await withPack(path.join(output, "explorer-history.fpk"), async (windowReader) => {
      await withPack(historyFile, async (fullReader) => {
        expect(windowReader.head.window).toEqual({ rule: "last", count: 3 });
        expect(windowReader.commits.map((c) => c.id)).toEqual(commits.slice(-3));
        expect(sortedFiles(await windowReader.shapeAt(0))).toEqual(sortedFiles(await fullReader.shapeAt(commits.length - 3)));
        expect(sortedEdges(await windowReader.shapeAt(2))).toEqual(sortedEdges(await fullReader.shapeAt(commits.length - 1)));
        expect(windowReader.paths.length).toBeLessThan(packPaths.length);

        // Words live inside WORDS_PART frames inside explorer-history.fpk, containing only texts named by the window.
        const lastRows = (await windowReader.rowsAt(2)) as unknown as Rows;
        const appWords = await windowReader.wordsForDirectory("src/app");
        expect(appWords.get(lastRows.get("src/app/main.ts")!.symbols[0].text as number)).toContain("Runs the app.");
        const named = new Set<number>();
        for (let s = 0; s < 3; s += 1) {
          for (const file of ((await windowReader.rowsAt(s)) as unknown as Rows).values()) {
            for (const id of textsOfFile(file)) named.add(id);
          }
        }
        const carried = new Set<number>();
        for (const dir of windowReader.wordsDirectories) {
          for (const id of (await windowReader.wordsForDirectory(dir)).keys()) carried.add(id);
        }
        expect(carried).toEqual(named);

        // HEAD backing-mark parity: testCoverage and docCoverage computed from step N shape match live scan.fpk!
        const liveGraph = explorerGraphOf(data.graph);
        const liveNodesById = new Map(liveGraph.nodes.map((n) => [n.id, n]));
        const liveTestCoverage = buildTestCoverageMap(liveGraph, resolveLinkEndpoint, liveNodesById);
        const liveDocCoverage = buildDocCoverageMap(liveGraph, resolveLinkEndpoint, liveNodesById, data.relatedDocLinks);

        const headShape = await windowReader.shapeAt(2);
        const histGraph = snapshotGraphOf(headShape);
        const histDocLinks = relatedDocLinksOf(headShape);
        const histNodesById = new Map(histGraph.nodes.map((n) => [n.id, n]));
        const histTestCoverage = buildTestCoverageMap(histGraph, resolveLinkEndpoint, histNodesById);
        const histDocCoverage = buildDocCoverageMap(histGraph, resolveLinkEndpoint, histNodesById, histDocLinks);

        expect([...histTestCoverage.keys()].sort()).toEqual([...liveTestCoverage.keys()].sort());
        expect([...histDocCoverage.keys()].sort()).toEqual([...liveDocCoverage.keys()].sort());
      });
    });

    await buildStaticExplorer({ workspaceRoot: repository, outputDir: output, config, history: { rule: "none" }, logger: quiet });
    expect(fs.existsSync(path.join(output, "explorer-history.fpk"))).toBe(false);
    expect(fs.existsSync(path.join(output, "explorer-history.json"))).toBe(false);
    expect(fs.existsSync(path.join(output, "explorer-history-words"))).toBe(false);
    expect((JSON.parse(fs.readFileSync(path.join(output, "explorer-data.json"), "utf8")) as StaticExplorerData).history).toBeUndefined();
  });
});

describe("inspect's history questions", () => {
  it("answers whether a file exists at a commit, with its wires, and its rows and links as that day's docs listed them", () => {
    const before = runInspect(repository, ["--at", commits[1].slice(0, 10), "--from", "src/app/view.ts", "--json"]);
    expect(before.exitCode, before.stderr).toBe(0);
    const at = JSON.parse(before.stdout) as {
      kind: string;
      answeredFrom: string;
      commit: { id: string };
      file: { exists: boolean; outbound: Array<{ codePath: string }>; inbound: Array<{ codePath: string }> };
      rows: { symbols: Array<{ name: string; references: Array<{ role: string; to?: string }> }> };
      links: { outbound: RowLink[]; inbound: RowLink[] };
    };
    expect(at).toMatchObject({ kind: "at", answeredFrom: "rows", commit: { id: commits[1] }, file: { exists: true } });
    expect(at.file.outbound.map((neighbour) => neighbour.codePath)).toEqual(["src/engine/model.ts"]);
    expect(at.file.inbound.map((neighbour) => neighbour.codePath)).toEqual(["src/app/main.ts"]);
    expect(at.rows.symbols.map((symbol) => symbol.name)).toEqual(["render", "renderAll"]);
    expect(at.rows.symbols[0].references).toEqual([{ role: "parameter", parameter: "model", type: "Model", to: "src/engine/model.ts", toSymbol: expect.any(String) }]);
    expect(at.links.inbound).toEqual([expect.objectContaining({ from: "src/app/main.ts", to: "src/app/view.ts", kind: "import" })]);

    const after = runInspect(repository, ["--at", commits[2], "--from", "src/app/view.ts"]);
    expect(after.exitCode, after.stderr).toBe(0);
    expect(after.stdout.split("\n")[0]).toContain("from the rows that day's docs listed");
    expect(after.stdout).toContain("src/app/view.ts does not exist at");

    const main = runInspect(repository, ["--at", commits[0], "--from", "src/app/main.ts"]);
    expect(main.exitCode, main.stderr).toBe(0);
    expect(main.stdout).toContain("Linked documents: 1 document\n  docs/design.md");
    expect(main.stdout).toContain("Symbols: 1 symbol, in the doc's order\n  main  function");
    expect(main.stdout).toContain("Dependencies: 5 lines");
  });

  it("lists the links at a commit between two files, and between two symbols named path#Symbol", () => {
    const files = runInspect(repository, ["--at", commits[1], "--from", "src/app/view.ts", "--to", "src/engine/model.ts", "--json"]);
    expect(files.exitCode, files.stderr).toBe(0);
    const between = JSON.parse(files.stdout) as { kind: string; answeredFrom: string; links: RowLink[] };
    expect(between).toMatchObject({ kind: "at-links", answeredFrom: "rows" });
    expect(between.links.map((link) => [link.from, link.fromSymbol, link.to, link.kind])).toEqual([
      ["src/app/view.ts", undefined, "src/engine/model.ts", "import"],
      ["src/app/view.ts", "symbol-render", "src/engine/model.ts", "parameter"],
      ["src/app/view.ts", "symbol-renderall", "src/engine/model.ts", "parameter"]
    ]);
    const symbols = runInspect(repository, ["--at", commits[1], "--from", "src/app/view.ts#renderAll", "--to", "src/engine/model.ts#Model"]);
    expect(symbols.exitCode, symbols.stderr).toBe(0);
    // A symbol at a commit is printed by its address, the spelling a person typed, never by the doc's heading anchor.
    expect(symbols.stdout).toContain("Links between src/app/view.ts#renderAll and src/engine/model.ts#Model: 1 link\n  src/app/view.ts#renderAll -> src/engine/model.ts#Model  parameter");
    expect(symbols.stdout).not.toContain("#symbol-");
    const missing = runInspect(repository, ["--at", commits[1], "--from", "src/app/view.ts#nothing", "--to", "src/engine/model.ts"]);
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr).toContain("lists no one symbol nothing");
  });

  it("walks from the entries of a commit with the pathfinder", () => {
    const result = runInspect(repository, ["--at", commits[0], "--reachable", "--json"]);
    expect(result.exitCode, result.stderr).toBe(0);
    const walk = JSON.parse(result.stdout) as { kind: string; starts: Array<{ codePath: string }>; reached: Array<{ codePath: string; hops: number }>; testsOnly: string[] };
    expect(walk.kind).toBe("at-reachable");
    expect(walk.starts.map((start) => start.codePath)).toEqual(expect.arrayContaining(["src/app/main.ts", "tests/main.test.ts"]));
    expect(walk.reached).toEqual(expect.arrayContaining([{ codePath: "src/core/model.ts", hops: 1 }, { codePath: "lib/legacy.ts", hops: 1 }]));
    const text = runInspect(repository, ["--at", commits[0], "--reachable"]);
    expect(text.stdout.split("\n")[0]).toContain("from the shape alone");
  });

  it("lists what changed between two commits, through every rename between", () => {
    const result = runInspect(repository, ["--between", commits[0], commits[commits.length - 1], "--json"]);
    expect(result.exitCode, result.stderr).toBe(0);
    const between = JSON.parse(result.stdout) as Record<string, unknown>;
    expect(between).toMatchObject({
      kind: "between",
      answeredFrom: "shape",
      born: ["docs/later.md", "lib/huge.ts"],
      dead: ["docs/old-notes.md", "lib/big.ts", "lib/legacy.ts"],
      renamed: [
        { from: "src/app/view.ts", to: "src/app/screen.ts" },
        { from: "src/core/model.ts", to: "src/engine/model.ts" },
        { from: "src/core/util.ts", to: "src/engine/util.ts" }
      ],
      resized: [{ codePath: "src/engine/util.ts", before: 2, after: 3 }],
      rekinded: [],
      entries: [],
      edited: ["src/app/main.ts"],
      edgesAdded: [{ from: "src/app/main.ts", to: "lib/huge.ts" }],
      edgesRemoved: [
        { from: "src/app/main.ts", to: "lib/big.ts" },
        { from: "src/app/main.ts", to: "lib/legacy.ts" }
      ],
      edgesChanged: [],
      affectedNeighbours: []
    });
    expect(between).toMatchObject({
      docLinksAdded: [{ from: "src/app/main.ts", doc: "docs/later.md" }],
      docLinksRemoved: [
        { from: "lib/legacy.ts", doc: "docs/old-notes.md" },
        { from: "src/app/main.ts", doc: "docs/design.md" }
      ]
    });
    const text = runInspect(repository, ["--between", commits[0].slice(0, 8), commits[1].slice(0, 8)]);
    expect(text.exitCode, text.stderr).toBe(0);
    expect(text.stdout.split("\n")[0]).toContain("from the shape alone");
    expect(text.stdout).toContain("src/core/model.ts -> src/engine/model.ts");
    // The words a person reads are Created and Deleted (the owner, 2026-10-26); the format's fields stay born and dead.
    const words = runInspect(repository, ["--between", commits[2], commits[4]]);
    expect(words.exitCode, words.stderr).toBe(0);
    expect(words.stdout).toContain("Created: 2 files\n  docs/later.md\n  lib/huge.ts");
    expect(words.stdout).toContain("Deleted: 3 files\n  docs/old-notes.md\n  lib/big.ts\n  lib/legacy.ts");
    expect(words.stdout).not.toMatch(/\b(Born|Dead)\b/u);
  });

  it("prints a file's symbol descriptions at a commit, and reports no authored block when none was recorded", () => {
    const main = runInspect(repository, ["--at", commits[0], "--from", "src/app/main.ts", "--words"]);
    expect(main.exitCode, main.stderr).toBe(0);
    expect(main.stdout).toContain("Descriptions: 1 symbol\n  main\n    Summary:\n      Runs the app.");
    const big = runInspect(repository, ["--at", commits[0], "--from", "lib/big.ts", "--words"]);
    expect(big.exitCode, big.stderr).toBe(0);
    expect(big.stdout).toContain("Descriptions: 1 symbol\n  big\n    Summary:\n      Counts to a big number, one step at a time.");
    const model = runInspect(repository, ["--at", commits[0], "--from", "src/core/model.ts", "--words", "--json"]);
    expect(JSON.parse(model.stdout)).toMatchObject({ kind: "at-words", answeredFrom: "words", authored: { state: "none" }, descriptions: [{ name: "Model" }, { name: "makeModel", sections: [{ title: "Summary", body: ["Makes a model."] }] }] });
    const today = runInspect(repository, ["--from", "src/app/main.ts", "--words"]);
    expect(today.exitCode).toBe(1);
    expect(today.stderr).toContain("takes --at");
  });

  it("refuses a commit the sequence does not hold, and says so", () => {
    const result = runInspect(repository, ["--at", "0000000", "--from", "src/app/main.ts"]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("no step of the history is at 0000000");
  });

  it("refuses plainly where no history has been computed, naming the command", () => {
    const bare = fs.mkdtempSync(path.join(os.tmpdir(), "history-none-"));
    temporary.push(bare);
    fs.writeFileSync(path.join(bare, ".live-documentation.config.json"), JSON.stringify(CONFIG), "utf8");
    const result = runInspect(bare, ["--at", "abc1234", "--from", "src/app/main.ts"]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("npm run live-documentation:history");
  });
});

/**
 * The commit's shape, regenerated here as a first run over its source sees
 * it: its tree checked out with the mirror it committed removed, the
 * generator run over it, and the derived graph summarized by this test's own
 * reading.
 */
async function regeneratedShape(root: string, commit: string): Promise<{ shape: Shape; symbols: Map<string, string[][]>; links: string[] }> {
  const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "history-oracle-"));
  const tree = path.join(scratch, "tree");
  git(root, ["worktree", "add", "--detach", "--quiet", tree, commit]);
  try {
    const config = normalizeLiveDocumentationConfig(CONFIG);
    await generateLiveDocs({ workspaceRoot: tree, config, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
    const graph = await readLiveDocGraph({ workspaceRoot: tree, config });
    // The oracle reads files, wires, symbols and links from a fresh generation; the doc links are held to the script in their own test.
    const shape: Shape = { files: new Map(), edges: new Map(), docLinks: new Set() };
    const symbols = new Map<string, string[][]>();
    const links = new Map<string, number>();
    for (const file of Object.values(graph.files)) {
      shape.files.set(file.codePath, {
        archetype: file.archetype ?? "",
        symbols: file.symbols.length,
        entry: file.entries.length > 0,
        ...(file.fileBytes !== undefined ? { fileBytes: file.fileBytes } : {})
      });
      symbols.set(file.codePath, file.symbols.map((symbol) => [symbol.name, symbol.slug ?? "", symbol.kind]));
      for (const edge of file.edges) {
        if (edge.to && edge.to !== file.codePath) {
          const key = edgeKey(file.codePath, edge.to);
          shape.edges.set(key, (shape.edges.get(key) ?? 0) + 1);
          const link = linkWords({ from: file.codePath, fromSymbol: edge.from, to: edge.to, toSymbol: edge.toSymbol, kind: edge.kind, count: 0 });
          links.set(link, (links.get(link) ?? 0) + 1);
        }
      }
    }
    return { shape, symbols, links: [...links].map(([link, count]) => `${link} x${count}`).sort() };
  } finally {
    git(root, ["worktree", "remove", "--force", tree]);
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

/** Git's own word on two commits, read from the plain `--name-status` output by this test. */
function nameStatus(root: string, from: string, to: string, threshold = "-M50%"): { renamed: Array<[string, string]>; modified: string[]; added: string[]; deleted: string[] } {
  const result = { renamed: [] as Array<[string, string]>, modified: [] as string[], added: [] as string[], deleted: [] as string[] };
  for (const line of git(root, ["diff", "--name-status", threshold, from, to]).split("\n").filter(Boolean)) {
    const [status, first, second] = line.split("\t");
    if (status.startsWith("R")) result.renamed.push([first, second]);
    else if (status === "M") result.modified.push(first);
    else if (status === "A") result.added.push(first);
    else if (status === "D") result.deleted.push(first);
  }
  result.renamed.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return result;
}

/** A link in words: its ends and its kind, and with a count when it has one. */
function linkWords(link: RowLink): string {
  const words = `${link.from}#${link.fromSymbol ?? ""} -${link.kind}-> ${link.to}#${link.toSymbol ?? ""}`;
  return link.count > 0 ? `${words} x${link.count}` : words;
}

function sortedFiles(shape: Shape): Array<[string, string, number, boolean, number | undefined]> {
  return [...shape.files]
    .map(([file, value]): [string, string, number, boolean, number | undefined] => [file, value.archetype, value.symbols, value.entry, value.fileBytes])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

function sortedEdges(shape: Shape): Array<[string, number]> {
  return [...shape.edges].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

function runCli(script: string, args: string[]): CliResult {
  const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", tsconfigPath, script, ...args], { encoding: "utf8", env: process.env });
  if (result.error) {
    throw result.error;
  }
  return { exitCode: result.status ?? 0, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function runInspect(workspace: string, args: string[]): CliResult {
  return runCli(inspectScript, ["--workspace", workspace, ...args]);
}
