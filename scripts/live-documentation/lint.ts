#!/usr/bin/env node
/**
 * Validates the workspace's compact binary stored-form scan (`<root>/scan.fpk`
 * or `--from-stored-form <file>`) via `readScan` + `graphOf`
 * (`npm run live-documentation:lint`): verifies stored-form integrity, rejects absolute
 * links in file entries/sources/citations/re-exports, flags disconnected
 * code files while excluding `document` nodes, and counts the rows that have no
 * address of their own.
 */

import path from "node:path";
import process from "node:process";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  isDocumentArchetype,
  normalizeLiveDocumentationConfig,
  storedFormPath
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { rowsWithoutAddress } from "@live-documentation/engine/live-docs/address";
import { symbolName } from "@live-documentation/engine/live-docs/document";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { fileGroups } from "@live-documentation/engine/live-docs/pathfind";
import { graphOf, type StoredFile } from "@live-documentation/stored-form";

import { absoluteLinks } from "./absoluteLinks";
import { getCommandInvocation, isDirectEntry, optionValue, packageVersion, readConfiguration, runCommand, sanitizeSingleLineTerminalText, sanitizeTerminalText, UsageError, workspaceFolder } from "./cli";
import { readStoredFormFile } from "./storedFormCli";

/** Maximum number of islands to display before truncating */
const MAX_ISLAND_DISPLAY = 30;

/** The most names shared by rows without an address that are listed before the rest are counted. */
const MAX_SHARED_NAME_DISPLAY = 30;

interface LintIssue {
  file: string;
  message: string;
}

interface LintWarning {
  file: string;
  message: string;
}

interface ParsedArgs {
  help: boolean;
  version: boolean;
  workspace?: string;
  configPath?: string;
  root?: string;
  fromStoredForm?: string;
}

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    help: false,
    version: false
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
      case "--workspace": {
        parsed.workspace = optionValue(argv, ++index, current);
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
      case "--from-stored-form": {
        parsed.fromStoredForm = optionValue(argv, ++index, current);
        break;
      }
      default: {
        throw new UsageError(current.startsWith("-") ? `${current} is not an option.` : `${current} is not an option; lint takes no paths.`);
      }
    }
  }

  return parsed;
}

function usage(): string {
  const cmd = getCommandInvocation() ?? "npm run live-documentation:lint --";
  return [
    `Usage: ${cmd} [options]`,
    "",
    "Verifies the stored-form scan (<root>/scan.fpk or --from-stored-form <file>), checks that",
    "every stored link is relative, warns about disconnected code files, and counts the rows that",
    "share a name with another row of their file and have no address of their own.",
    "",
    "Options:",
    "  --workspace <path>         The folder whose scan to check (default: the nearest folder, from the current",
    "                             directory up, that holds a .live-documentation.config.json; else the current directory).",
    "  --from-stored-form <file>  Check an explicit stored-form (.fpk) scan file instead of <root>/scan.fpk.",
    "  --config <file>            The configuration (default: the workspace's .live-documentation.config.json",
    "                             when it has one, else the shipped defaults).",
    "  --root <path>              In place of the configuration's root.",
    "  --stack                    Print the full error stack trace on failure.",
    "  -v, --version              Print the engine's version.",
    "  -h, --help                 Print this help."
  ].join("\n");
}

function validateFileLinks(file: StoredFile, issues: LintIssue[]): void {
  for (const { target, kind } of absoluteLinks(file.authored)) {
    issues.push({
      file: file.codePath,
      message: kind === "web" ? `contains absolute link (${target})` : `contains absolute filesystem link (${target})`
    });
  }
}

