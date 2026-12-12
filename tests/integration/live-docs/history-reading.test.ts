/**
 * The history command over a repository that holds what this repository's own history never did (the independent
 * review of 2026-11-19): a folder the configuration excludes that included code imports, re-exports and takes an asset
 * from; documents the bundle excludes; and symbolic links to a document, to code and to a linked document. Its scan
 * (`<root>/scan.fpk`) is generated in the checkout, so that the check at the head holds the history's last step to it,
 * and its summaries and sequence are held to what each must say: every linked document in a summary, the bundle's
 * exclusions applied in the sequence, and an edit of them changing the sequence without a new summary.
 */
import { execFileSync, spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as zlib from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { comparePaths, readScan, writeScan } from "@live-documentation/stored-form";

import { normalizeLiveDocumentationConfig, storedFormPath, type LiveDocumentationConfig } from "../../../packages/engine/src/config/liveDocumentationConfig";
import { HISTORY_FILE } from "../../../packages/engine/src/live-docs/history/format";
import { withNodeHistoryPack } from "../../../packages/engine/src/live-docs/history/nodeSource";
import type { CommitSummary } from "../../../packages/engine/src/live-docs/history/summary";
import { generateLiveDocs } from "../../../packages/generator/src/generator";
import { workspaceScanGraph } from "../../../packages/generator/src/history/headCheck";
import { FIXTURE_GIT_ENV } from "./scripted-repository";

const repoRoot = path.resolve(__dirname, "..", "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
const tsconfigPath = path.join(repoRoot, "tsconfig.base.json");
const historyScript = path.join(repoRoot, "scripts", "live-documentation", "history.ts");

/** A temporary folder of this file's own, for its repository and every command it runs (see `history.test.ts`). */
const privateTemporary = fs.mkdtempSync(path.join(os.tmpdir(), "lr-"));
const childTempEnv: NodeJS.ProcessEnv = { ...process.env, TMPDIR: privateTemporary, TMP: privateTemporary, TEMP: privateTemporary };

const CONFIG = {
  root: ".mdmd",
  exclude: ["generated/**", "assets/**", "archive/**"],
  bundleExclude: ["archive/*.record.md", "notes/plan.md"]
};

let repository: string;
let commit: string;

function git(args: string[]): string {
  return execFileSync("git", args, { cwd: repository, env: FIXTURE_GIT_ENV, encoding: "utf8" }).trim();
}

function write(file: string, text: string): void {
  fs.mkdirSync(path.dirname(path.join(repository, file)), { recursive: true });
  fs.writeFileSync(path.join(repository, file), text, "utf8");
}

function link(file: string, target: string): void {
  fs.mkdirSync(path.dirname(path.join(repository, file)), { recursive: true });
  fs.symlinkSync(target, path.join(repository, file));
}

function history(args: string[]): { exitCode: number; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", tsconfigPath, historyScript, "--workspace", repository, "--jobs", "2", ...args], { encoding: "utf8", env: childTempEnv });
  return { exitCode: result.status ?? 1, stdout: result.stdout, stderr: result.stderr };
}

async function lensKey(): Promise<string> {
  return withNodeHistoryPack(path.join(repository, ".mdmd", "history", HISTORY_FILE), async (reader) => reader.head.lens.key);
}

async function summary(): Promise<CommitSummary> {
  const lens = await lensKey();
  return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(repository, ".mdmd", "history", lens, `${commit}.json.gz`))).toString("utf8")) as CommitSummary;
}

/** The document links of the pack's last step, `file -> document`. */
async function lastLinks(): Promise<string[]> {
  return withNodeHistoryPack(path.join(repository, ".mdmd", "history", HISTORY_FILE), async (reader) => {
    const shape = await reader.shapeAt(reader.stepCount);
    return [...shape.docLinks].map((key) => key.replace("\u0000", " -> ")).sort();
  });
}

/** Generates `<root>/scan.fpk` in a workspace for `--check-head` tests. */
async function generateScan(workspaceRoot: string, config: LiveDocumentationConfig): Promise<void> {
  await generateLiveDocs({
    workspaceRoot,
    config,
    cache: false,
    logger: { info: () => undefined, warn: () => undefined, error: () => undefined }
  });
}

