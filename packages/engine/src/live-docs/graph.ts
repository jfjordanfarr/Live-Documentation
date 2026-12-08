/**
 * The derived graph index.
 *
 * @remarks
 * The Live Docs are the store. This module derives the graph from them: each
 * file of the graph is one parsed doc, exactly as `parseLiveDoc` returns it,
 * plus what only the whole corpus can say: which file each link lands on, and
 * which files point here. Every consumer of the docs reads this shape; the
 * generator also writes it to `<root>/index.json` after each run, for readers
 * outside this code base, and never commits it. Nothing here touches the file
 * system, so the Explorer client reads a graph the same way the CLI does.
 *
 * @module
 */

import { linkPath } from "../tooling/markdownLinks";
import { LINKS_SECTION, readDocumentationReference, type LiveDoc, type SymbolBlock, type TypeRef } from "./document";
import { KEPT_NAME_KINDS } from "./openings";

// ============================================================================
// The model
// ============================================================================

/** Where the docs are, relative to the workspace, and what they are named. */
export interface DocLocation {
  root: string;
  baseLayer: string;
  extension: string;
}

/** The graph of a workspace: every doc, with its links resolved. */
export interface LiveDocGraph extends DocLocation {
  /** Every doc, keyed by the source file's workspace-relative path, in path order. */
  files: Record<string, GraphFile>;
}

/** One doc of the graph: the parsed doc, and what the corpus adds to it. */
export interface GraphFile extends LiveDoc {
  /** Workspace-relative path of the doc, with forward slashes. */
  docPath: string;
  /** Every reference the doc makes: its dependency lines, then its linked type references. */
  edges: GraphEdge[];
  /** Files this one has a resolved edge to, other than itself, sorted. */
  outbound: string[];
  /** Files that have a resolved edge to this one, other than itself, sorted. */
  inbound: string[];
  /**
   * The declarations this file's documentation names, each from the symbol whose comment names it: the author's word
   * that the two are related, read from the symbols' `Links` sections where a reference is linked. Present only when
   * there is one.
   *
   * @remarks
   * A relation of its own kind, held apart from {@link edges}, {@link outbound} and {@link inbound}: a word is not a
   * use, so that reachability, the paths and the dead-code answer, which read those three, never follow it, and a class
   * named only in a comment is still one nothing uses (root's ruling of 2026-11-22 on the owner's word of 2026-11-21).
   */
  documentation?: DocumentationEdge[];
  /** Files whose documentation names a declaration of this one, other than itself, sorted; present only when there is one. */
  documentedBy?: string[];
}

/** One reference a symbol's documentation makes to a declaration of the corpus, resolved as an edge's link is. */
export interface DocumentationEdge {
  /** The reference as its author wrote it. */
  label: string;
  /** The element that carries it, when it is not a `see` or a `seealso`: `exception`, `inheritdoc`, `permission`. */
  element?: string;
  /** The link as written on the doc. */
  link: string;
  /** The file the link resolved to. */
  to: string;
  /** The slug of the symbol the link names on the target. */
  toSymbol?: string;
  /** The slug of the symbol on this file whose documentation makes the reference. */
  from?: string;
}

/** How an edge arose: a dependency line, or a type reference on a symbol. */
export type EdgeKind = "import" | "re-export" | "returns" | "parameter" | "extends" | "implements" | "constraint";

/** How an edge was observed when not from source: see `DependencyBasis`. */
export type EdgeBasis = "contract" | "configuration";

/** One reference a doc makes, resolved against the corpus. */
export interface GraphEdge {
  kind: EdgeKind;
  /** The dependency label, or the type name, as written. */
  label: string;
  /** The link as written on the doc. A dependency line without one names an external module. */
  link?: string;
  /** The file the link resolved to; absent when there is no link or no doc answers to it. */
  to?: string;
  /** The slug of the symbol the link names on the target. */
  toSymbol?: string;
  /** The slug of the symbol on this file whose type reference carries the edge; absent on a dependency line. */
  from?: string;
  /** For a `parameter` edge, the parameter whose type is referenced. */
  parameter?: string;
  /** The dependency is type-only. */
  typeOnly?: boolean;
  /** The dependency was observed from a contract or from configuration rather than from source. */
  basis?: EdgeBasis;
  /** For a name kept without a link, the kind of opening it names, as its line says (`KEPT_NAME_KINDS` in `openings.ts`). */
  opening?: string;
}

/** The name of the file the generator writes the graph to, under the docs root. */
export const GRAPH_INDEX_FILE = "index.json";

// ============================================================================
// Derivation
// ============================================================================

/**
 * An empty table of a graph's files by path, holding no key but those set: a path is a stranger's word, and a plain
 * object's inherited members (`__proto__`, `constructor`, `toString`) would read as files that are there, or, set, be
 * lost. Since 2026-11-22; before, a folder holding a file named `__proto__` could not be mapped at all.
 */
export function graphFilesByPath(): Record<string, GraphFile> {
  return Object.create(null) as Record<string, GraphFile>;
}

