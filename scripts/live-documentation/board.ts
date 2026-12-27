#!/usr/bin/env node
/**
 * Reads a board, checks it, joins it to the docs of the scans its things name,
 * and prints what the World Map would draw: each scan with how many files it
 * holds and how many links the join made between them, each thing with its
 * files, doors, what it stands on and its ghosts, every wire between things
 * with its basis, the board's stories step by step, and what the reading and
 * the join found wanting, a step that stands on nothing any more among it.
 *
 * The board file is read only from inside the workspace, by the engine's one
 * reader of board files (`readBoardWithin`), as a published copy reads it.
 *
 * Usage:
 *   npm run live-documentation:board -- [<board.md>] [--workspace <dir>] [--config <file>] [--files | --json]
 *
 * The configuration is the file given, else the workspace's own
 * `.live-documentation.config.json` when it has one, else the shipped defaults; the
 * board is the one named, else the one the configuration names, as the
 * Explorer's build chooses it.
 *
 * A fault in the board's text or its names exits 1; a `From` with no docs or a
 * declared door nothing serves is printed and exits 0, because a board may name
 * what is not beside it.
 */
import path from "node:path";
import process from "node:process";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { lintBoard, parseBoard } from "@live-documentation/engine/live-docs/board";
import { deriveBoardGraph, type BoardGraph } from "@live-documentation/engine/live-docs/boardGraph";
import { LiveDocSyntaxError } from "@live-documentation/engine/live-docs/document";
import type { EstateScanFacts } from "@live-documentation/engine/live-docs/estateGraph";
import { readBoardWithin, readEstateGraph } from "@live-documentation/engine/live-docs/graphFiles";

import { getCommandInvocation, isDirectEntry, optionValue, readConfiguration, runCommand, sanitizeSingleLineTerminalText, sanitizeTerminalText, stringifyTerminalSafeJson, typedPath, UsageError, workspaceFolder } from "./cli";

interface ParsedArgs {
  help: boolean;
  board?: string;
  workspace?: string;
  configPath?: string;
  /** Print each thing's files and each wire's file-level edges, each list cut at {@link LISTED}. */
  files: boolean;
  json: boolean;
}

/** How many of a thing's files, or of a wire's edges, `--files` lists before it counts the rest. */
export const LISTED = 20;

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = { help: false, files: false, json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const current = argv[index];
    switch (current) {
      case "-h":
      case "--help":
        parsed.help = true;
        break;
      case "--workspace":
        parsed.workspace = optionValue(argv, ++index, current);
        break;
      case "--json":
        parsed.json = true;
        break;
      case "--files":
        parsed.files = true;
        break;
      case "--config":
        parsed.configPath = optionValue(argv, ++index, current);
        break;
      default:
        if (current.startsWith("-")) {
          throw new UsageError(`${current} is not an option.`);
        }
        if (parsed.board !== undefined) {
          throw new UsageError(`${current} is a second board; the command reads one.`);
        }
        parsed.board = current;
    }
  }
  return parsed;
}

function usage(): string {
  const cmd = getCommandInvocation() ?? "npm run live-documentation:board --";
  return [
    `Usage: ${cmd} [<board.md>] [options]`,
    "",
    "Reads a board, checks it, joins it to the scans its things name, and prints its",
    "things, doors and wires. Without <board.md>, the board the configuration names as \"board\".",
    "",
    "Options:",
    "  --workspace <path>   Workspace root (default: the nearest folder, from the current directory up, that",
    "                       holds a .live-documentation.config.json; else the current directory).",
    "  --config <file>      The configuration (default: the workspace's .live-documentation.config.json",
    "                       when it has one, else the shipped defaults).",
    `  --files              Under each thing its files, and under each wire the file that uses and the file`,
    `                       it uses, at most ${LISTED} of each with the number left out said.`,
    "  --json               Include every file and reference, with symbol anchors where known. No list limit.",
    "  --stack              Print the full error stack trace on failure.",
    "  -h, --help           Print this help."
  ].join("\n");
}

