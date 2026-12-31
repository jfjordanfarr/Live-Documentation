/**
 * Assembles a self-contained static Explorer site (`index.html`,
 * `explorer-data.json`, optional history, scene and per-directory word bundles, and
 * `static/` scripts and styles) from a Live Docs workspace, multi-scan estate
 * board, or pre-decoded graph.
 *
 * Copies the pre-built Explorer static assets produced at build time
 * (`buildAssets.ts`) into `static/` without invoking `esbuild` at runtime, and
 * deletes stale history files whenever an export omits history.
 *
 * Everything a site takes from the workspace (its scans, board, documents and
 * history) is gathered in one place, `publishedCopy.ts`, by one set of rules;
 * this module writes what that hands it and opens no file of the workspace
 * itself (since 2026-12-16).
 */

import * as fs from "fs/promises";
import * as path from "path";

import {
    DEFAULT_LIVE_DOCUMENTATION_CONFIG,
    normalizeLiveDocumentationConfig,
    type LiveDocumentationConfig
} from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import type { HistoryHead } from "@live-documentation/engine/live-docs/history/format";
import { assertNoSymlinkWithin, writeFileAtomically } from "@live-documentation/engine/tooling/nodeHost";
import type { NestedRepository } from "@live-documentation/stored-form";

import { withExplorerAssets, type ExplorerAssets } from "./buildAssets";
import { accountLines, gatherPublishedCopy, type ExportedHistory, type PublishedCopy, type PublishedCopyAccount, type PublishedCopyRequest } from "./publishedCopy";
import { sanitizeFolderLabel } from "./rootName";
import type { StaticExplorerData } from "./staticExplorerData";

/** The name of the binary history companion the bundle carries beside `explorer-data.json`. */
const BUNDLED_HISTORY_FILE = "explorer-history.fpk";

/** The name of the prepared scene the bundle carries beside `explorer-data.json`. */
const BUNDLED_SCENE_FILE = "explorer-scene.json";

/** Retired legacy JSON history filenames cleaned up on every build. */
const LEGACY_HISTORY_FILE = "explorer-history.json";
const LEGACY_WORDS_DIRECTORY = "explorer-history-words";

/** Options controlling a static Explorer build. */
export interface BuildStaticExplorerOptions {
    /** Workspace root directory (optional when `graph` is provided directly, such as from a stored-form scan). */
    workspaceRoot?: string;

    /** Pre-derived Live Docs graph (for example decoded from a stored-form `.fpk` scan). When given, skips reading markdown Live Docs from disk. */
    graph?: LiveDocGraph;

    /** Short 8-character tag naming the scan when `graph` was decoded by the caller; `gatherPublishedCopy` supplies it otherwise. */
    scanHash?: string;

    /** Non-ignored nested repositories recorded in `graph`'s scan head when supplied by the caller; omitted from `explorer-data.json` when empty. */
    nestedRepositories?: readonly NestedRepository[];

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
     * Prepares the one scene from what the site carries and nothing else, to be written beside `explorer-data.json`.
     * Absent: the page places today's files by itself when the scene is asked for.
     */
    prepareScene?: (copy: PublishedCopy) => Promise<object>;

    /**
     * Same-origin path (relative to `index.html`) to a blank single-file scanning page written beside this bundle
     * (for example `"./live-documentation-scanner.html"`). Written into `explorer-data.json` so hosted views can link
     * directly to download or open a fresh blank copy; omitted when undefined.
     */
    blankScannerHref?: string;

    /**
     * Pre-built Explorer client assets from {@link withExplorerAssets}, reused
     * across batch sample builds so `template.html` is read once per batch.
     */
    prebuiltAssets?: ExplorerAssets;

    /** Optional explicit leave-out list (`--leave-out`) applied alongside today's ignore rules when reading documents and verifying history. */
    leaveOut?: PublishedCopyRequest["leaveOut"];
    /** Omission counts for an explicitly supplied single scan. Joined graphs hold their own per-folder counts. */
    leftOut?: PublishedCopyRequest["leftOut"];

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

    /** What the bundle carries from the workspace, and what was not read for it. */
    account: PublishedCopyAccount;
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
    // The caller chose the directory. No existing link in it gets to choose a different file to overwrite.
    for (const name of ["index.html", "explorer-data.json", BUNDLED_HISTORY_FILE, BUNDLED_SCENE_FILE, "static"]) {
        await assertNoSymlinkWithin(outputDir, name, "the site output", "so the site will not be written through it");
    }
    await fs.mkdir(outputDir, { recursive: true });