beforeAll(async () => {
  repository = path.join(privateTemporary, "repository");
  fs.mkdirSync(repository);
  git(["init", "--quiet", "-b", "main"]);
  write(".live-documentation.config.json", `${JSON.stringify(CONFIG, null, 2)}\n`);
  write("src/index.ts", 'export * from "../generated/api";\nimport { thing } from "../generated/types";\nimport logo from "../assets/logo.png";\n\n/** The thing and the logo. */\nexport const both = [thing, logo];\n');
  // The top-level description of `src/a.ts` links a linked document, a document the bundle excludes and one it keeps.
  write(
    "src/a.ts",
    `/**\n * A — see [the alias](../docs/alias.md), [the guide](../docs/guide.md), [the layer-1 guide](../.mdmd/layer-1/guide.md), [the day](../archive/day.record.md) and [what is kept](../archive/kept.md).\n */\n\n/** A. */\nexport const a = 1;\n`
  );
  write("src/b.ts", "/** B. */\nexport const b = 2;\n");
  write("generated/api.ts", "/** The API. */\nexport interface Api {\n  name: string;\n}\n\n/** The API's value. */\nexport const api = 1;\n");
  write("generated/types.ts", "/** A thing. */\nexport const thing = 2;\n");
  write("assets/logo.png", "not a picture\n");
  write("AGENTS.md", "# Agents\n\nSee [a](src/a.ts).\n");
  link("CLAUDE.md", "AGENTS.md");
  link("lib/b.ts", "../src/b.ts");
  write("docs/guide.md", "# Guide\n");
  link("docs/alias.md", "guide.md");
  write("archive/day.record.md", "# A day\n");
  write("archive/kept.md", "# Kept\n");
  // A link beneath the docs root to a document outside it (the review's second pass): copied, it cites and is linked.
  write("notes/x/guide.md", "# A guide kept in notes\n\nSee [a](../../src/a.ts).\n");
  link(".mdmd/layer-1/guide.md", "../../notes/x/guide.md");
  // A document the bundle excludes that cites a file: the cache keeps the citation, the sequence leaves it out.
  write("notes/plan.md", "# Plan\n\nSee [a](../src/a.ts).\n");
  git(["add", "--all"]);
  git(["commit", "--quiet", "-m", "A repository with an excluded folder, documents the bundle excludes and links"]);
  commit = git(["rev-parse", "HEAD"]);
  const config = normalizeLiveDocumentationConfig(CONFIG);
  await generateScan(repository, config);
}, 300_000);

afterAll(() => {
  fs.rmSync(privateTemporary, { recursive: true, force: true });
});