/** The lines the report prints; with `files`, each thing's files and each wire's edges, each list cut at {@link LISTED}. */
export function renderBoardReport(boardPath: string, title: string, scans: readonly EstateScanFacts[], joined: number, derived: BoardGraph, wanting: string[], files = false): string[] {
  const listed = (lines: string[], items: string[]): void => {
    for (const item of items.slice(0, LISTED)) {
      lines.push(`      ${item}`);
    }
    if (items.length > LISTED) {
      lines.push(`      … and ${items.length - LISTED} more, not listed`);
    }
  };
  const lines: string[] = [`${title} (${boardPath})`, ""];
  lines.push(`Scans (${scans.length}): ${scans.map((scan) => `${scan.folder || "the workspace root"} (${scan.files} file${scan.files === 1 ? "" : "s"})`).join(", ") || "none"}`);
  lines.push(`Joined between scans: ${joined} link${joined === 1 ? "" : "s"}`, "");
  lines.push(`Things (${derived.things.length}):`);
  for (const entry of derived.things) {
    const kind = entry.thing.kind ? ` (${entry.thing.kind})` : "";
    const holds = entry.thing.holds.length ? `  holds ${entry.thing.holds.join(", ")}` : "";
    const source = entry.folder !== undefined ? `  from ${entry.folder || "."}: ${entry.files.length} file${entry.files.length === 1 ? "" : "s"}` : entry.thing.from ? `  from ${entry.thing.from}` : holds ? "" : entry.thing.proposed ? "  proposed" : "  no folder in this scan";
    lines.push(`  ${entry.thing.name}${kind}${source}${holds}`);
    if (entry.thing.about) {
      lines.push(`    ${entry.thing.about}`);
    }
    const doorCounts = new Map<string, number>();
    for (const door of entry.doors) {
      const key = `${door.kind}\u0000${door.name}`;
      doorCounts.set(key, (doorCounts.get(key) ?? 0) + 1);
    }
    for (const door of entry.doors) {
      const key = `${door.kind}\u0000${door.name}`;
      const fileNote = door.file && (doorCounts.get(key) ?? 0) > 1 ? ` in ${door.file}` : "";
      lines.push(`    serves ${door.name} (${door.kind})${fileNote}`);
    }
    if (entry.standsOn.length) {
      lines.push(`    stands on ${entry.standsOn.map((item) => item.label).join(", ")}`);
    }
    for (const ghost of entry.ghosts) {
      lines.push(`    ghost ${ghost.label} (${[ghost.basis, ...(ghost.opening ? [ghost.opening] : [])].join(", ")}) from ${ghost.files.join(", ")}`);
    }
    if (entry.incidental) {
      const { doors, ghosts, standsOn } = entry.incidental;
      lines.push(`    in tests and samples: ${doors.length} openings, ${ghosts.length} unresolved names, ${standsOn.length} dependencies`);
      if (files) listed(lines, [...doors.map(d => `${d.name} (${d.kind}) in ${d.file}`),
        ...ghosts.map(g => `${g.label} in ${g.files.join(", ")}`), ...standsOn.map(s => `${s.label} in ${s.manifest}`)]);
    }
    if (files && entry.files.length) {
      lines.push(`    files (${entry.files.length}):`);
      listed(lines, [...entry.files].sort());
    }
  }
  lines.push("", `Wires (${derived.wires.length}):`);
  for (const wire of derived.wires) {
    const door = wire.door ? `  ${wire.door.name}${wire.door.kind ? ` (${wire.door.kind})` : ""}` : "";
    const over = wire.over ? `  over ${wire.over}` : "";
    const count = wire.edges > 1 ? `  x${wire.edges}` : "";
    lines.push(`  ${wire.from} ${wire.dependency ? "depends on" : "->"} ${wire.to}${door}${over}  [${wire.basis}${wire.proposed ? ", proposed" : ""}]${wire.incidental ? " [tests or samples]" : ""}${count}`);
    if (files && wire.lines.length) {
      listed(lines, wire.lines.map((line) => `${line.from} uses ${line.to} (${line.label})`).sort());
    }
  }
  for (const story of derived.stories ?? []) {
    lines.push("", `Story: ${story.title}`);
    let when: string | undefined;
    story.steps.forEach((step, index) => {
      if (step.when !== when) lines.push(`  ${step.when}`);
      when = step.when;
      lines.push(`  ${index + 1}. ${step.to ? `${step.at} to ${step.to}` : step.at}: ${step.words}`);
    });
  }
  const issues = [...wanting, ...derived.issues.map((issue) => issue.message)];
  if (issues.length) {
    lines.push("", `Wanting (${issues.length}):`);
    for (const issue of issues) {
      lines.push(`  ${issue}`);
    }
  }
  return lines;
}

/** Runs the `board` CLI with explicit arguments (callable directly or via `live-documentation scan board`). */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
  const args = parseArgs(argv);
  if (args.help) {
    console.log(usage());
    return;
  }
  const workspaceRoot = workspaceFolder(args.workspace);
  const config = normalizeLiveDocumentationConfig(await readConfiguration(workspaceRoot, args.configPath));
  const named = args.board ?? config.board;
  if (named === undefined) {
    throw new UsageError("Name the board file to read; the configuration names none as \"board\".");
  }

  // A board named here is a path from the folder the command was run from, the configuration's one a path from the workspace root.
  const boardAbsolute = args.board === undefined ? path.resolve(workspaceRoot, named) : typedPath(named);
  // Read from inside the workspace only: a board that is a link to a file elsewhere is refused before a line of it is read.
  const { path: boardPath, text } = await readBoardWithin(workspaceRoot, boardAbsolute);
  let board;
  try {
    board = parseBoard(text);
  } catch (error) {
    if (error instanceof LiveDocSyntaxError) {
      console.error(`${sanitizeSingleLineTerminalText(boardPath)}: ${sanitizeTerminalText(error.message)}`);
      process.exit(1);
    }
    throw error;
  }
  const faults = lintBoard(board);
  for (const fault of faults) {
    console.error(sanitizeTerminalText(`${boardPath}: ${fault.message}`));
  }
  if (faults.length) {
    process.exit(1);
  }

  const reading = await readEstateGraph({ workspaceRoot, config, board, boardPath });
  const derived = deriveBoardGraph(board, reading.graph, boardPath, config.sampleRoots);
  if (args.json) {
    const issues = [...reading.issues.map(message => ({ message })), ...derived.issues];
    console.log(stringifyTerminalSafeJson({ boardPath, title: board.title, scans: reading.graph.scans, joined: reading.graph.joined ?? [], unjoined: reading.graph.unjoined ?? [], ...derived, issues }, 0));
    return;
  }
  console.log(sanitizeTerminalText(renderBoardReport(boardPath, board.title, reading.graph.scans, reading.graph.joined?.length ?? 0, derived, reading.issues, args.files).join("\n")));
}

if (isDirectEntry("board.ts")) {
  runCommand("live-documentation:board", () => run());
}
