/**
 * CLI entry point for building the single self-contained HTML scanning page (blank or pre-filled from a `.fpk` scan).
 *
 * @remarks
 * Usage:
 *   npx tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/build-scanner.ts
 *   npx tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/build-scanner.ts --output dist/scanner/custom.html
 *   npx tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/build-scanner.ts --embed scan.fpk --name my-project
 *   npx tsx --tsconfig ./tsconfig.base.json scripts/live-documentation/build-scanner.ts --embed scan.fpk --read-only -o share.html
 *
 * @module
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import { assertNoSymlinkWithin } from "@live-documentation/engine/tooling/nodeHost";
import { buildScannerHtml } from "@live-documentation/explorer/shared/scannerBuilder";
import { readScan } from "@live-documentation/stored-form";

import { getCommandInvocation, invocationFolder, isDirectEntry, optionValue, runCommand, sanitizeSingleLineTerminalText, typedPath, UsageError } from "./cli";

interface CliOptions {
  help: boolean;
  outputFile?: string;
  embedFile?: string;
  folderName?: string;
  readOnly: boolean;
}

/**
 * Default output HTML path when no `--output` is given: `dist/scanner/live-documentation-scanner.html`
 * under the folder the command was invoked from (never relative to the compiled CLI's install directory).
 */
export function defaultOutputFile(): string {
  return typedPath(path.join("dist", "scanner", "live-documentation-scanner.html"));
}

function parseArgs(args: string[]): CliOptions {
  const options: CliOptions = { help: false, readOnly: false };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--output" || arg === "-o") {
      options.outputFile = optionValue(args, ++i, arg);
    } else if (arg === "--embed") {
      options.embedFile = optionValue(args, ++i, arg);
    } else if (arg === "--name") {
      options.folderName = optionValue(args, ++i, arg);
    } else if (arg === "--read-only") {
      options.readOnly = true;
    } else {
      throw new UsageError(`${arg} is not a recognized option.`);
    }
  }
  return options;
}

function usage(): string {
  const cmd = getCommandInvocation() ?? "npm run live-documentation:scanner --";
  return [
    `Usage: ${cmd} [options]`,
    "",
    "Builds the single self-contained HTML scanning page that runs directly from file:// with zero server.",
    "",
    "Options:",
    "  -o, --output <file>   Where to write the HTML file (default: dist/scanner/live-documentation-scanner.html in the current directory).",
    "  --embed <file.fpk>    Embed a verified stored-form scan (.fpk) so the HTML opens directly in the Explorer.",
    "  --read-only           Omit the scan worker and WASM grammars for a lightweight read-only share HTML (requires --embed).",
    "  --name <folderName>   Display name for the embedded scan (defaults to the .fpk file name).",
    "  --stack               Print the full error stack trace on failure.",
    "  -h, --help            Print this help."
  ].join("\n");
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Runs the standalone HTML scanner builder CLI (callable directly or via `live-documentation pack --blank`). */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
  const options = parseArgs(argv);
  if (options.help) {
    console.log(usage());
    return;
  }

  if (options.readOnly && !options.embedFile) {
    throw new UsageError("--read-only requires --embed <file.fpk>.");
  }

  const outputFile = options.outputFile ? typedPath(options.outputFile) : defaultOutputFile();
  if (!options.outputFile) {
    await assertNoSymlinkWithin(invocationFolder(), outputFile, "the default scanner file", "so the scanner will not be written through it");
  }

  let embedScan: { bytes: Uint8Array; meta: { folderName: string; scanner: string; source: "saved"; readOnly?: boolean } } | undefined;
  let embeddedFileCount: number | undefined;

  if (options.embedFile) {
    const embedPath = typedPath(options.embedFile);
    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await fs.readFile(embedPath));
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new UsageError(`Could not read --embed file at ${embedPath}: ${reason}`);
    }
    const verified = await readScan(bytes);
    if (!verified.ok) {
      throw new UsageError(`The file at ${embedPath} is not a valid stored-form scan: ${verified.reason}`);
    }
    embeddedFileCount = verified.value.files.length;
    const defaultName = path.basename(embedPath).replace(/\.fpk$/iu, "") || "scan";
    embedScan = {
      bytes,
      meta: {
        folderName: options.folderName ?? defaultName,
        scanner: verified.value.head.scanner,
        source: "saved",
        ...(options.readOnly ? { readOnly: true } : {})
      }
    };
  }

  const result = await buildScannerHtml({
    outputFile,
    embedScan,
    readOnly: options.readOnly
  });

  const embeddedNote =
    embeddedFileCount !== undefined
      ? ` · ${options.readOnly ? "read-only share, " : ""}embedded ${embeddedFileCount.toLocaleString("en-US")} files`
      : " · blank scanner";
  console.log(
    `Done: ${sanitizeSingleLineTerminalText(result.outputFile)} (${formatSize(result.sizeBytes)}, ${result.grammarCount} grammars${embeddedNote})`
  );
  console.log(`CSP script hash: sha256-${result.scriptHash}`);
}

if (isDirectEntry("build-scanner.ts")) {
  runCommand("live-documentation:scanner", () => run());
}
