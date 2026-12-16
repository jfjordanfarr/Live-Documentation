/**
 * Assembles a self-contained static Explorer site (`index.html`,
 * `explorer-data.json`, optional history and per-directory word bundles, and
 * `static/` scripts and styles) from a Live Docs workspace, multi-scan estate
 * board, or pre-decoded graph.
 *
 * Asset bundling is imported lazily so callers that only inspect types or data
 * do not load `esbuild`, and stale history files are deleted whenever an export
 * omits history.
 *
 * A site carries no more than its scan does (since 2026-12-16). Two things here
 * read beside the scan, and each is held to it: a linked document's whole text
 * ({@link documentsOutsideTheScan}), and the history companion
 * ({@link historyNamesWhatTheScanLeavesOut}). Until then a document under an
 * ignored folder was published whole when a kept file's comment linked to it,
 * and a history built before a file was left out went on naming that file, its
 * symbols and its commits' authors.
 */

import * as fs from "fs/promises";
import * as path from "path";

import {
    DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    isDocumentArchetype,
    normalizeLiveDocumentationConfig,
    type LiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { matchesPathPattern } from "@live-documentation/engine/live-docs/archetype";
import { parseBoard } from "@live-documentation/engine/live-docs/board";
import { LiveDocSyntaxError } from "@live-documentation/engine/live-docs/document";
import { fileAt, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readEstateGraph, readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { HISTORY_DIRECTORY, HISTORY_FILE, type HistoryHead } from "@live-documentation/engine/live-docs/history/format";
import { withNodeHistoryPack } from "@live-documentation/engine/live-docs/history/nodeSource";
import { firstStepForWindow, type HistorySelection } from "@live-documentation/engine/live-docs/history/window";
import { excluded, relatedDocsOf } from "@live-documentation/engine/live-docs/relatedDocs";
import { gitIgnoresCase, leftOutByIgnoreRules } from "@live-documentation/engine/tooling/gitIgnored";
import { throwIfMachineFailure } from "@live-documentation/engine/tooling/sourceText";
import { memoryByteRangeSource, openHistoryPack, windowHistoryPack, type HistoryPackReader } from "@live-documentation/stored-form/history";

import type { ExplorerAssets } from "./buildAssets";
import { bundleRelatedDocs } from "./bundledMarkdownScanner";
import { portablePath, type BundledBoard, type StaticExplorerData } from "./staticExplorerData";

/** The name of the binary history companion the bundle carries beside `explorer-data.json`. */
const BUNDLED_HISTORY_FILE = "explorer-history.fpk";

/** Retired legacy JSON history filenames cleaned up on every build. */
const LEGACY_HISTORY_FILE = "explorer-history.json";
const LEGACY_WORDS_DIRECTORY = "explorer-history-words";

/** How much of the history an export carries: none of it, or the part a selection names. */
export type ExportedHistory = { rule: "none" } | HistorySelection;

// Lazy import to keep esbuild out of the initial module graph; a dynamic import names its file as Node resolves it.
const withExplorerAssetsModule = async () => (await import("./buildAssets.js")).withExplorerAssets;

/** Options controlling a static Explorer build. */
export interface BuildStaticExplorerOptions {
    /** Workspace root directory (optional when `graph` is provided directly, such as from a stored-form scan). */
    workspaceRoot?: string;

    /** Pre-derived Live Docs graph (for example decoded from a stored-form `.fpk` scan). When given, skips reading markdown Live Docs from disk. */
    graph?: LiveDocGraph;

    /** Output directory for the static bundle. */
    outputDir: string;

    /** Live Docs configuration controlling where docs are read from. */
    config?: LiveDocumentationConfig;

    /** Pretty-print the JSON (larger, easier to read). */
    prettyPrint?: boolean;

    /**
     * A board file to carry in the bundle, relative to the workspace root or absolute; the World Map draws it. By
     * default the board the configuration names, and none when it names none.
     */
    boardPath?: string;

    /** Base for a separately supplied board when a stored scan has no workspace to read documents from. */
    boardRoot?: string;

    /**
     * How much of `<root>/history/history.fpk` to carry, by the exporter's
     * choice: by default all of it when the history command has written one,
     * and none otherwise.
     */
    history?: ExportedHistory;

    /**
     * Same-origin path (relative to `index.html`) to a blank single-file scanning page written beside this bundle
     * (for example `"./live-documentation-scanner.html"`). Written into `explorer-data.json` so hosted views can link
     * directly to download or open a fresh blank copy; omitted when undefined.
     */
    blankScannerHref?: string;

    /**
     * Pre-built Explorer client assets from {@link withExplorerAssets}, reused
     * across batch sample builds so esbuild runs once instead of once per sample.
     */
    prebuiltAssets?: ExplorerAssets;

    /** Logger for progress output. */
    logger?: Pick<Console, "log" | "error">;
}

/** Keep the board's relative address intact. Each From path starts at the board's own directory. */
export async function readBundledBoard(boardPath: string, root: string): Promise<BundledBoard> {
    const absolute = path.resolve(root, boardPath);
    const relative = path.relative(root, absolute).split(path.sep).join("/");
    if (!portablePath(relative)) {
        throw new Error(`Board "${boardPath}" is outside the workspace or has no portable relative path. Use --workspace to name the folder containing the board and its files.`);
    }
    return { path: relative, text: await fs.readFile(absolute, "utf8") };
}

/** Outcome of {@link buildStaticExplorer}, including file paths and size statistics. */
export interface BuildStaticExplorerResult {
    /** Path to the output directory. */
    outputDir: string;

    /** Path to the main data file. */
    dataFile: string;

    /** Statistics about the build. */
    stats: {
        fileCount: number;
        edgeCount: number;
        bundledMarkdownCount: number;
        /** The bytes this build wrote, its page, data, history, scripts and styles: not whatever else lies in the output folder. */
        bundleSizeBytes: number;
        /** How many commits the carried history holds; absent when the bundle carries none. */
        historyCommits?: number;
    };
}

/**
 * Build a complete static Explorer bundle.
 */
export async function buildStaticExplorer(
    options: BuildStaticExplorerOptions
): Promise<BuildStaticExplorerResult> {
    const {
        workspaceRoot,
        graph: providedGraph,
        outputDir,
        config = normalizeLiveDocumentationConfig(DEFAULT_LIVE_DOCUMENTATION_CONFIG),
        prettyPrint = false,
        boardPath = workspaceRoot ? config.board : undefined,
        history,
        blankScannerHref,
        prebuiltAssets,
        logger = console
    } = options;

    if (!providedGraph && !workspaceRoot) {
        throw new Error("buildStaticExplorer requires either workspaceRoot or graph.");
    }

    logger.log(workspaceRoot ? `Building static explorer for ${workspaceRoot}...` : "Building static explorer from graph...");
    await fs.mkdir(outputDir, { recursive: true });

    let board: StaticExplorerData["board"];
    if (boardPath) {
        const root = options.boardRoot ?? workspaceRoot;
        if (!root && !path.isAbsolute(boardPath)) {
            throw new Error(`Cannot resolve relative board path "${boardPath}" without a workspaceRoot.`);
        }
        board = await readBundledBoard(boardPath, root ?? path.dirname(boardPath));
    }

    let graph: LiveDocGraph;
    if (providedGraph) {
        graph = providedGraph;
    } else {
        logger.log("Reading the graph...");
        graph = await readGraph(workspaceRoot!, config, board, logger);
    }
    const files = Object.values(graph.files);
    const edgeCount = files.reduce((count, file) => count + file.outbound.length, 0);
    logger.log(`Graph: ${files.length} files, ${edgeCount} edges`);

    // Bundle raw Markdown prose for every first-class scanned document in the graph (not excluded by `bundleExclude`)
    // plus any remaining linked documents outside the graph (legacy `Cited By` or authored links to excluded docs).
    let bundledMarkdown: Record<string, string> = {};
    let bundledMarkdownTree: StaticExplorerData["bundledMarkdownTree"];
    let relatedDocLinks: NonNullable<StaticExplorerData["relatedDocLinks"]> = [];
    if (workspaceRoot) {
        logger.log("Reading workspace documents and linked documentation...");
        const documentPaths = files
            .filter(file => isDocumentArchetype(file) && !excluded(file.codePath, config.bundleExclude))
            .map(file => file.codePath);
        const linked = files.flatMap(file => [
            ...(isDocumentArchetype(file)
                ? []
                : relatedDocsOf(file, config.bundleExclude).map(targetPath => ({ sourceId: file.codePath, targetPath, direction: "cites" as const }))),
            ...(file.citedBy ?? [])
                .filter(targetPath => !fileAt(graph.files, targetPath) && !excluded(targetPath, config.bundleExclude))
                .map(targetPath => ({ sourceId: file.codePath, targetPath, direction: "cited-by" as const }))
        ]);
        // A link in a kept file's words is only a path someone wrote: whether that document may be read is the scan's
        // say. A citing document is named by the scan itself, which found it under its own rules.
        const written = linked.filter(link => link.direction === "cites").map(link => link.targetPath);
        const allowed = documentsOutsideTheScan(written, graph, workspaceRoot, config);
        const carried = (link: { targetPath: string; direction: "cites" | "cited-by" }): boolean =>
            link.direction === "cited-by" || fileAt(graph.files, link.targetPath) !== undefined || allowed.has(link.targetPath);
        const links = linked.filter(carried);
        const withheld = new Set(linked.filter(link => !carried(link)).map(link => link.targetPath)).size;
        if (withheld > 0) {
            logger.log(`Left ${withheld} linked ${withheld === 1 ? "document" : "documents"} out of the bundle: the scan does not hold ${withheld === 1 ? "it" : "them"}.`);
        }
        ({ bundledMarkdown, bundledMarkdownTree, relatedDocLinks } = await bundleRelatedDocs({
            links,
            documentPaths,
            workspaceRoot,
            logger
        }));
    }

    const bundledMarkdownCount = Object.keys(bundledMarkdown).length;
    const staticData: StaticExplorerData = {
        graph,
        bundledMarkdown: bundledMarkdownCount > 0 ? bundledMarkdown : undefined,
        bundledMarkdownTree: bundledMarkdownCount > 0 ? bundledMarkdownTree : undefined,
        relatedDocLinks: relatedDocLinks.length > 0 ? relatedDocLinks : undefined
    };
    if (board) {
        staticData.board = board;
        logger.log(`Board: ${board.path}`);
    }
    if (config.sampleRoots.length > 0) {
        staticData.sampleRoots = [...config.sampleRoots];
    }
    if (blankScannerHref) {
        staticData.blankScannerHref = blankScannerHref;
    }

    let carried: HistoryHead | undefined;
    if (workspaceRoot) {
        carried = await writeHistory(workspaceRoot, config, outputDir, history, graph, logger);
    } else {
        if (history !== undefined && history.rule !== "none") {
            throw new Error("Cannot export history without a workspaceRoot.");
        }
        await pruneLegacyBundledHistory(outputDir);
        await fs.rm(path.join(outputDir, BUNDLED_HISTORY_FILE), { force: true });
    }
    if (carried) {
        staticData.history = { file: BUNDLED_HISTORY_FILE, head: carried };
    }

    const dataFile = path.join(outputDir, "explorer-data.json");
    const jsonContent = prettyPrint
        ? JSON.stringify(staticData, null, 2)
        : JSON.stringify(staticData);
    await fs.writeFile(dataFile, jsonContent, "utf-8");
    logger.log(`Wrote ${dataFile} (${formatBytes(jsonContent.length)})`);

    logger.log("Building HTML viewer...");
    const viewerFile = path.join(outputDir, "index.html");
    const assetsDir = path.join(outputDir, "static");
    const writeViewerAssets = async (assets: ExplorerAssets): Promise<void> => {
        await fs.writeFile(viewerFile, assets.htmlTemplate, "utf-8");
        logger.log(`Wrote ${viewerFile}`);

        await fs.rm(assetsDir, { recursive: true, force: true });
        await copyDirectory(assets.outDir, assetsDir);
        logger.log(`Copied static assets to ${assetsDir}`);
    };
    if (prebuiltAssets) {
        await writeViewerAssets(prebuiltAssets);
    } else {
        const withExplorerAssets = await withExplorerAssetsModule();
        await withExplorerAssets(writeViewerAssets);
    }

    // What this build wrote, and nothing else the output folder holds: other builds, as the samples under
    // dist/explorer/samples, made the count of the whole folder 708.7 MB beside a bundle of 16 (2026-11-12).
    const written = [viewerFile, dataFile, assetsDir, ...(carried ? [path.join(outputDir, BUNDLED_HISTORY_FILE)] : [])];
    const bundleSize = (await Promise.all(written.map(sizeOnDisk))).reduce((sum, size) => sum + size, 0);

    return {
        outputDir,
        dataFile,
        stats: {
            fileCount: files.length,
            edgeCount,
            bundledMarkdownCount,
            bundleSizeBytes: bundleSize,
            ...(carried ? { historyCommits: carried.commits } : {})
        }
    };
}

/** Removes retired legacy `explorer-history.json` and `explorer-history-words/` artifacts. */
async function pruneLegacyBundledHistory(outputDir: string): Promise<void> {
    await fs.rm(path.join(outputDir, LEGACY_WORDS_DIRECTORY), { recursive: true, force: true });
    await fs.rm(path.join(outputDir, LEGACY_HISTORY_FILE), { force: true });
}

/**
 * The linked documents outside the scan that a site may still carry, of `targets` (workspace-relative paths).
 *
 * A document that is a file of the scan is the scan's own and is not judged here. One that is not may be carried only
 * when the configuration's `exclude` is what kept it out of the scan and nothing else would have: `exclude` keeps a
 * folder from being documented as code, and its linked documents have always been bundled unless `bundleExclude` names
 * them. Every other document the scan does not hold was left out by a rule a person set (an ignore file, git's own
 * rules, a leave-out list) or is not there, and is not read. A leave-out list given to one scan is not recorded
 * anywhere this step can see, so the test is strict: `exclude` must match, and the ignore rules must not.
 */
export function documentsOutsideTheScan(
    targets: readonly string[],
    graph: LiveDocGraph,
    workspaceRoot: string,
    config: Pick<LiveDocumentationConfig, "exclude">
): Set<string> {
    const outside = [...new Set(targets)].filter(target => fileAt(graph.files, target) === undefined);
    if (outside.length === 0 || config.exclude.length === 0) return new Set();
    const ignoreCase = gitIgnoresCase(workspaceRoot);
    const keptOutByConfiguration = outside.filter(target => config.exclude.some(pattern => matchesPathPattern(target, pattern, ignoreCase)));
    const ignored = leftOutByIgnoreRules(workspaceRoot, keptOutByConfiguration);
    return new Set(keptOutByConfiguration.filter(target => !ignored.has(target)));
}

/**
 * How many files the history's last step names that stand on the disk and that the scan does not hold. Such a file was
 * left out of the scan after the history was built (by a leave-out list, an ignore rule or the configuration), and a
 * history that went out beside the scan would go on naming it, with its symbols and its commits.
 *
 * A file of the last step that is no longer on the disk is not counted: it was deleted or renamed since, the history
 * is merely older than the scan, and nothing the scan leaves out is named by it.
 */
export async function historyNamesWhatTheScanLeavesOut(
    reader: Pick<HistoryPackReader, "shapeAt" | "stepCount">,
    graph: LiveDocGraph,
    workspaceRoot: string
): Promise<number> {
    const last = await reader.shapeAt(reader.stepCount);
    let count = 0;
    for (const file of last.files.keys()) {
        if (fileAt(graph.files, file) !== undefined) continue;
        // A failure of the machine's must not read as "the file is gone": only a path that leads nowhere does.
        const standing = await fs.stat(path.join(workspaceRoot, file)).then(stat => stat.isFile(), (error: unknown) => {
            throwIfMachineFailure(error);
            return false;
        });
        if (standing) count += 1;
    }
    return count;
}

/**
 * Writes the part of `<root>/history/history.fpk` the export carries beside `explorer-data.json` as
 * `explorer-history.fpk` (copied verbatim for `all`, or re-based via `windowHistoryPack` for a window), and removes
 * stale history files when this build carries none. Refuses a history that names files the scan leaves out
 * ({@link historyNamesWhatTheScanLeavesOut}), saying how many and never which.
 */
async function writeHistory(
    workspaceRoot: string,
    config: LiveDocumentationConfig,
    outputDir: string,
    asked: ExportedHistory | undefined,
    graph: LiveDocGraph,
    logger: Pick<Console, "log" | "error">
): Promise<HistoryHead | undefined> {
    const target = path.join(outputDir, BUNDLED_HISTORY_FILE);
    const source = path.join(workspaceRoot, config.root, HISTORY_DIRECTORY, HISTORY_FILE);
    await pruneLegacyBundledHistory(outputDir);

    const hasSource = await fs.access(source).then(() => true, (error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") return false;
        throw error;
    });
    const selection: ExportedHistory = asked ?? (hasSource ? { rule: "all" } : { rule: "none" });
    if (selection.rule === "none") {
        await fs.rm(target, { force: true });
        return undefined;
    }
    const where = path.relative(workspaceRoot, source).split(path.sep).join("/");
    if (!hasSource) {
        throw new Error(`the export asks for history, and there is none at ${where}; run \`npm run live-documentation:history\` first`);
    }

    return withNodeHistoryPack(source, async (reader) => {
        const leftOut = await historyNamesWhatTheScanLeavesOut(reader, graph, workspaceRoot);
        if (leftOut > 0) {
            await fs.rm(target, { force: true });
            throw new Error(`the history at ${where} names ${leftOut} ${leftOut === 1 ? "file" : "files"} that this scan leaves out, so it is not exported beside the scan. Run \`npm run live-documentation:history\` again after the scan, or export with \`--history none\`.`);
        }
        if (selection.rule === "all") {
            await fs.copyFile(source, target);
            const stat = await fs.stat(target);
            logger.log(`Wrote ${target} (${reader.head.commits} commits, ${formatBytes(stat.size)})`);
            return reader.head as unknown as HistoryHead;
        }
        const startStep = firstStepForWindow(reader.commits, selection);
        const windowed = await windowHistoryPack(reader, startStep, selection);
        if (!windowed.ok) {
            throw new Error(`Cannot window ${where}: ${windowed.reason}`);
        }
        await fs.writeFile(target, windowed.value);
        const reopened = await openHistoryPack(memoryByteRangeSource(windowed.value));
        if (!reopened.ok) {
            throw new Error(`Windowed ${target} failed verification: ${reopened.reason}`);
        }
        logger.log(`Wrote ${target} (${reopened.value.head.commits} commits, ${formatBytes(windowed.value.byteLength)})`);
        return reopened.value.head as unknown as HistoryHead;
    });
}

/** The workspace's graph, or, with a board, the graph of the estate its things name, one scan or several. */
async function readGraph(workspaceRoot: string, config: LiveDocumentationConfig, board: StaticExplorerData["board"], logger: Pick<Console, "log" | "error">) {
    if (!board) {
        return readLiveDocGraph({ workspaceRoot, config });
    }
    let parsed;
    try {
        parsed = parseBoard(board.text);
    } catch (error) {
        throw error instanceof LiveDocSyntaxError ? new Error(`${board.path}: ${error.message}`) : error;
    }
    const reading = await readEstateGraph({ workspaceRoot, config, board: parsed, boardPath: board.path });
    logger.log(`Scans: ${reading.scans.map((scan) => scan || "the workspace root").join(", ") || "none"}`);
    for (const issue of reading.issues) {
        logger.error(issue);
    }
    return reading.graph;
}

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function copyDirectory(src: string, dest: string): Promise<void> {
    await fs.mkdir(dest, { recursive: true });
    const entries = await fs.readdir(src, { withFileTypes: true });

    for (const entry of entries) {
        const srcPath = path.join(src, entry.name);
        const destPath = path.join(dest, entry.name);

        if (entry.isDirectory()) {
            await copyDirectory(srcPath, destPath);
        } else {
            await fs.copyFile(srcPath, destPath);
        }
    }
}

/** The bytes of a file, or of every file beneath a folder; a link is counted as the link, never followed. */
async function sizeOnDisk(target: string): Promise<number> {
    const stat = await fs.lstat(target);
    if (!stat.isDirectory()) {
        return stat.size;
    }
    const entries = await fs.readdir(target);
    return (await Promise.all(entries.map(entry => sizeOnDisk(path.join(target, entry))))).reduce((sum, size) => sum + size, 0);
}
