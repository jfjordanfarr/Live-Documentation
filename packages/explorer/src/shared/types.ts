/**
 * Canonical graph payload types shared between bundle builders and Explorer
 * views: nodes, symbol metadata, external entry points and bindings, directed
 * dependency links, and corpus statistics.
 *
 * Projected from the graph index by `shared/graph.ts` and kept independent of
 * browser DOM types so headless reports and client views consume one schema.
 */

/**
 * Discriminant for the relationship kind carried on explorer graph edges.
 *
 * The core values (`"dependency"`, `"extends"`, `"implements"`) correspond to
 * the relationship kinds the Live Doc parser extracts from markdown dependency
 * bullets and symbol documentation. The branded `string &` intersection allows
 * future link kinds to flow through without breaking existing switch statements.
 *
 * @remarks
 * Created 2025-11-21 as a plain `string` in the original monolithic explorer
 * script; narrowed to a branded union on 2025-11-25 when symbol-level edge
 * metadata was threaded through the pipeline to honour the headless/UI parity
 * principle. Was the subject of a barrel-file resolution bug (2025-12-18)
 * where the symbol index resolved it to `index.ts` instead of this file.
 */
export type ExplorerLinkKind =
    | "dependency"
    | "extends"
    | "implements"
    | (string & { readonly __explorerLinkKindBrand?: never });

/**
 * A single dependency edge from the perspective of the owning node.
 *
 * Replaces the original bare `string[]` dependency representation that existed
 * prior to 2025-11-25. The user's assertion of headless/UI parity on 2025-11-24
 * drove the refactor: the UI must surface everything the Live Doc encodes,
 * including the target symbol anchor, originating source symbol, link kind,
 * and whether the target could be resolved to a known graph node.
 *
 * @remarks
 * `raw` preserves the verbatim markdown link source text,
 * while `label` is the human-readable display name. `resolved` is `false` when
 * the target path could not be matched to any node in the graph — these edges
 * populate `missingDependencies` on the node payload.
 */
export interface ExplorerDependencyReference {
    targetId?: string;
    targetSymbol?: string;
    /** Symbol on this file that references the target */
    sourceSymbol?: string;
    label: string;
    raw: string;
    resolved: boolean;
    kind: ExplorerLinkKind;
}

/**
 * Represents a type reference for a public symbol, enabling type-aware navigation.
 *
 * @remarks
 * When a symbol's return type, parameter type, or inheritance clause references
 * a type defined in another Live Doc, we capture this information to enable
 * click-to-navigate in the Local Map view.
 */
export interface ExplorerTypeReference {
    /** The name of the referenced type (e.g., "Widget", "Config"). */
    typeName: string;
    /** The role of this type in the symbol's signature. */
    role: "return" | "parameter" | "extends" | "implements" | "constraint";
    /** For parameter types, the name of the parameter. */
    parameterName?: string;
    /** Whether this type resolves to a Live Doc in the workspace. */
    isResolved: boolean;
    /** The target node ID (code path) if resolved. */
    targetId?: string;
    /** The anchor slug within the target Live Doc. */
    targetAnchor?: string;
}

/**
 * An external binding attached to a public symbol: a name a caller outside the
 * scan reaches the symbol by (such as an HTTP route or a hosted SOAP contract)
 * or a contract the symbol declares without serving it, with its kind.
 */
export interface ExplorerSymbolBinding {
    name: string;
    kind: string;
}

/** A declaration of the scan that a part's type names: the file, and the symbol's anchor there. */
export interface ExplorerPartTarget {
    /** The type's name as the part writes it. */
    name: string;
    targetId: string;
    targetAnchor?: string;
}

/**
 * One named part of what a public symbol is made of: a field of a type, a column of a table, a key of a JSON file, a
 * value an enumeration lists, what a type can do, or what a function takes and gives. A part whose type is declared in
 * the scan says where, so a reader can go on into it, and from there down to the last plain type.
 */
export interface ExplorerPart {
    /** The part's name as the code writes it; empty where it writes none (what a function gives, a type a union names). */
    name: string;
    /** What the part is to its symbol: an argument it takes, what it gives, one of the things it can be, something it does. Absent for a thing it holds. */
    role?: "takes" | "gives" | "choice" | "does";
    /** The type in the code's own words (`string`, `Dictionary<string,Money>`), or `{}` for one written on the spot; absent where the code spells none. */
    type?: string;
    /** Whether the part holds many of its type: an array, a list, a set, a dictionary. */
    many?: true;
    /** Whether the code lets the part be left out or hold nothing. */
    optional?: true;
    /** The declarations of the scan its type names, in the order written: one for most, several for `Map<OrderId,Order>`. */
    targets?: ExplorerPartTarget[];
    /** The parts of a type written on the spot. */
    parts?: ExplorerPart[];
    /** What the code's author wrote about the part, on one line. */
    summary?: string;
    /** The anchor of the part's own row in its file, where the part is a public symbol too. */
    anchor?: string;
}

/**
 * Extended symbol information including kind, external openings/contracts, and type references.
 */