describe("the history over excluded code, documents the bundle excludes and symbolic links", () => {
  it("holds its last step to the scan standing at the head", () => {
    const run = history(["--check-head", "--keep-index"]);
    expect(run.exitCode, run.stderr).toBe(0);
    expect(run.stderr).toMatch(/the last step's \d+ files/u);
    // No link here leads anywhere but to a file of the tree, so none is named.
    expect(run.stderr).not.toContain("were not written into their trees");
  }, 300_000);

  it("never reads excluded code an included file imports and re-exports, as a checkout does not", async () => {
    const index = (await summary()).files.find((file) => file.path === "src/index.ts")!;
    // Until 2026-11-22 a checkout's generator read the excluded files on disk to resolve them, and this case held the
    // history to that (the review of 2026-11-19, its first finding). Since then what a scan leaves out is never read, by
    // a checkout or by the history (the root's ruling, measured first to move no fact of real code across 5,969 kept
    // script files): each import of one is labelled as the included file wrote it, and a re-export of all it offers
    // names nothing, its names unknown. The case is the same, the history still equal to a checkout. Since 2026-12-03 a
    // left-out path is not named either, only counted (the owner's ruling; `leftOutPaths.ts`): a line of its own for each.
    expect(index.dependencies.map((line) => line.label)).toEqual(["a file left out", "a file left out", "a file left out"]);
    expect(index.reExports ?? []).toEqual([]);
  });

  it("documents a link to code, and counts a link to a document as the document it leads to", async () => {
    const kept = await summary();
    expect(kept.files.map((file) => file.path)).toContain("lib/b.ts");
    const citingDocs = kept.files
      .filter((file) => file.archetype === "document" && file.dependencies.some((dep) => dep.to === "src/a.ts"))
      .map((file) => file.path)
      .sort();
    expect(citingDocs).toEqual([".mdmd/layer-1/guide.md", "AGENTS.md", "CLAUDE.md", "notes/plan.md", "notes/x/guide.md"]);
    expect(kept.docLinks).toEqual(expect.arrayContaining([["src/a.ts", "docs/alias.md"], ["src/a.ts", "docs/guide.md"]]));
  });

  it("keeps every linked document in the summary, the bundle's exclusions applied only where the sequence reads it", async () => {
    expect((await summary()).docLinks).toEqual(expect.arrayContaining([["src/a.ts", "archive/day.record.md"], ["src/a.ts", "archive/kept.md"]]));
    expect(await lastLinks()).toEqual(["src/a.ts -> .mdmd/layer-1/guide.md", "src/a.ts -> archive/kept.md", "src/a.ts -> docs/alias.md", "src/a.ts -> docs/guide.md"]);
  });

  it("keeps a document the bundle excludes in the cache, the kept index as the summary, and leaves it out of the sequence", async () => {
    // Nothing in the cache depends on the bundle's exclusions; every reader of it applies them (the review's second pass, finding 8).
    const lens = await lensKey();
    const index = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(repository, ".mdmd", "history", lens, `${commit}.index.json.gz`))).toString("utf8")) as {
      files: Record<string, { archetype?: string; outbound?: string[] }>;
    };
    expect(index.files["notes/plan.md"]?.archetype).toBe("document");
    expect(index.files["notes/plan.md"]?.outbound).toContain("src/a.ts");
    await withNodeHistoryPack(path.join(repository, ".mdmd", "history", HISTORY_FILE), async (reader) => {
      const shape = await reader.shapeAt(reader.stepCount);
      const rows = await reader.rowsAt(reader.stepCount);
      expect(rows.has("notes/plan.md")).toBe(false);
      const citingInSequence = [...rows.entries()]
        .filter(([filePath, fileRows]) => shape.files.get(filePath)?.archetype === "document" && fileRows.dependencies.some((dep) => dep.to === "src/a.ts"))
        .map(([filePath]) => filePath)
        .sort();
      expect(citingInSequence).toEqual([".mdmd/layer-1/guide.md", "AGENTS.md", "CLAUDE.md", "notes/x/guide.md"]);
    });
  });

  it("follows an edit of the bundle's exclusions at the next run, from the summaries it already holds", async () => {
    const configFile = path.join(repository, ".live-documentation.config.json");
    fs.writeFileSync(configFile, `${JSON.stringify({ ...CONFIG, bundleExclude: ["archive/*.md"] }, null, 2)}\n`, "utf8");
    try {
      const run = history([]);
      expect(run.exitCode, run.stderr).toBe(0);
      expect(run.stderr).toContain("1 in the cache under lens");
      expect(run.stderr).toContain("0 to regenerate");
      expect(await lastLinks()).toEqual(["src/a.ts -> .mdmd/layer-1/guide.md", "src/a.ts -> docs/alias.md", "src/a.ts -> docs/guide.md"]);
    } finally {
      fs.writeFileSync(configFile, `${JSON.stringify(CONFIG, null, 2)}\n`, "utf8");
    }
  }, 300_000);
});

/**
 * A document the bundle excludes whose name holds parentheses, citing a file. The summary is made with no bundle
 * exclusion, so the generator writes a `Cited By` line for it; until the doc writer and reader were made to give every
 * name back (2026-11-19, the branch joined that evening), the reader could not read a link holding `)` back, the
 * summarizing process failed and the history with it (the independent review of 2026-11-19, finding 3). The case
 * waited on that mend as an expected failure and is an ordinary case since the joining.
 */