    // Everything read from the workspace is read here, once. A build that is refused leaves no earlier build's history
    // standing in the output folder beside whatever else is there.
    let copy: PublishedCopy;
    try {
        copy = await gatherPublishedCopy({
            workspaceRoot, config, graph: providedGraph, scanHash: options.scanHash, nestedRepositories: options.nestedRepositories,
            boardPath, boardRoot: options.boardRoot, history, documents: true, leaveOut: options.leaveOut, leftOut: options.leftOut
        });
    } catch (error) {
        await pruneLegacyBundledHistory(outputDir);
        await fs.rm(path.join(outputDir, BUNDLED_HISTORY_FILE), { force: true });
        await fs.rm(path.join(outputDir, BUNDLED_SCENE_FILE), { force: true });
        throw error;
    }
    const { graph, board, bundledMarkdown, bundledMarkdownTree, relatedDocLinks, account } = copy;
    const files = Object.values(graph.files);
    const edgeCount = files.reduce((count, file) => count + file.outbound.length, 0);
    logger.log(`Graph: ${files.length} files, ${edgeCount} edges`);
    for (const line of accountLines(account, workspaceRoot !== undefined)) {
        if (line.startsWith("Not read: ")) logger.error(line);
        else logger.log(line);
    }

    const bundledMarkdownCount = Object.keys(bundledMarkdown).length;
    const isSingleRootScan = workspaceRoot !== undefined
        && account.scans.length <= 1
        && (account.scans[0]?.folder ?? "") === "";
    const folderName = isSingleRootScan ? sanitizeFolderLabel(path.basename(path.resolve(workspaceRoot))) : "";
    const scanHash = copy.scanHash ?? options.scanHash;
    const nestedRepositories = copy.nestedRepositories && copy.nestedRepositories.length > 0
        ? copy.nestedRepositories
        : (options.nestedRepositories && options.nestedRepositories.length > 0 ? options.nestedRepositories : undefined);
    const staticData: StaticExplorerData = {
        graph,
        ...(scanHash ? { scanHash } : {}),
        ...(folderName ? { folderName } : {}),
        ...(nestedRepositories ? { nestedRepositories } : {}),
        bundledMarkdown: bundledMarkdownCount > 0 ? bundledMarkdown : undefined,
        bundledMarkdownTree: bundledMarkdownCount > 0 ? bundledMarkdownTree : undefined,
        relatedDocLinks: relatedDocLinks.length > 0 ? relatedDocLinks : undefined
    };
    if (board) {
        staticData.board = board;
    }
    if (config.sampleRoots.length > 0) {
        staticData.sampleRoots = [...config.sampleRoots];
    }
    if (blankScannerHref) {
        staticData.blankScannerHref = blankScannerHref;
    }

    await pruneLegacyBundledHistory(outputDir);
    const historyTarget = path.join(outputDir, BUNDLED_HISTORY_FILE);
    let carried: HistoryHead | undefined;
    if (copy.history) {
        const size = await copy.history.writeTo(historyTarget);
        carried = copy.history.head as unknown as HistoryHead;
        logger.log(`Wrote ${historyTarget} (${carried.commits} commits, ${formatBytes(size)})`);
        staticData.history = { file: BUNDLED_HISTORY_FILE, head: carried };
    } else {
        await fs.rm(historyTarget, { force: true });
    }

    const sceneTarget = path.join(outputDir, BUNDLED_SCENE_FILE);
    if (options.prepareScene) {
        const scene = JSON.stringify(await options.prepareScene(copy));
        await writeFileAtomically(sceneTarget, scene);
        logger.log(`Wrote ${sceneTarget} (${formatBytes(scene.length)})`);
        staticData.scene = { file: BUNDLED_SCENE_FILE };
    } else {
        await fs.rm(sceneTarget, { force: true });
    }

    const dataFile = path.join(outputDir, "explorer-data.json");
    const jsonContent = prettyPrint
        ? JSON.stringify(staticData, null, 2)
        : JSON.stringify(staticData);
    await writeFileAtomically(dataFile, jsonContent);
    logger.log(`Wrote ${dataFile} (${formatBytes(jsonContent.length)})`);

    logger.log("Building HTML viewer...");
    const viewerFile = path.join(outputDir, "index.html");
    const assetsDir = path.join(outputDir, "static");
    const writeViewerAssets = async (assets: ExplorerAssets): Promise<void> => {
        await writeFileAtomically(viewerFile, assets.htmlTemplate);
        logger.log(`Wrote ${viewerFile}`);

        await fs.rm(assetsDir, { recursive: true, force: true });
        await copyDirectory(assets.outDir, assetsDir);
        logger.log(`Copied static assets to ${assetsDir}`);
    };
    if (prebuiltAssets) {
        await writeViewerAssets(prebuiltAssets);
    } else {
        await withExplorerAssets(writeViewerAssets);
    }

    // What this build wrote, and nothing else the output folder holds: other builds, as the samples under
    // dist/explorer/samples, made the count of the whole folder 708.7 MB beside a bundle of 16 (2026-11-12).
    const written = [viewerFile, dataFile, assetsDir, ...(carried ? [historyTarget] : []), ...(staticData.scene ? [sceneTarget] : [])];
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
        },
        account
    };
}

/** Removes retired legacy `explorer-history.json` and `explorer-history-words/` artifacts. */
async function pruneLegacyBundledHistory(outputDir: string): Promise<void> {
    await fs.rm(path.join(outputDir, LEGACY_WORDS_DIRECTORY), { recursive: true, force: true });
    await fs.rm(path.join(outputDir, LEGACY_HISTORY_FILE), { force: true });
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
