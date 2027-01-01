#!/usr/bin/env node
/**
 * Generates the workspace's compact binary stored-form scan (`<root>/scan.fpk`
 * by default, or `--stored-form <file>`) via `npm run live-documentation:generate`, or
 * checks scan freshness against disk under `--check`.
 *
 * Resolves workspace configuration and `--leave-out` / `--cache` flags, verifies
 * written `.fpk` output through `readScan`, and reports unsupported file kinds,
 * non-UTF-8 reads, unread lines, and machine vs. tool failures separately.
 *
 * Says aloud where a scan would have reached past the folder it was given: how
 * many links led out of the folder and were not followed, and that it will not
 * write through an output folder that is itself a link to another place.
 *
 * A scan made with `--leave-out` records in its head what the list left out,
 * as counts, by the same wording the scanning page uses (`leftOutRecord`). A
 * scan made without a list records what git's ignore rules and the
 * configuration's `exclude` left out, which the generator counts as it walks.
 */

import * as fs from "node:fs/promises";
import path from "node:path";
import process from "node:process";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  LIVE_DOCUMENTATION_CONFIG_FILENAME,
  LIVE_DOCUMENTATION_LOG_PREFIX,
  type LiveDocumentationConfig,
  type LiveDocumentationConfigInput,
  isUnsupported,
  normalizeConfigRoot,
  normalizeLiveDocumentationConfig,
  storedFormPath
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { lineSpansWords, NOT_READ, PARTLY_READ } from "@live-documentation/engine/live-docs/document";
import { machineFailure } from "@live-documentation/engine/live-docs/processMark";
import { bundledAssetsDir, isBundledCli } from "@live-documentation/engine/tooling/cliBundle";
import { compareText } from "@live-documentation/engine/tooling/compareText";
import { createFileHostLeaveOutSource, createLeaveOutSession, leftOutRecord } from "@live-documentation/engine/tooling/leaveOutModel";
import { assertNoSymlinkWithin, linksNotFollowed, NODE_FILE_HOST } from "@live-documentation/engine/tooling/nodeHost";
import { globOf } from "@live-documentation/engine/tooling/workspaceWalk";
import { generateLiveDocs, type LiveDocGeneratorResult } from "@live-documentation/generator/generator";
import { readScan, type LeftOut } from "@live-documentation/stored-form";

import { getCommandInvocation, gitIgnoresUnasked, invocationFolder, isDirectEntry, optionValue, packageVersion, readConfiguration, readLeaveOutFile, runCommand, sanitizeSingleLineTerminalText, sanitizeTerminalText, scanCommand, stackOf, stackWanted, typedPath, UsageError, workspaceFolder } from "./cli";

interface ParsedArgs {
  help: boolean;
  version: boolean;
  workspace?: string;
  root?: string;
  globs: string[];
  include: string[];
  configPath?: string;
  leaveOutFile?: string;
  ignoreCaseFlag: boolean;
  caseSensitiveFlag: boolean;
  storedFormFile?: string;
  dryRun: boolean;
  check: boolean;
  changedOnly: boolean;
  cacheFile?: string;
  noCache: boolean;
  /** Whether `--verbose` asks for the subjects of what the readers left undrawn, after each reason's count. */
  verbose: boolean;
}

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = {
    help: false,
    version: false,
    globs: [],
    include: [],
    ignoreCaseFlag: false,
    caseSensitiveFlag: false,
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
    if (parsed.noCache && parsed.cacheFile !== undefined) {
      throw new UsageError("Use either --cache <file> or --no-cache, not both.");
    }
  }

  return parsed;
}

/**
 * What is named on the command line, as patterns. A folder is none: `scan .` and `scan src` mean what is in it, and taken as
 * patterns they matched nothing. Until January 1, 2027 an empty scan was written then and called a success. A name that is
 * there is meant as it is written, be it `app/(shop)/[id]`.
 */
