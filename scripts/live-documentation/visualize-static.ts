/**
 * @file visualize-static.ts
 * @description CLI for building the static Explorer bundle.
 *
 * ## Usage
 *
 * ```bash
 * # Basic usage - outputs to dist/explorer in this checkout
 * npm run live-documentation:visualize
 *
 * # Custom output directory, from the folder the command is run from
 * npm run live-documentation:visualize -- --output ./docs/explorer
 *
 * # Pretty-print JSON for debugging
 * npm run live-documentation:visualize -- --pretty
 *
 * # Carry a board for the World Map, in place of the one the configuration names as `board`
 * npm run live-documentation:visualize -- --board board.md
 *
 * # Carry part of the history, or none (all of it by default when the history command has written one)
 * npm run live-documentation:visualize -- --history last 50
 * npm run live-documentation:visualize -- --history since 2026-09-01
 * npm run live-documentation:visualize -- --history none
 *
 * # Another folder, documented first by `live-documentation:generate -- --workspace`
 * npm run live-documentation:visualize -- --workspace ../my-project
 * ```
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import {
    DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    normalizeLiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { HISTORY_DIRECTORY, HISTORY_FILE } from "@live-documentation/engine/live-docs/history/format";
import { withNodeHistoryPack } from "@live-documentation/engine/live-docs/history/nodeSource";
import { firstStepForWindow } from "@live-documentation/engine/live-docs/history/window";
import { under } from "@live-documentation/engine/live-docs/pathfind";
import { buildScannerHtml, type BuildScannerHtmlResult } from "@live-documentation/explorer/shared/scannerBuilder";
import { buildStaticExplorer, historyNamesWhatTheScanLeavesOut, readBundledBoard, type ExportedHistory } from "@live-documentation/explorer/shared/staticBuilder";
import { graphOf, graphViewOf } from "@live-documentation/stored-form";
import { memoryByteRangeSource, openHistoryPack, windowHistoryPack, type HistoryPackHead } from "@live-documentation/stored-form/history";

import { invocationFolder, optionValue, readConfiguration, runCommand, typedPath, UsageError, workspaceFolder } from "./cli";
import { configForStoredForm, readStoredFormFile } from "./storedFormCli";

interface CliOptions {
    help: boolean;
    workspace?: string;
    fromStoredForm?: string;
    singleFile?: string;
    readOnly: boolean;
    /** Where to write the site, as the person typed it; this checkout's `dist/explorer` when they name none. */
    outputDir?: string;
    prettyPrint: boolean;
    configPath?: string;
    boardPath?: string;
    history?: ExportedHistory;
    noScanner: boolean;
}

/** Filename of the blank single-file scanning page written beside `index.html` in hosted static builds. */
const BLANK_SCANNER_FILE = "live-documentation-scanner.html";

/** Relative same-origin href recorded in `explorer-data.json` when the blank scanning page accompanies the site. */
const BLANK_SCANNER_HREF = `./${BLANK_SCANNER_FILE}`;

function parseArgs(args: string[]): CliOptions {
    const options: CliOptions = {
        help: false,
        prettyPrint: false,
        noScanner: false,
        readOnly: false
    };

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];

        if (arg === "--help" || arg === "-h") {
            options.help = true;
        } else if (arg === "--workspace") {
            options.workspace = optionValue(args, ++i, arg);
        } else if (arg === "--from-stored-form") {
            options.fromStoredForm = optionValue(args, ++i, arg);
        } else if (arg === "--single-file") {
            options.singleFile = optionValue(args, ++i, arg);
        } else if (arg === "--read-only") {
            options.readOnly = true;
        } else if (arg === "--output" || arg === "-o") {
            options.outputDir = optionValue(args, ++i, arg);
        } else if (arg === "--pretty" || arg === "-p") {
            options.prettyPrint = true;
        } else if (arg === "--no-scanner") {
            options.noScanner = true;
        } else if (arg === "--config") {
            options.configPath = optionValue(args, ++i, arg);
        } else if (arg === "--board") {
            options.boardPath = optionValue(args, ++i, arg);
        } else if (arg === "--history") {
            const rule = args[++i];
            if (rule === "none" || rule === "all") {
                options.history = { rule };
            } else if (rule === "since" && args[i + 1] !== undefined && !Number.isNaN(Date.parse(args[i + 1]))) {
                options.history = { rule, since: args[++i] };
            } else if (rule === "last" && /^[1-9]\d*$/u.test(args[i + 1] ?? "")) {
                options.history = { rule, count: Number(args[++i]) };
            } else {
                throw new UsageError("--history takes none, all, since <date> or last <n>.");
            }
        } else {
            throw new UsageError(arg.startsWith("-") ? `${arg} is not an option.` : `${arg} is not an option; name the folder with --workspace.`);
        }
    }

    return options;
}

