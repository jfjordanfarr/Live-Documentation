/**
 * Shared graph derivations used across Explorer views: test and documentation
 * coverage maps, related-document node/link projection, link-endpoint
 * resolution, HTML escaping, and typed input lookup.
 *
 * Projecting hand-authored Markdown documents into graph nodes lives here as a
 * single rule so 2D and 3D views assign identical `related:` IDs and links.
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
 * File extensions for non-code configuration and project manifests (e.g. `tests/tsconfig.json`, `.csproj`,
 * `.props`). A config file inside `tests/` may keep the `"test"` archetype, yet extending a shared base config
 * like `tsconfig.base.json` does not constitute automated test coverage of that base config.
 */
const NON_CODE_CONFIG_EXTENSIONS = new Set([
  ".json", ".jsonc", ".csproj", ".vbproj", ".fsproj", ".sln", ".slnx",
  ".props", ".targets", ".config", ".toml", ".yaml", ".yml"
]);

function isNonCodeConfigFile(node: ExplorerNodePayload): boolean {
  const path = (node.codeRelativePath || node.id || "").toLowerCase();
  const dot = path.lastIndexOf(".");
  return dot >= 0 && NON_CODE_CONFIG_EXTENSIONS.has(path.slice(dot));
}

/**
 * Build a map of implementation node IDs to their covering test nodes.
 * 
 * A test "covers" an implementation if there's a link from a code test file → non-test target.
 * Non-code configuration manifests inside test directories (such as `tests/tsconfig.json` extending
 * `tsconfig.base.json`) do not grant `Test-backed` coverage.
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
  const coveringTestIds = new Set<string>();
  graphData.nodes.forEach(node => {
    if (isTestNode(node)) {
      testIds.add(node.id);
      if (!isNonCodeConfigFile(node)) {
        coveringTestIds.add(node.id);
      }
    }
  });

  if (coveringTestIds.size === 0) {
    return coverage;
  }

  graphData.links.forEach(link => {
    const sourceId = resolveLinkEndpoint(link.source);
    const targetId = resolveLinkEndpoint(link.target);
    if (!coveringTestIds.has(sourceId) || sourceId === "" || targetId === "") {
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

/** Whether a node archetype represents documentation: a first-class scanned Markdown `document` or a legacy projected `related-doc`. */
export const isDocumentArchetypeLike = (archetype?: string): boolean => {
  const lower = (archetype ?? "").toLowerCase();
  return lower === "document" || lower === "related-doc";
};

/**
 * Build a map of source file IDs to their linked documentation entries (`"cites"` and `"cited-by"`).
 *
 * Derives `Documented` backing marks directly from `graphData.links` (where one endpoint is a document node and the
 * other is a non-document file: `doc -> file` = `"cited-by"`, `file -> doc` = `"cites"`) merged with any legacy
 * `relatedDocLinks`, or from `relatedDocLinks` alone when called with the legacy single-argument signature.
 */
