/**
 * The derived graph index.
 *
 * @remarks
 * `<root>/scan.fpk` is the sole derived base substrate; its canonical graph
 * types live in `@live-documentation/stored-form` and are re-exported here.
 * This module also provides {@link deriveLiveDocGraph} for round-trip
 * verification of on-demand exported Markdown Live Docs, and pure relative-link
 * helpers shared by the engine and Explorer client without touching disk.
 *
 * @module
 */

import { isLeftOutDependency } from "@live-documentation/stored-form";
import type {
  DocumentationEdge,
  EdgeBasis,
  EdgeKind,
  Graph,
  GraphEdge,
  GraphFile,
  GraphSymbol,
  StoredDependency,
  StoredEntry,
  StoredReExport,
  StoredReference,
  StoredType
} from "@live-documentation/stored-form";

import { linkPath } from "../tooling/markdownLinks";
import { documentationReferenceLine, encodeLinkPath, LINKS_SECTION, readDocumentationReference, type LiveDoc, type SymbolBlock, type TypeRef } from "./document";
import { KEPT_NAME_KINDS } from "./openings";

export type {
  DocumentationEdge,
  EdgeBasis,
  EdgeKind,
  GraphEdge,
  GraphFile,
  GraphSymbol,
  StoredDependency,
  StoredEntry,
  StoredReExport,
  StoredReference,
  StoredType
};

// ============================================================================
// The model
// ============================================================================

declare module "@live-documentation/stored-form" {
  interface GraphEdge {
    /**
     * True for a link that no scan found: the join of several scans made it, from a name one scan kept to what another
     * scan publishes (`estateGraph.ts`). It exists only in a joined graph. A scan never stores it, so what one folder's
     * scan found and what the join added can always be told apart (since 2026-12-16; until then the page wrote such a
     * match into the scan as if the folder had found it).
     */
    across?: true;
  }
}

/** Where on-demand exported Markdown Live Docs sit relative to a workspace, and what suffix they carry. */
export interface ExportLocation {
  root: string;
  extension: string;
}

/** The graph of a workspace: its derived-output root and every file keyed by canonical path. */
export type LiveDocGraph = Graph;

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
 * way to ask a graph whether a path is a file of it, whether the table was derived here or read back from a scan.
 */
export function fileAt(files: Readonly<Record<string, GraphFile>>, codePath: string): GraphFile | undefined {
  return Object.hasOwn(files, codePath) ? files[codePath] : undefined;
}

/**
 * The same graph with its files in a table that holds no key but its files' paths ({@link graphFilesByPath}), for a
 * graph parsed from JSON, whose table JSON gave a plain object's members.
 */
export function withFilesByPath(graph: LiveDocGraph): LiveDocGraph {
  return { ...graph, files: Object.assign(graphFilesByPath(), graph.files) };
}

/**
 * Derives the canonical graph from parsed Markdown Live Docs (used to verify
 * on-demand Markdown exports round-trip cleanly against `graphOf(scan)`).
 *
 * @param docs - Every exported doc, each with its workspace-relative doc path.
 * @param location - Export root and extension under which links between docs resolve.
 */