describe("the history over a document whose name holds parentheses", () => {
  it("finishes, the document's citation read back", () => {
    const here = path.join(privateTemporary, "parentheses");
    fs.mkdirSync(path.join(here, "src"), { recursive: true });
    fs.mkdirSync(path.join(here, "notes"), { recursive: true });
    fs.writeFileSync(path.join(here, ".live-documentation.config.json"), `${JSON.stringify({ root: ".mdmd", bundleExclude: ["notes/**"] })}\n`);
    fs.writeFileSync(path.join(here, "src", "a.ts"), "/** A. */\nexport const a = 1;\n");
    fs.writeFileSync(path.join(here, "notes", "plan (draft).md"), "# Plan\n\nSee [a](../src/a.ts).\n");
    for (const args of [["init", "--quiet", "-b", "main"], ["add", "--all"], ["commit", "--quiet", "-m", "A document with parentheses in its name"]]) {
      execFileSync("git", args, { cwd: here, env: FIXTURE_GIT_ENV });
    }
    const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", tsconfigPath, historyScript, "--workspace", here, "--jobs", "1"], { encoding: "utf8", env: childTempEnv });
    expect(result.status, result.stderr).toBe(0);
  }, 300_000);
});

/**
 * A citing document whose name holds `#` or a percent-escape (the second pass of the independent review, finding 1):
 * the first form of the summary's format 4 read the citing path from the `Cited By` line's link, decoding it and
 * dropping what follows `#`, so `docs/C#.md` was kept as `docs/C` and `docs/50%41off.md` as `docs/50Aoff.md`, and the
 * check at the head failed. Since the joining with the branch that makes the doc writer and reader give every name back,
 * the summary takes the citing path from the reader's model, the line's name, and the check holds.
 */
describe("the history over a citing document whose name holds # or a percent-escape", () => {
  async function checkedHistory(name: string): Promise<number | null> {
    const here = fs.mkdtempSync(path.join(privateTemporary, "citing-"));
    const config = { root: ".mdmd" };
    fs.mkdirSync(path.join(here, "src"), { recursive: true });
    fs.mkdirSync(path.join(here, "docs"), { recursive: true });
    fs.writeFileSync(path.join(here, ".live-documentation.config.json"), `${JSON.stringify(config)}\n`);
    fs.writeFileSync(path.join(here, "src", "a.ts"), "/** A. */\nexport const a = 1;\n");
    fs.writeFileSync(path.join(here, "docs", name), "# A note\n\nSee [a](../src/a.ts).\n");
    for (const args of [["init", "--quiet", "-b", "main"], ["add", "--all"], ["commit", "--quiet", "-m", "A citing document with an awkward name"]]) {
      execFileSync("git", args, { cwd: here, env: FIXTURE_GIT_ENV });
    }
    await generateScan(here, normalizeLiveDocumentationConfig(config));
    return spawnSync(process.execPath, [tsxCli, "--tsconfig", tsconfigPath, historyScript, "--workspace", here, "--jobs", "1", "--check-head"], { encoding: "utf8", env: childTempEnv }).status;
  }

  it("holds docs/C#.md as it is named, the check at the head passing", async () => {
    expect(await checkedHistory("C#.md")).toBe(0);
  }, 300_000);

  it("holds docs/50%41off.md as it is named, the check at the head passing", async () => {
    expect(await checkedHistory("50%41off.md")).toBe(0);
  }, 300_000);
});

/** A repository of its own with its configuration and initial source files written. */
function makeRepo(name: string, files: Record<string, string>): { here: string; config: ReturnType<typeof normalizeLiveDocumentationConfig>; run: (args: string[]) => string } {
  const here = fs.mkdtempSync(path.join(privateTemporary, `${name}-`));
  const config = normalizeLiveDocumentationConfig({ root: ".mdmd" });
  fs.writeFileSync(path.join(here, ".live-documentation.config.json"), `${JSON.stringify({ root: ".mdmd" })}\n`);
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(here, file)), { recursive: true });
    fs.writeFileSync(path.join(here, file), text);
  }
  const run = (args: string[]): string => execFileSync("git", args, { cwd: here, env: FIXTURE_GIT_ENV, encoding: "utf8" }).trim();
  run(["init", "--quiet", "-b", "main"]);
  return { here, config, run };
}

/**
 * The check at the head reads `<root>/scan.fpk` afresh via `workspaceScanGraph`: returning `undefined` when no scan
 * stands there, returning the canonical graph when it does, and throwing loudly when the scan file is corrupt.
 */
