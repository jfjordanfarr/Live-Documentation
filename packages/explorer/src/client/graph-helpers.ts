/**
 * Graph Helpers
 * 
 * Utility functions for working with the explorer graph data,
 * including test coverage mapping and DOM helpers.
 */

import type { RelatedDocLink } from "../shared/staticExplorerData";
import type {
  ExplorerGraphPayload,
  ExplorerLinkPayload,
  ExplorerNodePayload
} from "../shared/types";
import type { DocCoverageMap, TestCoverageMap } from "./types";

/**
 * Get an input element by ID, returning null if not found or not an input.
 */
export const getInputById = (id: string): HTMLInputElement | null => {
  const element = document.getElementById(id);
  return element instanceof HTMLInputElement ? element : null;
};

/**
 * Build a map of implementation node IDs to their covering test nodes.
 * 
 * A test "covers" an implementation if there's a link from test → implementation.
 * This allows showing test coverage badges on non-test nodes.
 */
export function buildTestCoverageMap(
  graphData: ExplorerGraphPayload,
  resolveLinkEndpoint: (endpoint: ExplorerLinkPayload["source"]) => string,
  nodesById: Map<string, ExplorerNodePayload>
): TestCoverageMap {
  const coverage: TestCoverageMap = new Map();
  const isTestNode = (node: ExplorerNodePayload | undefined): boolean =>
    !!node && (node.archetype || "").toLowerCase() === "test";

  const testIds = new Set<string>();
  graphData.nodes.forEach(node => {
    if (isTestNode(node)) {
      testIds.add(node.id);
    }
  });

  if (testIds.size === 0) {
    return coverage;
  }

  graphData.links.forEach(link => {
    const sourceId = resolveLinkEndpoint(link.source);
    const targetId = resolveLinkEndpoint(link.target);
    if (!testIds.has(sourceId) || sourceId === "" || targetId === "") {
      return;
    }
    if (testIds.has(targetId)) {
      return;
    }
    const testNode = nodesById.get(sourceId);
    if (!testNode) {
      return;
    }
    if (!coverage.has(targetId)) {
      coverage.set(targetId, []);
    }
    const bucket = coverage.get(targetId)!;
    if (!bucket.some(existing => existing.id === testNode.id)) {
      bucket.push(testNode);
    }
  });

  return coverage;
}

/**
 * Build a map of source file IDs to their linked hand-authored documentation entries.
 *
 * Collects every unique `{ path, direction }` from `relatedDocLinks` (both `"cites"` and `"cited-by"`),
 * symmetric with {@link buildTestCoverageMap} for the 2D documented card's mark.
 */
export function buildDocCoverageMap(
  relatedDocLinks: readonly RelatedDocLink[] | undefined
): DocCoverageMap {
  const coverage: DocCoverageMap = new Map();
  if (!relatedDocLinks || relatedDocLinks.length === 0) {
    return coverage;
  }

  for (const link of relatedDocLinks) {
    if (!link.sourceId || !link.targetPath) {
      continue;
    }
    let bucket = coverage.get(link.sourceId);
    if (!bucket) {
      bucket = [];
      coverage.set(link.sourceId, bucket);
    }
    if (!bucket.some(existing => existing.path === link.targetPath && existing.direction === link.direction)) {
      bucket.push({ path: link.targetPath, direction: link.direction });
    }
  }

  return coverage;
}

/** Prefix distinguishing hand-authored documentation nodes from Live Doc source file IDs. */
export const RELATED_DOC_PREFIX = "related:";

/** Whether a node ID identifies a projected hand-authored documentation node (`related:<path>`). */
export const isRelatedDocId = (id: string): boolean => id.startsWith(RELATED_DOC_PREFIX);

/** Stable node ID for a bundled hand-authored document path. */
export const relatedDocNodeId = (docPath: string): string => `${RELATED_DOC_PREFIX}${docPath}`;

/** Workspace-relative document path for a `related:<path>` node ID, or `null` for non-document IDs. */
export const relatedDocPathOf = (id: string): string | null =>
  id.startsWith(RELATED_DOC_PREFIX) ? id.slice(RELATED_DOC_PREFIX.length) : null;

/** Workspace-relative path for any node or node ID, stripping the `related:` prefix on document nodes. */
export const filePathOf = (nodeOrId: string | Pick<ExplorerNodePayload, "id" | "codeRelativePath">): string => {
  if (typeof nodeOrId === "string") {
    return nodeOrId.startsWith(RELATED_DOC_PREFIX) ? nodeOrId.slice(RELATED_DOC_PREFIX.length) : nodeOrId;
  }
  return nodeOrId.codeRelativePath || (nodeOrId.id.startsWith(RELATED_DOC_PREFIX) ? nodeOrId.id.slice(RELATED_DOC_PREFIX.length) : nodeOrId.id);
};

/** Directed link emitted for a projected hand-authored documentation relationship. */
export interface ProjectedDocLink {
  source: string;
  target: string;
  kind: "related-doc" | "cited-by";
  referenceCount: number;
}

