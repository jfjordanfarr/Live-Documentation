#!/usr/bin/env node
/**
 * Validates every staged Live Doc against the grammar, rejects absolute links,
 * warns on placeholder authored sections, and flags disconnected code files
 * (`npm run live-docs:lint`).
 *
 * Files are checked in deterministic path order and connectivity runs only when
 * every doc parses, using the engine's `fileGroups` so lint, `inspect`, and the
 * Explorer report the same island set.
 */

import { glob } from "glob";
import * as fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  isDocumentArchetype,
  normalizeLiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { hasMeaningfulAuthoredContent } from "@live-documentation/engine/live-docs/core";
import { LiveDocSyntaxError, authoredBlockOf, parseLiveDoc, type LiveDoc } from "@live-documentation/engine/live-docs/document";
import { deriveLiveDocGraph, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { fileGroups } from "@live-documentation/engine/live-docs/pathfind";

import { absoluteLinks } from "./absoluteLinks";
import { optionValue, packageVersion, readConfiguration, runCommand, UsageError, workspaceFolder } from "./cli";

/** Maximum number of islands to display before truncating */
const MAX_ISLAND_DISPLAY = 30;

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
  baseLayer?: string;
  extension?: string;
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
      case "--base-layer": {
        parsed.baseLayer = optionValue(argv, ++index, current);
        break;
      }
      case "--extension": {
        parsed.extension = optionValue(argv, ++index, current);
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
  return [
    "Usage: npm run live-docs:lint -- [options]",
    "",
    "Checks that every Live Doc parses and that its links are relative, and warns about authored",
    "sections still to be written and files with no dependencies and no dependents.",
    "",
    "Options:",
    "  --workspace <path>     The folder whose docs to check (default: the nearest folder, from the current",
    "                         directory up, that holds a .live-docs.config.json; else the current directory).",
    "  --config <file>        The configuration (default: the workspace's .live-docs.config.json",
    "                         when it has one, else the shipped defaults).",
    "  --root <path>          In place of the configuration's root.",
    "  --base-layer <name>    In place of the configuration's baseLayer.",
    "  --extension <suffix>   In place of the configuration's extension.",
    "  -v, --version          Print the engine's version.",
    "  -h, --help             Print this help."
  ].join("\n");
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    console.log(usage());
    return;
  }

  if (args.version) {
    console.log(await packageVersion("engine"));
    return;
  }

  const workspaceRoot = workspaceFolder(args.workspace);

  const configInput = await readConfiguration(workspaceRoot, args.configPath);

  if (args.root) {
    configInput.root = args.root;
  }
  if (args.baseLayer) {
    configInput.baseLayer = args.baseLayer;
  }
  if (args.extension) {
    configInput.extension = args.extension;
  }

  const config = normalizeLiveDocumentationConfig({
    ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    ...configInput
  });

  const docGlob = path.join(
    config.root,
    config.baseLayer,
    "**",
    `*${config.extension}`
  );
  const files = await glob(docGlob, {
    cwd: workspaceRoot,
    absolute: true,
    nodir: true,
    // A hidden file's doc lives under a hidden path segment (`.vscode/settings.json`).
    dot: true,
    windowsPathsNoEscape: true
  });

  if (files.length === 0) {
    console.log("live-docs:lint — no staged Live Docs found");
    return;
  }

  const issues: LintIssue[] = [];
  const warnings: LintWarning[] = [];
  const docs: Array<{ docPath: string; doc: LiveDoc }> = [];

  // Read together, judged in the order of their paths, so that the same docs give the same report every run (until
  // 2026-11-22 the warnings came in the order the reads finished, which changed from run to run).
  const relativePaths = files.map((absolutePath) => path.relative(workspaceRoot, absolutePath).split(path.sep).join("/"));
  const contents = await Promise.all(files.map((absolutePath) => fs.readFile(absolutePath, "utf8")));
  const order = relativePaths.map((_, index) => index).sort((a, b) => (relativePaths[a] < relativePaths[b] ? -1 : relativePaths[a] > relativePaths[b] ? 1 : 0));
  for (const index of order) {
    const relativePath = relativePaths[index];
    const content = contents[index];
    const doc = validateStructure(relativePath, content, issues);
    if (doc) {
      docs.push({ docPath: relativePath, doc });
    }
    validateAuthoredSections(relativePath, content, warnings);
    validateRelativeLinks(relativePath, content, issues);
  }

  // The graph is derived only from docs the grammar accepted; a structural failure is reported on its own.
  if (issues.length === 0) {
    validateConnectivity(deriveLiveDocGraph(docs, config), warnings);
  }

  if (warnings.length > 0) {
    console.warn("\nLive Doc lint warnings:");
    for (const warning of warnings) {
      console.warn(`- ${warning.file}: ${warning.message}`);
    }
  }

  if (issues.length > 0) {
    console.error("\nLive Doc lint failures:");
    for (const issue of issues) {
      console.error(`- ${issue.file}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(`live-docs:lint — ${files.length} file(s) validated`);
}

/** Parses the doc through the grammar, recording a refusal as an issue. */
function validateStructure(file: string, content: string, issues: LintIssue[]): LiveDoc | undefined {
  try {
    return parseLiveDoc(content);
  } catch (error) {
    if (!(error instanceof LiveDocSyntaxError)) {
      throw error;
    }
    issues.push({ file, message: error.message });
    return undefined;
  }
}

function validateAuthoredSections(
  file: string,
  content: string,
  warnings: LintWarning[]
): void {
  const block = authoredBlockOf(content);

  const missingPieces: string[] = [];

  const purpose = extractSubsection(block, "Purpose");
  if (!purpose) {
    missingPieces.push("Purpose heading missing");
  } else if (!hasMeaningfulSubsection(purpose, [
    "_pending authored purpose_",
    "_pending purpose_",
    "_pending_"
  ])) {
    missingPieces.push("Purpose content pending");
  }

  const notes = extractSubsection(block, "Notes");
  if (!notes) {
    missingPieces.push("Notes heading missing");
  } else if (!hasMeaningfulSubsection(notes, [
    "_pending notes_",
    "_pending_"
  ])) {
    missingPieces.push("Notes content pending");
  }

  if (missingPieces.length > 0) {
    warnings.push({
      file,
      message: `Authored sections missing content: ${missingPieces.join(", ")}`
    });
    return;
  }

  if (!hasMeaningfulAuthoredContent(block)) {
    warnings.push({
      file,
      message: "Authored block still uses placeholder content"
    });
  }
}

function validateRelativeLinks(file: string, content: string, issues: LintIssue[]): void {
  // Read by the markdown link rule: a link's shape described in a code span is not a link (2026-11-19).
  for (const { target, kind } of absoluteLinks(content)) {
    issues.push({ file, message: kind === "web" ? `contains absolute link (${target})` : `contains absolute filesystem link (${target})` });
  }
}

/**
 * Validate graph connectivity: detect "islands" (nodes with no dependencies and no dependents).
 * Islands may indicate:
 * - Missing adapter detection for the file's language
 * - Cruft from deleted infrastructure
 * - Truly standalone utility files (rare)
 *
 * The islands are the files the engine's `fileGroups` calls alone, the same set `inspect --groups` prints and the
 * Knowledge Sources panel lists, so that the three give one answer (2026-11-02; before, the lint counted the files
 * with no outbound and no inbound edge itself, the same set by a second computation).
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

  // Sort directories alphabetically
  const sortedDirs = [...byDirectory.keys()].sort();

  // Build grouped output
  let displayedCount = 0;
  const groupedIslands: string[] = [];
  
  for (const dir of sortedDirs) {
    const files = byDirectory.get(dir)!.sort();
    for (const file of files) {
      if (displayedCount >= MAX_ISLAND_DISPLAY) {
        break;
      }
      groupedIslands.push(`${dir}/${file}`);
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

function extractSubsection(block: string, heading: string): string | undefined {
  const regex = new RegExp(`###\\s+${heading}\\s*\r?\n`, "i");
  const match = regex.exec(block);
  if (!match || match.index === undefined) {
    return undefined;
  }

  const start = match.index + match[0].length;
  const remainder = block.slice(start);
  const nextHeading = /\r?\n###\s+/i.exec(remainder);
  const end = nextHeading ? start + nextHeading.index : block.length;

  return block.slice(start, end).trim();
}

function hasMeaningfulSubsection(section: string, placeholders: string[]): boolean {
  const trimmed = section.trim();
  if (!trimmed) {
    return false;
  }

  const normalized = trimmed.toLowerCase();
  for (const placeholder of placeholders) {
    if (normalized === placeholder) {
      return false;
    }
  }

  return true;
}

runCommand("live-docs:lint", main);