/** Runs the `lint` CLI with explicit arguments (callable directly or via `live-documentation scan lint`). */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
  const args = parseArgs(argv);

  if (args.help) {
    console.log(usage());
    return;
  }

  if (args.version) {
    console.log(await packageVersion("engine"));
    return;
  }

  if (args.fromStoredForm !== undefined && args.root !== undefined) {
    throw new UsageError("--from-stored-form names an explicit scan file and cannot be combined with --root.");
  }

  let scanPath: string;
  if (args.fromStoredForm !== undefined) {
    scanPath = args.fromStoredForm;
  } else {
    const workspaceRoot = workspaceFolder(args.workspace);
    const configInput = await readConfiguration(workspaceRoot, args.configPath);
    if (args.root) {
      configInput.root = args.root;
    }
    const config = normalizeLiveDocumentationConfig({
      ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
      ...configInput
    });
    scanPath = storedFormPath(workspaceRoot, config);
  }

  const { scan } = await readStoredFormFile(scanPath);

  if (scan.files.length === 0) {
    console.log("live-documentation:lint — 0 file(s) validated");
    return;
  }

  const issues: LintIssue[] = [];
  const warnings: LintWarning[] = [];

  for (const file of scan.files) {
    validateFileLinks(file, issues);
  }

  let rows: { all: number; withoutAddress: number } | undefined;
  if (issues.length === 0) {
    const graph: LiveDocGraph = graphOf(scan);
    validateConnectivity(graph, warnings);
    rows = countAddresses(graph, warnings);
  }

  if (warnings.length > 0) {
    console.warn("\nLive Doc lint warnings:");
    for (const warning of warnings) {
      console.warn(`- ${sanitizeSingleLineTerminalText(warning.file)}: ${sanitizeTerminalText(warning.message)}`);
    }
  }

  if (issues.length > 0) {
    console.error("\nLive Doc lint failures:");
    for (const issue of issues) {
      console.error(`- ${sanitizeSingleLineTerminalText(issue.file)}: ${sanitizeSingleLineTerminalText(issue.message)}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`live-documentation:lint — ${scan.files.length} file(s) validated`);
  if (rows) {
    console.log(`live-documentation:lint — ${rows.withoutAddress} of ${rows.all} row(s) have no address of their own`);
  }
}

/**
 * Counts the rows that have no address of their own, by the engine's `rowsWithoutAddress`, the rule every command
 * resolves an address by: each shares its name with another row of its file, and nothing the scan records (kind,
 * holder, opening, parameter types) tells it from the others. Such a row can be named only with its group, so the
 * exact count is printed on every run, and the files and names are listed as a warning. It is a fact about the
 * scanned code or about what a reader records, not a fault of the scan: it never fails the lint.
 */
function countAddresses(graph: LiveDocGraph, warnings: LintWarning[]): { all: number; withoutAddress: number } {
  let all = 0;
  let withoutAddress = 0;
  const shared: string[] = [];
  for (const codePath of Object.keys(graph.files).sort()) {
    const file = graph.files[codePath];
    all += file.symbols.length;
    const byName = new Map<string, number>();
    for (const row of rowsWithoutAddress(file)) {
      byName.set(symbolName(row), (byName.get(symbolName(row)) ?? 0) + 1);
    }
    for (const [name, count] of [...byName].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
      withoutAddress += count;
      shared.push(`${sanitizeSingleLineTerminalText(codePath)}#${sanitizeSingleLineTerminalText(name)} (${count} rows)`);
    }
  }
  if (withoutAddress > 0) {
    const remaining = shared.length - MAX_SHARED_NAME_DISPLAY;
    const suffix = remaining > 0 ? ` ...and ${remaining} more` : "";
    warnings.push({
      file: "(graph)",
      message: `${withoutAddress} row(s) have no address of their own (each shares its name with another row of its file, and nothing recorded tells them apart):\n    - ${shared.slice(0, MAX_SHARED_NAME_DISPLAY).join("\n    - ")}${suffix}`
    });
  }
  return { all, withoutAddress };
}

/**
 * Validate graph connectivity: detect "islands" (code nodes with no dependencies and no dependents).
 *
 * Uses the engine's `fileGroups` so lint, `inspect --groups`, and the Knowledge Sources panel report one answer.
 */
function validateConnectivity(graph: LiveDocGraph, warnings: LintWarning[]): void {
  // Documents that nothing links are not dead code; skip them when warning about disconnected islands.
  const islands = fileGroups(graph).alone.filter((id) => !isDocumentArchetype(graph.files[id]));

  if (islands.length === 0) {
    return;
  }

  // Group islands by directory prefix for readability
  const byDirectory = new Map<string, string[]>();
  for (const island of islands) {
    const dir = path.dirname(island);
    if (!byDirectory.has(dir)) {
      byDirectory.set(dir, []);
    }
    byDirectory.get(dir)!.push(path.basename(island));
  }

  const sortedDirs = [...byDirectory.keys()].sort();

  let displayedCount = 0;
  const groupedIslands: string[] = [];

  for (const dir of sortedDirs) {
    const files = byDirectory.get(dir)!.sort();
    for (const file of files) {
      if (displayedCount >= MAX_ISLAND_DISPLAY) {
        break;
      }
      groupedIslands.push(`${sanitizeSingleLineTerminalText(dir)}/${sanitizeSingleLineTerminalText(file)}`);
      displayedCount++;
    }
    if (displayedCount >= MAX_ISLAND_DISPLAY) {
      break;
    }
  }

  const remaining = islands.length - displayedCount;
  const suffix = remaining > 0 ? ` ...and ${remaining} more` : "";

  warnings.push({
    file: "(graph)",
    message: `${islands.length} disconnected node(s) detected (no dependencies and no dependents):\n    - ${groupedIslands.join("\n    - ")}${suffix}`
  });
}

if (isDirectEntry("lint.ts")) {
  runCommand("live-documentation:lint", () => run());
}