async function patternsOf(named: readonly string[], workspaceRoot: string): Promise<string[]> {
  return Promise.all(named.map(async (one) => {
    const absolute = path.resolve(invocationFolder(), one), found = await fs.stat(absolute).catch(() => undefined);
    if (!found) return one;
    const inside = path.relative(workspaceRoot, absolute).split(path.sep).join("/"), isFolder = found.isDirectory();
    if (inside === ".." || inside.startsWith("../") || path.isAbsolute(inside)) throw new UsageError(isFolder ? `${one} is a folder outside ${workspaceRoot}. To scan it: --workspace ${one}` : `${one} is a file outside ${workspaceRoot}.`);
    return isFolder ? `${inside && `${globOf(inside)}/`}**/*` : globOf(inside);
  }));
}

function usage(): string {
  const bare = scanCommand();
  const cmd = getCommandInvocation() ?? "npm run live-documentation:generate --";
  return `Usage: ${cmd} [options] [glob ...]\n\n` +
    `Scans the workspace and writes the compact binary stored form (<root>/scan.fpk by default).\n\n` +
    `Options:\n` +
    `  --workspace <path>        The folder to scan (default: the nearest folder, from the current\n` +
    `                            directory up, that holds a ${LIVE_DOCUMENTATION_CONFIG_FILENAME}; else the current directory).\n` +
    `  --config <file>           The configuration (default: the workspace's ${LIVE_DOCUMENTATION_CONFIG_FILENAME}\n` +
    `                            when it has one, else the shipped defaults).\n` +
    `  --root <path>             In place of the configuration's root (controls <root>/scan.fpk and <root>/cache/).\n` +
    `  --glob <pattern>          Which files to scan, in place of the configuration's glob (can\n` +
    `                            repeat); an argument that is not an option is taken as one too,\n` +
    `                            and a folder, such as . or src, as all there is in it.\n` +
    `  --include <pattern>       Include only this file or glob, resolved against the whole workspace (can repeat).\n` +
    `  --leave-out <file>        Read a one-list leave-out file (.gitignore syntax), bypassing git ignore rules.\n` +
    `  --ignore-case             Match --leave-out pattern names without regard to case (default on Windows).\n` +
    `  --case-sensitive          Match --leave-out pattern names with regard to case (default elsewhere).\n` +
    `  --stored-form <file>      Write the compact binary stored form (.fpk) to <file> instead of <root>/scan.fpk.\n` +
    `  --dry-run                 Scan in memory and report summary stats; write nothing.\n` +
    `  --check                   Compare a fresh scan against the existing .fpk on disk without writing; exit 1 if missing or different.\n` +
    `  --changed                 Only the files that differ from the last commit.\n` +
    `  --cache <file>            Read and write the per-file extraction cache at <file>.\n` +
    `  --no-cache                Ignore and do not write the per-file extraction cache.\n` +
    `  --verbose                 After each reason a reader gave for what it left undrawn, list the subjects.\n` +
    `  --stack                   Print the full error stack trace on failure.\n` +
    `  -v, --version             Print the generator's version.\n` +
    `  -h, --help                Print this help.\n` +
    `\nExamples:\n` +
    `  ${bare}\n` +
    `  ${cmd} --dry-run --changed\n` +
    `  ${cmd} --check\n` +
    `  ${cmd} --leave-out .live-documentation-leave-out --stored-form scan.fpk`;
}

