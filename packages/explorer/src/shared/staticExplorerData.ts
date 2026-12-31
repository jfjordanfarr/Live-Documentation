/**
 * What the Explorer bundle holds: `explorer-data.json` as the static builder
 * writes it and the client reads it.
 */

import type { Placement } from "@live-documentation/engine/live-docs/board";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import type { HistoryHead } from "@live-documentation/engine/live-docs/history/format";
import { comparePaths, type NestedRepository } from "@live-documentation/stored-form";

/**
 * One scan a bundle is made of, as that scan's own head says of it. A bundle of several folders keeps each scan's facts
 * apart: nothing here is a sum, and nothing is taken from one scan to stand for another.
 */
export interface StaticExplorerScanEntry {
    /** The scan's folder as the graph's paths begin with it; the empty string for a lone scan, whose paths start at its own root. */
    folder: string;
    /** How many files the scan names. */
    files: number;
    /** The tool that made the scan, as its own head says. */
    scanner?: string;
    /** What the scan says it left out: a reason and a count each, never a path. */
    leftOut?: ReadonlyArray<{ reason: string; count: number; detail: string }>;
    /** Non-ignored nested repositories recorded in the scan's head; omitted when empty. */
    nestedRepositories?: readonly NestedRepository[];
}

/** The bundle. */
export interface StaticExplorerData {
    /** The derived graph index, as the generator writes it to `<root>/index.json`. */
    graph: LiveDocGraph;

    /**
     * The scanned folder's own name, for a bundle of one scan, made safe to show: one path segment, with no separator
     * and no control or direction character. Absent for a bundle of several folders, whose paths begin with each
     * folder's name, and where no name is known.
     */
    folderName?: string;

    /** The scans the bundle is made of, as the join gives them, in the order of their folders' names; absent for a bundle built from Markdown docs. */
    scans?: readonly StaticExplorerScanEntry[];

    /**
     * The tag of the scans the bundle was made from: 8 lower-case hexadecimal characters, by the engine's one rule
     * (`scanTagOf` in `estateGraph.ts`). A link carries it, and a page opened by a link made on other scans can say so.
     * Nothing is decided by it. It is the only thing a bundle holds that comes of a hash of contents, and never more
     * than these 8 characters: a scan's full name stays inside its `.fpk`. Absent where no scan was read (a graph
     * handed in ready-made) or the builder did not say.
     */
    scanHash?: string;

    /**
     * What the scan says of what it left out, from its stored form's head (`ScanHead.leftOut`): a reason and a count each,
     * never a path. Present for a scan made or saved by the scanning page; absent for a bundle built from Markdown docs.
     * For a bundle of several scans it is every scan's counts together, one entry for each reason and detail; each
     * scan's own stand in {@link scans}.
     */
    leftOut?: ReadonlyArray<{ reason: string; count: number; detail: string }>;

    /** Non-ignored nested repositories across the bundle's scans (prefixed by scan folder for multi-scan estates); omitted when empty. */
    nestedRepositories?: readonly NestedRepository[];

    /**
     * Markdown files that Live Docs link to, keyed by workspace-relative path,
     * so they can be read offline: READMEs, design notes, specifications.
     */
    bundledMarkdown?: Record<string, string>;

    /** Directory tree of the bundled markdown, for the Knowledge Sources view. */
    bundledMarkdownTree?: BundledMarkdownTreeNode;

    /** Which Live Doc links to which bundled file, for the Force Graph's related-documentation edges. */
    relatedDocLinks?: RelatedDocLink[];

    /** The board the World Map draws, as its text and its workspace-relative path, so that the client parses and joins it itself. */
    board?: BundledBoard;

    /**
     * The configuration's sample roots: workspace-relative directories whose
     * programs are inputs to the tool, not the scanned system's own code. The
     * Knowledge Sources panel groups their entry points apart, and the landing
     * leaves them out when it chooses where to open.
     */
    sampleRoots?: string[];

    /**
     * The history file that rides beside this one when the export carries
     * one, for the client to fetch when the history is asked for, so that a
     * page without it is no slower: the file's name, and what its sequence says
     * of itself (its lens, its source, its window and where its knowledge
     * begins and ends).
     */
    history?: BundledHistory;

    /**
     * The one scene, prepared ahead with its past and its sound, in a file beside this one that is fetched when somebody
     * asks for the scene. Without it the page finds the places of today's files by itself.
     */
    scene?: { file: string };

