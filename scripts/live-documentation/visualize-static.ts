/**
 * @file visualize-static.ts
 * @description CLI for building the static Explorer bundle.
 *
 * ## Usage
 *
 * ```bash
 * # Basic usage - outputs to dist/explorer in the current directory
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
 * # Prepare the one scene ahead, with every day of the history it carries and the sound of every change
 * npm run live-documentation:visualize -- --scene
 *
 * # Another folder, documented first by `live-documentation:generate -- --workspace`
 * npm run live-documentation:visualize -- --workspace ../my-project
 * ```
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";

import {
    DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    normalizeLiveDocumentationConfig,
    type LiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { deriveEstateGraph, scanTagOf } from "@live-documentation/engine/live-docs/estateGraph";
import { under } from "@live-documentation/engine/live-docs/pathfind";
import { assertNoSymlinkWithin } from "@live-documentation/engine/tooling/nodeHost";
import { accountLines, gatherPublishedCopy, type ExportedHistory } from "@live-documentation/explorer/shared/publishedCopy";
import { buildScannerHtml, type BuildScannerHtmlResult } from "@live-documentation/explorer/shared/scannerBuilder";
import { buildStaticExplorer, type BuildStaticExplorerOptions } from "@live-documentation/explorer/shared/staticBuilder";
import { portablePath } from "@live-documentation/explorer/shared/staticExplorerData";
import { graphOf, graphViewOf } from "@live-documentation/stored-form";

import { getCommandInvocation, invocationFolder, isDirectEntry, optionValue, readConfiguration, readLeaveOutFile, runCommand, sanitizeSingleLineTerminalText, typedPath, UsageError, workspaceFolder } from "./cli";
import { configForStoredForm, readStoredFormFile } from "./storedFormCli";

interface CliOptions {
    help: boolean;
    workspace?: string;
    fromStoredForms: string[];
    singleFile?: string;
    readOnly: boolean;
    /** Where to write the site, as the person typed it; `dist/explorer` in the invocation folder when omitted. */
    outputDir?: string;
    prettyPrint: boolean;
    configPath?: string;
    boardPath?: string;
    leaveOutFile?: string;
    ignoreCase?: boolean;
    history?: ExportedHistory;
    noScanner: boolean;
    /** Prepare the one scene ahead, with its past and its sound. */
    scene: boolean;
    /** Where the empty scanner lies beside a single file that is published, for whoever wants a map of their own. */
    scanner?: string;
}

/** Filename of the blank single-file scanning page written beside `index.html` in hosted static builds. */
const BLANK_SCANNER_FILE = "live-documentation-scanner.html";

/** Relative same-origin href recorded in `explorer-data.json` when the blank scanning page accompanies the site. */
const BLANK_SCANNER_HREF = `./${BLANK_SCANNER_FILE}`;

