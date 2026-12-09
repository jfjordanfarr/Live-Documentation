#!/usr/bin/env node
/**
 * Generates Live Docs, the derived graph index, and optional `.fpk` stored-form
 * packs (`npm run live-docs:generate`), or checks mirror freshness under `--check`.
 *
 * Resolves workspace configuration and `--leave-out` / `--cache` flags, verifies
 * any written `.fpk` through `readScan`, and reports unsupported file kinds,
 * non-UTF-8 reads, unread lines, and machine vs. tool failures separately.
 */

import * as fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  type LiveDocumentationConfig,
  type LiveDocumentationConfigInput,
  isUnsupported,
  normalizeLiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { lineSpansWords, NOT_READ, PARTLY_READ } from "@live-documentation/engine/live-docs/document";
import { machineFailure } from "@live-documentation/engine/live-docs/processMark";
import { compareText } from "@live-documentation/engine/tooling/compareText";
import { readScan } from "@live-documentation/stored-form";

import { generateLiveDocs, type LiveDocGeneratorResult } from "../../packages/generator/src/generator";
import { gitIgnoresUnasked, invocationFolder, optionValue, packageVersion, readConfiguration, runCommand, stackOf, stackWanted, typedPath, UsageError, workspaceFolder } from "./cli";

interface ParsedArgs {
  help: boolean;
  version: boolean;
  workspace?: string;
  root?: string;
  baseLayer?: string;
  extension?: string;
  globs: string[];
  include: string[];
  configPath?: string;
  leaveOutFile?: string;
  ignoreCaseFlag: boolean;
  caseSensitiveFlag: boolean;
  storedFormFile?: string;
  storedFormOnly: boolean;
  dryRun: boolean;
  check: boolean;
  changedOnly: boolean;
  cacheFile?: string;
  noCache: boolean;
  /** Whether `--verbose` asks for the subjects of what the readers left undrawn, after each reason's count. */
  verbose: boolean;
}

type ChangeCounts = Record<"created" | "updated" | "unchanged" | "skipped", number>;

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    help: false,
    version: false,
    globs: [],
    include: [],
    ignoreCaseFlag: false,
    caseSensitiveFlag: false,
    storedFormOnly: false,
    dryRun: false,
    check: false,
    changedOnly: false,
    noCache: false,
    verbose: false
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

      case "--glob": {
        parsed.globs.push(optionValue(argv, ++index, current));
        break;
      }

      case "--include": {
        parsed.include.push(optionValue(argv, ++index, current));
        break;
      }

      case "--config": {
        parsed.configPath = optionValue(argv, ++index, current);
        break;
      }

      case "--leave-out": {
        parsed.leaveOutFile = optionValue(argv, ++index, current);
        break;
      }

      case "--ignore-case": {
        parsed.ignoreCaseFlag = true;
        break;
      }

      case "--case-sensitive": {
        parsed.caseSensitiveFlag = true;
        break;
      }

      case "--stored-form": {
        parsed.storedFormFile = optionValue(argv, ++index, current);
        break;
      }

      case "--stored-form-only": {
        parsed.storedFormOnly = true;
        break;
      }

      case "--dry-run": {
        parsed.dryRun = true;
        break;
      }

      case "--check": {
        parsed.check = true;
        break;
      }

      case "--verbose": {
        parsed.verbose = true;
        break;
      }

      case "--changed": {
        parsed.changedOnly = true;
        break;
      }

      case "--cache": {
        parsed.cacheFile = optionValue(argv, ++index, current);
        break;
      }

      case "--no-cache": {
        parsed.noCache = true;
        break;
      }

      default: {
        if (current.startsWith("-")) {
          throw new UsageError(`${current} is not an option.`);
        }

        // Treat bare arguments as glob patterns
        const candidate = current.trim();
        if (candidate) {
          parsed.globs.push(candidate);
        }
      }
    }
  }

  if (!parsed.help && !parsed.version) {
    if (parsed.ignoreCaseFlag && parsed.caseSensitiveFlag) {
      throw new UsageError("Use either --ignore-case or --case-sensitive, not both.");
    }
    if (parsed.storedFormOnly && parsed.storedFormFile === undefined) {
      throw new UsageError("--stored-form-only requires --stored-form <file>.");
    }
    if (parsed.noCache && parsed.cacheFile !== undefined) {
      throw new UsageError("Use either --cache <file> or --no-cache, not both.");
    }
  }

  return parsed;
}

