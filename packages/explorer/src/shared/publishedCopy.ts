/**
 * Gathers everything a published copy takes from a workspace: its scan or scans, its board, the whole text of its
 * documents and its history. A static site and a single-file copy are both made from what this returns, and no other
 * module of the site builder or the visualize command opens a file of the workspace (`publishedCopy.guard.test.ts`).
 *
 * @remarks
 * It is one place because the rules are the same for every kind of copy, and were kept in two until 2026-12-16: the
 * site builder gathered documents, history and board; the single-file branch of the visualize command gathered board
 * and history itself, and a check added to one was absent from the other. The rules:
 *
 * 1. **Inside the workspace.** Every path is followed to where it really is, and that must be inside the workspace:
 *    the board file, each folder a board names and its scan (`graphFiles.ts`), each document, the history. Measured
 *    that day on invented folders: a board's `From` that was a link to another project published that project's scan;
 *    a workspace whose output folder was such a link published the other project's scan as its own; a board file that
 *    was such a link had its first line quoted in the error. A scan the person names outright (`--from-stored-form`)
 *    is their own word, and is taken as given.
 * 2. **Today's ignore rules.** A document's text is read from the disk now, so it is read only where the ignore rules
 *    of today keep it, whatever the scan says: a document that an ignore file left out after the scan was made used to
 *    be published whole. The rules asked are those of the scan the document belongs to, as scanning that folder again
 *    would ask them. A scan records counts only. Without the list, keep to the files of any scan that records such an omission.
 * 3. **No more than the scan.** A document a kept file links to is carried only when it is a file of the scan, or
 *    when the configuration's `exclude` is what kept it out and no ignore rule covers it (`bundleExclude` trims those).
 * 4. **A history that names what the scan leaves out is refused**, with a count and never a name.
 * 5. **An account** ({@link PublishedCopyAccount}) says what the copy carries and what was not read, as data and as
 *    lines ({@link accountLines}).
 *
 * @module
 */

import * as fs from "fs/promises";
import * as path from "path";