/**
 * The graph's file at a path, or nothing when the graph holds none there, whatever the table's own members: the one
 * way to ask a graph whether a path is a file of it, whether the table was derived here or read back from an index.
 */
export function fileAt(files: Readonly<Record<string, GraphFile>>, codePath: string): GraphFile | undefined {
  return Object.hasOwn(files, codePath) ? files[codePath] : undefined;
}

/**
 * The same graph with its files in a table that holds no key but its files' paths ({@link graphFilesByPath}), for a
 * graph parsed from an index, whose table JSON gave a plain object's members.
 */
export function withFilesByPath(graph: LiveDocGraph): LiveDocGraph {
  return { ...graph, files: Object.assign(graphFilesByPath(), graph.files) };
}

/**
 * Derives the graph from parsed docs.
 *
 * @param docs - Every doc of the workspace, each with its workspace-relative path.
 * @param location - Where the docs are, so that links between them resolve.
 */
export function deriveLiveDocGraph(docs: Iterable<{ docPath: string; doc: LiveDoc }>, location: DocLocation): LiveDocGraph {
  const files = graphFilesByPath();
  const sorted = [...docs].sort((a, b) => compare(a.doc.codePath, b.doc.codePath));
  for (const { docPath, doc } of sorted) {
    const existing = fileAt(files, doc.codePath);
    if (existing) {
      throw new Error(`two docs describe ${doc.codePath}: ${existing.docPath} and ${docPath}`);
    }
    files[doc.codePath] = {
      codePath: doc.codePath,
      docPath,
      layer: doc.layer,
      archetype: doc.archetype,
      entries: doc.entries,
      ...(doc.unreadLines !== undefined ? { unreadLines: doc.unreadLines } : {}),
      ...(doc.unreadWhole ? { unreadWhole: true as const } : {}),
      ...(doc.fileBytes !== undefined ? { fileBytes: doc.fileBytes } : {}),
      generatedAt: doc.generatedAt,
      authored: doc.authored,
      ...(doc.description !== undefined ? { description: doc.description } : {}),
      symbols: doc.symbols,
      dependencies: doc.dependencies,
      // What its reader drew no line for, and why: held as the doc says it, apart from the edges, never a line.
      ...(doc.leftUnlinked !== undefined ? { leftUnlinked: doc.leftUnlinked } : {}),
      citedBy: doc.citedBy,
      reExports: doc.reExports,
      edges: [],
      outbound: [],
      inbound: []
    };
  }
  const resolve = (file: GraphFile, link: string): Pick<GraphEdge, "link" | "to" | "toSymbol"> => {
    const target = linkTarget(file.docPath, link, location);
    if (target && fileAt(files, target.codePath)) {
      return { link, to: target.codePath, toSymbol: target.anchor };
    }
    return { link };
  };
  for (const file of Object.values(files)) {
    for (const dependency of file.dependencies) {
      const edge: GraphEdge = {
        kind: dependency.qualifiers.includes("re-export") ? "re-export" : "import",
        label: dependency.label,
        ...(dependency.link ? resolve(file, dependency.link) : {})
      };
      if (dependency.qualifiers.includes("type-only")) {
        edge.typeOnly = true;
      }
      const basis = dependency.qualifiers.find((qualifier): qualifier is EdgeBasis => qualifier === "contract" || qualifier === "configuration");
      if (basis) {
        edge.basis = basis;
      }
      const opening = dependency.link ? undefined : dependency.qualifiers.find((qualifier) => KEPT_NAME_KINDS.has(qualifier));
      if (opening) {
        edge.opening = opening;
      }
      file.edges.push(edge);
    }
    for (const symbol of file.symbols) {
      for (const reference of symbol.references) {
        if (reference.role === "Parameters") {
          for (const parameter of reference.parameters) {
            for (const type of parameter.types) {
              pushReference(file, symbol, type, "parameter", resolve, parameter.name);
            }
          }
        } else {
          for (const type of reference.types) {
            pushReference(file, symbol, type, REFERENCE_KIND[reference.role], resolve);
          }
        }
      }
    }
    file.outbound = unique(file.edges.map((edge) => edge.to).filter((to): to is string => to !== undefined && to !== file.codePath));
    const documentation = documentationOf(file, resolve);
    if (documentation.length > 0) {
      file.documentation = documentation;
    }
  }
  for (const file of Object.values(files)) {
    for (const to of file.outbound) {
      files[to].inbound.push(file.codePath);
    }
  }
  for (const file of Object.values(files)) {
    for (const to of unique((file.documentation ?? []).map((reference) => reference.to).filter((to) => to !== file.codePath))) {
      (files[to].documentedBy ??= []).push(file.codePath);
    }
  }
  return { root: location.root, baseLayer: location.baseLayer, extension: location.extension, files };
}