export interface ExplorerPublicSymbol {
    /** The complete documented heading, including any kind or overload distinction. */
    name: string;
    /** The document's exact anchor, including distinctions a bare type name cannot carry. */
    anchor?: string;
    /** The symbol's kind from its `Type:` line (e.g., `method`, `class`, `procedure`, `table`, `route`). */
    kind?: string;
    /** External openings served by this symbol (the doc's `Opening:` lines). */
    openings?: ExplorerSymbolBinding[];
    /** Contracts declared by this symbol without serving them (the doc's `Contract:` lines). */
    contracts?: ExplorerSymbolBinding[];
    /** Type references extracted from the symbol's signature. */
    typeReferences?: ExplorerTypeReference[];
    /** What the symbol is made of, in the order the code writes it; absent where the reader found none. */
    parts?: ExplorerPart[];
}

/**
 * Canonical non-tooling entry point carried from a file's Live Doc (`Entry:` lines).
 *
 * Keeps entry points not already represented as symbol openings: runtime execution entries
 * (`declared`, `command`, `program` — sunlit World Map exterior doors in both 2D and 3D) and
 * build-time library export surfaces (`module` — retained for graph/reachability consumers, NOT
 * exterior runtime doorways). Excludes `tooling` (manifests/configs) and `opening` (already
 * threaded on {@link ExplorerNodePayload.publicSymbolsExtended}).
 */
export interface ExplorerEntryPoint {
    reason: "declared" | "module" | "command" | "program";
    command?: string;
    /** Optional public symbol name targeted by this entry point (e.g., `main` for a `program` entry). */
    symbol?: string;
}

/**
 * The full payload for a single node in the explorer graph.
 *
 * Serialised to JSON by the explorer HTTP server and consumed by the client
 * to render the Local Map’s 2D and 3D representations.
 * Each node maps 1:1 to a tracked workspace artifact and its corresponding
 * Live Doc.
 *
 * @remarks
 * Originally defined inline in the monolithic `visualize-explorer.ts` on
 * 2025-11-21 with `dependencies: string[]`. Extended on 2025-11-25 with
 * structured `ExplorerDependencyReference` and `missingDependencies` to
 * honour headless/UI parity. `publicSymbolsExtended` was added 2025-12-05
 * for type-reference navigation in the Local Map.
 */
export interface ExplorerNodePayload {
    id: string;
    name: string;
    codePath: string;
    codeRelativePath: string;
    archetype: string;
    dependencies: ExplorerDependencyReference[];
    dependents: string[];
    missingDependencies: ExplorerDependencyReference[];
    /** The folder it is drawn in, for a file that is not there and whose own folder may not be either (`client/missing-files.ts`). */
    standsIn?: string;
    /**
     * The documented headings of the file's public rows, in the doc's order: the `name` of each entry of
     * `publicSymbolsExtended`, held a second time. Empty at a step of the history (see `symbolCount`).
     */
    publicSymbols: string[];
    /** The same rows with their anchor, kind, openings, contracts and type references. */
    publicSymbolsExtended?: ExplorerPublicSymbol[];
    /**
     * The public-symbol count alone, when the names are not at hand: a file at
     * a step of the history, whose docs the bundle does not carry (2026-10-18).
     * Absent for today's files, whose `publicSymbols` are named.
     */
    symbolCount?: number;
    /**
     * The lines of the file its reader could not read, in words (`3-40, 52`), as its doc's `Unread Lines` says, with
     * "(the whole file)" after them when its reader read none of it; absent when it read every line. What the file's
     * symbols and wires say holds for its other lines only (2026-12-04).
     */
    unreadLines?: string;
    /** Size of the source file in bytes, carried from its Live Doc; absent when unknown. */
    fileBytes?: number;
    /** Canonical non-tooling entry points carried from the file's Live Doc; absent when empty. */
    entries?: readonly ExplorerEntryPoint[];
}

/**
 * A directed edge in the explorer graph, connecting two node IDs.
 *
 * `source` and `target` are node IDs (code paths) or objects carrying an `id`
 * property — the dual representation accommodates both raw JSON and D3's
 * force-simulation node references which replace string IDs with object refs.
 *
 * @remarks
 * Originally `source: string; target: string; kind: string;` on 2025-11-21.
 * `sourceSymbol`/`targetSymbol` were added on 2025-11-25 to carry symbol-level
 * anchor information, enabling the Local Map to highlight individual symbols
 * in the dependency columns rather than just file-level cards.
 */
export interface ExplorerLinkPayload {
    source: string | { id: string };
    target: string | { id: string };
    kind: ExplorerLinkKind;
    sourceSymbol?: string;
    targetSymbol?: string;
    /**
     * Number of documented references this link stands for. Every projection that builds a link sets it; a reader
     * that meets a link without one counts one.
     */
    referenceCount?: number;
}

/** Summary statistics for the explorer graph, which the sidebar's line prints. */
export interface ExplorerGraphStats {
    nodes: number;
    /** Links between two files, one per source, target, kind and symbols. */
    links: number;
    /** Documented references between two files of the scan: the links' reference counts summed. */
    references: number;
    /**
     * Dependency lines whose target is not a file of the scan: packages, builtins, and files the scan does not hold.
     * Undefined where it is not known, as at a moment of the history, whose sequence keeps no dependency lines.
     */
    dependenciesOutsideScan?: number;
}

/**
 * The node-and-link payload the Explorer views render.
 *
 * Contains the complete graph (all nodes and edges) plus summary statistics.
 * The client projects it from the graph index in the bundle.
 */
export interface ExplorerGraphPayload {
    nodes: ExplorerNodePayload[];
    links: ExplorerLinkPayload[];
    stats: ExplorerGraphStats;
}
