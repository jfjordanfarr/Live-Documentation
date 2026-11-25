/**
 * CLI entry point for building the single self-contained HTML scanning page (blank or pre-filled from a `.fpk` scan).
 *
 * @remarks
 * Usage:
 *   npx tsx --tsconfig ./tsconfig.base.json scripts/live-docs/build-scanner.ts
 *   npx tsx --tsconfig ./tsconfig.base.json scripts/live-docs/build-scanner.ts --output dist/scanner/custom.html
 *   npx tsx --tsconfig ./tsconfig.base.json scripts/live-docs/build-scanner.ts --embed scan.fpk --name my-project
 *
 * @module
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import { buildScannerHtml } from "@live-documentation/explorer/shared/scannerBuilder";
import { readScan } from "@live-documentation/stored-form";

import { optionValue, runCommand, typedPath, UsageError } from "./cli";

interface CliOptions {
  help: boolean;
  outputFile?: string;
  embedFile?: string;
  folderName?: string;
}

const DEFAULT_OUTPUT = path.resolve(__dirname, "..", "..", "dist", "scanner", "live-documentation-scanner.html");

function parseArgs(args: string[]): CliOptions {
  const options: CliOptions = { help: false };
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
    } else {
      throw new UsageError(`${arg} is not a recognized option.`);
    }
  }
  return options;
}

function usage(): string {
  return [
    "Usage: build-scanner [options]",
    "",
    "Builds the single self-contained HTML scanning page that runs directly from file:// with zero server.",
    "",
    "Options:",
    "  -o, --output <file>   Where to write the HTML file (default: dist/scanner/live-documentation-scanner.html).",
    "  --embed <file.fpk>    Embed a verified stored-form scan (.fpk) so the HTML opens directly in the Explorer.",
    "  --name <folderName>   Display name for the embedded scan (defaults to the .fpk file name).",
    "  -h, --help            Print this help."
  ].join("\n");
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(usage());
    return;
  }

  const outputFile = options.outputFile ? typedPath(options.outputFile) : DEFAULT_OUTPUT;

  let embedScan: { bytes: Uint8Array; meta: { folderName: string; scanner: string; source: "saved" } } | undefined;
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
        source: "saved"
      }
    };
  }

  const result = await buildScannerHtml({
    outputFile,
    embedScan,
    logger: console
  });

  const embeddedNote =
    embeddedFileCount !== undefined ? ` · embedded ${embeddedFileCount.toLocaleString("en-US")} files` : " · blank scanner";
  console.log(
    `Done: ${result.outputFile} (${formatSize(result.sizeBytes)}, ${result.grammarCount} grammars${embeddedNote})`
  );
  console.log(`CSP script hash: sha256-${result.scriptHash}`);
}

runCommand("live-docs:scanner", main);