export function deriveLiveDocGraph(docs: Iterable<{ docPath: string; doc: LiveDoc }>, location: ExportLocation): LiveDocGraph {
  const files = graphFilesByPath();
  const docPaths = new Map<string, string>();
  const rawDocs = new Map<string, LiveDoc>();
  const sorted = [...docs].sort((a, b) => compare(a.doc.codePath, b.doc.codePath));
  for (const { docPath, doc } of sorted) {
    const existingDocPath = docPaths.get(doc.codePath);
    if (existingDocPath !== undefined) {
      throw new Error(`two docs describe ${doc.codePath}: ${existingDocPath} and ${docPath}`);
    }
    docPaths.set(doc.codePath, docPath);
    rawDocs.set(doc.codePath, doc);
    files[doc.codePath] = {
      codePath: doc.codePath,
      ...(doc.archetype !== undefined ? { archetype: doc.archetype } : {}),
      entries: [],
      ...(doc.unreadLines !== undefined ? { unreadLines: doc.unreadLines } : {}),
      ...(doc.unreadWhole ? { unreadWhole: true as const } : {}),
      ...(doc.fileBytes !== undefined ? { fileBytes: doc.fileBytes } : {}),
      ...(doc.generatedAt !== undefined ? { generatedAt: doc.generatedAt } : {}),
      authored: doc.authored,
      ...(doc.description !== undefined ? { description: doc.description } : {}),
      symbols: [],
      dependencies: [],
      ...(doc.leftUnlinked !== undefined ? { leftUnlinked: doc.leftUnlinked } : {}),
      ...(doc.citedBy !== undefined ? { citedBy: doc.citedBy.map((entry) => entry.label) } : {}),
      edges: [],
      outbound: [],
      inbound: []
    };
  }

  const resolveLink = (fromDocPath: string, link: string): { target?: LinkTarget; inCorpus: boolean } => {
    const target = linkTarget(fromDocPath, link, location);
    return { target, inCorpus: target !== undefined && fileAt(files, target.codePath) !== undefined };
  };

  for (const file of Object.values(files)) {
    const docPath = docPaths.get(file.codePath)!;
    const doc = rawDocs.get(file.codePath)!;

    file.entries = doc.entries.map((entry): StoredEntry => {
      const out: StoredEntry = { reason: entry.reason };
      if (entry.symbol !== undefined) {
        const slug = entry.symbol.link?.startsWith("#") ? entry.symbol.link.slice(1) : undefined;
        out.symbol = slug ? { name: entry.symbol.name, slug } : { name: entry.symbol.name };
      }
      if (entry.command !== undefined) out.command = entry.command;
      if (entry.declarer !== undefined) {
        const target = linkTarget(docPath, entry.declarer.link, location);
        out.declarer = target?.codePath ?? entry.declarer.label;
      }
      return out;
    });

    for (const dependency of doc.dependencies) {
      const edge: GraphEdge = {
        kind: dependency.qualifiers.includes("re-export") ? "re-export" : "import",
        label: dependency.label
      };
      const dep: StoredDependency = {
        label: dependency.label,
        ...(dependency.symbols !== undefined ? { symbols: [...dependency.symbols] } : {}),
        qualifiers: [...dependency.qualifiers]
      };
      if (dependency.from) {
        edge.from = dependency.from.slug;
        dep.from = dependency.from.slug;
      }
      if (dependency.link) {
        const { target, inCorpus } = resolveLink(docPath, dependency.link);
        if (target) {
          dep.to = target.codePath;
          if (target.anchor !== undefined) dep.toSymbol = target.anchor;
        }
        if (inCorpus && target) {
          edge.to = target.codePath;
          if (target.anchor !== undefined) edge.toSymbol = target.anchor;
        } else {
          edge.unresolved = true;
        }
      } else if (isLeftOutDependency(dep)) {
        edge.leftOut = true;
      }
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
      file.dependencies.push(dep);
      file.edges.push(edge);
    }

    const documentation: DocumentationEdge[] = [];
    const mapType = (symbol: SymbolBlock, type: TypeRef, kind: EdgeKind, parameter?: string): StoredType => {
      const out: StoredType = { name: type.name };
      if (type.link) {
        const { target, inCorpus } = resolveLink(docPath, type.link);
        if (target) {
          out.to = target.codePath;
          if (target.anchor !== undefined) out.toSymbol = target.anchor;
        }
        const edge: GraphEdge = { kind, label: type.name };
        if (inCorpus && target) {
          edge.to = target.codePath;
          if (target.anchor !== undefined) edge.toSymbol = target.anchor;
        } else {
          edge.unresolved = true;
        }
        if (symbol.slug) edge.from = symbol.slug;
        if (parameter !== undefined) edge.parameter = parameter;
        file.edges.push(edge);
      }
      if (type.array) out.array = true;
      if (type.promise) out.promise = true;
      return out;
    };

    for (const symbol of doc.symbols) {
      const references: StoredReference[] = symbol.references.map((reference) =>
        reference.role === "Parameters"
          ? {
              role: "Parameters" as const,
              parameters: reference.parameters.map((parameter) => ({
                name: parameter.name,
                types: parameter.types.map((type) => mapType(symbol, type, "parameter", parameter.name))
              }))
            }
          : {
              role: reference.role,
              types: reference.types.map((type) => mapType(symbol, type, REFERENCE_KIND[reference.role]))
            }
      );

      const sections = symbol.sections.map((section) => {
        if (section.title !== LINKS_SECTION) {
          return { title: section.title, body: [...section.body] };
        }
        const body = section.body.map((line) => {
          const reference = readDocumentationReference(line);
          if (reference?.link === undefined) return line;
          const { target, inCorpus } = resolveLink(docPath, reference.link);
          if (inCorpus && target) {
            const docEdge: DocumentationEdge = { label: reference.name, to: target.codePath };
            if (reference.element !== undefined) docEdge.element = reference.element;
            if (target.anchor !== undefined) docEdge.toSymbol = target.anchor;
            if (symbol.slug) docEdge.from = symbol.slug;
            documentation.push(docEdge);
          }
          if (target) {
            return documentationReferenceLine({
              ...reference,
              link: codeRelativeLink(file.codePath, target.codePath, target.anchor)
            });
          }
          return line;
        });
        return { title: section.title, body };
      });

      file.symbols.push({
        name: symbol.name,
        ...(symbol.slug !== undefined ? { slug: symbol.slug } : {}),
        kind: symbol.kind,
        flags: [...symbol.flags],
        ...(symbol.source !== undefined ? { sourceLine: symbol.source.line } : {}),
        ...(symbol.openings !== undefined ? { openings: symbol.openings.map((b) => ({ name: b.name, kind: b.kind })) } : {}),
        ...(symbol.contracts !== undefined ? { contracts: symbol.contracts.map((b) => ({ name: b.name, kind: b.kind })) } : {}),
        ...(symbol.owner !== undefined ? { owner: symbol.owner } : {}),
        ...(symbol.reducedParameters !== undefined ? { reducedParameters: symbol.reducedParameters } : {}),
        references,
        sections
      });
    }

    if (doc.reExports !== undefined) {
      file.reExports = doc.reExports.map((entry): StoredReExport => {
        const out: StoredReExport = { name: entry.name, flags: [...entry.flags] };
        if (entry.slug !== undefined) out.slug = entry.slug;
        if (entry.from !== undefined) {
          const target = linkTarget(docPath, entry.from.link, location);
          if (target) {
            out.from = {
              label: entry.from.label,
              to: target.codePath,
              ...(target.anchor !== undefined ? { toSymbol: target.anchor } : {})
            };
          }
        }
        return out;
      });
    }

    file.outbound = unique(file.edges.map((edge) => edge.to).filter((to): to is string => to !== undefined && to !== file.codePath));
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
  return { root: location.root, files };
}

const REFERENCE_KIND = { Returns: "returns", Extends: "extends", Implements: "implements", Constraints: "constraint" } as const;

function unique(values: string[]): string[] {
  return [...new Set(values)].sort(compare);
}

function compare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

// ============================================================================
// Links
// ============================================================================

/**
 * Formats a POSIX relative Markdown link from `fromCodePath` to `toCodePath`
 * (and optional `#toSymbol` fragment), percent-encoded for Markdown link safety.
 * Same-file links with a symbol anchor return bare `#${toSymbol}`.
 */
export function codeRelativeLink(fromCodePath: string, toCodePath: string, toSymbol?: string): string {
  if (toCodePath === fromCodePath && toSymbol !== undefined) {
    return `#${toSymbol}`;
  }
  const fromSlash = fromCodePath.lastIndexOf("/");
  const fromParts = fromSlash === -1 ? [] : fromCodePath.slice(0, fromSlash).split("/");
  const toParts = toCodePath.split("/");
  let common = 0;
  while (common < fromParts.length && common < toParts.length - 1 && fromParts[common] === toParts[common]) {
    common += 1;
  }
  const up = fromParts.length - common;
  const tail = toParts.slice(common).join("/");
  const relative = up > 0 ? `${"../".repeat(up)}${tail}` : `./${tail}`;
  const encoded = encodeLinkPath(relative);
  return toSymbol !== undefined ? `${encoded}#${toSymbol}` : encoded;
}

/** The exported Live Doc a link in a doc points at, and the source file that doc describes. */
export interface LinkTarget {
  /** Workspace-relative path of the target doc, with forward slashes. */
  docPath: string;
  /** Workspace-relative path of the source file the target doc describes. */
  codePath: string;
  /** The fragment of the link, without `#`. */
  anchor?: string;
}

/**
 * Resolves a doc-relative link inside exported Markdown Live Docs to the target it names.
 *
 * @param docPath - Workspace-relative path of the doc holding the link, with forward slashes.
 * @param link - The link as written, relative to the doc, with an optional `#fragment`. A bare fragment names the doc itself.
 * @param location - Export root and extension.
 * @returns The target, or undefined when the link leaves the export or does not carry the export extension.
 */
export function linkTarget(docPath: string, link: string, location: ExportLocation): LinkTarget | undefined {
  const fragment = link.split("#", 2)[1];
  const resolved = resolveDocLink(docPath, link);
  const rootFolder = normalizePath(location.root);
  const prefix = rootFolder !== "" ? `${rootFolder}/` : "";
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
