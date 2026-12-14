#!/usr/bin/env node
/**
 * The standing run over real repositories: `npm run proof:real-repositories`.
 *
 * Reads the pinned list (`corpora.json`), fetches each corpus at its commit into a cache outside this checkout, scans
 * each one cold with this checkout's command line as a stranger would, one at a time, and writes one table as
 * Markdown and as JSON. A corpus that cannot be fetched, or whose scan crashes, is a row of the table; the command
 * exits 0 whenever it wrote the table, and 1 only when the run itself could not be made (a refused option, a list
 * that breaks its rules, a table that cannot be written). With `--strict` it is a gate as well as a report: it exits 2
 * when it wrote the table and any corpus failed to finish cleanly, wrote into its folder, broke a hand-checked oracle,
 * drew a known-false line, or left an expectation out of date (`strictFindings`), which root runs before each landing
 * of reader code (2026-12-04). It asks nothing mid-run.
 *
 * @module
 */
import * as fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";

import { optionValue, runCommand, typedPath, UsageError } from "../live-documentation/cli";
import { SAMPLE_MILLISECONDS } from "./child";
import { readCorpusList, type Corpus, type CorpusList } from "./corpora";
import pinned from "./corpora.json";
import { strictFindings, type LineOracle, type ProcedureOracle } from "./expectations";
import appleseedLines from "./expectations/appleseed.lines.json";
import appleseedProcedures from "./expectations/appleseed.procedures.json";
import bitwardenSqlLines from "./expectations/bitwarden-sql.lines.json";
import bitwardenWholeLines from "./expectations/bitwarden-whole.lines.json";
import blogengineLines from "./expectations/blogengine.lines.json";
import bugnetLines from "./expectations/bugnet.lines.json";
import bugnetProcedures from "./expectations/bugnet.procedures.json";
import dbatoolsLines from "./expectations/dbatools.lines.json";
import dnnPlatformLines from "./expectations/dnn-platform.lines.json";
import eshopModernizingLines from "./expectations/eshop-modernizing.lines.json";
import lazywinadminPowershellLines from "./expectations/lazywinadmin-powershell.lines.json";
import mojoportalLines from "./expectations/mojoportal.lines.json";
import newsArticlesLines from "./expectations/news-articles.lines.json";
import subtextProcedures from "./expectations/subtext.procedures.json";
import tsqltLines from "./expectations/tsqlt.lines.json";
import wcfSamplesLines from "./expectations/wcf-samples.lines.json";
import websitepanelBranchesLines from "./expectations/websitepanel-branches.lines.json";
import websitepanelSvnLines from "./expectations/websitepanel-svn.lines.json";
import websitepanelTrunkLines from "./expectations/websitepanel-trunk.lines.json";
import { fetchCorpus, gitVersion, headOf, pathsChanged } from "./fetch";
import { scanFolder, STRANGER_COMMANDS } from "./scan";
import { cutMessage, renderTable, type CorpusResult, type RunReport } from "./table";

const COMMAND = "proof:real-repositories";
const HERE = __dirname;
const CHECKOUT = path.resolve(HERE, "..", "..");

interface ParsedArgs {
  help: boolean;
  /** The list file `--list` names; absent for the pinned list beside this command. */
  list?: string;
  cache: string;
  output: string;
  only: string[];
  /** `--strict`: exit 2 when any strict finding is reported (`strictFindings`). */
  strict: boolean;
}

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    help: false,
    cache: path.join(os.homedir(), ".cache", "live-documentation", "real-repositories"),
    output: path.join(CHECKOUT, "dist", "real-repositories"),
    only: [],
    strict: false
  };
  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    switch (current) {
      case "-h":
      case "--help":
        parsed.help = true;
        break;
      case "--list":
        parsed.list = typedPath(optionValue(argv, ++index, current));
        break;
      case "--cache":
        parsed.cache = typedPath(optionValue(argv, ++index, current));
        break;
      case "--output":
        parsed.output = typedPath(optionValue(argv, ++index, current));
        break;
      case "--strict":
        parsed.strict = true;
        break;
      case "--only":
        parsed.only.push(optionValue(argv, ++index, current));
        break;
      default:
        throw new UsageError(`${current} is not an option.`);
    }
  }
  return parsed;
}

function usage(): string {
  return [
    `Usage: npm run ${COMMAND} -- [options]`,
    "",
    "Fetches each public repository of the pinned list at its commit, scans it cold with this checkout's",
    "command line, writing nothing into it, and writes one table of what happened as Markdown and JSON.",
    "No score is given: whether each scan finished, its time and peak memory under the list's limits,",
    "what was left out, what could not be mapped and why, and counts by kind of file. A corpus with an",
    "oracle in expectations/<name>.procedures.json is held to it: each place its C# names a stored",
    "procedure, read by hand, joined or not as the oracle says.",
    "",
    "Options:",
    "  --list <file>     The pinned list (default: corpora.json beside this command).",
    "  --cache <folder>  Where the corpora are fetched and each scan's own output is kept",
    "                    (default: ~/.cache/live-documentation/real-repositories).",
    "  --output <folder> Where real-repositories.md and real-repositories.json are written",
    "                    (default: dist/real-repositories in this checkout).",
    "  --only <name>     Scan only this corpus of the list (can repeat).",
    "  --strict          Exit 2 when any corpus fails to finish cleanly, mutates its folder, breaks an oracle,",
    "                    draws a known-false line, or leaves an expectation out of date; without it the run is",
    "                    a report and exits 0 whatever it found.",
    "  -h, --help        Print this help.",
    "",
    "Exit code 0 when the table was written, whatever the corpora did; 1 when the run could not be made;",
    "2, with --strict, when the table was written and any strict finding was reported.",
    "",
    "Examples:",
    `  npm run ${COMMAND}`,
    `  npm run ${COMMAND} -- --only dbatools --only tsqlt --output ../tables`
  ].join("\n");
}

