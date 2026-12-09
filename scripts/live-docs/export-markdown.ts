#!/usr/bin/env node
/**
 * Live Documentation on-demand Markdown export CLI: renders canonical Live Doc
 * Markdown directly from a compact binary stored-form (`.fpk`) scan, either
 * for one scanned file (`--file`) or for every file in the scan into an output
 * directory (`--output`).
 *
 * Defaults to the workspace's `<root>/scan.fpk` when no `.fpk` file is passed
 * positionally or via `--from-stored-form`. Enforces every Section 9
 * cross-platform path-safety guarantee and verifies output-directory
 * containment before writing a single byte to disk.
 *
 * Usage: npm run live-docs:export-markdown -- [<file.fpk>] (--file <path> | --output <dir>) [options]
 *
 * @module export-markdown
 */
import * as fs from "node:fs/promises";
import * as path from "node:path";
import process from "node:process";

import {
  DEFAULT_LIVE_DOCUMENTATION_CONFIG,
  normalizeLiveDocumentationConfig,
  storedFormPath
} from "@live-documentation/engine/config/liveDocumentationConfig";
import {
  checkExportPaths,
  renderStoredFileMarkdown,
  validateExportLocation,
  type ExportPathIssue
} from "@live-documentation/generator/storedFormExport";
import { comparePaths, docPathOf, type Location, type StoredFile } from "@live-documentation/stored-form";

import { endQuietlyWhenThePipeCloses, optionValue, packageVersion, readConfiguration, runCommand, typedPath, UsageError, workspaceFolder } from "./cli";
import { resolveArtifactIdentifier } from "./inspect/resolve";
import { configForStoredForm, readStoredFormFile, readStoredFormGraph } from "./storedFormCli";

interface ParsedArgs {
  help: boolean;
  version: boolean;
  json: boolean;
  workspace?: string;
  configPath?: string;
  fromStoredForm?: string;
  positionalStoredForm?: string;
  file?: string;
  output?: string;
  root?: string;
  baseLayer?: string;
  extension?: string;
}

function once(previous: string | undefined, flag: string, value: string): string {
  if (previous !== undefined) {
    throw new UsageError(`${flag} is given twice; give it once.`);
  }
  return value;
}

function parseArgs(argv: readonly string[]): ParsedArgs {
  const args = [...argv];
  const parsed: ParsedArgs = {
    help: false,
    version: false,
    json: false
  };

  for (let index = 0; index < args.length; index += 1) {
    const current = args[index];
    switch (current) {
      case "-h":
      case "--help":
        parsed.help = true;
        break;
      case "-v":
      case "--version":
        parsed.version = true;
        break;
      case "--json":
        parsed.json = true;
        break;
      case "--workspace":
        parsed.workspace = once(parsed.workspace, current, optionValue(args, ++index, current));
        break;
      case "--config":
        parsed.configPath = once(parsed.configPath, current, optionValue(args, ++index, current));
        break;
      case "--from-stored-form":
        parsed.fromStoredForm = once(parsed.fromStoredForm, current, optionValue(args, ++index, current));
        break;
      case "--file":
        parsed.file = once(parsed.file, current, optionValue(args, ++index, current));
        break;
      case "-o":
      case "--output":
        parsed.output = once(parsed.output, current, optionValue(args, ++index, current));
        break;
      case "--root":
        parsed.root = once(parsed.root, current, optionValue(args, ++index, current));
        break;
      case "--base-layer":
        parsed.baseLayer = once(parsed.baseLayer, current, optionValue(args, ++index, current));
        break;
      case "--extension":
        parsed.extension = once(parsed.extension, current, optionValue(args, ++index, current));
        break;
      default:
        if (current.startsWith("-")) {
          throw new UsageError(`${current} is not an option.`);
        }
        if (parsed.positionalStoredForm !== undefined) {
          throw new UsageError(`${current} is a second stored-form file; pass one .fpk file.`);
        }
        parsed.positionalStoredForm = current;
    }
  }

  return parsed;
}

