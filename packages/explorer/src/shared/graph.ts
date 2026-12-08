/**
 * The Explorer's view of the graph.
 *
 * @remarks
 * The Explorer client reads the derived graph index like every other consumer
 * and projects it into the node-and-link payload its views were written
 * against. The projection is one pure function, so the client runs it on the
 * bundle the static builder wrote. It keeps the shape the views expect, quirks
 * included, until the views read the graph directly.
 */
import { isDocumentArchetype } from "@live-documentation/engine/config/liveDocumentationConfig";
import { unreadLinesWords } from "@live-documentation/engine/live-docs/document";
import { fileAt, type GraphEdge, type GraphFile, type LiveDocGraph } from "@live-documentation/engine/live-docs/graph";
import { OPENING_KINDS, SQL_OBJECT_KINDS } from "@live-documentation/engine/live-docs/openings";

import type {
    ExplorerDependencyReference,
    ExplorerEntryPoint,
    ExplorerGraphPayload,
    ExplorerLinkPayload,
    ExplorerNodePayload,
    ExplorerPublicSymbol,
    ExplorerTypeReference
} from "./types";

const ROLE_OF_KIND = {
    returns: "return",
    parameter: "parameter",
    extends: "extends",
    implements: "implements",
    constraint: "constraint"
} as const;

const ROLE_OF_LINE = {
    Returns: "return",
    Extends: "extends",
    Implements: "implements",
    Constraints: "constraint"
} as const;

const EXPLORER_ENTRY_REASONS: ReadonlySet<string> = new Set(["declared", "module", "command", "program"]);

/**
 * Runtime execution entry reasons that expose a sunlit exterior World Map doorway in BOTH 2D and 3D.
 *
 * Explicitly excludes `"module"` (build-time library exports such as `package.json` `main`/`exports`,
 * `src/lib.rs`, `.psm1`) and `"tooling"` (manifests/configs), which are build-time dependency surfaces
 * rather than exterior runtime doorways.
 */
export const RUNTIME_ENTRY_REASONS: ReadonlySet<string> = new Set(["command", "program", "declared"]);

/** Minimal symbol shape checked for external World Map doorways. */
export interface DoorwayCandidateSymbol {
    kind?: string;
    openings?: readonly unknown[];
}

/** Minimal entry point shape checked for runtime external doorways. */
export interface DoorwayCandidateEntry {
    reason?: string;
    command?: string;
    symbol?: string;
}

/** Minimal node shape checked for external World Map doorways (shared across 2D and 3D). */
export interface DoorwayCandidateNode {
    publicSymbolsExtended?: readonly DoorwayCandidateSymbol[];
    entries?: readonly DoorwayCandidateEntry[];
}