function parseArgs(args: string[]): CliOptions {
    const options: CliOptions = {
        help: false,
        fromStoredForms: [],
        prettyPrint: false,
        noScanner: false,
        scene: false,
        readOnly: false
    };

    for (let i = 0; i < args.length; i++) {
        const arg = args[i];

        if (arg === "--help" || arg === "-h") {
            options.help = true;
        } else if (arg === "--workspace") {
            options.workspace = optionValue(args, ++i, arg);
        } else if (arg === "--from-stored-form") {
            options.fromStoredForms.push(optionValue(args, ++i, arg));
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
        } else if (arg === "--scanner") {
            options.scanner = optionValue(args, ++i, arg);
        } else if (arg === "--scene") {
            options.scene = true;
        } else if (arg === "--config") {
            options.configPath = optionValue(args, ++i, arg);
        } else if (arg === "--board") {
            options.boardPath = optionValue(args, ++i, arg);
        } else if (arg === "--leave-out") {
            options.leaveOutFile = optionValue(args, ++i, arg);
        } else if (arg === "--ignore-case" || arg === "--case-sensitive") {
            const ignoreCase = arg === "--ignore-case";
            if (options.ignoreCase !== undefined && options.ignoreCase !== ignoreCase) {
                throw new UsageError("Use either --ignore-case or --case-sensitive, not both.");
            }
            options.ignoreCase = ignoreCase;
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
    const cmd = getCommandInvocation() ?? "npm run live-documentation:visualize --";
    return [
        `Usage: ${cmd} [options]`,
        "",
        "Builds a static Explorer site from the workspace scan (<root>/scan.fpk) or a scan you name.",
        ...(getCommandInvocation() ? ["For a blank scanner with no scan required, see live-documentation pack --blank --help."] : []),
        "",
        "Options:",
        "  --workspace <path>         The folder whose scan to read (default: the nearest folder, from the current",
        "                             directory up, that holds a .live-documentation.config.json; else the current directory).",
        "  --from-stored-form <file>  Read the graph from an explicit stored-form (.fpk) scan file instead of <root>/scan.fpk.",
        "                             Does not infer a workspace or read documents/history unless --workspace is also given.",
        "                             Repeat with --single-file to pack multiple .fpk scans into one estate HTML.",
        "  --single-file <file.html>  Write a self-contained single-file HTML Explorer (requires --from-stored-form).",
        "  --read-only                Omit the scan worker and grammars for a lightweight read-only share HTML (requires --single-file).",
        "  --config <file>            The configuration (default: the workspace's .live-documentation.config.json",
        "                             when it has one, else the shipped defaults).",
        "  --leave-out <file>         Apply a leave-out list alongside today's ignore rules when bundling documents",
        "                             and verifying history. The scan does not store the list. Repeat its case option.",
        "                             With neither option, both ways of matching must allow a path.",
        "  --ignore-case              Match --leave-out names regardless of case.",
        "  --case-sensitive           Match --leave-out names with exact case.",
        "  -o, --output <dir>         Where to write the site (default: dist/explorer in the current directory).",
        "  --board <file>             Open on this board, relative to the workspace. A site uses the configured",
        "                             board by default. A single file includes a board only with --board.",
        "                             With --from-stored-form, use --workspace or --config for sample folders.",
        "  --history <rule>           Carry none, all, since <date> or last <n>. A single file defaults to none.",
        "                             A site defaults to all available workspace history.",
        "  --scene                    Prepare the one scene ahead of time, with every day of the history the site carries",
        "                             and the sound of every change in the repository. Takes a minute or two for a long",
        "                             history. Without it the page places today's files itself, and has no past to show.",
        "                             A single file with a prepared scene opens on it.",
        "  --no-scanner               Omit the blank single-file scanner HTML beside index.html.",
        "  --scanner <address>        For a single read-only file on a website: where that site keeps an empty scanner",
        "                             (pack --blank), such as ./live-documentation-scanner.html. The map then offers it.",
        "  -p, --pretty               Indent the JSON data, for reading it.",
        "  --stack                    Print the full error stack trace on failure.",
        "  -h, --help                 Print this help.",
        "",
        "Open a single HTML file directly. For example, after scanning into the default folder, run",
        `  ${cmd} --from-stored-form .live-documentation/scan.fpk --single-file map.html`,
        "",
        serveAdvice("dist/explorer")
    ].join("\n");
}

/**
 * Default output directory when no `--output` is given: `dist/explorer` under the folder the command
 * was invoked from (never relative to the compiled CLI's own install directory).
 */
export function defaultOutputDir(): string {
    return typedPath(path.join("dist", "explorer"));
}

/** Keep the user's folder name out of shell commands unless it needs at most simple space quoting. */
function serveAdvice(folder: string): string {
    const command = getCommandInvocation() || /[^a-zA-Z0-9 _./:\\-]/u.test(folder)
        ? "From inside that folder, if Python 3 is installed, run\n  python3 -m http.server 8766 --bind 127.0.0.1"
        : `  npx --no-install http-server ${typed(folder)} -a 127.0.0.1 -p 8766 -c-1`;
    return [
        "To view a multi-file site locally, serve the output folder with any static server bound to 127.0.0.1.",
        command,
        "Then open http://127.0.0.1:8766/."
    ].join("\n");
}

/** A folder as the person who ran the command would type it: relative when it lies beneath where they stand, quoted when it holds a space. */
function typed(folder: string): string {
    const relative = path.relative(invocationFolder(), folder);
    const shown = relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative) ? relative : folder;
    return /\s/u.test(shown) ? `"${shown}"` : shown;
}

/** Strips control/bidi characters, separators, and backticks from a single-segment display folder name. */
function sanitizeFolderLabel(raw: string): string {
    // eslint-disable-next-line no-control-regex
    const cleaned = raw.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069`]/gu, "")
        .replace(/[/\\]+/gu, "-")
        .trim()
        .replace(/^-+|-+$/gu, "");
    if (!cleaned || cleaned === "." || cleaned === "..") return "";
    return cleaned;
}

const GENERIC_SCAN_PARENTS = new Set([".live-documentation", "dist", "out", "tmp", "runs", ".", ""]);

/**
 * Resolves the display folder label embedded in a single-file snapshot.
 * When packed without a workspace from a generic `scan.fpk`, derives the label from its enclosing directory
 * (skipping generic container folders like `dist`/`out`/`tmp`/`runs`, and leaving `""` directly under `.live-documentation`).
 */
export function resolveSingleFileFolderName(storedFormPath: string, hasWorkspace: boolean, resolvedWorkspaceRoot: string): string {
    if (hasWorkspace) {
        return sanitizeFolderLabel(path.basename(path.resolve(resolvedWorkspaceRoot)));
    }
    const stem = sanitizeFolderLabel(path.basename(storedFormPath, path.extname(storedFormPath)));
    if (stem.toLowerCase() !== "scan") {
        return stem;
    }
    const parentDir = path.dirname(path.resolve(storedFormPath));
    const parentLabel = sanitizeFolderLabel(path.basename(parentDir));
    const parentLower = parentLabel.toLowerCase();
    if (!GENERIC_SCAN_PARENTS.has(parentLower)) {
        return parentLabel;
    }
    if (parentLower === ".live-documentation") {
        return "";
    }
    const grandDir = path.dirname(parentDir);
    if (grandDir !== parentDir) {
        const grandLabel = sanitizeFolderLabel(path.basename(grandDir));
        if (!GENERIC_SCAN_PARENTS.has(grandLabel.toLowerCase())) {
            return grandLabel;
        }
    }
    return "";
}

/** Deduplicates multi-scan folder labels case-insensitively (`app`, `app-2`). */
function disambiguateFolderLabel(base: string, usedLower: Set<string>): string {
    const label = base || "folder";
    if (!usedLower.has(label.toLowerCase())) {
        usedLower.add(label.toLowerCase());
        return label;
    }
    let suffix = 2;
    while (usedLower.has(`${label}-${suffix}`.toLowerCase())) {
        suffix += 1;
    }
    const candidate = `${label}-${suffix}`;
    usedLower.add(candidate.toLowerCase());
    return candidate;
}

/** Resolves a safe display label for one entry of a multi-scan `--from-stored-form` invocation without trusting `scan.head.root`. */
function labelForMultiScan(storedFormPath: string, explicitWorkspace: string | undefined): string {
    if (explicitWorkspace !== undefined) {
        const rel = path.relative(explicitWorkspace, storedFormPath);
        if (rel !== "" && !rel.startsWith("..") && !path.isAbsolute(rel)) {
            const firstSegment = rel.split(path.sep)[0];
            if (firstSegment && !GENERIC_SCAN_PARENTS.has(firstSegment.toLowerCase()) && rel.includes(path.sep)) {
                return firstSegment;
            }
        }
    }
    return path.basename(storedFormPath, path.extname(storedFormPath));
}

/** Resolves configured sample roots cleanly relative to the workspace and keeps only roots present in `paths`. */
function activeSampleRoots(sampleRoots: readonly string[], workspaceRoot: string, paths: readonly string[]): string[] {
    if (sampleRoots.length === 0 || paths.length === 0) return [];
    const normalized: string[] = [];
    const seen = new Set<string>();
    for (const raw of sampleRoots) {
        const posix = raw.replace(/\\/gu, "/").replace(/^\.\//u, "").replace(/\/+$/u, "");
        if (!posix || posix === "." || !portablePath(posix)) continue;
        const resolved = path.resolve(workspaceRoot, posix);
        const rel = path.relative(workspaceRoot, resolved).replace(/\\/gu, "/").replace(/\/+$/u, "");
        if (!rel || !portablePath(rel) || seen.has(rel)) continue;
        if (paths.some((file) => under(file, rel))) {
            seen.add(rel);
            normalized.push(rel);
        }
    }
    return normalized;
}

/** Runs the static Explorer pack CLI with explicit arguments (callable directly or via `live-documentation pack`). */
export async function run(argv: string[] = process.argv.slice(2)): Promise<void> {
    const options = parseArgs(argv);
    if (options.help) {
        console.log(usage());
        return;
    }

    const outputDir = options.outputDir === undefined ? defaultOutputDir() : typedPath(options.outputDir);

    if (options.singleFile !== undefined && options.fromStoredForms.length === 0) {
        throw new UsageError("--single-file requires --from-stored-form <file>.");
    }
    if (options.fromStoredForms.length > 1 && options.singleFile === undefined) {
        throw new UsageError("Multiple --from-stored-form files require --single-file <file.html>.");
    }
    if (options.singleFile !== undefined && options.noScanner) {
        throw new UsageError("--no-scanner cannot be combined with --single-file.");
    }
    if (options.scanner !== undefined && !options.readOnly) {
        throw new UsageError("--scanner requires --read-only: any other file can scan by itself.");
    }
    if (options.readOnly && options.singleFile === undefined) {
        throw new UsageError("--read-only requires --single-file <file.html>.");
    }
    if (options.singleFile === undefined && options.outputDir === undefined) {
        await assertNoSymlinkWithin(invocationFolder(), outputDir, "the default site folder", "so the site will not be written through it");
    }

    if (options.ignoreCase !== undefined && options.leaveOutFile === undefined) {
        throw new UsageError("Specify --leave-out <file> with --ignore-case or --case-sensitive.");
    }
    const leaveOut = options.leaveOutFile !== undefined
        ? { list: await readLeaveOutFile(options.leaveOutFile), ignoreCase: options.ignoreCase }
        : undefined;

    if (options.fromStoredForms.length > 0) {
        const loaded = await Promise.all(options.fromStoredForms.map((file) => readStoredFormFile(file)));
        const first = loaded[0];
        const several = loaded.length > 1;
        // Never infer a workspace from an untrusted `.fpk`'s `scan.head.root`: only read sibling documents, config,
        // or history from disk when the caller explicitly passes `--workspace`.
        const hasWorkspace = options.workspace !== undefined;
        const hasConfig = options.configPath !== undefined;
        const { workspaceRoot: resolvedWorkspaceRoot, config } = await configForStoredForm(first.scan.head, options);
        const explicitWorkspace = hasWorkspace ? resolvedWorkspaceRoot : undefined;
        const usedLabels = new Set<string>();
        const multiNamedScans = several
            ? loaded.map((entry) => {
                const rawLabel = labelForMultiScan(entry.storedFormPath, explicitWorkspace);
                return {
                    folderName: disambiguateFolderLabel(sanitizeFolderLabel(rawLabel), usedLabels),
                    bytes: entry.rawBytes,
                    scan: entry.scan
                };
            })
            : undefined;
        if (options.singleFile !== undefined) {
            const outputFile = typedPath(options.singleFile);
            const singleFolderName = resolveSingleFileFolderName(first.storedFormPath, hasWorkspace, resolvedWorkspaceRoot);
            const namedScans = several
                ? multiNamedScans!.map(({ folderName: name, bytes, scan }) => ({ folderName: name, bytes, scan }))
                : [{ folderName: singleFolderName, bytes: first.rawBytes, scan: first.scan }];

            const graph = several
                ? deriveEstateGraph(
                    namedScans.map((entry) => ({
                        folder: entry.folderName,
                        graph: graphOf(entry.scan),
                        scanner: entry.scan.head.scanner,
                        leftOut: entry.scan.head.leftOut,
                        ...(entry.scan.head.nestedRepositories && entry.scan.head.nestedRepositories.length > 0
                            ? { nestedRepositories: entry.scan.head.nestedRepositories }
                            : {}),
                        name: entry.scan.name
                    })),
                    { root: first.scan.head.root }
                )
                : graphOf(first.scan);
            const scanHash = several
                ? (graph as { scanHash?: string }).scanHash
                : scanTagOf([{ folder: "", name: first.scan.name }]);

            // The board, documents, and history a single file carries are gathered through the single published-copy
            // gate so every leave-out, .gitignore, bundleExclude, and workspace-boundary rule holds identically.
            const copy = await gatherPublishedCopy({
                workspaceRoot: explicitWorkspace,
                boardRoot: explicitWorkspace ?? invocationFolder(),
                config,
                graph,
                scanHash,
                leftOut: several ? undefined : first.scan.head.leftOut,
                boardPath: options.boardPath,
                history: options.history ?? { rule: "none" },
                documents: hasWorkspace,
                ...(leaveOut ? { leaveOut } : {})
            });
            const board = copy.board;
            const scanPaths = several ? Object.keys(graph.files) : graphViewOf(first.scan).paths;
            const sampleRoots = hasWorkspace || hasConfig
                ? activeSampleRoots(config.sampleRoots, resolvedWorkspaceRoot, scanPaths)
                : [];
            const embedHistory = copy.history ? { bytes: await copy.history.read(), head: copy.history.head } : undefined;
            const embedBundledDocs = Object.keys(copy.bundledMarkdown).length > 0
                ? {
                    bundledMarkdown: copy.bundledMarkdown,
                    ...(copy.bundledMarkdownTree ? { bundledMarkdownTree: copy.bundledMarkdownTree } : {}),
                    ...(copy.relatedDocLinks.length > 0 ? { relatedDocLinks: copy.relatedDocLinks } : {})
                }
                : undefined;

            const folders = namedScans.map((entry) => entry.folderName);
            const folderName = several
                ? folders.join(" + ")
                : (namedScans[0].folderName || undefined);
            const meta = {
                ...(folderName ? { folderName } : {}),
                ...(several ? { folders } : {}),
                scannedAt: new Date().toISOString(),
                ...(!several ? { scanner: first.scan.head.scanner } : {}),
                source: "saved" as const,
                ...(board ? { board } : {}),
                ...(sampleRoots.length ? { sampleRoots } : {}),
                ...(options.readOnly ? { readOnly: true } : {}),
                ...(options.scanner !== undefined ? { blankScannerHref: options.scanner } : {})
            };

            const built = await buildScannerHtml({
                outputFile,
                readOnly: options.readOnly,
                ...(several
                    ? { embedScans: { scans: namedScans.map(({ folderName: name, bytes }) => ({ folderName: name, bytes })), meta } }
                    : { embedScan: { bytes: first.rawBytes, meta } }),
                ...(embedBundledDocs ? { embedBundledDocs } : {}),
                ...(embedHistory ? { embedHistory } : {}),
                ...(options.scene ? { embedScene: await sceneFor(explicitWorkspace, config, folderName)(copy) } : {})
            });
            console.log(`Wrote self-contained Explorer HTML: ${sanitizeSingleLineTerminalText(built.outputFile)} (${formatBytes(built.sizeBytes)}${several ? `, ${namedScans.length} scans` : ""})`);
            if (!hasWorkspace) {
                console.log("  Workspace: none (pass --workspace <dir> to bundle documents or history from disk)");
            }
            for (const line of accountLines(copy.account, hasWorkspace).filter(each => !each.startsWith("Scans: "))) {
                console.log(`  ${sanitizeSingleLineTerminalText(line)}`);
            }
            return;
        }
        const { storedFormPath, scan } = first;
        const graph = graphOf(scan);
        const workspaceRoot = explicitWorkspace;

        console.log("Building static explorer bundle...");
        console.log(`  Stored form: ${sanitizeSingleLineTerminalText(storedFormPath)}`);
        if (workspaceRoot !== undefined) {
            console.log(`  Workspace: ${sanitizeSingleLineTerminalText(workspaceRoot)}`);
        } else {
            console.log("  Workspace: none (pass --workspace <dir> to bundle documents or history from disk)");
        }
        console.log(`  Output: ${sanitizeSingleLineTerminalText(outputDir)}`);

        await writeSite({
            workspaceRoot,
            graph,
            scanHash: scanTagOf([{ folder: "", name: scan.name }]),
            leftOut: scan.head.leftOut,
            nestedRepositories: scan.head.nestedRepositories,
            outputDir,
            config,
            prettyPrint: options.prettyPrint,
            boardPath: options.boardPath,
            boardRoot: explicitWorkspace ?? invocationFolder(),
            history: options.history,
            ...(options.scene ? { prepareScene: sceneFor(workspaceRoot, config) } : {}),
            ...(leaveOut ? { leaveOut } : {})
        }, !options.noScanner);
        return;
    }

    const workspaceRoot = workspaceFolder(options.workspace);

    const config = normalizeLiveDocumentationConfig({
        ...DEFAULT_LIVE_DOCUMENTATION_CONFIG,
        ...(await readConfiguration(workspaceRoot, options.configPath))
    });

    console.log("Building static explorer bundle...");
    console.log(`  Workspace: ${sanitizeSingleLineTerminalText(workspaceRoot)}`);
    console.log(`  Output: ${sanitizeSingleLineTerminalText(outputDir)}`);

    await writeSite({
        workspaceRoot,
        outputDir,
        config,
        prettyPrint: options.prettyPrint,
        boardPath: options.boardPath,
        history: options.history,
        ...(options.scene ? { prepareScene: sceneFor(workspaceRoot, config) } : {}),
        ...(leaveOut ? { leaveOut } : {})
    }, !options.noScanner);
}

/** Prepares the one scene from what a site carries: its graph, its board and its history, with the changes of the repository it was made from. */
function sceneFor(workspaceRoot: string | undefined, config: LiveDocumentationConfig, name = path.basename(workspaceRoot ?? "folder")): NonNullable<BuildStaticExplorerOptions["prepareScene"]> {
    return async (copy) => {
        const { buildScene } = await import("./sceneBuild.js"), { boardOf } = await import("../../packages/explorer/src/client/scene/one-folder.js");
        let said = "";
        return buildScene({
            graph: copy.graph, board: copy.board ?? boardOf(name), aside: config.sampleRoots, ...(workspaceRoot === undefined ? {} : { folder: workspaceRoot }),
            ...(copy.history ? { history: await copy.history.read(), ...(workspaceRoot === undefined ? {} : { git: workspaceRoot }) } : {}),
            say: (what, share) => { const line = `  Scene: ${share === undefined ? what : `${what} ${Math.floor(share * 4) * 25}%`}`; if (line !== said) { said = line; console.log(line); } }
        });
    };
}

/** A refused site must neither replace an existing scanner nor remove it under --no-scanner. */
async function writeSite(options: BuildStaticExplorerOptions, includeScanner: boolean): Promise<void> {
    await assertNoSymlinkWithin(options.outputDir, BLANK_SCANNER_FILE, "the blank scanner", "so it will not be replaced through a link");
    const result = await buildStaticExplorer({
        ...options,
        blankScannerHref: includeScanner ? BLANK_SCANNER_HREF : undefined,
        logger: {
            log: (line: string) => console.log(sanitizeSingleLineTerminalText(line)),
            error: (line: string) => console.error(sanitizeSingleLineTerminalText(line))
        }
    });
    const scannerResult = await emitBlankScanner(options.outputDir, includeScanner);
    console.log("\nStatic explorer build complete!");
    console.log(`  Files: ${result.stats.fileCount}`);
    console.log(`  Edges: ${result.stats.edgeCount}`);
    console.log(`  Related markdown: ${result.stats.bundledMarkdownCount}`);
    console.log(`  Written: ${formatBytes(result.stats.bundleSizeBytes + (scannerResult?.sizeBytes ?? 0))}`);
    if (scannerResult) {
        console.log(`  Blank scanner: ${BLANK_SCANNER_FILE} (${formatBytes(scannerResult.sizeBytes)})`);
    }
    console.log(`\n${serveAdvice(result.outputDir)}`);
}

async function emitBlankScanner(outputDir: string, includeScanner: boolean): Promise<BuildScannerHtmlResult | undefined> {
    const target = path.join(outputDir, BLANK_SCANNER_FILE);
    if (!includeScanner) {
        await fs.rm(target, { force: true });
        return undefined;
    }
    return buildScannerHtml({ outputFile: target });
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

if (isDirectEntry("visualize-static.ts")) {
    runCommand("live-documentation:visualize", () => run());
}
