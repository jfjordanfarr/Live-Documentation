/**
 * @file visualize-static.ts
 * @description CLI for building the static Explorer bundle.
 *
 * ## Usage
 *
 * ```bash
 * # Basic usage - outputs to dist/explorer in this checkout
 * npm run live-docs:visualize
 *
 * # Custom output directory, from the folder the command is run from
 * npm run live-docs:visualize -- --output ./docs/explorer
 *
 * # Pretty-print JSON for debugging
 * npm run live-docs:visualize -- --pretty
 *
 * # Carry a board for the World Map, in place of the one the configuration names as `board`
 * npm run live-docs:visualize -- --board .mdmd/layer-3/board.mdmd.md
 *
 * # Carry part of the history, or none (all of it by default when the history command has written one)
 * npm run live-docs:visualize -- --history last 50
 * npm run live-docs:visualize -- --history since 2026-09-01
 * npm run live-docs:visualize -- --history none
 *
 * # Another folder, documented first by `live-docs:generate -- --workspace`
 * npm run live-docs:visualize -- --workspace ../my-project
 * ```
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import {
    DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    type LiveDocumentationConfigInput,
    normalizeLiveDocumentationConfig,
    parseLiveDocumentationConfigBytes
} from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { buildScannerHtml, type BuildScannerHtmlResult } from "@live-documentation/explorer/shared/scannerBuilder";
import { buildStaticExplorer, type ExportedHistory } from "@live-documentation/explorer/shared/staticBuilder";
import { graphOf, readScan } from "@live-documentation/stored-form";

import { invocationFolder, optionValue, readConfiguration, runCommand, typedPath, UsageError, workspaceFolder } from "./cli";

interface CliOptions {
    help: boolean;
    workspace?: string;
    fromStoredForm?: string;
    singleFile?: string;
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
        noScanner: false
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
        "Usage: npm run live-docs:visualize -- [options]",
        "",
        "Builds the Explorer, a static site, from the workspace's Live Docs or a stored-form scan.",
        "",
        "Options:",
        "  --workspace <path>         The folder whose docs to read (default: the nearest folder, from the current",
        "                             directory up, that holds a .live-docs.config.json; else the current directory).",
        "  --from-stored-form <file>  Read the graph from a stored-form (.fpk) scan file instead of markdown docs.",
        "  --single-file <file.html>  Write a self-contained single-file HTML Explorer (requires --from-stored-form).",
        "  --config <file>            The configuration (default: the workspace's .live-docs.config.json",
        "                             when it has one, else the shipped defaults).",
        "  -o, --output <dir>         Where to write the site (default: dist/explorer in this checkout).",
        "  --board <file>             A board to draw the World Map from, relative to the workspace; the",
        "                             Explorer then opens on it (default: the configuration's \"board\", if any).",
        "  --history <rule>           How much of the history to carry: none, all, since <date> or last <n>",
        "                             (default: all of it when live-docs:history has written one).",
        "  --no-scanner               Omit the blank single-file scanner HTML beside index.html.",
        "  -p, --pretty               Indent the JSON data, for reading it.",
        "  -h, --help                 Print this help.",
        "",
        "The site must be served: a page opened as a file cannot load its data. For example:",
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

    if (options.fromStoredForm !== undefined) {
        const storedFormPath = typedPath(options.fromStoredForm);
        let rawBytes: Buffer;
        try {
            rawBytes = await fs.readFile(storedFormPath);
        } catch (error) {
            throw new Error(
                `cannot read stored form at ${storedFormPath}: ${error instanceof Error ? error.message : String(error)}`,
                { cause: error }
            );
        }
        const rawUint8 = new Uint8Array(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
        const read = await readScan(rawUint8);
        if (!read.ok) {
            throw new Error(`cannot read stored form at ${storedFormPath}: ${read.reason}`);
        }
        if (options.singleFile !== undefined) {
            const outputFile = typedPath(options.singleFile);
            const built = await buildScannerHtml({
                outputFile,
                embedScan: {
                    bytes: rawUint8,
                    meta: {
                        folderName: path.basename(storedFormPath, path.extname(storedFormPath)),
                        scannedAt: new Date().toISOString(),
                        scanner: read.value.head.scanner,
                        source: "saved"
                    }
                }
            });
            console.log(`Wrote self-contained Explorer HTML: ${built.outputFile} (${formatBytes(built.sizeBytes)})`);
            return;
        }
        const graph = graphOf(read.value) as unknown as LiveDocGraph;
        const workspaceRoot = options.workspace !== undefined ? workspaceFolder(options.workspace) : undefined;
        let configInput: LiveDocumentationConfigInput = {};
        if (workspaceRoot !== undefined) {
            configInput = await readConfiguration(workspaceRoot, options.configPath);
        } else if (options.configPath !== undefined) {
            const configFile = typedPath(options.configPath);
            try {
                configInput = parseLiveDocumentationConfigBytes(await fs.readFile(configFile));
            } catch (error) {
                throw new Error(
                    `cannot read the configuration at ${configFile}: ${error instanceof Error ? error.message : String(error)}`,
                    { cause: error }
                );
            }
        }
        const config = normalizeLiveDocumentationConfig({
            ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
            root: graph.root,
            baseLayer: graph.baseLayer,
            extension: graph.extension,
            ...configInput
        });
        const boardPath = options.boardPath !== undefined && workspaceRoot === undefined
            ? typedPath(options.boardPath)
            : options.boardPath;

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
                boardPath,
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

runCommand("live-docs:visualize", main);