/** The list `--list` names, else the pinned list beside this command, held to its rules. */
async function readList(file: string | undefined): Promise<CorpusList> {
  let parsed: unknown = pinned;
  if (file !== undefined) {
    let text: string;
    try {
      text = await fs.readFile(file, "utf8");
    } catch (error) {
      throw new Error(`cannot read the list at ${file}: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
    try {
      parsed = JSON.parse(text);
    } catch (error) {
      throw new Error(`the list at ${file} is not JSON: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
    }
  }
  const reading = readCorpusList(parsed);
  if (!reading.ok) {
    throw new Error(`the list at ${file ?? path.join(HERE, "corpora.json")} breaks its rules: ${reading.problems.join("; ")}`);
  }
  return reading.list;
}

async function main(): Promise<void> {
  // A pipeline that reads only the first lines (`| head`) closes the pipe. The progress lines then go unread, but the
  // run goes on and writes its table, which is what it is for; so a closed pipe neither stops it nor crashes it.
  process.stdout.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code !== "EPIPE") throw error;
  });
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(usage());
    return;
  }

  const list = await readList(args.list);
  const unknown = args.only.filter((name) => !list.corpora.some((corpus) => corpus.name === name));
  if (unknown.length > 0) {
    throw new UsageError(`${unknown.join(", ")} ${unknown.length === 1 ? "is" : "are"} not in the list; it holds ${list.corpora.map((corpus) => corpus.name).join(", ")}.`);
  }
  const chosen = args.only.length === 0 ? list.corpora : list.corpora.filter((corpus) => args.only.includes(corpus.name));
  await fs.mkdir(args.output, { recursive: true });
  await fs.mkdir(args.cache, { recursive: true });

  const startedAt = new Date().toISOString();
  const git = await gitVersion(args.cache);
  const ourCommit = await headOf(CHECKOUT, args.cache);
  const ourChanges = await pathsChanged(CHECKOUT, args.cache, false);
  const memoryMeasured = process.platform === "linux";
  console.log(`[real-repositories] ${chosen.length} ${chosen.length === 1 ? "corpus" : "corpora"} from ${args.list ?? "the pinned list"}; cache ${args.cache}.`);
  if (!memoryMeasured) {
    console.log(`[real-repositories] On ${process.platform}, memory is not measured and the memory cap is not held.`);
  }

  const corpora: CorpusResult[] = [];
  for (const corpus of chosen) {
    corpora.push(await runCorpus(corpus, list, args.cache, git !== undefined));
    console.log(`[real-repositories] ${summaryLine(corpora[corpora.length - 1])}`);
  }

  const report: RunReport = {
    format: 1,
    startedAt,
    finishedAt: new Date().toISOString(),
    ours: {
      ...(ourCommit !== undefined ? { commit: ourCommit } : {}),
      // Untracked and changed files of this checkout: a table made by uncommitted code says so.
      ...(ourChanges !== undefined ? { changedFiles: ourChanges.length } : {})
    },
    machine: {
      platform: process.platform,
      arch: process.arch,
      cpus: os.cpus().length,
      memoryBytes: os.totalmem(),
      node: process.version,
      ...(git !== undefined ? { git } : {}),
      memoryMeasured
    },
    limits: list.limits,
    commands: STRANGER_COMMANDS,
    corpora
  };
  const markdownPath = path.join(args.output, "real-repositories.md");
  const jsonPath = path.join(args.output, "real-repositories.json");
  await fs.writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
  await fs.writeFile(markdownPath, renderTable(report));
  console.log(`[real-repositories] Wrote ${markdownPath} and ${jsonPath}. Memory was read every ${SAMPLE_MILLISECONDS} ms.`);
  // A gate when asked: the table is written either way, and what broke is said on the way out.
  const findings = args.strict ? strictFindings(corpora) : [];
  for (const finding of findings) console.log(`[real-repositories] strict: ${finding}`);
  if (findings.length > 0) process.exitCode = 2;
}