function usage(): string {
  return `Usage: npm run live-docs:generate -- [options] [glob ...]\n\n` +
    `Writes a Live Doc for each file of the workspace, and the graph index beside them.\n\n` +
    `Options:\n` +
    `  --workspace <path>        The folder to document (default: the nearest folder, from the current\n` +
    `                            directory up, that holds a .live-docs.config.json; else the current directory).\n` +
    `  --config <file>           The configuration (default: the workspace's .live-docs.config.json\n` +
    `                            when it has one, else the shipped defaults).\n` +
    `  --root <path>             In place of the configuration's root.\n` +
    `  --base-layer <name>       In place of the configuration's baseLayer.\n` +
    `  --extension <suffix>      In place of the configuration's extension (default .md).\n` +
    `  --glob <pattern>          Which files receive docs, in place of the configuration's glob (can\n` +
    `                            repeat); an argument that is not an option is taken as one too.\n` +
    `  --include <pattern>       Write only this file or glob, resolved against the whole workspace (can repeat).\n` +
    `  --leave-out <file>        Read a one-list leave-out file (.gitignore syntax), bypassing git ignore rules.\n` +
    `  --ignore-case             Match --leave-out pattern names without regard to case.\n` +
    `  --case-sensitive          Match --leave-out pattern names with regard to case (default).\n` +
    `  --stored-form <file>      Also write the compact binary stored form (.fpk) to <file>.\n` +
    `  --stored-form-only        With --stored-form <file>, write only the stored form and skip markdown docs.\n` +
    `  --dry-run                 Report what would change; write nothing.\n` +
    `  --check                   Exit 1 when docs would be created, changed or deleted; write nothing.\n` +
    `  --changed                 Only the files git reports as changed.\n` +
    `  --cache <file>            Read and write the per-file extraction cache at <file>.\n` +
    `  --no-cache                Ignore and do not write the per-file extraction cache.\n` +
    `  --verbose                 After each reason a reader gave for what it left undrawn, list the subjects.\n` +
    `  -v, --version             Print the generator's version.\n` +
    `  -h, --help                Print this help.\n` +
    `\nExamples:\n` +
    `  npm run live-docs:generate\n` +
    `  npm run live-docs:generate -- --dry-run --changed\n` +
    `  npm run live-docs:generate -- --include "scripts/live-docs/*.ts" --dry-run\n` +
    `  npm run live-docs:generate -- --leave-out .live-docs-leave-out --stored-form scan.fpk --stored-form-only`;
}

/**
 * The kinds of the unsupported files among `records`, those whose doc's archetype says no reader read them
 * ({@link isUnsupported}) excluding files with `unreadLines` (which are reported apart under `Partly read` /
 * `Not read`), with how many of each, most first: so that a person learns what the map does not cover,
 * where each such doc says it only for itself. A kind is the extension, of any case, as first spelled
 * (`.SqlDataProvider`), or the whole name of a file without one (`Dockerfile`, `.gitignore`). Pictures, fonts and
 * recordings are not among them: they hold nothing a reader could find.
 */