/**
 * The kinds of the unsupported files among `records`, those whose archetype says no reader read them
 * ({@link isUnsupported}) excluding files with `unreadLines` (which are reported apart under `Partly read` /
 * `Not read`), with how many of each, most first.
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

/** Up to ten paths, escaped for single-line terminal output, then how many more. */
function listed(paths: readonly string[]): string {
  const shown = paths.slice(0, 10).map(sanitizeSingleLineTerminalText).join(", ");
  return paths.length > 10 ? `${shown}, +${paths.length - 10} more` : shown;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Refuses an output folder that is a symbolic link, or lies beyond one: the scan and its cache would be written
 * wherever the link leads, outside the folder being scanned, and a scanned folder can carry such a link with it. A
 * root that is absolute or climbs out is refused by {@link normalizeConfigRoot}; one that does not exist yet is made as
 * an ordinary folder.
 */
async function refuseOutputThroughALink(workspaceRoot: string, root: string): Promise<void> {
  const relative = normalizeConfigRoot(root);
  await assertNoSymlinkWithin(
    workspaceRoot,
    path.join(workspaceRoot, relative),
    "the output folder",
    "so the scan would be written outside the folder it scans"
  );
}

/** Runs the `generate` / `scan` CLI with explicit argument tokens (used by both `bin.ts` and direct script execution). */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
  const args = parseArgs(argv);

  if (args.help) {
    console.log(usage());
    return;
  }

  if (args.version) {
    console.log(await packageVersion("generator"));
    return;
  }

  // Fail before scanning or writing anything when the compiled CLI was copied without its sibling `assets/` folder.
  if (isBundledCli()) {
    bundledAssetsDir("scan");
  }

  const workspaceRoot = workspaceFolder(args.workspace);
  // Said when the workspace is not where the command was run, since the scan is written there.
  if (args.workspace === undefined && workspaceRoot !== invocationFolder()) {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} Mapping ${sanitizeSingleLineTerminalText(workspaceRoot)}, the nearest folder above ${sanitizeSingleLineTerminalText(invocationFolder())} that holds a ${LIVE_DOCUMENTATION_CONFIG_FILENAME}.`);
  }
  if (args.leaveOutFile === undefined) {
    const ignores = gitIgnoresUnasked(workspaceRoot);
    if (ignores !== undefined) {
      if ("warning" in ignores) {
        console.warn(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${ignores.warning}`);
      } else {
        console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${ignores.note}`);
      }
    }
  }

  // The file given, else the workspace's own configuration, as every command reads it; without either, the defaults.
  const configInput: LiveDocumentationConfigInput = await readConfiguration(workspaceRoot, args.configPath);

  if (args.root) {
    configInput.root = args.root;
  }

  if (args.globs.length > 0) {
    configInput.glob = await patternsOf(args.globs, workspaceRoot);
  }

  const normalizedConfig: LiveDocumentationConfig = normalizeLiveDocumentationConfig({
    ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    ...configInput
  });

  let leaveOutOption: { list: string; ignoreCase: boolean; ownOutput: string[] } | undefined;
  if (args.leaveOutFile !== undefined) {
    const list = await readLeaveOutFile(args.leaveOutFile);
    const ownOutputFolder = normalizeConfigRoot(normalizedConfig.root);
    leaveOutOption = {
      list,
      // As `leave-out` reads the same list, so that what a person previews there is what the scan applies: names
      // without regard to case on Windows, whose disks do not tell case apart, unless a flag says.
      ignoreCase: args.ignoreCaseFlag ? true : args.caseSensitiveFlag ? false : process.platform === "win32",
      ownOutput: ownOutputFolder ? [ownOutputFolder] : []
    };
  }

  await refuseOutputThroughALink(workspaceRoot, normalizedConfig.root);

  const targetStoredFormPath = args.storedFormFile !== undefined
    ? typedPath(args.storedFormFile)
    : path.resolve(storedFormPath(workspaceRoot, normalizedConfig));

  const scanner = `live-documentation ${await packageVersion("generator")}`;

  // What the list leaves out of this folder, for the scan's head: counted by the model the scanning page counts with,
  // over the same list, case rule and output folders the scan itself is given, so the record is of this scan. The
  // tool's own output is not in it: this command makes that folder, and a record of it would make a folder's first
  // scan differ from its second, and `--check` fail after the first. Counted for a dry run and a check too, which
  // write nothing and must come to the same scan.
  let leftOut: LeftOut[] | undefined;
  if (leaveOutOption !== undefined) {
    const session = createLeaveOutSession({
      source: createFileHostLeaveOutSource(NODE_FILE_HOST, workspaceRoot),
      list: leaveOutOption.list,
      ignoreCase: leaveOutOption.ignoreCase,
      ownOutput: leaveOutOption.ownOutput,
      yieldEveryMs: 0
    });
    try {
      leftOut = leftOutRecord(await session.evaluate({ yieldEveryMs: 0 }), { ownOutput: false });
    } finally {
      session.dispose();
    }
  }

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

  const result = await generateLiveDocs({
    workspaceRoot,
    config: normalizedConfig,
    dryRun: args.dryRun || args.check,
    storedFormPath: targetStoredFormPath,
    changedOnly: args.changedOnly,
    include: includePatterns,
    storedForm: { scanner, ...(leftOut !== undefined ? { leftOut } : {}) },
    logger: {
      info: (message) => console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${sanitizeSingleLineTerminalText(message)}`),
      warn: (message) => console.warn(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${sanitizeSingleLineTerminalText(message)}`),
      error: (message) => console.error(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${sanitizeSingleLineTerminalText(message)}`)
    },
    ...(leaveOutOption !== undefined ? { leaveOut: leaveOutOption } : {}),
    ...(args.noCache ? { cache: false } : args.cacheFile !== undefined ? { cache: typedPath(args.cacheFile) } : {})
  });

  const sizeText = formatBytes(result.storedFormBytes.byteLength);
  if (args.check) {
    const fresh = await readScan(result.storedFormBytes);
    if (!fresh.ok) {
      throw new Error(`Live Documentation wrote a stored form that its own reader refuses: ${fresh.reason}`);
    }
    let existingBytes: Uint8Array | undefined;
    try {
      const raw = await fs.readFile(targetStoredFormPath);
      existingBytes = new Uint8Array(raw.buffer, raw.byteOffset, raw.byteLength);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
    }
    const safeTarget = sanitizeSingleLineTerminalText(targetStoredFormPath);
    if (existingBytes === undefined) {
      console.error(`Stored form is missing at ${safeTarget}. Run ${scanCommand()} again without --check to create it.`);
      process.exitCode = 1;
    } else {
      const existing = await readScan(existingBytes);
      if (!existing.ok) {
        console.error(`Stored form at ${safeTarget} is invalid (${sanitizeSingleLineTerminalText(existing.reason)}). Run ${scanCommand()} again without --check to regenerate it.`);
        process.exitCode = 1;
      } else if (existing.value.name !== fresh.value.name) {
        console.error(`Stored form at ${safeTarget} differs from source. Run ${scanCommand()} again without --check to update it.`);
        process.exitCode = 1;
      } else {
        console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} Stored form at ${safeTarget} is up to date (${sizeText}).`);
      }
    }
  } else if (args.dryRun) {
    const verified = await readScan(result.storedFormBytes);
    if (!verified.ok) {
      throw new Error(`Live Documentation wrote a stored form that its own reader refuses: ${verified.reason}`);
    }
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} Would write stored form to ${sanitizeSingleLineTerminalText(targetStoredFormPath)} (${sizeText}).`);
  } else {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} Wrote stored form to ${sanitizeSingleLineTerminalText(result.storedFormPath ?? targetStoredFormPath)} (${sizeText}).`);
  }

  const dryRunSuffix = args.check ? " (check)" : args.dryRun ? " (dry-run)" : "";
  console.log(
    `${LIVE_DOCUMENTATION_LOG_PREFIX} Processed ${result.processed} file(s)${dryRunSuffix}: ${result.written} mapped, ${result.skipped} skipped.`
  );
  // What the run never took up, as the scan's head records it and the Knowledge Center shows it: counts, never a name.
  if (result.leftOut.length > 0) {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} Left out: ${result.leftOut.map(({ reason, count }) => `${reason} ${count}`).join("; ")}.`);
  }
  if (result.processed === 0 && !args.changedOnly) {
    console.warn(`${LIVE_DOCUMENTATION_LOG_PREFIX} Nothing was read: ${sanitizeSingleLineTerminalText(workspaceRoot)} holds no file that ${[...normalizedConfig.glob, ...includePatterns].map((pattern) => sanitizeSingleLineTerminalText(pattern)).join(", ")} names and no rule leaves out.`);
  }

  // Links that lead out of the folder were not followed, listed or read; said by the links' own paths, never by where they lead.
  const outward = [...new Set(linksNotFollowed().map((link) => path.relative(workspaceRoot, link).split(path.sep).join("/")))].filter((link) => !link.startsWith("../")).sort(compareText);
  if (outward.length > 0) {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${outward.length === 1 ? "1 link leads" : `${outward.length} links lead`} out of the folder and ${outward.length === 1 ? "was" : "were"} not followed: ${listed(outward)}.`);
  }

  const unreadPaths = new Set(result.unreadLines.map(({ sourcePath }) => sourcePath));
  const unsupported = unsupportedKinds(
    result.files.filter((record) => record.change !== "skipped"),
    unreadPaths
  );
  if (unsupported.length > 0) {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} Unsupported, so their docs hold no symbols or links: ${unsupported.map(({ kind, count }) => `${count} ${sanitizeSingleLineTerminalText(kind)}`).join(", ")}.`);
  }

  // Which rule read the files' text, when not UTF-8, so that a person learns their files were read by a rule and not by luck.
  const { readings } = result;
  if (readings.utf16.length > 0) {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${files(readings.utf16.length)} read as UTF-16: ${listed(readings.utf16)}.`);
  }
  if (readings.windows1252.length > 0) {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${files(readings.windows1252.length)} read as Windows-1252, since ${readings.windows1252.length === 1 ? "it is" : "they are"} not UTF-8: ${listed(readings.windows1252)}.`);
  }
  if (readings.unread.length > 0) {
    console.warn(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${files(readings.unread.length)} not read, since ${readings.unread.length === 1 ? "its bytes are" : "their bytes are"} not text in UTF-8, UTF-16 or Windows-1252: ${readings.unread.map(({ sourcePath, reason }) => `${sanitizeSingleLineTerminalText(sourcePath)} (${sanitizeSingleLineTerminalText(reason)})`).join("; ")}.`);
  }

  const partly = result.unreadLines.filter(({ whole }) => !whole);
  const notRead = result.unreadLines.filter(({ whole }) => whole);
  if (partly.length > 0) {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${PARTLY_READ}, so their docs name the lines their reader could not read: ${partly.map(({ sourcePath, lines }) => `${sanitizeSingleLineTerminalText(sourcePath)} (${lineSpansWords(lines)})`).join("; ")}.`);
  }
  if (notRead.length > 0) {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${NOT_READ}, so their docs say their reader read none of their lines: ${notRead.map(({ sourcePath, lines }) => `${sanitizeSingleLineTerminalText(sourcePath)} (${lineSpansWords(lines)})`).join("; ")}.`);
  }

  // What the readers said they left undrawn, a line a reason with its count; its subjects with --verbose.
  for (const { reason, subjects } of result.notices) {
    console.log(`${LIVE_DOCUMENTATION_LOG_PREFIX} ${sanitizeSingleLineTerminalText(reason)}: ${subjects.length}${args.verbose ? `: ${subjects.map(sanitizeSingleLineTerminalText).join("; ")}` : ""}.`);
  }

  // The files the run could not map, each by its source path and the reason; the rest of the map was written.
  const unreadable = result.failed.filter(({ error }) => machineFailure(error));
  const unmapped = result.failed.filter(({ error }) => !machineFailure(error));
  const named = (failures: typeof result.failed): void => {
    for (const { sourcePath, reason, error } of failures) {
      console.error(`  ${sanitizeSingleLineTerminalText(sourcePath)}: ${sanitizeSingleLineTerminalText(reason)}`);
      if (stackWanted()) console.error(sanitizeTerminalText(stackOf(error)).replace(/^/gmu, "    "));
    }
  };
  if (unreadable.length > 0) {
    const one = unreadable.length === 1;
    console.error(`${LIVE_DOCUMENTATION_LOG_PREFIX} Could not read ${files(unreadable.length)}, or something ${one ? "it needs" : "they need"}, and went on without ${one ? "it" : "them"}; the rest of the map was written. The system's reason:`);
    named(unreadable);
  }
  if (unmapped.length > 0) {
    console.error(`${LIVE_DOCUMENTATION_LOG_PREFIX} Could not map ${files(unmapped.length)}; the rest of the map was written. The fault is Live Documentation's, not the file's; to leave a file out until it is mended, name it in the configuration's "exclude".`);
    named(unmapped);
  }
  if (result.failed.length > 0) process.exitCode = 1;
}

if (isDirectEntry("generate.ts")) {
  runCommand("live-documentation:generate", () => run());
}