/** Fetches and scans one corpus; whatever befalls it becomes its row. */
async function runCorpus(corpus: Corpus, list: CorpusList, cache: string, haveGit: boolean): Promise<CorpusResult> {
  const row = {
    name: corpus.name,
    url: corpus.url,
    commit: corpus.commit,
    licence: corpus.licence,
    standsFor: corpus.standsFor,
    ...(corpus.path !== undefined ? { path: corpus.path } : {})
  };
  const empty = { couldNotMap: [], couldNotRead: [], unsupportedKinds: [], notices: [], warnings: [], kinds: [] };
  const fetched = haveGit
    ? await fetchCorpus(corpus, cache)
    : { ok: false as const, reason: "git could not be run, so nothing could be fetched" };
  if (!fetched.ok) {
    return { ...row, ...empty, fetch: { failed: cutMessage(fetched.reason) }, ending: "not-run" };
  }
  const fetch = { fromCache: fetched.fromCache, seconds: fetched.seconds };
  const workspace = corpus.path === undefined ? fetched.folder : path.join(fetched.folder, ...corpus.path.split("/"));
  console.log(`[real-repositories] ${corpus.name}: ${corpus.commit.slice(0, 12)} of ${corpus.url} ${fetched.fromCache ? "was in the cache unchanged" : `fetched in ${fetched.seconds.toFixed(1)} s`}; scanning ${workspace}`);
  try {
    const procedures = procedureOracle(corpus.name);
    const lines = Object.hasOwn(LINE_ORACLES, corpus.name) ? LINE_ORACLES[corpus.name] : undefined;
    const facts = await scanFolder(workspace, { checkout: CHECKOUT, runFolder: path.join(cache, "runs", corpus.name), limits: list.limits, ...(procedures ? { procedures } : {}), ...(lines ? { lines } : {}) });
    const changed = await pathsChanged(fetched.folder, cache);
    return {
      ...row,
      fetch,
      ...facts,
      ...(changed !== undefined ? { leftInCorpus: { count: changed.length, first: changed.slice(0, 5) } } : {})
    };
  } catch (error) {
    // A fault of this command's own, not of the tool's or the corpus's: said as such, and the run goes on.
    return { ...row, ...empty, fetch, ending: "failed", error: cutMessage(`the standing run's own step failed: ${error instanceof Error ? error.message : String(error)}`) };
  }
}

/** Each corpus's oracle of the places its C# names a stored procedure, by the corpus's name, where it has one. */
const PROCEDURE_ORACLES: Readonly<Record<string, ProcedureOracle>> = {
  appleseed: appleseedProcedures as unknown as ProcedureOracle,
  bugnet:    bugnetProcedures as unknown as ProcedureOracle,
  subtext:   subtextProcedures as unknown as ProcedureOracle
};

/** Each corpus's lines read by hand in the source, `expectations/<name>.lines.json`, by the corpus's name, where it has them. */
const LINE_ORACLES: Readonly<Record<string, LineOracle>> = {
  appleseed:                 appleseedLines as LineOracle,
  "bitwarden-sql":           bitwardenSqlLines as LineOracle,
  "bitwarden-whole":         bitwardenWholeLines as LineOracle,
  blogengine:                blogengineLines as LineOracle,
  bugnet:                    bugnetLines as LineOracle,
  dbatools:                  dbatoolsLines as LineOracle,
  "dnn-platform":            dnnPlatformLines as LineOracle,
  "eshop-modernizing":       eshopModernizingLines as LineOracle,
  "lazywinadmin-powershell": lazywinadminPowershellLines as LineOracle,
  mojoportal:                mojoportalLines as LineOracle,
  "news-articles":           newsArticlesLines as LineOracle,
  tsqlt:                     tsqltLines as LineOracle,
  "wcf-samples":             wcfSamplesLines as LineOracle,
  "websitepanel-branches":   websitepanelBranchesLines as LineOracle,
  "websitepanel-svn":        websitepanelSvnLines as LineOracle,
  "websitepanel-trunk":      websitepanelTrunkLines as LineOracle
};

/** The corpus's oracle of procedure places, `expectations/<name>.procedures.json`, when it has one. */
function procedureOracle(name: string): ProcedureOracle | undefined {
  return Object.hasOwn(PROCEDURE_ORACLES, name) ? PROCEDURE_ORACLES[name] : undefined;
}

function summaryLine(corpus: CorpusResult): string {
  const parts = [`${corpus.name}: ${corpus.ending}`];
  if (corpus.wallSeconds !== undefined) parts.push(`${corpus.wallSeconds.toFixed(1)} s`);
  if (corpus.peakResidentBytes !== undefined) parts.push(`peak ${Math.round(corpus.peakResidentBytes / 1048576)} MiB`);
  if (corpus.mapped !== undefined) parts.push(`${corpus.mapped} mapped`);
  const notMapped = corpus.couldNotMap.length + corpus.couldNotRead.length;
  if (notMapped > 0) parts.push(`${notMapped} not mapped`);
  if ("failed" in corpus.fetch) parts.push(`the fetch failed: ${corpus.fetch.failed.text}`);
  if (corpus.error !== undefined) parts.push(corpus.error.text);
  if (corpus.procedures !== undefined) parts.push(`procedures: ${corpus.procedures.joined} joined, ${corpus.procedures.knownMisses} known misses, ${corpus.procedures.broken.length} broken`);
  return parts.join(", ");
}

runCommand(COMMAND, main);