function unsupportedKinds(
  records: LiveDocGeneratorResult["files"],
  withUnreadLines: ReadonlySet<string> = new Set()
): Array<{ kind: string; count: number }> {
  const kinds = new Map<string, { kind: string; count: number }>();
  for (const { sourcePath, archetype } of records) {
    if (!isUnsupported({ archetype }) || withUnreadLines.has(sourcePath)) {
      continue;
    }
    const name = sourcePath.slice(sourcePath.lastIndexOf("/") + 1);
    const dot = name.lastIndexOf(".");
    const kind = dot > 0 ? name.slice(dot) : name;
    const tally = kinds.get(kind.toLowerCase()) ?? { kind, count: 0 };
    tally.count += 1;
    kinds.set(kind.toLowerCase(), tally);
  }
  return [...kinds.values()].sort((a, b) => b.count - a.count || compareText(a.kind, b.kind));
}

/** A count of files in words: "1 file", "12 files". */
function files(count: number): string {
  return `${count} file${count === 1 ? "" : "s"}`;
}

/** Up to ten paths, then how many more. */
function listed(paths: readonly string[]): string {
  const shown = paths.slice(0, 10).join(", ");
  return paths.length > 10 ? `${shown}, +${paths.length - 10} more` : shown;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function normalizeRelativeFolder(folder: string): string {
  return folder.replace(/\\/gu, "/").replace(/^(?:\.\/|\/)+/u, "").replace(/\/+$/u, "");
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    console.log(usage());
    return;
  }

  if (args.version) {
    console.log(await packageVersion("generator"));
    return;
  }

  const workspaceRoot = workspaceFolder(args.workspace);
  // Said when the workspace is not where the command was run, since the docs are written there.
  if (args.workspace === undefined && workspaceRoot !== invocationFolder()) {
    console.log(`[live-docs] Mapping ${workspaceRoot}, the nearest folder above ${invocationFolder()} that holds a .live-docs.config.json.`);
  }
  if (args.leaveOutFile === undefined) {
    const ignores = gitIgnoresUnasked(workspaceRoot);
    if (ignores !== undefined) {
      if ("warning" in ignores) {
        console.warn(`[live-docs] ${ignores.warning}`);
      } else {
        console.log(`[live-docs] ${ignores.note}`);
      }
    }
  }

  // The file given, else the workspace's own configuration, as every command reads it; without either, the defaults.
  const configInput: LiveDocumentationConfigInput = await readConfiguration(workspaceRoot, args.configPath);

  if (args.root) {
    configInput.root = args.root;
  }

  if (args.baseLayer) {
    configInput.baseLayer = args.baseLayer;
  }

  if (args.extension) {
    configInput.extension = args.extension;
  }

  if (args.globs.length > 0) {
    configInput.glob = args.globs;
  }

  const normalizedConfig: LiveDocumentationConfig = normalizeLiveDocumentationConfig({
    ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    ...configInput
  });

  let leaveOutOption: { list: string; ignoreCase: boolean; ownOutput: string[] } | undefined;
  if (args.leaveOutFile !== undefined) {
    const leaveOutPath = typedPath(args.leaveOutFile);
    let list: string;
    try {
      list = await fs.readFile(leaveOutPath, "utf8");
    } catch (error) {
      throw new Error(
        `cannot read leave-out list at ${leaveOutPath}: ${error instanceof Error ? error.message : String(error)}`,
        { cause: error }
      );
    }
    const ownOutputFolder = normalizeRelativeFolder(normalizedConfig.root);
    leaveOutOption = {
      list,
      ignoreCase: args.ignoreCaseFlag,
      ownOutput: ownOutputFolder ? [ownOutputFolder] : []
    };
  }

  const storedFormOption = args.storedFormFile !== undefined
    ? {
        scanner: `live-documentation ${await packageVersion("generator")}`,
        skipMarkdownOutput: args.storedFormOnly
      }
    : undefined;

  const includePatterns = args.include
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((pattern) => {
      if (path.isAbsolute(pattern)) {
        const relative = path.relative(workspaceRoot, pattern);
        return relative.startsWith("..") ? pattern : relative;
      }
      return pattern;
    });

  const layer4Result = await generateLiveDocs({
    workspaceRoot,
    config: normalizedConfig,
    dryRun: args.dryRun || args.check,
    changedOnly: args.changedOnly,
    include: includePatterns,
    ...(leaveOutOption !== undefined ? { leaveOut: leaveOutOption } : {}),
    ...(storedFormOption !== undefined ? { storedForm: storedFormOption } : {}),
    ...(args.noCache ? { cache: false } : args.cacheFile !== undefined ? { cache: typedPath(args.cacheFile) } : {})
  });

  if (args.storedFormFile !== undefined && layer4Result.storedFormBytes !== undefined) {
    const verified = await readScan(layer4Result.storedFormBytes);
    if (!verified.ok) {
      throw new Error(`Live Documentation wrote a stored form that its own reader refuses: ${verified.reason}`);
    }
    const storedFormPath = typedPath(args.storedFormFile);
    const sizeText = formatBytes(layer4Result.storedFormBytes.byteLength);
    if (args.dryRun || args.check) {
      console.log(`[live-docs] Would write stored form to ${storedFormPath} (${sizeText}).`);
    } else {
      await fs.mkdir(path.dirname(storedFormPath), { recursive: true });
      await fs.writeFile(storedFormPath, layer4Result.storedFormBytes);
      console.log(`[live-docs] Wrote stored form to ${storedFormPath} (${sizeText}).`);
    }
  }

  const layer4Counts = layer4Result.files.reduce<ChangeCounts>(
    (acc, record) => {
      acc[record.change] += 1;
      return acc;
    },
    { created: 0, updated: 0, unchanged: 0, skipped: 0 }
  );

  const dryRunSuffix = args.check ? " (check)" : args.dryRun ? " (dry-run)" : "";
  console.log(
    `[live-docs] Base layer processed ${layer4Result.processed} file(s)${dryRunSuffix}: ${layer4Counts.created} created, ${layer4Counts.updated} updated, ${layer4Counts.unchanged} unchanged, ${layer4Counts.skipped} skipped, ${layer4Result.deleted} deleted.`
  );

  const createdLayer4Docs = layer4Result.files.filter((record) => record.change === "created");
  const deletedLayer4Docs = layer4Result.deletedFiles;

  const MAX_LISTED = 10;
  const verb = args.dryRun || args.check ? "Would create" : "Created";

  if (!args.storedFormOnly && createdLayer4Docs.length > 0) {
    const listed = createdLayer4Docs
      .slice(0, MAX_LISTED)
      .map((record) => record.docPath ?? record.sourcePath);
    const remainder = createdLayer4Docs.length - listed.length;
    const suffix = remainder > 0 ? `, +${remainder} more` : "";
    console.log(`[live-docs] ${verb} ${createdLayer4Docs.length} Live Doc(s): ${listed.join(", ")}${suffix}`);
  }

  if (deletedLayer4Docs.length > 0) {
    const listed = deletedLayer4Docs.slice(0, MAX_LISTED);
    const remainder = deletedLayer4Docs.length - listed.length;
    const suffix = remainder > 0 ? `, +${remainder} more` : "";
    const deleteVerb = args.dryRun || args.check ? "Would delete" : "Deleted";
    console.log(`[live-docs] ${deleteVerb} ${deletedLayer4Docs.length} Live Doc(s): ${listed.join(", ")}${suffix}`);
  }

  const unreadPaths = new Set(layer4Result.unreadLines.map(({ sourcePath }) => sourcePath));
  const unsupported = unsupportedKinds(
    layer4Result.files.filter((record) => record.change !== "skipped"),
    unreadPaths
  );
  if (unsupported.length > 0) {
    console.log(`[live-docs] Unsupported, so their docs hold no symbols or links: ${unsupported.map(({ kind, count }) => `${count} ${kind}`).join(", ")}.`);
  }

  // Which rule read the files' text, when not UTF-8, so that a person learns their files were read by a rule and not by luck.
  const { readings } = layer4Result;
  if (readings.utf16.length > 0) {
    console.log(`[live-docs] ${files(readings.utf16.length)} read as UTF-16: ${listed(readings.utf16)}.`);
  }
  if (readings.windows1252.length > 0) {
    console.log(`[live-docs] ${files(readings.windows1252.length)} read as Windows-1252, since ${readings.windows1252.length === 1 ? "it is" : "they are"} not UTF-8: ${listed(readings.windows1252)}.`);
  }
  if (readings.unread.length > 0) {
    console.warn(`[live-docs] ${files(readings.unread.length)} not read, since ${readings.unread.length === 1 ? "its bytes are" : "their bytes are"} not text in UTF-8, UTF-16 or Windows-1252: ${readings.unread.map(({ sourcePath, reason }) => `${sourcePath} (${reason})`).join("; ")}.`);
  }

  // The files whose reader could not read some of their lines, each by name with those lines, as their docs say
  // (`Unread Lines`): a file the reader could not read is never shown as one that declares and uses nothing (2026-12-04).
  // A file its reader read none of is listed apart, as not read, and not among the partly read (2026-12-04).
  const partly = layer4Result.unreadLines.filter(({ whole }) => !whole);
  const notRead = layer4Result.unreadLines.filter(({ whole }) => whole);
  if (partly.length > 0) {
    console.log(`[live-docs] ${PARTLY_READ}, so their docs name the lines their reader could not read: ${partly.map(({ sourcePath, lines }) => `${sourcePath} (${lineSpansWords(lines)})`).join("; ")}.`);
  }
  if (notRead.length > 0) {
    console.log(`[live-docs] ${NOT_READ}, so their docs say their reader read none of their lines: ${notRead.map(({ sourcePath, lines }) => `${sourcePath} (${lineSpansWords(lines)})`).join("; ")}.`);
  }

  // What the readers said they left undrawn, a line a reason with its count; its subjects with --verbose.
  for (const { reason, subjects } of layer4Result.notices) {
    console.log(`[live-docs] ${reason}: ${subjects.length}${args.verbose ? `: ${subjects.join("; ")}` : ""}.`);
  }

  // The files the run could not map, each by its source path and the reason; the rest of the map was written. A file
  // that failed for a cause of the machine's (a permission refused, too many open files, a full disk) is said apart:
  // neither it nor the tool is at fault, and the system's reason says what to mend (since 2026-11-20).
  const unreadable = layer4Result.failed.filter(({ error }) => machineFailure(error));
  const unmapped = layer4Result.failed.filter(({ error }) => !machineFailure(error));
  const named = (failures: typeof layer4Result.failed): void => {
    for (const { sourcePath, reason, error } of failures) {
      console.error(`  ${sourcePath}: ${reason}`);
      // Under --stack, where it failed: the stack of the error the run went on past, and of each that caused it.
      if (stackWanted()) console.error(stackOf(error).replace(/^/gmu, "    "));
    }
  };
  if (unreadable.length > 0) {
    const one = unreadable.length === 1;
    console.error(`[live-docs] Could not read ${files(unreadable.length)}, or something ${one ? "it needs" : "they need"}, and went on without ${one ? "it" : "them"}; the rest of the map was written. The system's reason:`);
    named(unreadable);
  }
  if (unmapped.length > 0) {
    console.error(`[live-docs] Could not map ${files(unmapped.length)}; the rest of the map was written. The fault is Live Documentation's, not the file's; to leave a file out until it is mended, name it in the configuration's "exclude".`);
    named(unmapped);
  }
  if (layer4Result.failed.length > 0) process.exitCode = 1;

  if (args.check && (layer4Result.written > 0 || layer4Result.deleted > 0)) {
    console.error(`Live Docs differ from source: ${layer4Counts.created} would be created, ${layer4Counts.updated} updated, ${layer4Result.deleted} deleted. Run live-docs:generate and commit the result.`);
    process.exitCode = 1;
  }
}

runCommand("live-docs:generate", main);