    /**
     * Same-origin relative path to the blank self-contained scanning page emitted beside `index.html` for hosted static
     * Explorer builds (for example `"./live-documentation-scanner.html"`). Omitted when no blank scanner accompanies the
     * bundle and inside the scanning page itself.
     */
    blankScannerHref?: string;
}

/** The history a bundle carries: the binary pack beside `explorer-data.json` (or embedded in HTML) and its head. */
export interface BundledHistory {
    file: string;
    head: HistoryHead;
    /** Present when embedded inline inside a single-file HTML share rather than fetched over HTTP. */
    embedded?: true;
}

/** A board's text, verbatim, and where it sits in the workspace. */
export interface BundledBoard {
    path: string;
    text: string;
}

/** A path in the workspace, without an absolute location or parent traversal. */
export function portablePath(value: unknown): value is string {
    return typeof value === "string" && !/^[a-z]:|\\/iu.test(value)
        && value.split("/").every(part => part !== "" && part !== "." && part !== "..");
}

/**
 * Merges non-ignored nested repositories from one or more scan entries, prefixing each path by `scan.folder` when
 * non-empty and sorting in strict `comparePaths` order. Shared by static-site builds and single-file scan hydration.
 */
export function mergeNestedRepositories(
    scans: ReadonlyArray<{ folder: string; nestedRepositories?: readonly NestedRepository[] }>
): NestedRepository[] {
    const merged: NestedRepository[] = [];
    for (const scan of scans) {
        for (const entry of scan.nestedRepositories ?? []) {
            merged.push(scan.folder !== "" ? { ...entry, path: `${scan.folder}/${entry.path}` } : { ...entry });
        }
    }
    if (merged.length > 1) merged.sort((a, b) => comparePaths(a.path, b.path));
    return merged;
}

/** Escape JSON inside a non-executable HTML script, including a board quoting a closing script tag. */
export function escapeJsonForScript(value: unknown): string {
    return JSON.stringify(value)
        .replace(/</gu, "\\u003c")
        .replace(/\u2028/gu, "\\u2028")
        .replace(/\u2029/gu, "\\u2029");
}

/** The builder and browser write the same portable metadata beside the stored scan in a single-file page. */
export interface EmbeddedScanMeta extends Pick<StaticExplorerData, "board" | "sampleRoots"> {
    /** Display name of the scanned folder or joined folders. */
    folderName?: string;
    /**
     * The folders' names, in order, for a copy of several folders. Each folder's scan is its own data block in the
     * page, the first folder's in the first block, and the names are the first segments of the joined graph's paths.
     */
    folders?: string[];
    /** Where on the board somebody put the folders, by the names of their buildings, in the board's units; the page finds a place for any other. */
    layout?: Placement[];
    /** A lightweight share without the scan worker or grammars. */
    readOnly?: boolean;
    /** Where the empty scanner lies beside a published file, for whoever wants a map of their own. */
    blankScannerHref?: string;
    /** ISO timestamp when the scan was performed. */
    scannedAt?: string;
    /** Whether the leave-out list matched names without regard to case. */
    ignoreCase?: boolean;
    /** Scanner identity from the stored-form head. */
    scanner?: string;
    /** Scanned in this session or opened from a saved file. */
    source?: "scanned" | "saved";
}

/**
 * A node in the bundled markdown directory tree.
 */
export interface BundledMarkdownTreeNode {
    /** Display name (folder or file name). */
    name: string;

    /** Workspace-relative path. */
    path: string;

    /** Whether this is a folder or file. */
    type: "folder" | "file";

    /** Category for grouping (currently just 'markdown' for all files). */
    category?: "markdown";

    /** Children for folder nodes. */
    children?: BundledMarkdownTreeNode[];
}

/**
 * Which way a file and a document are related: the file's doc cites the
 * document in its authored words, or the document cites the file in its own
 * links, which the doc's `Cited By` section records (2026-10-22). The two are
 * kept apart everywhere a person sees them, since the direction is a fact.
 */
export type RelatedDocDirection = "cites" | "cited-by";

/**
 * A link between a file and a bundled markdown document, one way or the other.
 * Used to render Related Documentation edges in the Force Graph view.
 *
 * @remarks
 * The `related:` prefix on target IDs distinguishes bundled docs from Live Doc nodes.
 */
export interface RelatedDocLink {
    /** Source node ID (Live Doc code path). */
    sourceId: string;

    /** Target bundled doc path (becomes node ID with `related:` prefix in Force Graph). */
    targetPath: string;

    /** Whether the file cites the document or the document cites the file. */
    direction: RelatedDocDirection;
}