function usage(): string {
  return [
    "Usage: npm run live-docs:export-markdown -- [<file.fpk>] (--file <path> | --output <dir>) [options]",
    "",
    "Exports canonical Live Doc Markdown on demand from a compact binary stored-form (.fpk) scan.",
    "When no <file.fpk> or --from-stored-form is given, reads the workspace's <root>/scan.fpk.",
    "",
    "Options:",
    "  --from-stored-form <file>  The stored-form (.fpk) scan file to read (may also be given positionally).",
    "  --workspace <path>         Workspace root used to locate <root>/scan.fpk when no .fpk file is passed.",
    "  --config <file>            The configuration used to locate <root>/scan.fpk when no .fpk file is passed.",
    "  --file <path>              Export a single scanned file (code path, doc path, or unique case-insensitive match).",
    "                             Prints to stdout unless --output <file> is also given.",
    "  -o, --output <path>        Without --file: export all scanned files into directory <path> under their",
    "                             document paths, checking every Section 9 path-safety rule before writing.",
    "                             With --file: write that single file's Markdown to <path>.",
    "  --root <path>              Override the export document root (default: the scan's own root).",
    "  --base-layer <name>        Override the export base layer (default: the scan's own baseLayer).",
    "  --extension <suffix>       Override the export file extension (default: the scan's own extension).",
    "  --json                     Emit structured JSON output.",
    "  -v, --version              Print the generator's version.",
    "  -h, --help                 Print this help.",
    "",
    "Examples:",
    "  npm run live-docs:export-markdown -- --output ./exported-docs",
    "  npm run live-docs:export-markdown -- --file src/app.ts",
    "  npm run live-docs:export-markdown -- scan.fpk --output ./exported-docs",
    "  npm run live-docs:export-markdown -- --from-stored-form scan.fpk --file src/app.ts --output ./app.md",
    "  npm run live-docs:export-markdown -- --from-stored-form scan.fpk --output ./exported-docs --json"
  ].join("\n");
}

function findStoredFile(files: readonly StoredFile[], codePath: string): StoredFile | undefined {
  let lo = 0;
  let hi = files.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    const candidate = files[mid];
    const cmp = comparePaths(candidate.codePath, codePath);
    if (cmp === 0) return candidate;
    if (cmp < 0) lo = mid + 1;
    else hi = mid - 1;
  }
  return undefined;
}