export function buildDocCoverageMap(
  relatedDocLinks: readonly RelatedDocLink[] | undefined
): DocCoverageMap;
export function buildDocCoverageMap(
  graphData: Pick<ExplorerGraphPayload, "links">,
  resolveEndpoint: (endpoint: ExplorerLinkPayload["source"]) => string,
  nodesById: ReadonlyMap<string, Pick<ExplorerNodePayload, "id" | "archetype" | "codeRelativePath">>,
  relatedDocLinks?: readonly RelatedDocLink[]
): DocCoverageMap;
export function buildDocCoverageMap(
  graphOrLinks: Pick<ExplorerGraphPayload, "links"> | readonly RelatedDocLink[] | undefined,
  resolveEndpoint?: (endpoint: ExplorerLinkPayload["source"]) => string,
  nodesById?: ReadonlyMap<string, Pick<ExplorerNodePayload, "id" | "archetype" | "codeRelativePath">>,
  relatedDocLinksArg?: readonly RelatedDocLink[]
): DocCoverageMap {
  const coverage: DocCoverageMap = new Map();
  const record = (codeId: string, docPath: string, direction: "cites" | "cited-by"): void => {
    if (!codeId || !docPath) {
      return;
    }
    let bucket = coverage.get(codeId);
    if (!bucket) {
      bucket = [];
      coverage.set(codeId, bucket);
    }
    if (!bucket.some(existing => existing.path === docPath && existing.direction === direction)) {
      bucket.push({ path: docPath, direction });
    }
  };

  let legacyLinks: readonly RelatedDocLink[] | undefined;
  if (graphOrLinks && !Array.isArray(graphOrLinks) && "links" in graphOrLinks && resolveEndpoint && nodesById) {
    legacyLinks = relatedDocLinksArg;
    for (const link of graphOrLinks.links) {
      const sourceId = resolveEndpoint(link.source);
      const targetId = resolveEndpoint(link.target);
      if (!sourceId || !targetId) {
        continue;
      }
      const sourceNode = nodesById.get(sourceId);
      const targetNode = nodesById.get(targetId);
      const sourceIsDoc = isDocumentArchetypeLike(sourceNode?.archetype) || isRelatedDocId(sourceId);
      const targetIsDoc = isDocumentArchetypeLike(targetNode?.archetype) || isRelatedDocId(targetId);
      if (sourceIsDoc === targetIsDoc) {
        continue;
      }
      if (sourceIsDoc) {
        const docPath = sourceNode ? filePathOf(sourceNode) : filePathOf(sourceId);
        record(targetId, docPath, "cited-by");
      } else {
        const docPath = targetNode ? filePathOf(targetNode) : filePathOf(targetId);
        record(sourceId, docPath, "cites");
      }
    }
  } else {
    legacyLinks = graphOrLinks as readonly RelatedDocLink[] | undefined;
  }

  if (legacyLinks) {
    for (const link of legacyLinks) {
      if (isRelatedDocId(link.sourceId)) {
        continue;
      }
      if (nodesById && isDocumentArchetypeLike(nodesById.get(link.sourceId)?.archetype)) {
        continue;
      }
      record(link.sourceId, link.targetPath, link.direction);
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

  const nodesById = new Map(graph.nodes.map(node => [node.id, node]));
  const knownFiles = new Set(nodesById.keys());
  const allowedSources = options?.allowedSources ?? knownFiles;
  const docsOnly = allowedSources.size === 0
    || [...allowedSources].every(id => isDocumentArchetypeLike(nodesById.get(id)?.archetype));

  const syntheticDocs = new Set<string>();
  const linkMap = new Map<string, ProjectedDocLink>();

  for (const link of relatedDocLinks) {
    if (!link.sourceId || !link.targetPath) continue;

    const targetIsKnownNode = knownFiles.has(link.targetPath);
    let sourceEndpoint = link.sourceId;

    if (isRelatedDocId(link.sourceId)) {
      const sourceDoc = link.sourceId.slice(RELATED_DOC_PREFIX.length);
      if (knownFiles.has(sourceDoc)) {
        sourceEndpoint = sourceDoc;
      } else {
        syntheticDocs.add(sourceDoc);
      }
    } else if (!allowedSources.has(link.sourceId)) {
      if (docsOnly && knownFiles.has(link.sourceId) && !targetIsKnownNode) {
        syntheticDocs.add(link.targetPath);
      }
      continue;
    }

    let targetEndpoint: string;
    if (targetIsKnownNode) {
      if (!allowedSources.has(link.targetPath)) continue;
      targetEndpoint = link.targetPath;
    } else {
      syntheticDocs.add(link.targetPath);
      targetEndpoint = relatedDocNodeId(link.targetPath);
    }

    const pair = link.direction === "cited-by"
      ? { source: targetEndpoint, target: sourceEndpoint, kind: "cited-by" as const }
      : { source: sourceEndpoint, target: targetEndpoint, kind: "related-doc" as const };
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
  for (const docPath of syntheticDocs) {
    const nodeId = relatedDocNodeId(docPath);
    if (seenDocs.has(nodeId) || knownFiles.has(docPath) || knownFiles.has(nodeId)) continue;
    seenDocs.add(nodeId);
    nodes.push({
      id: nodeId,
      name: docPath.split("/").pop() ?? docPath,
      codePath: docPath,
      codeRelativePath: docPath,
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
