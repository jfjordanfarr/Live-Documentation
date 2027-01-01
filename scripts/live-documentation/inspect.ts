#!/usr/bin/env node
/**
 * Live Documentation inspect CLI.
 * 
 * Provides pathfinding capabilities across the Live Doc dependency graph.
 * Supports both file-level and symbol-level searches, each saying what the
 * scan did not read when it finds no path, and the walk from the
 * entry points and the disconnected groups of the files that the Knowledge
 * Sources panel shows; and, from the history
 * the history command computed, a file's wires and the walk from the entries
 * at a past commit (`--at`) and what changed between two commits
 * (`--between`).
 *
 * Usage: npm run live-documentation:inspect -- [options]
 * 
 * @module inspect
 */
import process from "node:process";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  isDocumentArchetype,
  normalizeLiveDocumentationConfig,
  type LiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { graphCommunities } from "@live-documentation/engine/live-docs/communities";
import type { GraphFile, LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readLiveDocScan } from "@live-documentation/engine/live-docs/graphFiles";
import { missingFilesIn } from "@live-documentation/engine/live-docs/missingFiles";
import {
  fileGroups,
  getNeighbors,
  reachFrom,
  reachability,
  routeBetween,
  shortestPaths,
  endsApart,
  type Direction,
  type OneWay,
  type WalkEnd
} from "@live-documentation/engine/live-docs/pathfind";
import { excluded, relatedDocsOf } from "@live-documentation/engine/live-docs/relatedDocs";
import { stopsOf } from "@live-documentation/engine/live-docs/stops";

import { endQuietlyWhenThePipeCloses, getCommandInvocation, isDirectEntry, optionValue, packageVersion, readConfiguration, runCommand, sanitizeTerminalText, scanCommand, UsageError, workspaceFolder } from "./cli";
import {
  emitCommunities,
  emitDualDirectionResult,
  emitNeighbourResult,
  emitGroups,
  emitMissing,
  emitNotFound,
  emitPathResult,
  emitReachableFromEntries,
  emitReachableResult,
  emitStops,
  emitSymbolRoutes,
  EXIT_COULD_NOT_ASK,
  EXIT_FILES_ONLY,
  EXIT_FOUND,
  EXIT_NO_PATH,
  EXIT_VIEW_INCOMPLETE
} from "./inspect/emit";
import { emitFollow, readFollow } from "./inspect/follow";
import { emitHeld, readHeld } from "./inspect/held";
import { codePathOf, emitBetween, emitFileAt, emitLandmarks, emitLinksAt, emitPackages, emitReachableAt, emitWordsAt, HistoryRefusal, openHistory, resolveStep } from "./inspect/history";
import { emitMadeOf, readMadeOf } from "./inspect/madeOf";
import { addressText, filesOf, normalizeInputIdentifier, readThing, type Thing } from "./inspect/resolve";
import { evaluateInspectView, parseViewInput } from "./inspect/view";
import { configForStoredForm, readStoredFormGraph } from "./storedFormCli";

export { EXIT_COULD_NOT_ASK, EXIT_FILES_ONLY, EXIT_FOUND, EXIT_NO_PATH, EXIT_VIEW_INCOMPLETE };

interface ParsedArgs {
  help: boolean;
  version: boolean;
  json: boolean;
  verbose: boolean;
  workspace?: string;
  fromStoredForm?: string;
  configPath?: string;
  root?: string;
  from?: string;
  to?: string;
  reachable: boolean;
  /** Whether `--words` asks, with `--at` and `--from`, for the words of the file at that commit. */
  words: boolean;
  /** Whether `--groups` asks for the disconnected groups of the whole graph. */
  groups: boolean;
  /** Whether `--communities` asks for the emergent Leiden communities of the main connected component. */
  communities: boolean;
  /** Whether `--stops` lists the unified eight-reason reading-stop inventory (whole scan, or scoped to `--from`). */
  stops: boolean;
  /** The things `--held` names, in the order given: the references among them and beyond them are the answer. */
  held: string[];
  /** Whether `--beyond` lists, with `--held`, the references that join a held thing to a file outside. */
  beyond: boolean;
  /** The symbol or file `--made-of` names: what it is made of, down to plain types, is the answer. */
  madeOf?: string;
  /** The part of a symbol `--follow` names: where its name goes on along the uses between files is the answer. */
  follow?: string;
  /** Shared Format 4 link, `ld:` view code, plain Explorer address, or `-` to read from standard input. */
  view?: string;
  direction: Direction;
  /** Whether `--direction` was given, which the history's questions do not take. */
  directionGiven: boolean;
  maxDepth?: number;
  at?: string;
  between?: [string, string];
  /** Whether the largest steps of the history are asked for, of all of it or of what --from names. */
  landmarks: boolean;
  /** Whether what the manifests asked for is wanted, step by step. */
  packages: boolean;
}