function writeStdout(text: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    process.stdout.write(text, (error) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function formatPathIssues(issues: readonly ExportPathIssue[]): string {
  const details = issues
    .map((issue) => `  - ${issue.codePath} -> ${issue.docPath || "(none)"}: ${issue.reason}`)
    .join("\n");
  return `refused to export ${issues.length} unsafe document path(s) before writing any file:\n${details}`;
}

async function resolveInputStoredForm(args: ParsedArgs): Promise<string> {
  if (args.fromStoredForm !== undefined && args.positionalStoredForm !== undefined) {
    throw new UsageError("Give either --from-stored-form <file> or a positional <file.fpk>, not both.");
  }
  const explicit = args.fromStoredForm ?? args.positionalStoredForm;
  if (explicit !== undefined) {
    return explicit;
  }
  const workspaceRoot = workspaceFolder(args.workspace);
  const configInput = await readConfiguration(workspaceRoot, args.configPath);
  const config = normalizeLiveDocumentationConfig({
    ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    ...configInput
  });
  return storedFormPath(workspaceRoot, config);
}

async function main(): Promise<void> {
  endQuietlyWhenThePipeCloses();
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    console.log(usage());
    return;
  }

  if (args.version) {
    console.log(await packageVersion("generator"));
    return;
  }

  if (args.file === undefined && args.output === undefined) {
    throw new UsageError("Give --file <path> to export one file, or --output <dir> to export the whole scan.");
  }

  const inputStoredForm = await resolveInputStoredForm(args);

  if (args.file !== undefined) {
    const { scan, graph } = await readStoredFormGraph(inputStoredForm);
    const exportLocation: Location = {
      root: args.root ?? scan.head.location.root,
      baseLayer: args.baseLayer ?? scan.head.location.baseLayer,
      extension: args.extension ?? scan.head.location.extension
    };
    const locationError = validateExportLocation(exportLocation, scan.files.map((file) => file.codePath));
    if (locationError !== undefined) {
      throw new UsageError(locationError);
    }

    const { workspaceRoot, config } = await configForStoredForm(graph, {
      workspace: args.workspace,
      configPath: args.configPath
    });
    const resolvedCodePath = resolveArtifactIdentifier(args.file, workspaceRoot, config, graph);
    if (resolvedCodePath === undefined) {
      throw new UsageError(`The stored form holds no file matching ${JSON.stringify(args.file)}.`);
    }
    const storedFile = findStoredFile(scan.files, resolvedCodePath);
    if (storedFile === undefined) {
      throw new Error(`internal mismatch: ${JSON.stringify(resolvedCodePath)} is in the graph but absent from scan files.`);
    }

    const docPath = docPathOf(exportLocation, resolvedCodePath);
    const markdown = renderStoredFileMarkdown(storedFile, exportLocation);

    let outputFile: string | undefined;
    if (args.output !== undefined) {
      outputFile = typedPath(args.output);
      await fs.mkdir(path.dirname(outputFile), { recursive: true });
      await fs.writeFile(outputFile, markdown, "utf8");
    }

    if (args.json) {
      console.log(
        JSON.stringify(
          {
            kind: "export-markdown",
            mode: "file",
            codePath: resolvedCodePath,
            docPath,
            ...(outputFile !== undefined ? { outputFile } : {}),
            markdown
          },
          null,
          2
        )
      );
      return;
    }

    if (outputFile !== undefined) {
      console.log(`Exported ${resolvedCodePath} to ${outputFile}`);
      return;
    }

    await writeStdout(markdown);
    return;
  }

  // Whole-scan directory export (--output <dir> without --file).
  const { storedFormPath: resolvedScanPath, scan } = await readStoredFormFile(inputStoredForm);
  const codePaths = scan.files.map((file) => file.codePath);
  const exportLocation: Location = {
    root: args.root ?? scan.head.location.root,
    baseLayer: args.baseLayer ?? scan.head.location.baseLayer,
    extension: args.extension ?? scan.head.location.extension
  };
  const locationError = validateExportLocation(exportLocation, codePaths);
  if (locationError !== undefined) {
    throw new UsageError(locationError);
  }

  const outputDir = typedPath(args.output!);
  const existingStat = await fs.stat(outputDir).catch(() => undefined);
  if (existingStat !== undefined && !existingStat.isDirectory()) {
    throw new UsageError(`${outputDir} is a file; --output names a directory when --file is omitted.`);
  }

  const checked = checkExportPaths(codePaths, exportLocation);
  if (!checked.ok) {
    throw new Error(formatPathIssues(checked.issues));
  }

  const escapeIssues: ExportPathIssue[] = [];
  const targets: Array<{ index: number; targetAbs: string }> = [];
  for (let i = 0; i < checked.docPaths.length; i += 1) {
    const { codePath, docPath } = checked.docPaths[i];
    const targetAbs = path.resolve(outputDir, docPath);
    const relative = path.relative(outputDir, targetAbs);
    if (relative === "" || relative.startsWith("..") || path.isAbsolute(relative)) {
      escapeIssues.push({ codePath, docPath, reason: "resolved target path escapes the output directory" });
    } else {
      targets.push({ index: i, targetAbs });
    }
  }
  if (escapeIssues.length > 0) {
    throw new Error(formatPathIssues(escapeIssues));
  }

  // Render and grammar-verify all files before writing so a malformed scan cannot leave a partial tree.
  const rendered: Array<{ targetAbs: string; markdown: string }> = targets.map(({ index, targetAbs }) => ({
    targetAbs,
    markdown: renderStoredFileMarkdown(scan.files[index], exportLocation)
  }));

  await fs.mkdir(outputDir, { recursive: true });
  const createdDirs = new Set<string>([outputDir]);
  for (const { targetAbs, markdown } of rendered) {
    const parent = path.dirname(targetAbs);
    if (!createdDirs.has(parent)) {
      await fs.mkdir(parent, { recursive: true });
      createdDirs.add(parent);
    }
    await fs.writeFile(targetAbs, markdown, "utf8");
  }

  if (args.json) {
    console.log(
      JSON.stringify(
        {
          kind: "export-markdown",
          mode: "directory",
          storedForm: resolvedScanPath,
          outputDir,
          filesWritten: rendered.length,
          location: exportLocation
        },
        null,
        2
      )
    );
    return;
  }

  console.log(`Exported ${rendered.length} Live Doc(s) from ${resolvedScanPath} into ${outputDir}`);
}

runCommand("live-docs:export-markdown", main);