describe("the workspace scan read for the check at the head", () => {
  it("returns undefined when absent, reads the scan graph when present, and fails loudly when corrupt", async () => {
    const { here, config } = makeRepo("scan-read", { "src/a.ts": "/** A. */\nexport const a = 1;\n", "src/b.ts": "/** B. */\nexport const b = 2;\n" });
    expect(await workspaceScanGraph(here, config)).toBeUndefined();

    await generateScan(here, config);
    const graph = await workspaceScanGraph(here, config);
    expect(graph).toBeDefined();
    expect(Object.keys(graph!.files)).toEqual(expect.arrayContaining(["src/a.ts", "src/b.ts"]));

    fs.writeFileSync(storedFormPath(here, config), "not a valid fpk binary", "utf8");
    await expect(workspaceScanGraph(here, config)).rejects.toThrow();
  }, 120_000);
});

/**
 * A scan entry whose file the head's tree cannot hold under its own name (the independent review of 2026-11-20,
 * finding 4): here a name that is not UTF-8, which the tree writer leaves out on every disk, standing for the names
 * Windows reserves and the names a folding disk takes for one, which this disk holds. The check at the head reads
 * `<root>/scan.fpk` and must pass over what the history never read.
 */
describe("the check at the head over a scan entry whose file the head's tree left out", () => {
  it("passes, naming the file it did not compare and why", async () => {
    const { here, config, run } = makeRepo("left-out", { "src/a.ts": "/** A. */\nexport const a = 1;\n" });
    run(["add", "--all"]);
    const hashBlob = (content: string | Buffer): string =>
      execFileSync("git", ["hash-object", "-w", "--stdin"], { cwd: here, env: FIXTURE_GIT_ENV, input: content, encoding: "utf8" }).trim();
    // Stage the Latin-1 (0xe9) non-UTF-8 path directly into git's index so NTFS (UTF-16 filenames only) builds the exact same commit.
    execFileSync("git", ["update-index", "--index-info"], {
      cwd: here,
      env: FIXTURE_GIT_ENV,
      input: `100644 ${hashBlob("/** A cafe. */\nexport const cafe = 2;\n")}\t"src/caf\\351.ts"\n`
    });
    run(["commit", "--quiet", "-m", "A file whose name is not UTF-8"]);

    // Generate the workspace scan and append the U+FFFD-mapped non-UTF-8 file entry that a native scan on Linux would hold.
    await generateScan(here, config);
    const fpkPath = storedFormPath(here, config);
    const raw = fs.readFileSync(fpkPath);
    const decoded = await readScan(new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength));
    if (!decoded.ok) throw new Error(decoded.reason);
    const withNonUtf8 = {
      head: decoded.value.head,
      files: [
        ...decoded.value.files,
        { codePath: "src/caf\uFFFD.ts", archetype: "implementation", entries: [], authored: "### Purpose\nA cafe.", symbols: [], dependencies: [] }
      ].sort((a, b) => comparePaths(a.codePath, b.codePath))
    };
    const encoded = await writeScan(withNonUtf8);
    if (!encoded.ok) throw new Error(encoded.reason);
    fs.writeFileSync(fpkPath, encoded.value);

    const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", tsconfigPath, historyScript, "--workspace", here, "--jobs", "1", "--check-head"], { encoding: "utf8", env: childTempEnv });
    expect(result.status, result.stderr).toBe(0);
    expect(result.stderr).toContain("its name is not valid UTF-8");
    expect(result.stdout).toContain("not compared, since the head's tree did not hold them and so the history does not read them:");
    expect(result.stdout).toContain("src/caf�.ts (its name is not valid UTF-8, so it cannot be written under its own name)");
  }, 300_000);
});

/**
 * A file the generator could not map at a commit is named in that commit's summary (`unmapped`, since 2026-11-20), and
 * the sequence reads it as gone there. Until a review of the same day nothing read that name back: no command and no
 * file said, after the run that made the summary, that the file was not mapped or why, and the check at the head
 * reported its committed doc as a difference. It is carried now as an entry the tree did not hold is: a list beside the
 * sequence, a line on every run, and the check at the head's passing over.
 */