/** Result of projecting `relatedDocLinks` into Explorer nodes and counted directed links. */
export interface RelatedDocumentProjection {
  nodes: ExplorerNodePayload[];
  links: ProjectedDocLink[];
}

/**
 * Shared single-source-of-truth projection of `relatedDocLinks` into `related:*` document nodes
 * (`archetype: "related-doc"`, `publicSymbols: []`) and counted directed citation links
 * (`cited-by`: `doc -> file`, `related-doc`: `file -> doc` or `doc -> doc`).
 *
 * Used identically by both the 2D Local Map and the 3D Spatial Map so Display's unified
 * `Show Docs` switch draws the exact same document graph across both perspectives.
 *
 * When `options.allowedSources` is given, edges to source files outside that set are omitted;
 * when `allowedSources` is empty (docs-only mode), valid document nodes linked to known source
 * files still surface cleanly without dangling links to hidden source files.
 */
export function projectRelatedDocuments(
  graph: Pick<ExplorerGraphPayload, "nodes">,
  relatedDocLinks: readonly RelatedDocLink[] | undefined,
  options?: { allowedSources?: ReadonlySet<string> }
): RelatedDocumentProjection {
  if (!relatedDocLinks || relatedDocLinks.length === 0) {
    return { nodes: [], links: [] };
  }

  const knownFiles = new Set(graph.nodes.map(node => node.id));
  const allowedSources = options?.allowedSources ?? knownFiles;
  const docsOnly = allowedSources.size === 0;
  const liveDocs = new Set(graph.nodes.map(node => node.docPath.replace(/\\/g, "/")));

  const sources = new Set<string>();
  const targets = new Set<string>();
  const linkMap = new Map<string, ProjectedDocLink>();

  for (const link of relatedDocLinks) {
    if (!link.sourceId || !link.targetPath) continue;
    if (liveDocs.has(link.targetPath.replace(/\\/g, "/"))) continue;

    if (isRelatedDocId(link.sourceId)) {
      const sourceDoc = link.sourceId.slice(RELATED_DOC_PREFIX.length);
      if (liveDocs.has(sourceDoc.replace(/\\/g, "/"))) continue;
      sources.add(sourceDoc);
    } else if (!allowedSources.has(link.sourceId)) {
      if (docsOnly && knownFiles.has(link.sourceId)) targets.add(link.targetPath);
      continue;
    }

    targets.add(link.targetPath);
    const docId = relatedDocNodeId(link.targetPath);
    const pair = link.direction === "cited-by"
      ? { source: docId, target: link.sourceId, kind: "cited-by" as const }
      : { source: link.sourceId, target: docId, kind: "related-doc" as const };
    const key = `${pair.kind}|${pair.source}|${pair.target}`;
    const existing = linkMap.get(key);
    if (existing) {
      existing.referenceCount += 1;
    } else {
      linkMap.set(key, { ...pair, referenceCount: 1 });
    }
  }

  const seenDocs = new Set<string>();
  const nodes: ExplorerNodePayload[] = [];
  for (const docPath of [...sources, ...targets]) {
    const nodeId = relatedDocNodeId(docPath);
    if (seenDocs.has(nodeId) || knownFiles.has(nodeId)) continue;
    seenDocs.add(nodeId);
    nodes.push({
      id: nodeId,
      name: docPath.split("/").pop() ?? docPath,
      codePath: docPath,
      codeRelativePath: docPath,
      docPath,
      docRelativePath: docPath,
      archetype: "related-doc",
      publicSymbols: [],
      dependencies: [],
      dependents: [],
      missingDependencies: []
    });
  }

  const validEndpoints = new Set<string>([...allowedSources, ...seenDocs]);
  const links = [...linkMap.values()].filter(link => validEndpoints.has(link.source) && validEndpoints.has(link.target));

  return { nodes, links };
}

/**
 * Returns `graph` augmented with projected `related:*` document nodes and citation links.
 * Preserves `graph.stats` unchanged and returns `graph` as-is when no documents are projected.
 */
export function withRelatedDocuments(
  graph: ExplorerGraphPayload,
  relatedDocLinks: readonly RelatedDocLink[] | undefined
): ExplorerGraphPayload {
  const projected = projectRelatedDocuments(graph, relatedDocLinks);
  if (projected.nodes.length === 0 && projected.links.length === 0) {
    return graph;
  }
  return {
    nodes: [...graph.nodes, ...projected.nodes],
    links: [...graph.links, ...projected.links],
    stats: graph.stats
  };
}

/**
 * Resolve a link endpoint to its node ID string.
 * Handles both string IDs and object references.
 */
export const resolveLinkEndpoint = (endpoint: ExplorerLinkPayload["source"]): string => {
  if (typeof endpoint === "string") {
    return endpoint;
  }
  if (endpoint && typeof endpoint === "object" && "id" in endpoint) {
    const candidate = endpoint.id;
    if (typeof candidate === "string") {
      return candidate;
    }
  }
  return "";
};

/**
 * Escape HTML special characters for safe rendering.
 */
export const escapeHtml = (str: string): string => {
  return str.replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c] || c));
};