/** Whether a symbol carries a SQL object kind or SQL opening (`SQL_OBJECT_KINDS`). */
function hasSqlOpening(symbol: DoorwayCandidateSymbol): boolean {
    if (symbol.kind !== undefined && SQL_OBJECT_KINDS.has(symbol.kind)) {
        return true;
    }
    if (symbol.openings?.length) {
        for (let i = 0; i < symbol.openings.length; i++) {
            const opening = symbol.openings[i];
            const kind = typeof opening === "object" && opening !== null && "kind" in opening
                ? (opening as { kind?: unknown }).kind
                : undefined;
            if (typeof kind === "string" && SQL_OBJECT_KINDS.has(kind)) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Whether a public symbol exposes a served external opening (non-SQL `route`, hosted `service-contract`,
 * hosted `address`, plus `SQL_OBJECT_KINDS` when `includeSql` is true). Unhosted `contracts` return `false`.
 */
export function isSymbolOpeningDoorway(
    symbol: DoorwayCandidateSymbol | undefined,
    includeSql = false
): boolean {
    if (!symbol) return false;
    if (symbol.openings !== undefined && symbol.openings.length > 0) {
        for (let i = 0; i < symbol.openings.length; i++) {
            const opening = symbol.openings[i];
            const openingKind = typeof opening === "object" && opening !== null && "kind" in opening
                ? (opening as { kind?: unknown }).kind
                : undefined;
            if (typeof openingKind === "string" && SQL_OBJECT_KINDS.has(openingKind)) {
                if (includeSql) return true;
                continue;
            }
            return true;
        }
    }
    if (symbol.kind !== undefined && OPENING_KINDS.has(symbol.kind)) {
        return includeSql || !SQL_OBJECT_KINDS.has(symbol.kind);
    }
    return false;
}

/** Filter a file's entries down to canonical runtime exterior doors (`command`, `program`, `declared`). */
export function runtimeEntriesOf<E extends DoorwayCandidateEntry>(entries: readonly E[] | undefined): E[] {
    if (!entries?.length) return [];
    const out: E[] = [];
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (entry?.reason !== undefined && RUNTIME_ENTRY_REASONS.has(entry.reason)) {
            out.push(entry);
        }
    }
    return out;
}

/**
 * Canonical single-source predicate shared by 2D and 3D: whether a node exposes an exterior runtime doorway.
 *
 * - Served external openings (`route`, hosted `service-contract`, hosted `address`, plus `SQL_OBJECT_KINDS`
 *   when `includeSql` is true — e.g. inside a database `"drum"` room or 2D SQL symbol rows).
 * - Runtime execution entries (`command`, `program`, `declared`), except on pure SQL scripts outside a drum.
 * - Build-time dependency surfaces (`module` exports, unhosted `contracts`, `tooling` manifests) return `false`.
 */
export function hasExternalRuntimeDoorway(
    node: DoorwayCandidateNode | undefined,
    options?: { includeSql?: boolean }
): boolean {
    if (!node) return false;
    const includeSql = options?.includeSql === true;
    const symbols = node.publicSymbolsExtended;
    let hasSql = false;
    if (symbols?.length) {
        for (let i = 0; i < symbols.length; i++) {
            if (isSymbolOpeningDoorway(symbols[i], includeSql)) {
                return true;
            }
            if (!includeSql && hasSqlOpening(symbols[i])) {
                hasSql = true;
            }
        }
    }
    if (hasSql && !includeSql) {
        return false;
    }
    return runtimeEntriesOf(node.entries).length > 0;
}

const isReference = (edge: GraphEdge): boolean => edge.kind !== "import" && edge.kind !== "re-export";

/**
 * Projects the graph into the Explorer's node-and-link payload. A payload made for the same graph by
 * {@link explorerGraphInTurns} is taken, once, in its place.
 */
export function explorerGraphOf(graph: LiveDocGraph): ExplorerGraphPayload {
    const made = madeInTurns.get(graph);
    if (made) {
        madeInTurns.delete(graph);
        return made;
    }
    const steps = explorerGraphSteps(graph);
    for (;;) {
        const step = steps.next();
        if (step.done) return step.value;
    }
}

/**
 * The payloads {@link explorerGraphInTurns} made, each for the one {@link explorerGraphOf} that asks next for its graph:
 * taken once, since a view may change what it is handed (the force layout writes positions into the nodes).
 */
const madeInTurns = new WeakMap<LiveDocGraph, ExplorerGraphPayload>();

/**
 * The same projection, made a file at a time with a turn for the page about every `sliceMs` (2026-12-04): on WebsitePanel's
 * whole export (45,247 files) it was 1.9 s of a 7.2 s task in which the page did not answer while the map first opened
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/README.md`). What it makes is kept
 * for the next {@link explorerGraphOf} of the same graph.
 */
export async function explorerGraphInTurns(graph: LiveDocGraph, turn: (done: number, total: number) => Promise<void>, sliceMs = 30): Promise<void> {
    const steps = explorerGraphSteps(graph);
    const total = STEPS_A_FILE * Object.keys(graph.files).length;
    let done = 0;
    let since = performance.now();
    for (;;) {
        const step = steps.next();
        if (step.done) {
            madeInTurns.set(graph, step.value);
            return;
        }
        done += 1;
        if (performance.now() - since >= sliceMs) {
            await turn(done, total);
            since = performance.now();
        }
    }
}

/** How many steps {@link explorerGraphSteps} takes for each file: one in each of its three passes. */
export const STEPS_A_FILE = 3;

/** The projection, the one way it is made: a step after each file of each of its passes, and the payload at the end. */
function* explorerGraphSteps(graph: LiveDocGraph): Generator<void, ExplorerGraphPayload> {
    const links: ExplorerLinkPayload[] = [];
    const seen = new Map<string, ExplorerLinkPayload>();
    let dependenciesOutsideScan = 0;
    const files = Object.values(graph.files);
    // Resolve the docs' anchors once, before presentation. A heading's kind/overload suffix is identity,
    // not decoration: dropping it merges, for example, Walk (interface) and walk (function).
    const names = new Map<string, Map<string | undefined, string>>();
    for (const file of files) {
        names.set(file.codePath, new Map(file.symbols.map(symbol => [symbol.slug, symbol.name])));
        yield;
    }
    const nameOfAnchor = (file: string, anchor: string | undefined): string | undefined => names.get(file)?.get(anchor) ?? anchor;

    const addLink = (
        source: string,
        target: string,
        kind: ExplorerLinkPayload["kind"],
        sourceSymbol?: string,
        targetSymbol?: string
    ): void => {
        if (source === target) {
            return;
        }
        const key = JSON.stringify([source, target, kind, sourceSymbol ?? "", targetSymbol ?? ""]);
        const existing = seen.get(key);
        if (existing) {
            existing.referenceCount = (existing.referenceCount ?? 1) + 1;
            return;
        }
        const link = { source, target, kind, sourceSymbol, targetSymbol, referenceCount: 1 };
        seen.set(key, link);
        links.push(link);
    };

    const nodes: ExplorerNodePayload[] = [];
    for (const file of files) {
        const nameOfSlug = names.get(file.codePath)!;
        const dependencies: ExplorerDependencyReference[] = [];

        for (const edge of file.edges) {
            if (!isReference(edge)) {
                dependencies.push({
                    targetId: edge.to,
                    targetDocPath: edge.to ? fileAt(graph.files, edge.to)?.docPath : undefined,
                    targetSymbol: edge.toSymbol,
                    label: edge.label,
                    raw: edge.link ?? edge.label,
                    resolved: edge.to !== undefined,
                    kind: "dependency"
                });
            } else if (edge.to && edge.to !== file.codePath) {
                const role = ROLE_OF_KIND[edge.kind as keyof typeof ROLE_OF_KIND];
                const sourceSymbol = nameOfSlug.get(edge.from) ?? edge.from ?? "";
                dependencies.push({
                    targetId: edge.to,
                    targetDocPath: fileAt(graph.files, edge.to)?.docPath,
                    targetSymbol: edge.toSymbol,
                    sourceSymbol,
                    label: `${role}: ${edge.label}`,
                    raw: `${sourceSymbol} ${role} ${edge.label}`,
                    resolved: true,
                    kind: edge.kind === "extends" || edge.kind === "implements" ? edge.kind : "dependency"
                });
            }
        }

        // A dependency line with no target inside the scan: a package, a builtin, or a file the scan does not hold.
        const missingDependencies = dependencies.filter(reference => !reference.resolved);
        dependenciesOutsideScan += missingDependencies.length;

        const sourceIsDocument = isDocumentArchetype(file);
        for (const reference of dependencies) {
            // Signature references remain available in the dependency list, but
            // become links only in the type-reference pass below. Emitting both
            // made a single documented fact count twice in the 3D overview.
            const signature = reference.sourceSymbol !== undefined;
            if (reference.resolved && reference.targetId && (!signature || reference.kind === "extends" || reference.kind === "implements")) {
                const targetIsDocument = isDocumentArchetype(fileAt(graph.files, reference.targetId));
                const linkKind: ExplorerLinkPayload["kind"] = sourceIsDocument
                    ? (targetIsDocument ? "related-doc" : "cited-by")
                    : (targetIsDocument ? "related-doc" : reference.kind);
                addLink(file.codePath, reference.targetId, linkKind, reference.sourceSymbol, nameOfAnchor(reference.targetId, reference.targetSymbol));
            }
        }

        const entries = entriesOf(file);
        nodes.push({
            id: file.codePath,
            name: file.codePath.slice(file.codePath.lastIndexOf("/") + 1),
            codePath: file.codePath,
            codeRelativePath: file.codePath,
            docPath: file.docPath,
            docRelativePath: file.docPath,
            archetype: file.archetype ?? "implementation",
            dependencies,
            dependents: file.inbound,
            missingDependencies,
            publicSymbols: file.symbols.map(symbol => symbol.name),
            publicSymbolsExtended: publicSymbolsExtendedOf(file),
            ...(file.unreadLines !== undefined && file.unreadLines.length > 0 ? { unreadLines: unreadLinesWords(file.unreadLines, file.unreadWhole) } : {}),
            ...(file.fileBytes !== undefined ? { fileBytes: file.fileBytes } : {}),
            ...(entries.length > 0 ? { entries } : {})
        });
        yield;
    }

    // Type references become edges of their own kind, after every dependency edge:
    // the providing file is the target, the consuming symbol the source.
    for (const node of nodes) {
        yield;
        for (const symbol of node.publicSymbolsExtended ?? []) {
            for (const reference of symbol.typeReferences ?? []) {
                if (!reference.isResolved || !reference.targetId) {
                    continue;
                }
                if (reference.role === "extends" || reference.role === "implements") {
                    continue;
                }
                addLink(node.id, reference.targetId, "type-reference", symbol.name,
                    reference.targetAnchor ? nameOfAnchor(reference.targetId, reference.targetAnchor) : reference.typeName);
            }
        }
    }

    return {
        nodes,
        links,
        stats: {
            nodes: nodes.length,
            links: links.length,
            references: documentedReferences(links),
            dependenciesOutsideScan
        }
    };
}

/**
 * How many documented references the links carry between two files of the
 * scan: each link counts its `referenceCount`, one when it has none. A link
 * from a signature that names the same type in three places is one link and
 * three references. Today's stats and a moment of the history count through
 * this one function, and Knowledge Sources reads today's, so that no two
 * places in the Explorer give the number differently (2026-10-30).
 */
export function documentedReferences(links: readonly ExplorerLinkPayload[]): number {
    return links.reduce((total, link) => total + (link.referenceCount ?? 1), 0);
}

/**
 * Each symbol with its type references. A reference to another file is
 * resolved; a reference to a type of the same file, or to no doc, is not, which
 * is how the views tell a self-reference from a cross-file one. A bare type
 * name keeps its `[]` suffix, as the views were written to expect.
 */
function publicSymbolsExtendedOf(file: GraphFile): ExplorerPublicSymbol[] {
    const referenceEdges = file.edges.filter(isReference);
    let next = 0;
    return file.symbols.map(symbol => {
        const typeReferences: ExplorerTypeReference[] = [];
        for (const line of symbol.references) {
            const entries = line.role === "Parameters"
                ? line.parameters.flatMap(parameter => parameter.types.map(type => ({ type, role: "parameter" as const, parameterName: parameter.name })))
                : line.types.map(type => ({ type, role: ROLE_OF_LINE[line.role], parameterName: undefined }));
            for (const { type, role, parameterName } of entries) {
                if (!type.link) {
                    typeReferences.push({ typeName: `${type.name}${type.array ? "[]" : ""}`, role, parameterName, isResolved: false });
                    continue;
                }
                const edge = referenceEdges[next++];
                const targetId = edge.to !== undefined && edge.to !== file.codePath ? edge.to : undefined;
                typeReferences.push({
                    typeName: type.name,
                    role,
                    parameterName,
                    isResolved: targetId !== undefined,
                    targetId,
                    targetAnchor: edge.toSymbol
                });
            }
        }
        return {
            name: symbol.name,
            anchor: symbol.slug,
            ...(symbol.kind ? { kind: symbol.kind } : {}),
            ...(symbol.openings?.length ? { openings: symbol.openings } : {}),
            ...(symbol.contracts?.length ? { contracts: symbol.contracts } : {}),
            ...(typeReferences.length ? { typeReferences } : {})
        };
    });
}

/**
 * Canonical non-tooling entry points carried from a file's Live Doc (`declared`, `module`, `command`, `program`).
 * Omits `tooling` (manifests/configs) and `opening` (already threaded on `publicSymbolsExtended`).
 */
function entriesOf(file: GraphFile): ExplorerEntryPoint[] {
    const entries: ExplorerEntryPoint[] = [];
    for (const entry of file.entries ?? []) {
        if (!EXPLORER_ENTRY_REASONS.has(entry.reason)) {
            continue;
        }
        entries.push({
            reason: entry.reason as ExplorerEntryPoint["reason"],
            ...(entry.command !== undefined ? { command: entry.command } : {}),
            ...(entry.symbol?.name !== undefined ? { symbol: entry.symbol.name } : {})
        });
    }
    return entries;
}