describe("the history over a file the generator could not map", () => {
  let here: string;
  let deep: string;
  const reason = "Maximum call stack size exceeded";
  const command = (args: string[]): { status: number | null; stdout: string; stderr: string } =>
    spawnSync(process.execPath, [tsxCli, "--tsconfig", tsconfigPath, historyScript, "--workspace", here, "--jobs", "1", ...args], { encoding: "utf8", env: childTempEnv });

  beforeAll(async () => {
    const made = makeRepo("unmapped", { "src/a.ts": "/** A. */\nexport const a = 1;\n", "src/table.ts": "/** A table. */\nexport const oldTable = [1];\n" });
    here = made.here;
    made.run(["add", "--all"]);
    made.run(["commit", "--quiet", "-m", "A table"]);
    // Generate `<root>/scan.fpk` while `src/table.ts` still maps cleanly, so the scan retains an entry for it.
    await generateScan(here, made.config);
    // The table nested beyond what any process reads; the workspace scan still holds the earlier entry for it.
    fs.writeFileSync(path.join(here, "src", "table.ts"), `export const newTable = ${"[".repeat(2000)}1${"]".repeat(2000)};\n`);
    made.run(["add", "--all"]);
    made.run(["commit", "--quiet", "-m", "A table nested too deep to read"]);
    deep = made.run(["rev-parse", "HEAD"]);
  }, 120_000);

  it("passes the check at the head, naming the file it did not compare and why", () => {
    const result = command(["--check-head"]);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain(`not compared, since the generator could not map them at the head and so the history does not read them: src/table.ts (${reason})`);
  }, 300_000);

  it("lists it beside the sequence with its commit and why, and says so on every run, one with nothing to summarize among them", async () => {
    const first = command([]);
    expect(first.status, first.stderr).toBe(0);
    const again = command([]);
    expect(again.status, again.stderr).toBe(0);
    expect(again.stderr).toContain("0 to regenerate");
    expect(again.stderr).toContain("went on from the sequence the last run wrote");
    for (const run of [first, again]) {
      expect(run.stderr).toContain("1 files at 1 commits could not be mapped by the generator, each for the reason the list gives; they read in the history as gone at those commits. The list is .mdmd/history/unmapped.txt");
    }
    expect(fs.readFileSync(path.join(here, ".mdmd", "history", "unmapped.txt"), "utf8")).toBe(
      `# The files the generator could not map at each commit, and so did not read: commit, path, reason.\n${deep}\t"src/table.ts"\t${reason}\n`
    );
    // What the pack shows of it today: the file gone at that commit.
    await withNodeHistoryPack(path.join(here, ".mdmd", "history", HISTORY_FILE), async (reader) => {
      expect((await reader.rowsAt(0)).has("src/table.ts")).toBe(true);
      expect((await reader.rowsAt(1)).has("src/table.ts")).toBe(false);
    });
  }, 300_000);
});

/** A configuration saved as Windows tools save one: the history reads it as every other command does. */
describe("the history over a repository whose configuration is saved as UTF-16 with a byte-order mark", () => {
  it("reads the configuration and finishes", () => {
    const here = fs.mkdtempSync(path.join(privateTemporary, "utf16-"));
    fs.mkdirSync(path.join(here, "src"), { recursive: true });
    const text = `${JSON.stringify({ root: "docs-root" }, null, 2)}\r\n`;
    fs.writeFileSync(path.join(here, ".live-documentation.config.json"), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(text, "utf16le")]));
    fs.writeFileSync(path.join(here, "src", "a.ts"), "/** A. */\nexport const a = 1;\n");
    for (const args of [["init", "--quiet", "-b", "main"], ["add", "--all"], ["commit", "--quiet", "-m", "A configuration saved as UTF-16"]]) {
      execFileSync("git", args, { cwd: here, env: FIXTURE_GIT_ENV });
    }
    const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", tsconfigPath, historyScript, "--workspace", here, "--jobs", "1"], { encoding: "utf8", env: childTempEnv });
    expect(result.status, result.stderr).toBe(0);
    // The configuration's own docs root, not the default: the file was read.
    expect(fs.existsSync(path.join(here, "docs-root", "history", HISTORY_FILE))).toBe(true);
  }, 300_000);
});