function usage(): string {
    return [
        "Usage: npm run live-documentation:visualize -- [options]",
        "",
        "Builds the Explorer, a static site, from the workspace's scan (<root>/scan.fpk) or an explicit stored-form scan.",
        "",
        "Options:",
        "  --workspace <path>         The folder whose scan to read (default: the nearest folder, from the current",
        "                             directory up, that holds a .live-documentation.config.json; else the current directory).",
        "  --from-stored-form <file>  Read the graph from an explicit stored-form (.fpk) scan file instead of <root>/scan.fpk.",
        "  --single-file <file.html>  Write a self-contained single-file HTML Explorer (requires --from-stored-form).",
        "  --read-only                Omit the scan worker and grammars for a lightweight read-only share HTML (requires --single-file).",
        "  --config <file>            The configuration (default: the workspace's .live-documentation.config.json",
        "                             when it has one, else the shipped defaults).",
        "  -o, --output <dir>         Where to write the site (default: dist/explorer in this checkout).",
        "  --board <file>             Open on this board, relative to the workspace. A site uses the configured",
        "                             board by default. A single file includes a board only with --board.",
        "                             With --from-stored-form, use --workspace or --config for sample folders.",
        "  --history <rule>           Carry none, all, since <date> or last <n>. A single file defaults to none.",
        "                             A site defaults to all available workspace history.",
        "  --no-scanner               Omit the blank single-file scanner HTML beside index.html.",
        "  -p, --pretty               Indent the JSON data, for reading it.",
        "  -h, --help                 Print this help.",
        "",
        "Open a single file directly. To serve a multi-file site, run for example",
        "  npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1"
    ].join("\n");
}

/**
 * Where the Explorer is written when no `--output` names a place: this
 * checkout's `dist/explorer`, whichever folder is mapped and wherever the
 * command is run from, as the README and the guides say.
 */
const DEFAULT_OUTPUT = path.resolve(__dirname, "..", "..", "dist", "explorer");

/** A folder as the person who ran the command would type it: relative when it lies beneath where they stand, quoted when it holds a space. */
function typed(folder: string): string {
    const relative = path.relative(invocationFolder(), folder);
    const shown = relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative) ? relative : folder;
    return /\s/u.test(shown) ? `"${shown}"` : shown;
}