import { isDocumentArchetype, type LiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { matchesPathPattern } from "@live-documentation/engine/live-docs/archetype";
import { parseBoard } from "@live-documentation/engine/live-docs/board";
import { LiveDocSyntaxError } from "@live-documentation/engine/live-docs/document";
import type { EstateGraph } from "@live-documentation/engine/live-docs/estateGraph";
import { fileAt, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { readBoardWithin, readEstateGraph, readLiveDocScan, realPathWithin } from "@live-documentation/engine/live-docs/graphFiles";
import { HISTORY_DIRECTORY, HISTORY_FILE } from "@live-documentation/engine/live-docs/history/format";
import { withNodeHistoryPack } from "@live-documentation/engine/live-docs/history/nodeSource";
import { firstStepForWindow, type HistorySelection } from "@live-documentation/engine/live-docs/history/window";
import { excluded, relatedDocsOf } from "@live-documentation/engine/live-docs/relatedDocs";
import { scanCommand } from "@live-documentation/engine/tooling/cliBundle";
import { gitIgnoresCase, leftOutByIgnoreRules } from "@live-documentation/engine/tooling/gitIgnored";
import { leaveOut } from "@live-documentation/engine/tooling/leaveOut";
import { writeFileAtomically } from "@live-documentation/engine/tooling/nodeHost";
import { throwIfMachineFailure } from "@live-documentation/engine/tooling/sourceText";
import type { LeftOut, NestedRepository } from "@live-documentation/stored-form";
import { memoryByteRangeSource, openHistoryPack, packEdgeEnds, windowHistoryPack, type HistoryPackHead, type HistoryPackReader } from "@live-documentation/stored-form/history";

import { bundleRelatedDocs, type DocumentNotRead } from "./bundledMarkdownScanner";
import { mergeNestedRepositories, portablePath, type BundledBoard, type BundledMarkdownTreeNode, type RelatedDocLink } from "./staticExplorerData";

/** How much of the history a copy carries: none of it, or the part a selection names. */
export type ExportedHistory = { rule: "none" } | HistorySelection;

/** What a published copy is to be made from. */
export interface PublishedCopyRequest {
    /** The workspace the copy is made from. Absent when a scan named outright is all there is: nothing is then read from a disk. */
    workspaceRoot?: string;
    config: LiveDocumentationConfig;
    /** A scan the person named outright, already read. It is used as it is; without one the workspace's own scan is read, or those its board names. */
    graph?: LiveDocGraph;
    /** The tag of the scan named outright (`scanTagOf` of its name), when whoever read it has one. Without it the copy carries no tag. */
    scanHash?: string;
    /** Non-ignored nested repositories recorded in the scan named outright, when supplied by the caller. */
    nestedRepositories?: readonly NestedRepository[];
    /** A board file to carry, relative to `boardRoot` or the workspace, or absolute. */
    boardPath?: string;
    /** Where a board's path starts when it is not the workspace (a scan named outright, with no workspace read). */
    boardRoot?: string;
    /** How much of `<root>/history/history.fpk` to carry. Absent: all of it when one stands there, and none otherwise. */
    history?: ExportedHistory;
    /** Whether to gather documents’ whole text from the supplied workspace. */
    documents: boolean;
    /** Optional explicit leave-out list (`--leave-out`) applied alongside today's ignore rules when reading documents and verifying history. */
    leaveOut?: { list: string; ignoreCase?: boolean };
    /** Omission counts when a single scan is supplied by the caller. */
    leftOut?: readonly LeftOut[];
}

/** The history a copy carries, already held to the scan. */
export interface CarriedHistory {
    head: HistoryPackHead;
    /** The carried bytes. */
    read(): Promise<Uint8Array>;
    /** Writes the carried bytes to a file, and returns how many. */
    writeTo(target: string): Promise<number>;
}

/** What a published copy carries, and what was not read for it. */
export interface PublishedCopyAccount {
    /** Each scan the copy carries, by its folder from the workspace (the empty string is the workspace itself), with how many files it names. */
    scans: Array<{ folder: string; files: number }>;
    /** Whether the scan was named outright rather than read from the workspace. */
    scanNamedOutright: boolean;
    /** What was found and not read, each in words: a scan inside another, a folder, a scan or a history reached through a link out of the workspace. */
    notRead: string[];
    /** The board carried, by its path in the workspace. */
    board?: string;
    documents: {
        /** Documents whose whole text the copy carries. */
        carried: number;
        /** Linked documents left out because the scan does not hold them. */
        outsideTheScan: number;
        /** Documents the scan holds that an ignore rule leaves out today: not read. */
        ignoredSinceTheScan: number;
        /** Documents reached through a link that leads out of the workspace: not read. */
        outsideTheWorkspace: number;
        /** Documents that could not be read. */
        unreadable: number;
    };
    /** The history carried: how many commits, and whether it names their authors. */
    history?: { commits: number; authors: boolean };
}

/** Everything a published copy takes from the workspace. */
export interface PublishedCopy {
    graph: LiveDocGraph;
    /** The tag of the scans the copy is made from, by the engine's one rule; absent where a scan came with no name. */
    scanHash?: string;
    /** Non-ignored nested repositories across the copy's scans (prefixed by scan folder for multi-scan estates); omitted when empty. */
    nestedRepositories?: readonly NestedRepository[];
    board?: BundledBoard;
    bundledMarkdown: Record<string, string>;
    bundledMarkdownTree?: BundledMarkdownTreeNode;
    relatedDocLinks: RelatedDocLink[];
    history?: CarriedHistory;
    account: PublishedCopyAccount;
}

/**
 * Gathers a published copy's scan, board, documents and history, each by the module's rules.
 *
 * @throws For a board or a workspace scan reached through a link out of the workspace, a board that does not parse, a
 * history asked for that is not there or is reached through such a link, and a history that names what the scan leaves out.
 */
export async function gatherPublishedCopy(request: PublishedCopyRequest): Promise<PublishedCopy> {
    const { config } = request;
    const workspaceRoot = request.workspaceRoot === undefined ? undefined : path.resolve(request.workspaceRoot);
    const account: PublishedCopyAccount = {
        scans: [],
        scanNamedOutright: request.graph !== undefined,
        notRead: [],
        documents: { carried: 0, outsideTheScan: 0, ignoredSinceTheScan: 0, outsideTheWorkspace: 0, unreadable: 0 }
    };

    let board: BundledBoard | undefined;
    let parsedBoard: ReturnType<typeof parseBoard> | undefined;
    if (request.boardPath) {
        const root = request.boardRoot ?? workspaceRoot;
        if (!root && !path.isAbsolute(request.boardPath)) {
            throw new Error(`Cannot resolve relative board path "${request.boardPath}" without a workspaceRoot.`);
        }
        board = await readBoard(request.boardPath, root ?? path.dirname(request.boardPath));
        try {
            parsedBoard = parseBoard(board.text);
        } catch (error) {
            throw error instanceof LiveDocSyntaxError ? new Error(`${board.path}: ${error.message}`) : error;
        }
        account.board = board.path;
    }

    let leftOut = request.leftOut;
    let graph: LiveDocGraph;
    let scanHash: string | undefined;
    let nestedRepositories: readonly NestedRepository[] | undefined;
    if (request.graph) {
        graph = request.graph;
        scanHash = request.scanHash;
        const estateScans = (request.graph as Partial<EstateGraph>).scans;
        account.scans = estateScans && estateScans.length > 0
            ? estateScans.map(({ folder, files }) => ({ folder, files }))
            : [{ folder: "", files: Object.keys(graph.files).length }];
        nestedRepositories = request.nestedRepositories && request.nestedRepositories.length > 0
            ? request.nestedRepositories
            : (estateScans ? mergeNestedRepositories(estateScans) : undefined);
    } else if (workspaceRoot === undefined) {
        throw new Error("A published copy needs a workspace or a scan.");
    } else if (board && parsedBoard) {
        const reading = await readEstateGraph({ workspaceRoot, config, board: parsedBoard, boardPath: board.path });
        // The tag is the copy's, said once beside the graph and not inside it.
        ({ scanHash, ...graph } = reading.graph);
        // The join's own account of the scans it was given, in the order of their folders.
        account.scans = reading.graph.scans.map(({ folder, files }) => ({ folder, files }));
        nestedRepositories = mergeNestedRepositories(reading.graph.scans);
        account.notRead.push(...reading.issues);
    } else {
        ({ graph, scanHash, leftOut, nestedRepositories } = await readLiveDocScan({ workspaceRoot, config }));
        account.scans = [{ folder: "", files: Object.keys(graph.files).length }];
    }

    const excludes = exclusionForCopy(request.leaveOut, graph, leftOut, account);

    let documents: Pick<PublishedCopy, "bundledMarkdown" | "bundledMarkdownTree" | "relatedDocLinks"> = { bundledMarkdown: {}, relatedDocLinks: [] };
    if (workspaceRoot !== undefined && request.documents) {
        documents = await gatherDocuments(workspaceRoot, graph, config, account, excludes);
    }

    let history: CarriedHistory | undefined;
    if (workspaceRoot !== undefined) {
        history = await gatherHistory(workspaceRoot, config, request.history, graph, account, excludes);
    } else if (request.history !== undefined && request.history.rule !== "none") {
        throw new Error("Cannot export history without a workspaceRoot.");
    }

    return {
        graph,
        ...(scanHash !== undefined ? { scanHash } : {}),
        ...(nestedRepositories && nestedRepositories.length > 0 ? { nestedRepositories } : {}),
        ...(board ? { board } : {}),
        ...documents,
        ...(history ? { history } : {}),
        account
    };
}

/** The account in lines, for a command to print: what the copy carries, and what was not read for it. */
export function accountLines(account: PublishedCopyAccount, documents = true): string[] {
    const lines: string[] = [];
    const several = (count: number, one: string, more: string): string => `${count} ${count === 1 ? one : more}`;
    if (!account.scanNamedOutright) {
        lines.push(`Scans: ${account.scans.map((scan) => `${scan.folder || "the workspace root"} (${several(scan.files, "file", "files")})`).join(", ") || "none"}`);
    }
    lines.push(...account.notRead.map((issue) => `Not read: ${issue}`));
    if (account.board !== undefined) lines.push(`Board: ${account.board}`);
    if (documents) {
        const counts = account.documents;
        if (counts.outsideTheScan > 0) {
            lines.push(`Left ${several(counts.outsideTheScan, "linked document", "linked documents")} out of the bundle: the scan does not hold ${counts.outsideTheScan === 1 ? "it" : "them"}.`);
        }
        lines.push(`Bundled ${counts.carried} documents`
            + (counts.unreadable > 0 ? `; ${several(counts.unreadable, "document", "documents")} could not be read` : "")
            + (counts.outsideTheWorkspace > 0 ? `; ${counts.outsideTheWorkspace} lead out of the workspace and were not read` : "")
            + (counts.ignoredSinceTheScan > 0 ? `; ${several(counts.ignoredSinceTheScan, "document", "documents")} of the scan ${counts.ignoredSinceTheScan === 1 ? "is" : "are"} left out by an ignore rule today and ${counts.ignoredSinceTheScan === 1 ? "was" : "were"} not read (scan again to take ${counts.ignoredSinceTheScan === 1 ? "it" : "them"} off the map)` : ""));
    }
    lines.push(account.history === undefined ? "History: none" : `History: ${several(account.history.commits, "commit", "commits")}${account.history.authors ? ", with their authors' names" : ""}`);
    return lines;
}

/**
 * A board for a copy: read from inside its root by the engine's one reader of board files ({@link readBoardWithin}),
 * and carried under an address a page can hold (each `From` path starts at the board's own directory).
 */
async function readBoard(boardPath: string, root: string): Promise<BundledBoard> {
    const board = await readBoardWithin(root, boardPath);
    if (!portablePath(board.path)) {
        throw new Error(`Board "${boardPath}" is outside the workspace or has no portable relative path. Use --workspace to name the folder containing the board and its files.`);
    }
    return board;
}

/** The scan a workspace path belongs to, by its folder: the deepest scan that holds the path, or the workspace itself. */
function scanFolderOf(file: string, scans: ReadonlyArray<{ folder: string }>): string {
    let owner = "";
    for (const { folder } of scans) {
        if (folder !== "" && (file === folder || file.startsWith(`${folder}/`)) && folder.length > owner.length) owner = folder;
    }
    return owner;
}

type Excludes = (file: string) => boolean;

/**
 * An exported list carries no case setting. Even matching without case can let a file back in via a negated
 * pattern. Without a choice, require both readings to keep it. A single list can cover a whole workspace or
 * be the list used to scan one of its systems, so check the path from both roots.
 */
function exclusionForCopy(
    supplied: PublishedCopyRequest["leaveOut"], graph: LiveDocGraph, leftOut: readonly LeftOut[] | undefined, account: PublishedCopyAccount
): Excludes {
    if (supplied) {
        const modes = supplied.ignoreCase === undefined ? [false, true] : [supplied.ignoreCase];
        const lists = modes.map(ignoreCase => leaveOut({ list: supplied.list, ignoreCase }));
        return file => {
            const folder = scanFolderOf(file, account.scans);
            return lists.some(list => !list.file(file).kept || (folder !== "" && !list.file(file.slice(folder.length + 1)).kept));
        };
    }
    const scans = (graph as Partial<EstateGraph>).scans ?? [{ folder: "", leftOut }];
    const restricted = new Set(scans.filter(scan => scan.leftOut?.some(entry =>
        entry.reason === "leave-out list" || entry.reason.startsWith("leave-out list,")
    )).map(scan => scan.folder));
    if (restricted.size === 0) return () => false;
    return file => {
        if (fileAt(graph.files, file) || !restricted.has(scanFolderOf(file, account.scans))) return false;
        const note = "additional files outside a scan that used a leave-out list. Repeat --leave-out to check them.";
        if (!account.notRead.includes(note)) account.notRead.push(note);
        return true;
    };
}

/**
 * The paths among `files` that today's ignore rules leave out, each judged as scanning its own scan's folder again
 * would judge it ({@link leftOutByIgnoreRules}).
 */
function ignoredToday(workspaceRoot: string, files: readonly string[], scans: ReadonlyArray<{ folder: string }>): Set<string> {
    const byScan = new Map<string, string[]>();
    for (const file of files) {
        const folder = scanFolderOf(file, scans);
        byScan.set(folder, [...(byScan.get(folder) ?? []), file]);
    }
    const ignored = new Set<string>();
    for (const [folder, held] of byScan) {
        const from = folder === "" ? 0 : folder.length + 1;
        for (const relative of leftOutByIgnoreRules(path.join(workspaceRoot, folder), held.map((file) => file.slice(from)))) {
            ignored.add(folder === "" ? relative : `${folder}/${relative}`);
        }
    }
    return ignored;
}

/**
 * The documents a copy carries whole: every document of the scan not trimmed by `bundleExclude`, and each linked
 * document rule 3 allows, read by rules 1 and 2. A link to a document that is not carried is dropped with it, so that
 * the copy names only what it holds.
 */
async function gatherDocuments(workspaceRoot: string, graph: LiveDocGraph, config: LiveDocumentationConfig, account: PublishedCopyAccount, excludes: Excludes): Promise<Pick<PublishedCopy, "bundledMarkdown" | "bundledMarkdownTree" | "relatedDocLinks">> {
    const files = Object.values(graph.files);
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
    // A link in a kept file's words is only a path someone wrote: whether that document may be read is the scan's say.
    // One the scan does not hold may be carried only when the configuration's `exclude` is what kept it out and nothing
    // else would have: `exclude` keeps a folder from being documented as code, and its linked documents have always
    // been bundled unless `bundleExclude` names them. A citing document is named by the scan itself.
    const outside = [...new Set(linked.filter(link => link.direction === "cites" && fileAt(graph.files, link.targetPath) === undefined).map(link => link.targetPath))];
    const ignoreCase = outside.length > 0 && config.exclude.length > 0 ? gitIgnoresCase(workspaceRoot) : false;
    const keptOutByConfiguration = outside.filter(target => config.exclude.some(pattern => matchesPathPattern(target, pattern, ignoreCase)));
    const candidates = [...new Set([...documentPaths, ...linked.filter(link => link.direction === "cited-by" || fileAt(graph.files, link.targetPath) !== undefined).map(link => link.targetPath), ...keptOutByConfiguration])];
    const ignored = candidates.length > 0 ? ignoredToday(workspaceRoot, candidates, account.scans) : new Set<string>();
    const allowed = new Set(keptOutByConfiguration.filter(target => !ignored.has(target) && !excludes(target)));
    const carried = (link: { targetPath: string; direction: "cites" | "cited-by" }): boolean =>
        link.direction === "cited-by" || fileAt(graph.files, link.targetPath) !== undefined || allowed.has(link.targetPath);
    account.documents.outsideTheScan = new Set(linked.filter(link => !carried(link)).map(link => link.targetPath)).size;

    let realWorkspaceRoot: string | undefined;
    const read = async (documentPath: string): Promise<{ text: string } | { not: DocumentNotRead }> => {
        if (ignored.has(documentPath) || excludes(documentPath)) return { not: "ignored" };
        try {
            const real = await realPathWithin(workspaceRoot, path.join(workspaceRoot, documentPath));
            if (real === undefined) return { not: "outside" };
            realWorkspaceRoot ??= await fs.realpath(workspaceRoot);
            const realRel = path.relative(realWorkspaceRoot, real).split(path.sep).join("/");
            if (realRel !== "" && realRel !== documentPath && !realRel.startsWith("..") && !path.isAbsolute(realRel)) {
                if (ignored.has(realRel) || excludes(realRel)) return { not: "ignored" };
                if (scanFolderOf(realRel, account.scans) !== scanFolderOf(documentPath, account.scans) && ignoredToday(workspaceRoot, [realRel], account.scans).has(realRel)) {
                    return { not: "ignored" };
                }
            }
            return { text: await fs.readFile(real, "utf-8") };
        } catch (error) {
            throwIfMachineFailure(error);
            return { not: "unreadable" };
        }
    };
    const bundled = await bundleRelatedDocs({ links: linked.filter(carried), documentPaths, read });
    account.documents.carried = Object.keys(bundled.bundledMarkdown).length;
    account.documents.ignoredSinceTheScan = bundled.notRead.ignored;
    account.documents.outsideTheWorkspace = bundled.notRead.outside;
    account.documents.unreadable = bundled.notRead.unreadable;
    return { bundledMarkdown: bundled.bundledMarkdown, bundledMarkdownTree: bundled.bundledMarkdownTree, relatedDocLinks: bundled.relatedDocLinks };
}

/**
 * Returns the subset of `candidates` that appeared solely as `docLink` targets in `reader` and never as a scanned file
 * node in `shape.files` at any step `1..stepCount`. Reads `SHAPE_CHUNK` keyframes and deltas directly without cloning
 * full step maps, and stops as soon as no candidate remains eligible.
 */
async function historicalDocLinkTargetsOnly(
    reader: Pick<HistoryPackReader, "index" | "shapeChunk">,
    candidates: ReadonlySet<string>
): Promise<Set<string>> {
    const seenAsFile = new Set<string>();
    const seenAsDocLink = new Set<string>();
    const remaining = new Set<string>(candidates);
    const markFile = (file: string): void => {
        if (remaining.delete(file)) {
            seenAsFile.add(file);
        }
    };
    for (let idx = 0; idx < reader.index.shapeChunks.length && remaining.size > 0; idx += 1) {
        const chunk = await reader.shapeChunk(idx);
        for (const candidate of [...remaining]) {
            if (chunk.keyframe.files.has(candidate)) markFile(candidate);
        }
        if (remaining.size === 0) break;
        for (const key of chunk.keyframe.docLinks) {
            const [, doc] = packEdgeEnds(key);
            if (remaining.has(doc)) seenAsDocLink.add(doc);
        }
        for (const delta of chunk.deltas) {
            for (const [born] of delta.born) markFile(born);
            for (const [from, to] of delta.renamed) {
                markFile(from);
                markFile(to);
            }
            for (const dead of delta.dead) markFile(dead);
            if (remaining.size === 0) break;
            for (const [, doc] of delta.docLinksAdded) {
                if (remaining.has(doc)) seenAsDocLink.add(doc);
            }
            for (const [, doc] of delta.docLinksRemoved) {
                if (remaining.has(doc)) seenAsDocLink.add(doc);
            }
        }
    }
    const allowed = new Set<string>();
    for (const doc of seenAsDocLink) {
        if (!seenAsFile.has(doc)) allowed.add(doc);
    }
    return allowed;
}

/**
 * How many files anywhere in the history pack's path table stand on disk and are left out of the scan. A standing path
 * absent from `graph.files` is allowed only when it is not covered by today's ignore rules (`ignoredToday`, which also
 * resolves symbolic links to their real targets inside the workspace) AND either:
 *
 * - it is already carried as a linked document of the current scan (`relatedDocsOf` / `citedBy`, minus `bundleExclude`), or
 * - mirroring {@link gatherDocuments}, it is matched by `config.exclude`, not matched by `config.bundleExclude`, and
 *   appeared in the history solely as a `docLink` target (never as a scanned file node in `shape.files` at any step).
 *
 * A file no longer on disk is counted only if a leave-out list excludes it or a recorded list is missing.
 */
async function historyNamesWhatTheScanLeavesOut(
    reader: Pick<HistoryPackReader, "paths" | "index" | "shapeChunk">,
    graph: LiveDocGraph,
    config: LiveDocumentationConfig,
    workspaceRoot: string,
    scans: ReadonlyArray<{ folder: string }>,
    excludes: Excludes
): Promise<number> {
    const knownLinked = new Set<string>();
    for (const entry of Object.values(graph.files)) {
        if (!isDocumentArchetype(entry)) {
            for (const target of relatedDocsOf(entry, config.bundleExclude)) knownLinked.add(target);
        }
        for (const citing of entry.citedBy ?? []) {
            if (!excluded(citing, config.bundleExclude)) knownLinked.add(citing);
        }
    }
    const missing: string[] = [];
    let count = 0;
    for (const file of new Set(reader.paths)) {
        // The history carries even deleted names. An explicit list applies to the path table itself.
        if (excludes(file)) count++;
        else if (fileAt(graph.files, file) === undefined) missing.push(file);
    }
    if (missing.length === 0) return count;

    const standing: string[] = [];
    for (const file of missing) {
        // A failure of the machine's must not read as "the file is gone": only a path that leads nowhere does.
        const exists = await fs.stat(path.join(workspaceRoot, file)).then(stat => stat.isFile(), (error: unknown) => {
            throwIfMachineFailure(error);
            return false;
        });
        if (exists) standing.push(file);
    }
    if (standing.length === 0) return count;

    const linkedStanding: string[] = [];
    const excludedDocCandidates: string[] = [];
    let ignoreCase: boolean | undefined;
    for (const file of standing) {
        if (knownLinked.has(file)) {
            linkedStanding.push(file);
            continue;
        }
        if (config.exclude.length > 0 && !excluded(file, config.bundleExclude)) {
            ignoreCase ??= gitIgnoresCase(workspaceRoot);
            if (config.exclude.some(pattern => matchesPathPattern(file, pattern, ignoreCase))) {
                excludedDocCandidates.push(file);
                continue;
            }
        }
        count += 1;
    }

    const toCheckIgnore = [...linkedStanding, ...excludedDocCandidates];
    const ignored = toCheckIgnore.length > 0 ? ignoredToday(workspaceRoot, toCheckIgnore, scans) : new Set<string>();
    let realWorkspaceRoot: string | undefined;
    const isExcludedNow = async (file: string): Promise<boolean> => {
        if (ignored.has(file)) return true;
        const real = await realPathWithin(workspaceRoot, path.join(workspaceRoot, file)).catch((error: unknown) => {
            throwIfMachineFailure(error);
            return undefined;
        });
        if (real === undefined) return true;
        realWorkspaceRoot ??= await fs.realpath(workspaceRoot);
        const realRel = path.relative(realWorkspaceRoot, real).split(path.sep).join("/");
        return realRel !== "" && !realRel.startsWith("..") && !path.isAbsolute(realRel) && excludes(realRel);
    };
    for (const file of linkedStanding) {
        if (await isExcludedNow(file)) count += 1;
    }
    const unignoredDocCandidates = new Set<string>();
    for (const file of excludedDocCandidates) {
        if (await isExcludedNow(file)) count += 1;
        else unignoredDocCandidates.add(file);
    }
    if (unignoredDocCandidates.size > 0) {
        const allowedHistorical = await historicalDocLinkTargetsOnly(reader, unignoredDocCandidates);
        count += unignoredDocCandidates.size - allowedHistorical.size;
    }
    return count;
}

/**
 * The part of `<root>/history/history.fpk` a copy carries: all of it, or a window re-based by `windowHistoryPack`, and
 * none where none is asked for or none stands. Refuses a history that names files the scan leaves out
 * ({@link historyNamesWhatTheScanLeavesOut}), saying how many and never which.
 */
async function gatherHistory(workspaceRoot: string, config: LiveDocumentationConfig, asked: ExportedHistory | undefined, graph: LiveDocGraph, account: PublishedCopyAccount, excludes: Excludes): Promise<CarriedHistory | undefined> {
    if (asked?.rule === "none") return undefined;
    const source = path.join(workspaceRoot, config.root, HISTORY_DIRECTORY, HISTORY_FILE);
    const where = path.relative(workspaceRoot, source).split(path.sep).join("/");
    let stands: "stands" | "absent" | "outside";
    try {
        stands = (await realPathWithin(workspaceRoot, source)) === undefined ? "outside" : "stands";
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
        stands = "absent";
    }
    if (stands === "outside") {
        const said = `the history at ${where} is reached through a link that leads out of the workspace`;
        if (asked !== undefined) throw new Error(`${said}, so it is another folder's history and is not exported. Run \`${scanCommand("history")}\` here, or export with \`--history none\`.`);
        account.notRead.push(`${said} and is not carried`);
        return undefined;
    }
    if (stands === "absent") {
        if (asked !== undefined) throw new Error(`the export asks for history, and there is none at ${where}; run \`${scanCommand("history")}\` first`);
        return undefined;
    }
    const selection: HistorySelection = asked ?? { rule: "all" };

    return withNodeHistoryPack(source, async (reader) => {
        const leftOut = await historyNamesWhatTheScanLeavesOut(reader, graph, config, workspaceRoot, account.scans, excludes);
        if (leftOut > 0) {
            throw new Error(`the history at ${where} names ${leftOut} ${leftOut === 1 ? "file" : "files"} that this scan leaves out, so it is not exported beside the scan. Run \`${scanCommand("history")}\` again after the scan, or export with \`--history none\`.`);
        }
        const authors = (commits: ReadonlyArray<{ author?: string }>): boolean => commits.some(commit => commit.author !== undefined);
        if (selection.rule === "all") {
            account.history = { commits: reader.head.commits, authors: authors(reader.commits) };
            return {
                head: reader.head,
                read: async () => new Uint8Array(await fs.readFile(source)),
                writeTo: async (target) => {
                    await writeFileAtomically(target, temporary => fs.copyFile(source, temporary, fs.constants.COPYFILE_EXCL));
                    return (await fs.stat(target)).size;
                }
            };
        }
        const startStep = firstStepForWindow(reader.commits, selection);
        const windowed = await windowHistoryPack(reader, startStep, selection);
        if (!windowed.ok) {
            throw new Error(`Cannot window ${where}: ${windowed.reason}`);
        }
        const reopened = await openHistoryPack(memoryByteRangeSource(windowed.value));
        if (!reopened.ok) {
            throw new Error(`The window of ${where} failed verification: ${reopened.reason}`);
        }
        account.history = { commits: reopened.value.head.commits, authors: authors(reopened.value.commits) };
        return {
            head: reopened.value.head,
            read: () => Promise.resolve(windowed.value),
            writeTo: async (target) => {
                await writeFileAtomically(target, windowed.value);
                return windowed.value.byteLength;
            }
        };
    });
}
