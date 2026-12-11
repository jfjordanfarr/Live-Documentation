/**
 * Assembles a self-contained static Explorer site (`index.html`,
 * `explorer-data.json`, optional history and per-directory word bundles, and
 * `static/` scripts and styles) from a Live Docs workspace, multi-scan estate
 * board, or pre-decoded graph.
 *
 * Asset bundling is imported lazily so callers that only inspect types or data
 * do not load `esbuild`, and stale history files are deleted whenever an export
 * omits history.
 */

import * as fs from "fs/promises";
import * as path from "path";

import {
    DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    isDocumentArchetype,
    normalizeLiveDocumentationConfig,
    type LiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import { parseBoard } from "@live-documentation/engine/live-docs/board";
import { LiveDocSyntaxError } from "@live-documentation/engine/live-docs/document";
import { fileAt, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readEstateGraph, readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";
import { HISTORY_DIRECTORY, HISTORY_FILE, HISTORY_FORMAT, type HistorySequence } from "@live-documentation/engine/live-docs/history/format";
import { headOf } from "@live-documentation/engine/live-docs/history/sequence";
import { windowOf, type HistorySelection } from "@live-documentation/engine/live-docs/history/window";
import { wordsStore, type WordsPart } from "@live-documentation/engine/live-docs/history/words";
import { excluded, relatedDocsOf } from "@live-documentation/engine/live-docs/relatedDocs";

import type { ExplorerAssets } from "./buildAssets";
import { bundleRelatedDocs } from "./bundledMarkdownScanner";
import type { StaticExplorerData } from "./staticExplorerData";

/** The name of the history file the bundle carries beside `explorer-data.json`. */
const BUNDLED_HISTORY_FILE = "explorer-history.json";

/** The folder of the words of the steps the bundle carries, beside its history file, fetched a directory at a time (2026-11-19). */
const BUNDLED_WORDS_DIRECTORY = "explorer-history-words";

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

    /**
     * How much of `<root>/history/history.json` to carry, by the exporter's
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
        if (!workspaceRoot && !path.isAbsolute(boardPath)) {
            throw new Error(`Cannot resolve relative board path "${boardPath}" without a workspaceRoot.`);
        }
        const absolute = workspaceRoot ? path.resolve(workspaceRoot, boardPath) : path.resolve(boardPath);
        const relative = workspaceRoot
            ? path.relative(workspaceRoot, absolute).split(path.sep).join("/")
            : path.basename(absolute);
        board = { path: relative, text: await fs.readFile(absolute, "utf8") };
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
        const links = files.flatMap(file => [
            ...(isDocumentArchetype(file)
                ? []
                : relatedDocsOf(file, config.bundleExclude).map(targetPath => ({ sourceId: file.codePath, targetPath, direction: "cites" as const }))),
            ...(file.citedBy ?? [])
                .filter(targetPath => !fileAt(graph.files, targetPath) && !excluded(targetPath, config.bundleExclude))
                .map(targetPath => ({ sourceId: file.codePath, targetPath, direction: "cited-by" as const }))
        ]);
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

    let carried: HistorySequence | undefined;
    if (workspaceRoot) {
        carried = await writeHistory(workspaceRoot, config, outputDir, history, logger);
    } else {
        if (history !== undefined && history.rule !== "none") {
            throw new Error("Cannot export history without a workspaceRoot.");
        }
        await fs.rm(path.join(outputDir, BUNDLED_WORDS_DIRECTORY), { recursive: true, force: true });
        await fs.rm(path.join(outputDir, BUNDLED_HISTORY_FILE), { force: true });
    }
    if (carried) {
        staticData.history = { file: BUNDLED_HISTORY_FILE, head: headOf(carried) };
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
            ...(carried ? { historyCommits: carried.steps.length + 1 } : {})
        }
    };
}

/**
 * Writes the part of the history the export carries beside the data, a
 * window re-based on its first commit, and returns it; removes a history an
 * earlier build left when this one carries none.
 */
async function writeHistory(
    workspaceRoot: string,
    config: LiveDocumentationConfig,
    outputDir: string,
    asked: ExportedHistory | undefined,
    logger: Pick<Console, "log" | "error">
): Promise<HistorySequence | undefined> {
    const target = path.join(outputDir, BUNDLED_HISTORY_FILE);
    const source = path.join(workspaceRoot, config.root, HISTORY_DIRECTORY, HISTORY_FILE);
    const text = await fs.readFile(source, "utf8").catch((error: NodeJS.ErrnoException) => {
        if (error.code === "ENOENT") {
            return undefined;
        }
        throw error;
    });
    const selection: ExportedHistory = asked ?? (text === undefined ? { rule: "none" } : { rule: "all" });
    const wordsTarget = path.join(outputDir, BUNDLED_WORDS_DIRECTORY);
    await fs.rm(wordsTarget, { recursive: true, force: true });
    if (selection.rule === "none") {
        await fs.rm(target, { force: true });
        return undefined;
    }
    const where = path.relative(workspaceRoot, source).split(path.sep).join("/");
    if (text === undefined) {
        throw new Error(`the export asks for history, and there is none at ${where}; run \`npm run live-documentation:history\` first`);
    }
    const parsed = JSON.parse(text) as { format?: unknown };
    if (parsed.format !== HISTORY_FORMAT) {
        throw new Error(`${where} is written in ${String(parsed.format)}, and this builder reads ${HISTORY_FORMAT}; run \`npm run live-documentation:history\` again`);
    }
    const sequence = parsed as HistorySequence;
    const window = windowOf(sequence, selection);
    if (sequence.words) {
        // The words of the steps the export carries, each text once, from the store the history command wrote beside its sequence.
        const texts = new Map<number, string>();
        const sourceWords = path.join(path.dirname(source), sequence.words.folder);
        for (const index of sequence.words.directories.keys()) {
            const part = JSON.parse(await fs.readFile(path.join(sourceWords, `${index}.json`), "utf8")) as WordsPart;
            part.ids.forEach((id, at) => texts.set(id, part.texts[at]));
        }
        const { head, parts } = wordsStore(window, BUNDLED_WORDS_DIRECTORY, (id) => {
            const words = texts.get(id);
            if (words === undefined) throw new Error(`the history names the text ${id}, which its words store at ${sourceWords} lacks; run \`npm run live-documentation:history\` again`);
            return words;
        });
        await fs.mkdir(wordsTarget, { recursive: true });
        let bytes = 0;
        for (const [index, part] of parts.entries()) {
            const partJson = JSON.stringify(part);
            bytes += partJson.length;
            await fs.writeFile(path.join(wordsTarget, `${index}.json`), partJson, "utf-8");
        }
        window.words = head;
        logger.log(`Wrote ${wordsTarget} (${head.texts} texts in ${parts.length} parts, ${formatBytes(bytes)})`);
    }
    const json = JSON.stringify(window);
    await fs.writeFile(target, json, "utf-8");
    logger.log(`Wrote ${target} (${window.steps.length + 1} commits, ${formatBytes(json.length)})`);
    return window;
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