const DEFAULT_MAX_DEPTH = 25;
const MAX_VIEW_STDIN_BYTES = 1_048_576;
const KNOWN_INSPECT_FLAGS = new Set([
  "-h", "--help", "-v", "--version", "--json", "--verbose",
  "--workspace", "--from-stored-form", "--config", "--root",
  "--from", "--to", "--words", "--reachable", "--groups",
  "--communities", "--stops", "--held", "--beyond", "--made-of", "--follow", "--view",
  "--direction", "--at", "--between", "--landmarks", "--packages", "--max-depth"
]);

async function readViewFromStdin(): Promise<{ ok: true; text: string } | { ok: false; line: string }> {
  if (process.stdin.isTTY) {
    throw new UsageError("--view takes a link, a ld: view code, or - to read from standard input.");
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of process.stdin) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), "utf8");
    total += buf.byteLength;
    if (total > MAX_VIEW_STDIN_BYTES) {
      return { ok: false, line: "This link is too large to read." };
    }
    chunks.push(buf);
  }
  return { ok: true, text: Buffer.concat(chunks).toString("utf8") };
}

/** Runs the `inspect` CLI with explicit argument tokens (used by both `bin.ts` and direct script execution). */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
  endQuietlyWhenThePipeCloses();
  const args = parseArgs(argv);

  if (args.help) {
    console.log(usage());
    return;
  }

  if (args.version) {
    console.log(await packageVersion("engine"));
    return;
  }

  if (args.fromStoredForm !== undefined && (args.at !== undefined || args.between !== undefined || args.landmarks || args.packages)) {
    throw new UsageError("--from-stored-form reads a single stored-form scan and cannot be combined with --at, --between, --landmarks or --packages.");
  }

  if (args.fromStoredForm !== undefined && args.root !== undefined) {
    throw new UsageError("--from-stored-form carries its own document location and cannot be combined with --root.");
  }

  if ((args.landmarks || args.packages) && (args.landmarks && args.packages || args.view !== undefined || args.groups || args.communities || args.stops || args.held.length > 0 || args.beyond || args.madeOf !== undefined || args.follow !== undefined || args.to !== undefined || args.directionGiven || args.reachable || args.at !== undefined || args.between !== undefined || args.words || args.maxDepth !== undefined)) {
    console.error(`${args.packages ? "--packages lists what the manifests asked for" : "--landmarks lists the largest steps of the history"}; it takes --from with a folder or a file, and --json, and no other question.`);
    process.exitCode = EXIT_COULD_NOT_ASK;
    return;
  }

  if (args.view !== undefined && (
    args.groups || args.communities || args.stops || args.held.length > 0 || args.beyond
    || args.from !== undefined || args.to !== undefined || args.directionGiven || args.reachable
    || args.at !== undefined || args.between !== undefined || args.words || args.maxDepth !== undefined
  )) {
    console.error("--view decodes a shared link or view code against this scan; it takes --json, --workspace, --from-stored-form, --config or --root, and no other query options.");
    process.exitCode = EXIT_COULD_NOT_ASK;
    return;
  }

  if (args.groups && (args.communities || args.stops || args.from !== undefined || args.to !== undefined || args.directionGiven || args.reachable || args.at !== undefined || args.between !== undefined)) {
    console.error("--groups lists the disconnected groups of the whole graph as today's docs say; it takes no --communities, --stops, --from, --to, --direction, --reachable, --at or --between.");
    process.exit(1);
    return;
  }

  if (args.communities && (args.stops || args.from !== undefined || args.to !== undefined || args.directionGiven || args.reachable || args.at !== undefined || args.between !== undefined)) {
    console.error("--communities partitions the main connected component into emergent Leiden communities; it takes no --stops, --from, --to, --direction, --reachable, --at or --between.");
    process.exit(1);
    return;
  }

  if (args.stops && (args.to !== undefined || args.directionGiven || args.reachable || args.at !== undefined || args.between !== undefined || args.words)) {
    console.error("--stops lists where static reading stopped across the scan (or under --from); it takes no --to, --direction, --reachable, --at, --between or --words.");
    process.exit(1);
    return;
  }

  if (args.held.length > 0 && (args.groups || args.communities || args.stops || args.from !== undefined || args.to !== undefined || args.directionGiven || args.reachable || args.at !== undefined || args.between !== undefined || args.words || args.maxDepth !== undefined)) {
    console.error("--held lists the references among the things it names and what joins them to other files, as today's scan says; it takes --beyond and --json, and no --from, --to, --direction, --max-depth, --reachable, --stops, --groups, --communities, --at, --between or --words.");
    process.exit(1);
    return;
  }

  if (args.madeOf !== undefined && (args.groups || args.communities || args.stops || args.held.length > 0 || args.from !== undefined || args.to !== undefined || args.directionGiven || args.reachable || args.at !== undefined || args.between !== undefined || args.words || args.view !== undefined)) {
    console.error("--made-of lists what one symbol is made of, as today's scan says; it takes --max-depth and --json, and no --from, --to, --direction, --reachable, --stops, --held, --groups, --communities, --view, --at, --between or --words.");
    process.exit(1);
    return;
  }

  if (args.follow !== undefined && (args.madeOf !== undefined || args.groups || args.communities || args.stops || args.held.length > 0 || args.from !== undefined || args.to !== undefined || args.directionGiven || args.reachable || args.at !== undefined || args.between !== undefined || args.words || args.maxDepth !== undefined || args.view !== undefined)) {
    console.error("--follow says where the name of one part of a symbol goes on, as today's scan has it; it takes --json and nothing else.");
    process.exit(1);
    return;
  }

  if (args.beyond && args.held.length === 0) {
    console.error("--beyond lists what joins held things to other files; name the things with --held.");
    process.exit(1);
    return;
  }

  if (args.words && args.at === undefined) {
    console.error("--words prints a file's words at a past commit, from the history, and takes --at; today's words are in the file's Live Doc.");
    process.exit(1);
    return;
  }

  if (!args.from && !args.reachable && !args.between && !args.landmarks && !args.packages && !args.groups && !args.communities && !args.stops && args.held.length === 0 && args.madeOf === undefined && args.follow === undefined && args.view === undefined) {
    console.error("--from is required, unless --reachable asks what the entry points reach, --held what joins the things it names, --made-of what a symbol is made of, --follow where the name of a part goes on, --view inspects a shared link, --stops where reading stopped, --groups for the disconnected groups, --communities for emergent communities, or --between what changed. See --help for usage details.");
    process.exit(1);
    return;
  }

  let viewRawInput: string | undefined;
  let parsedViewAskWhen: string | undefined;
  if (args.view !== undefined) {
    if (args.view === "-") {
      const piped = await readViewFromStdin();
      if (!piped.ok) {
        console.error(piped.line);
        process.exitCode = EXIT_COULD_NOT_ASK;
        return;
      }
      viewRawInput = piped.text;
    } else {
      viewRawInput = args.view;
    }
    // Fail fast on Format 3, decompression bombs, or non-links with strictly one line on stderr and empty stdout.
    const checked = parseViewInput(viewRawInput);
    if (!checked.ok) {
      console.error(checked.line);
      process.exitCode = EXIT_COULD_NOT_ASK;
      return;
    }
    parsedViewAskWhen = checked.payload.ask.when;
  }

  let workspaceRoot: string;
  let configInput: LiveDocumentationConfig;
  let graph: LiveDocGraph;
  let scanHash: string | undefined;

  if (args.fromStoredForm !== undefined) {
    ({ graph, scanHash } = await readStoredFormGraph(args.fromStoredForm));
    ({ workspaceRoot, config: configInput } = await configForStoredForm(graph, {
      workspace: args.workspace,
      configPath: args.configPath
    }));
  } else {
    workspaceRoot = workspaceFolder(args.workspace);

    const configFileInput = await readConfiguration(workspaceRoot, args.configPath);

    configInput = normalizeLiveDocumentationConfig({
      ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
      ...configFileInput,
      root: args.root ?? configFileInput.root ?? DEFAULT_LIVE_DOCUMENTATION_CONFIG.root
    });

    if (args.at !== undefined || args.between !== undefined || args.landmarks || args.packages) {
      try {
        await answerFromHistory(args, workspaceRoot, configInput);
      } catch (error) {
        if (!(error instanceof HistoryRefusal)) {
          throw error;
        }
        console.error(sanitizeTerminalText(error.message));
        process.exit(1);
      }
      return;
    }

    ({ graph, scanHash } = await readLiveDocScan({ workspaceRoot, config: configInput }));
  }
  // The emitters look a typed path up in `graph.files` directly, which is safe only while the table holds no key but
  // its files' paths, as the derived graph's does (`graphFilesByPath`, 2026-11-22): a plain object's `constructor` or
  // `toString` would read as a file that is there.
  if (Object.getPrototypeOf(graph.files) !== null) {
    throw new Error("The graph's table of files holds a plain object's members, so a typed path such as constructor would read as a file: derive it with graphFilesByPath, or read it back with withFilesByPath.");
  }

  if (Object.keys(graph.files).length === 0) {
    console.error("The stored form holds no files.");
    process.exit(1);
    return;
  }

  if (viewRawInput !== undefined) {
    let commits: readonly string[] | undefined;
    if (parsedViewAskWhen !== undefined && args.fromStoredForm === undefined) {
      try {
        const opened = await openHistory(workspaceRoot, configInput);
        try {
          commits = opened.reader.commits.map((commit) => commit.id);
        } finally {
          await opened.close();
        }
      } catch (error) {
        if (error instanceof HistoryRefusal) {
          commits = [];
        } else {
          throw error;
        }
      }
    }
    const result = evaluateInspectView(viewRawInput, graph, {
      scanHash,
      commits,
      json: args.json
    });
    if (result.stderr) console.error(result.stderr);
    if (result.stdout) console.log(result.stdout);
    process.exitCode = result.exitCode;
    return;
  }

  if (args.groups) {
    emitGroups(fileGroups(graph), graph, args.json);
    return;
  }

  if (args.communities) {
    emitCommunities(graphCommunities(graph), graph, args.json, args.verbose);
    return;
  }

  if (args.stops && !args.from) {
    emitStops(stopsOf(graph), args.json);
    return;
  }

  if (args.held.length > 0) {
    emitHeld(readHeld(args.held, workspaceRoot, configInput, graph), graph, args.json, args.beyond);
    return;
  }

  if (args.madeOf !== undefined) {
    emitMadeOf(readMadeOf(args.madeOf, workspaceRoot, configInput, graph), graph, args.json, args.maxDepth);
    return;
  }

  if (args.follow !== undefined) {
    emitFollow(readFollow(args.follow, workspaceRoot, configInput, graph), graph, args.json);
    return;
  }

  const direction = args.direction;
  const reachDepth = args.maxDepth ?? DEFAULT_MAX_DEPTH;

  if (args.reachable && args.to) {
    console.error("--reachable lists what a path reaches from --from, or from the entry points; it takes no --to.");
    process.exit(1);
    return;
  }

  // What the entry points reach: every file something outside the code starts, walked along what it depends on.
  if (args.reachable && !args.from) {
    if (direction !== "outbound") {
      console.error("From the entry points the walk runs along what they depend on; --reachable without --from takes no --direction.");
      process.exit(1);
      return;
    }
    emitReachableFromEntries(reachability(graph, undefined, reachDepth), graph, reachDepth, args.json);
    return;
  }
  const from = args.from!;

  const start = readThing(from, workspaceRoot, configInput, graph);
  if (!start) {
    // A file that is not there can still be asked about: the scan knows who names it.
    const missing = normalizeInputIdentifier(from, workspaceRoot), by = missingFilesIn(Object.values(graph.files)).find((each) => each.missing === missing)?.namedBy;
    if (!by || args.to || args.stops || args.reachable) throw new UsageError(`Unable to resolve --from '${from}'.`);
    emitMissing(missing, by, args.json);
    return;
  }
  const fromId = labelOf(start);

  if (args.stops) {
    if (start.kind === "row" || start.kind === "internals") {
      throw new UsageError("--stops inspects files or directories; leave off the symbol name.");
    }
    emitStops(stopsOf(graph, [...filesOf(start)]), args.json);
    return;
  }

  if (args.to) {
    const end = readThing(args.to, workspaceRoot, configInput, graph);
    if (!end) throw new UsageError(`Unable to resolve --to '${args.to}'.`);
    const toId = labelOf(end);
    const origin = walkEnd(start, "--from");
    const target = walkEnd(end, "--to");
    const named = origin.kind === "row" || target.kind === "row";
    const asked = { from: fromId, to: toId, narrowed: endsApart(filesOf(start), filesOf(end)).narrowed };
    // The same row twice, or a row and its own file, is no walk; two different rows of one file may be joined through another.
    const sameEnd = named
      ? fromId === toId && (origin.kind !== "row" || target.kind !== "row" || origin.row === target.row)
      : asked.narrowed === "same";
    const way = args.directionGiven ? direction : undefined;
    const routes = way === "both"
      ? (["outbound", "inbound"] as const).map(d => routeBetween(graph, origin, target, d, args.maxDepth))
      : [routeBetween(graph, origin, target, way, args.maxDepth)];
    const foundExact = routes.some(route => route.verdict === (named ? "found-rows" : "found-files"));
    const foundFilesOnly = named && !foundExact && routes.some(route => route.verdict === "found-files");
    const back = !foundExact && way && way !== "both" ? routeBetween(graph, target, origin, way, args.maxDepth) : undefined;
    const reverse = back?.verdict === (named ? "found-rows" : "found-files") ? { hops: back.steps.length - 1 } : undefined;
    const [result, other] = routes;
    if (named) {
      emitSymbolRoutes(origin, target, routes, graph, args.json, way ?? "both", reverse, args.maxDepth);
    } else if (other) {
      emitDualDirectionResult(fromId, toId, result.search!, other.search!, graph, args.json, args.verbose, asked, args.maxDepth,
        { forward: result.notRead, reverse: other.notRead },
        { forward: shortestPaths(graph, origin, target, result), reverse: shortestPaths(graph, origin, target, other) });
    } else if (result.search!.path) {
      emitPathResult(result.search!.path, result.direction, graph, args.json, args.verbose, asked, shortestPaths(graph, origin, target, result));
    } else {
      emitNotFound(fromId, toId, direction, graph, result.search!, args.json, args.verbose, reverse,
        !args.directionGiven || asked.narrowed === "same", asked, args.maxDepth, result.notRead);
    }
    // Allow long JSON answers to finish writing with exact verdict exit code (0 exact, 2 files-only, 4 no path, 1 same end).
    process.exitCode = sameEnd
      ? EXIT_COULD_NOT_ASK
      : foundExact
        ? EXIT_FOUND
        : foundFilesOnly
          ? EXIT_FILES_ONLY
          : EXIT_NO_PATH;
    return;
  }

  if (start.kind === "row") {
    throw new UsageError("A symbol needs a destination. Give --to or name the whole file.");
  }
  if (start.kind === "internals") {
    throw new UsageError(`--from takes a file, a directory or, with --to, a symbol. For references the scan cannot assign to a named row in this file, use --held ${quoted(addressText(start))}.`);
  }

  // Every file a path reaches, nearest first: the Explorer's destination field asks the same of the same walk; from a
  // directory, every file a path reaches from any of its files, its own files not listed.
  if (args.reachable) {
    const ways: OneWay[] = direction === "both" ? ["outbound", "inbound"] : [direction];
    const own = new Set(filesOf(start));
    const reached = ways.map((way) => ({
      direction: way,
      files: [...reachFrom(filesOf(start), (id) => getNeighbors(graph, id, way), reachDepth)]
        .filter(([node]) => !own.has(node))
        .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))
        .map(([node, hops]) => ({ node, hops }))
    }));
    emitReachableResult(fromId, reached, graph, reachDepth, args.json, args.verbose);
    return;
  }

  if (start.kind === "folder") {
    console.error(`${from} is a directory: give --to for a path from any of its files, or --reachable for what they reach.`);
    process.exit(1);
    return;
  }

  // A file alone: its direct neighbours each way asked, counted and bounded (until 2026-11-22, every terminal path whole).
  // For non-document files, document-archetype neighbours belong under `documents` rather than code dependencies
  // ("a mention is not a dependency in what 'what depends on this' answers"). For documents, show all neighbours.
  const ways: OneWay[] = direction === "both" ? ["outbound", "inbound"] : [direction];
  const fromFile = graph.files[fromId];
  const fromIsDocument = isDocumentArchetype(fromFile);
  const neighbours = ways.map((way) => ({
    direction: way,
    files: [...new Set(getNeighbors(graph, fromId, way))]
      .filter((id) => fromIsDocument || !isDocumentArchetype(graph.files[id]))
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  }));
  emitNeighbourResult(fromId, neighbours, graph, args.json, args.verbose, documentsOf(fromFile, graph, configInput));
}