async function main(): Promise<void> {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
        console.log(usage());
        return;
    }

    const outputDir = options.outputDir === undefined ? DEFAULT_OUTPUT : typedPath(options.outputDir);

    if (options.singleFile !== undefined && options.fromStoredForm === undefined) {
        throw new UsageError("--single-file requires --from-stored-form <file>.");
    }
    if (options.singleFile !== undefined && options.noScanner) {
        throw new UsageError("--no-scanner cannot be combined with --single-file.");
    }
    if (options.readOnly && options.singleFile === undefined) {
        throw new UsageError("--read-only requires --single-file <file.html>.");
    }

    if (options.fromStoredForm !== undefined) {
        const { storedFormPath, rawBytes, scan } = await readStoredFormFile(options.fromStoredForm);
        const { workspaceRoot: resolvedWorkspaceRoot, config } = await configForStoredForm(scan.head, options);
        if (options.singleFile !== undefined) {
            const outputFile = typedPath(options.singleFile);
            const board = options.boardPath === undefined ? undefined : await readBundledBoard(options.boardPath, resolvedWorkspaceRoot);
            // Only name sample folders actually represented in the scan. Other rules can name private omissions.
            const paths = config.sampleRoots.length ? graphViewOf(scan).paths : [];
            const sampleRoots = config.sampleRoots.filter(root => paths.some(file => under(file, root)));
            let embedHistory: { bytes: Uint8Array; head: HistoryPackHead } | undefined;
            if (options.history !== undefined && options.history.rule !== "none") {
                const historyPath = path.join(resolvedWorkspaceRoot, config.root, HISTORY_DIRECTORY, HISTORY_FILE);
                const selection = options.history;
                const singleFileGraph = graphOf(scan);
                const where = path.relative(resolvedWorkspaceRoot, historyPath).split(path.sep).join("/");
                embedHistory = await withNodeHistoryPack(historyPath, async (reader) => {
                    const leftOut = await historyNamesWhatTheScanLeavesOut(reader, singleFileGraph, resolvedWorkspaceRoot);
                    if (leftOut > 0) {
                        throw new Error(`the history at ${where} names ${leftOut} ${leftOut === 1 ? "file" : "files"} that this scan leaves out, so it is not exported beside the scan. Run \`npm run live-documentation:history\` again after the scan, or export with \`--history none\`.`);
                    }
                    if (selection.rule === "all") {
                        const bytes = new Uint8Array(await fs.readFile(historyPath));
                        return { bytes, head: reader.head };
                    }
                    const startStep = firstStepForWindow(reader.commits, selection);
                    const windowed = await windowHistoryPack(reader, startStep, selection);
                    if (!windowed.ok) throw new Error(`Cannot window ${historyPath}: ${windowed.reason}`);
                    const reopened = await openHistoryPack(memoryByteRangeSource(windowed.value));
                    if (!reopened.ok) throw new Error(`Windowed history failed verification: ${reopened.reason}`);
                    return { bytes: windowed.value, head: reopened.value.head };
                });
            }
            const built = await buildScannerHtml({
                outputFile,
                readOnly: options.readOnly,
                embedScan: {
                    bytes: rawBytes,
                    meta: {
                        folderName: path.basename(storedFormPath, path.extname(storedFormPath)),
                        scannedAt: new Date().toISOString(),
                        scanner: scan.head.scanner,
                        source: "saved",
                        ...(board ? { board } : {}),
                        ...(sampleRoots.length ? { sampleRoots } : {}),
                        ...(options.readOnly ? { readOnly: true } : {})
                    }
                },
                ...(embedHistory ? { embedHistory } : {})
            });
            console.log(`Wrote self-contained Explorer HTML: ${built.outputFile} (${formatBytes(built.sizeBytes)}${embedHistory ? `, ${embedHistory.head.commits} history commits` : ""})`);
            return;
        }
        const graph = graphOf(scan);
        const workspaceRoot = options.workspace !== undefined ? resolvedWorkspaceRoot : undefined;

        console.log("Building static explorer bundle...");
        console.log(`  Stored form: ${storedFormPath}`);
        if (workspaceRoot !== undefined) {
            console.log(`  Workspace: ${workspaceRoot}`);
        }
        console.log(`  Output: ${outputDir}`);

        const includeScanner = !options.noScanner;
        const [result, scannerResult] = await Promise.all([
            buildStaticExplorer({
                workspaceRoot,
                graph,
                outputDir,
                config,
                prettyPrint: options.prettyPrint,
                boardPath: options.boardPath,
                boardRoot: resolvedWorkspaceRoot,
                history: options.history,
                blankScannerHref: includeScanner ? BLANK_SCANNER_HREF : undefined
            }),
            emitBlankScanner(outputDir, includeScanner)
        ]);

        console.log("\nStatic explorer build complete!");
        console.log(`  Files: ${result.stats.fileCount}`);
        console.log(`  Edges: ${result.stats.edgeCount}`);
        console.log(`  Related markdown: ${result.stats.bundledMarkdownCount}`);
        console.log(`  History: ${result.stats.historyCommits === undefined ? "none" : `${result.stats.historyCommits} commits`}`);
        console.log(`  Written: ${formatBytes(result.stats.bundleSizeBytes)}`);
        if (scannerResult) {
            console.log(`  Blank scanner: ${BLANK_SCANNER_FILE} (${formatBytes(scannerResult.sizeBytes)})`);
        }
        console.log("\nServe the folder to view it; a page opened as a file cannot load its data. For example:");
        console.log(`  npx http-server ${typed(path.resolve(result.outputDir))} -a 127.0.0.1 -p 8766 -c-1`);
        return;
    }

    const workspaceRoot = workspaceFolder(options.workspace);

    const config = normalizeLiveDocumentationConfig({
        ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
        ...(await readConfiguration(workspaceRoot, options.configPath))
    });

    console.log("Building static explorer bundle...");
    console.log(`  Workspace: ${workspaceRoot}`);
    console.log(`  Output: ${outputDir}`);

    const includeScanner = !options.noScanner;
    const [result, scannerResult] = await Promise.all([
        buildStaticExplorer({
            workspaceRoot,
            outputDir,
            config,
            prettyPrint: options.prettyPrint,
            boardPath: options.boardPath,
            history: options.history,
            blankScannerHref: includeScanner ? BLANK_SCANNER_HREF : undefined
        }),
        emitBlankScanner(outputDir, includeScanner)
    ]);

    console.log("\nStatic explorer build complete!");
    console.log(`  Files: ${result.stats.fileCount}`);
    console.log(`  Edges: ${result.stats.edgeCount}`);
    console.log(`  Related markdown: ${result.stats.bundledMarkdownCount}`);
    console.log(`  History: ${result.stats.historyCommits === undefined ? "none" : `${result.stats.historyCommits} commits`}`);
    console.log(`  Written: ${formatBytes(result.stats.bundleSizeBytes)}`);
    if (scannerResult) {
        console.log(`  Blank scanner: ${BLANK_SCANNER_FILE} (${formatBytes(scannerResult.sizeBytes)})`);
    }
    console.log("\nServe the folder to view it; a page opened as a file cannot load its data. For example:");
    console.log(`  npx http-server ${typed(path.resolve(result.outputDir))} -a 127.0.0.1 -p 8766 -c-1`);
}

async function emitBlankScanner(outputDir: string, includeScanner: boolean): Promise<BuildScannerHtmlResult | undefined> {
    const target = path.join(outputDir, BLANK_SCANNER_FILE);
    if (!includeScanner) {
        await fs.rm(target, { force: true });
        return undefined;
    }
    return buildScannerHtml({ outputFile: target, logger: console });
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

runCommand("live-documentation:visualize", main);