/** The linked references of a file's symbols' `Links` sections that land on a doc of the corpus, in the doc's order. */
function documentationOf(file: GraphFile, resolve: (file: GraphFile, link: string) => Pick<GraphEdge, "link" | "to" | "toSymbol">): DocumentationEdge[] {
  const references: DocumentationEdge[] = [];
  for (const symbol of file.symbols) {
    for (const section of symbol.sections) {
      if (section.title !== LINKS_SECTION) continue;
      for (const line of section.body) {
        const reference = readDocumentationReference(line);
        if (reference?.link === undefined) continue;
        const { to, toSymbol } = resolve(file, reference.link);
        if (to === undefined) continue;
        const edge: DocumentationEdge = { label: reference.name, link: reference.link, to };
        if (reference.element !== undefined) edge.element = reference.element;
        if (toSymbol !== undefined) edge.toSymbol = toSymbol;
        if (symbol.slug) edge.from = symbol.slug;
        references.push(edge);
      }
    }
  }
  return references;
}

const REFERENCE_KIND = { Returns: "returns", Extends: "extends", Implements: "implements", Constraints: "constraint" } as const;

function pushReference(
  file: GraphFile,
  symbol: SymbolBlock,
  type: TypeRef,
  kind: EdgeKind,
  resolve: (file: GraphFile, link: string) => Pick<GraphEdge, "link" | "to" | "toSymbol">,
  parameter?: string
): void {
  if (!type.link) {
    return;
  }
  const edge: GraphEdge = { kind, label: type.name, ...resolve(file, type.link) };
  if (symbol.slug) {
    edge.from = symbol.slug;
  }
  if (parameter !== undefined) {
    edge.parameter = parameter;
  }
  file.edges.push(edge);
}

function unique(values: string[]): string[] {
  return [...new Set(values)].sort(compare);
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// ============================================================================
// Links
// ============================================================================

/** The Live Doc a link in a doc points at, and the source file that doc mirrors. */
export interface LinkTarget {
  /** Workspace-relative path of the target doc, with forward slashes. */
  docPath: string;
  /** Workspace-relative path of the source file the target doc mirrors. */
  codePath: string;
  /** The fragment of the link, without `#`. */
  anchor?: string;
}

/**
 * Resolves a doc-relative link to the Live Doc it names.
 *
 * @param docPath - Workspace-relative path of the doc holding the link, with forward slashes.
 * @param link - The link as written, relative to the doc, with an optional `#fragment`. A bare fragment names the doc itself.
 * @param location - Where the docs are.
 * @returns The target, or undefined when the link leaves the docs or does not name a Live Doc.
 */
export function linkTarget(docPath: string, link: string, location: DocLocation): LinkTarget | undefined {
  const fragment = link.split("#", 2)[1];
  const resolved = resolveDocLink(docPath, link);
  const folders = [normalizePath(location.root), normalizePath(location.baseLayer)].filter((segment) => segment !== "");
  const prefix = folders.length > 0 ? `${folders.join("/")}/` : "";
  if (resolved === undefined || !resolved.startsWith(prefix)) {
    return undefined;
  }
  const rest = resolved.slice(prefix.length);
  if (!rest.toLowerCase().endsWith(location.extension.toLowerCase())) {
    return undefined;
  }
  const codePath = rest.slice(0, rest.length - location.extension.length);
  if (codePath === "") {
    return undefined;
  }
  return { docPath: resolved, codePath, anchor: fragment || undefined };
}

/**
 * Resolves a doc-relative link to the workspace-relative path it names, without its fragment: undefined for an
 * external URL or a path that leaves the workspace. A bare fragment names the doc itself. The link is read as a
 * browser reads it, by the markdown link rule's `linkPath`: its first `#` begins the fragment and its first `?`
 * before that the query, and the path before them is percent-decoded, so that `plan%20%28draft%29.md` names
 * `plan (draft).md`, `a%23b.ts.md` a file whose name holds a `#` and `R%26D.md` one whose name holds a `&`.
 *
 * @param docPath - Workspace-relative path of the doc holding the link, with forward slashes.
 * @param link - The link's destination, relative to the doc.
 */
export function resolveDocLink(docPath: string, link: string): string | undefined {
  const target = linkPath(link).path;
  if (/^[a-z]+:\/\//iu.test(target)) {
    return undefined;
  }
  const resolved = target ? normalizePath(`${dirname(docPath)}/${target}`) : docPath;
  return resolved.startsWith("../") || resolved.startsWith("/") ? undefined : resolved;
}

function dirname(path: string): string {
  const slash = path.lastIndexOf("/");
  return slash === -1 ? "." : path.slice(0, slash);
}

/** Collapses `.` and `..` segments of a forward-slash path, as `path.posix.normalize` does. */
function normalizePath(path: string): string {
  const segments: string[] = [];
  for (const segment of path.split("/")) {
    if (segment === "" || segment === ".") {
      continue;
    }
    if (segment === ".." && segments.length > 0 && segments[segments.length - 1] !== "..") {
      segments.pop();
    } else {
      segments.push(segment);
    }
  }
  return `${path.startsWith("/") ? "/" : ""}${segments.join("/")}`;
}