/** A thing as the answers name it where they name files: a file by its path, a directory by its path and a slash. */
function labelOf(thing: Thing): string {
  return thing.kind === "folder" ? (thing.path === "" ? "./" : `${thing.path}/`) : thing.path;
}

/** An address in single quotes where a shell would split it or read it; an address never holds a single quote. */
function quoted(address: string): string {
  return /^[\w./#:@+-]+$/u.test(address) ? address : `'${address}'`;
}

/**
 * A thing as an end of a path. A file's internals are not one: a path runs between files, and a step that names no
 * symbol is its file.
 */
function walkEnd(thing: Thing, flag: string): WalkEnd {
  if (thing.kind === "internals") {
    throw new UsageError(`${flag} takes a file, a directory or a symbol, and ${addressText(thing)} names references the scan cannot assign to a named row in this file. Give the file, ${quoted(thing.path)}.`);
  }
  return thing;
}

/** A file's related documents, both ways: documents it links to (first-class edges or authored words) and documents that cite it (first-class inbound document edges or legacy `Cited By`). */
function documentsOf(file: GraphFile, graph: LiveDocGraph, config: LiveDocumentationConfig): { cites: string[]; citedBy: string[] } {
  const cites = new Set<string>(relatedDocsOf(file, config.bundleExclude));
  for (const targetId of file.outbound) {
    const target = graph.files[targetId];
    if (target && isDocumentArchetype(target) && !excluded(targetId, config.bundleExclude)) {
      cites.add(targetId);
    }
  }
  const citedBy = new Set<string>(
    (file.citedBy ?? [])
      .filter((docPath) => !excluded(docPath, config.bundleExclude))
  );
  for (const sourceId of file.inbound) {
    const source = graph.files[sourceId];
    if (source && isDocumentArchetype(source) && !excluded(sourceId, config.bundleExclude)) {
      citedBy.add(sourceId);
    }
  }
  return {
    cites: [...cites].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    citedBy: [...citedBy].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  };
}

/**
 * A file's wires and the walk from the entries at a past commit, and what
 * changed between two, from the history: never from today's docs, which may
 * not hold the file.
 */
async function answerFromHistory(args: ParsedArgs, workspaceRoot: string, config: LiveDocumentationConfig): Promise<void> {
  if (args.at !== undefined && args.between !== undefined) {
    throw new HistoryRefusal("--at asks about one commit and --between about two; give one of them.");
  }
  if (args.directionGiven || (args.to !== undefined && args.at === undefined)) {
    throw new HistoryRefusal("From the history, --at answers a file's rows, the links between two files or symbols with --to, and the walk from the entries, and --between what changed; neither takes --direction, nor --between --to.");
  }
  if (args.landmarks || args.packages) {
    const opened = await openHistory(workspaceRoot, config);
    try {
      await (args.packages ? emitPackages : emitLandmarks)(opened.reader, args.from === undefined ? undefined : codePathOf(args.from, config).replace(/\/+$/u, ""), args.json);
    } finally {
      await opened.close();
    }
    return;
  }
  if (args.between !== undefined) {
    if (args.from !== undefined || args.reachable) {
      throw new HistoryRefusal("--between lists what changed between two commits; it takes no --from or --reachable.");
    }
    const opened = await openHistory(workspaceRoot, config);
    try {
      await emitBetween(opened.reader, resolveStep(opened.reader, args.between[0]), resolveStep(opened.reader, args.between[1]), args.json);
    } finally {
      await opened.close();
    }
    return;
  }
  if (args.from !== undefined && args.reachable) {
    throw new HistoryRefusal("At a commit, --from names a file whose wires to list and --reachable walks from the entries; give one of them.");
  }
  const opened = await openHistory(workspaceRoot, config);
  try {
    const reader = opened.reader;
    const step = resolveStep(reader, args.at!);
    if (args.words) {
      if (args.from === undefined || args.to !== undefined || args.reachable) {
        throw new HistoryRefusal("At a commit, --words prints the words of the file --from names; it takes no --to or --reachable.");
      }
      await emitWordsAt(reader, step, codePathOf(args.from, config), args.json);
      return;
    }
    if (args.to !== undefined) {
      if (args.from === undefined || args.reachable) {
        throw new HistoryRefusal("At a commit, --to lists the links between --from and it; give --from and no --reachable.");
      }
      // The first # begins a row, as in every address; the row is resolved against that commit's own rows.
      const end = (given: string): { codePath: string; row?: string } => {
        const hash = given.indexOf("#");
        return hash === -1 ? { codePath: codePathOf(given, config) } : { codePath: codePathOf(given.slice(0, hash), config), row: given.slice(hash + 1) };
      };
      await emitLinksAt(reader, step, end(args.from), end(args.to), args.json);
      return;
    }
    if (args.from !== undefined) {
      await emitFileAt(reader, step, codePathOf(args.from, config), args.json);
      return;
    }
    await emitReachableAt(reader, step, config, args.maxDepth ?? DEFAULT_MAX_DEPTH, args.json);
  } finally {
    await opened.close();
  }
}

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    help: false,
    version: false,
    json: false,
    verbose: false,
    reachable: false,
    words: false,
    groups: false,
    communities: false,
    stops: false,
    held: [],
    beyond: false,
    landmarks: false,
    packages: false,
    direction: "outbound",
    directionGiven: false
  };

  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];

    switch (current) {
      case "-h":
      case "--help": {
        parsed.help = true;
        break;
      }

      case "-v":
      case "--version": {
        parsed.version = true;
        break;
      }

      case "--json": {
        parsed.json = true;
        break;
      }

      case "--verbose": {
        parsed.verbose = true;
        break;
      }

      case "--workspace": {
        parsed.workspace = optionValue(argv, ++index, current);
        break;
      }

      case "--from-stored-form": {
        parsed.fromStoredForm = optionValue(argv, ++index, current);
        break;
      }

      case "--config": {
        parsed.configPath = optionValue(argv, ++index, current);
        break;
      }

      case "--root": {
        parsed.root = optionValue(argv, ++index, current);
        break;
      }

      case "--from": {
        parsed.from = optionValue(argv, ++index, current);
        break;
      }

      case "--to": {
        parsed.to = optionValue(argv, ++index, current);
        break;
      }

      case "--words": {
        parsed.words = true;
        break;
      }
      case "--reachable": {
        parsed.reachable = true;
        break;
      }

      case "--groups": {
        parsed.groups = true;
        break;
      }

      case "--communities": {
        parsed.communities = true;
        break;
      }

      case "--stops": {
        parsed.stops = true;
        break;
      }

      case "--held": {
        parsed.held.push(optionValue(argv, ++index, current));
        break;
      }

      case "--made-of": {
        parsed.madeOf = optionValue(argv, ++index, current);
        break;
      }

      case "--follow": {
        parsed.follow = optionValue(argv, ++index, current);
        break;
      }

      case "--beyond": {
        parsed.beyond = true;
        break;
      }

      case "--view": {
        const next = argv[index + 1];
        if (next === undefined || next === "-" || KNOWN_INSPECT_FLAGS.has(next)) {
          parsed.view = "-";
          if (next === "-") index += 1;
        } else {
          parsed.view = argv[++index];
        }
        break;
      }

      case "--direction": {
        const value = optionValue(argv, ++index, current).toLowerCase();
        if (value !== "outbound" && value !== "inbound" && value !== "both") {
          throw new UsageError("--direction takes outbound, inbound or both.");
        }
        parsed.direction = value as Direction;
        parsed.directionGiven = true;
        break;
      }

      case "--at": {
        parsed.at = optionValue(argv, ++index, current);
        break;
      }

      case "--packages": {
        parsed.packages = true;
        break;
      }
      case "--landmarks": {
        parsed.landmarks = true;
        break;
      }

      case "--between": {
        parsed.between = [optionValue(argv, ++index, current), optionValue(argv, ++index, current)];
        break;
      }

      case "--max-depth": {
        const raw = optionValue(argv, ++index, current);
        const depth = Number(raw);
        if (!/^\d+$/u.test(raw) || !Number.isSafeInteger(depth) || depth <= 0) {
          throw new UsageError("--max-depth takes a whole number of one or more.");
        }
        parsed.maxDepth = depth;
        break;
      }

      default: {
        throw new UsageError(current.startsWith("-") ? `${current} is not an option.` : `${current} is not an option; name a file with --from.`);
      }
    }
  }

  return parsed;
}

function usage(): string {
  const cmd = getCommandInvocation() ?? "npm run live-documentation:inspect --";
  const historyCmd = scanCommand("history");
  return `Usage: ${cmd} [options]\n\n` +
    `Options:\n` +
    `  --from <path>            Starting file or directory.\n` +
    `                           Use path#Symbol for a named path to --to. Where several symbols of a file share\n` +
    `                           a name, the refusal lists each by its own address: path#Name(types), path#Holder.Name.\n` +
    `  --to <path>              Target artefact. Omit for the direct neighbours of a file named by --from, counted,\n` +
    `                           and what its doc says it left unlinked, by reason.\n` +
    `                           A named path follows the same row through each intermediate file.\n` +
    `                           Exit codes: 0 found at asked precision, 2 file path only for a named query,\n` +
    `                           4 no path found, 1 could not ask (unknown/ambiguous name, same ends, bad scan).\n` +
    `                           An answer that falls short also says what the scan did not read on the\n` +
    `                           files a path could pass through (with --json: verdict, unconfirmed, notRead).\n` +
    `                           No path found does not mean nothing connects.\n` +
    `  --stops                  Unified inventory of where static reading stopped across the whole scan\n` +
    `                           (or scoped to a file/directory with --from), grouped into eight closed reasons\n` +
    `                           (Unanswered, Ambiguous, Runtime value, Internal code, Not read, Unsupported,\n` +
    `                           Left out [counts only], Unresolved). With --json: { kind: "stops", examined, total, groups }.\n` +
    `  --held <address>         What joins the things you hold, as the maps draw for pins and an opened folder: a\n` +
    `                           file, a directory, a symbol (path#Symbol) or a file's internals (internals:path).\n` +
    `                           Repeat for more. Lists every scanned reference among them, then counts, for each,\n` +
    `                           the other files it uses and is used by. A held symbol also shows its file's\n` +
    `                           references that name no symbol, each printed as the file. With --json:\n` +
    `                           { kind: "held", held, files, among, beyond, notRead }.\n` +
    `  --beyond                 With --held, list the references to and from other files instead of counting them.\n` +
    `  --made-of <address>      What a symbol is made of (path#Symbol), or each symbol of a file: its fields, what a\n` +
    `                           function takes and gives, the values an enumeration lists, a table's columns or a\n` +
    `                           JSON file's keys, each with its type, followed through the files that declare them\n` +
    `                           down to plain types. Values are never shown: the scan holds none. --max-depth stops\n` +
    `                           it sooner. With --json: { kind: "made-of", symbols: [{ address, symbolKind, parts }] }.\n` +
    `  --follow <address>       Where the name of one part goes on (path#Symbol/part): the same name, in any case and\n` +
    `                           spelling, in the files that use one another, each under the one it was come to from.\n` +
    `                           A likeness of names and no proof that the value goes there. With --json:\n` +
    `                           { kind: "same-name", start, places: [{ address, part, type, from, through }] }.\n` +
    `  --view [link|-]          Decode a Format 4 link, ld: view code, or plain Explorer address against this scan\n` +
    `                           (omit value or pass - to read from standard input). Exit 0 when every asked name\n` +
    `                           resolves uniquely (scan mismatch writes a calm note to stderr; retired settings are\n` +
    `                           listed as skipped), 5 when decoded with missing or ambiguous names, 1 on refusal.\n` +
    `                           With --json: { kind: "view", format: 4, scan, currentScan, scanMatches, summary,\n` +
    `                           state, resolved, notFound, ambiguous, droppedSettings }.\n` +
    `  --reachable              List every file a path reaches from --from, nearest first, with its hops.\n` +
    `                           Without --from: the entry points, what they reach, what nothing reaches,\n` +
    `                           what only a test reaches, and the names the docs say were left unlinked,\n` +
    `                           counted by reason (with --json: leftUnlinked, each reason with its files).\n` +
    `  --groups                 The disconnected groups of the files: two or more joined by dependencies, either\n` +
    `                           way; each by its seed (its most connected file, ties by path) and its size,\n` +
    `                           largest first; then the files joined to none. Takes no --from, --to or --direction.\n` +
    `                           With --json: { kind: "groups", files, groups: [{ seed, size, members }], alone }.\n` +
    `  --communities            Emergent Leiden communities of the main connected component (matching 3D Local Map\n` +
    `                           Flow at the scanned folder), each named by its internal-centrality hub with coarsened\n` +
    `                           recursive sub-communities and bundled cross-community reference counts.\n` +
    `                           Takes no --from, --to, --direction, --reachable, --groups, --at or --between.\n` +
    `                           With --json: { kind: "communities", files, mainComponent, crossLinks, otherGroups, alone }.\n` +
    `  --direction <dir>        Outbound, inbound or both. With --to and no direction, try outbound\n` +
    `                           then inbound before considering a file-only answer.\n` +
    `  --max-depth <n>          Maximum hops (default ${DEFAULT_MAX_DEPTH} for reach, unlimited with --to).\n` +
    `  --config <file>          The configuration (default: the workspace's .live-documentation.config.json when it\n` +
    `                           has one, else the shipped defaults).\n` +
    `  --json                   Emit JSON including the scan references for each path hop.\n` +
    `  --verbose                Include full symbol lists in output (default: slim).\n` +
    `  --at <commit>            From the history, at a commit (a prefix of its id): with --from, whether the\n` +
    `                           file existed, its symbols, dependency lines and links that day; with --from\n` +
    `                           and --to, the links between two files, or two symbols as path#Symbol; with\n` +
    `                           --reachable, the walk from that commit's entries, from the shape alone.\n` +
    `                           Past commits store file neighbours only (no notRead report; a must-not-reach\n` +
    `                           check cannot pass at a past commit).\n` +
    `                           ${historyCmd} computes the history.\n` +
    `  --words                  With --at and --from, the file's words that day: its authored block and each\n` +
    `                           symbol's description, or why they cannot be read.\n` +
    `  --between <a> <b>        From the history, what changed from commit a to the later commit b: files created,\n` +
    `                           deleted, renamed and resized, wires added and removed. From the shape alone.\n` +
    `  --landmarks              From the history, its first step and its largest, by how much moved on the map; with\n` +
    `                           --from <dir>, those of that folder, under every name it had.\n` +
    `  --packages               From the history, what the manifests ask for: which packages came, left or are asked\n` +
    `                           for at another version, step by step; with --from <dir>, those of that folder.\n` +
    `  --workspace <path>       Workspace root (default: the nearest folder, from the current directory up,\n` +
    `                           that holds a .live-documentation.config.json; else the current directory).\n` +
    `  --from-stored-form <file>  Read an explicit scan file (.fpk), or the scans inside a saved map (.html), instead of <root>/scan.fpk.\n` +
    `                           Cannot be combined with --at, --between, --landmarks, --packages or --root.\n` +
    `  --root <path>            In place of the configuration's root.\n` +
    `  --stack                  Print the full error stack trace on failure.\n` +
    `  -v, --version            Print the engine's version.\n` +
    `  -h, --help               Print this help.\n` +
    `\nAddresses (single-quote one that holds a space):\n` +
    `  path/to/file.ts                a file\n` +
    `  path/to/                       a directory; . is the scanned folder\n` +
    `  path/to/file.ts#Name           a symbol; with others of its name, #Name(types), #Holder.Name or #Name~kind\n` +
    `  internals:path/to/file.ts      references the scan cannot assign to a named row in this file (with --held)\n` +
    `  A # in a path is written %23, a ' %27 and a % %25.\n` +
    `\nExamples:\n` +
    `  ${cmd} --from src/cli.ts --to src/core.ts\n` +
    `  ${cmd} --from src/orders.ts#createOrder --to src/model.ts#Order --json\n` +
    `  ${cmd} --from src/config.ts --direction inbound --json\n` +
    `  ${cmd} --from src/core.ts --reachable --direction both\n` +
    `  ${cmd} --reachable --json\n` +
    `  ${cmd} --held src/shared/ --held src/cli.ts\n` +
    `  ${cmd} --made-of src/model.ts#Order\n` +
    `  ${cmd} --follow src/model.ts#Order/total\n` +
    `  ${cmd} --groups\n` +
    `  ${cmd} --communities\n` +
    `  ${cmd} --at abc1234 --from src/core.ts\n` +
    `  ${cmd} --between abc1234 def5678 --json\n` +
    `  ${cmd} --landmarks --from src/\n` +
    `  ${cmd} --packages --from apps/web/\n`;
}

if (isDirectEntry("inspect.ts")) {
  runCommand("live-documentation:inspect", () => run());
}
