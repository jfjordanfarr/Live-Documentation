/**
 * Builds the filtered, counted 3D spatial graph shared by the live WebGL view
 * and headless layout reports, including related-document citations and the
 * collapsed directory-hub tree for Structure layout.
 *
 * Computes shortest disambiguated sphere labels in a single pass over all path
 * endings so large repositories avoid quadratic naming overhead on startup.
 */

import type { RelatedDocLink } from "../../shared/staticExplorerData";
import type { ExplorerGraphPayload, ExplorerLinkKind, ExplorerNodePayload } from "../../shared/types";
import { isDocumentArchetypeLike, projectRelatedDocuments } from "../graph-helpers";
import type { SpatialLayout } from "../types";
import { fileConnections, type FileConnection } from "./fileConnections";
import { nodeScaleReferenceOf, type NodeScaleReference } from "./forceGraphNodeScale";
import { parentDirectory } from "./localView/directory-bands";

/** A source file, a related document or, in the structure layout, a directory hub derived from their paths. */
export interface SpatialGraphNode extends ExplorerNodePayload {
  directoryPath?: string;
  /** Number of filtered source files below this directory, at every depth. */
  directoryFileCount?: number;
  /** Number of filtered document files below this directory, at every depth (kept separate from `directoryFileCount`). */
  directoryDocCount?: number;
  /** A directory shell's count of the hidden files it holds, in the 3D picture alone (2026-11-05). */
  shellFiles?: number;
  /** A directory shell's radius, its files' true size (2026-11-06). */
  shellBody?: number;
  /** Corpus-level positive medians computed once from unfiltered scan files so sizes never jump on pin/hop/filter (2026-12-07). */
  scaleRef?: NodeScaleReference;
}

/**
 * Containment is distinct from a documented reference and never contributes to coupling counts; a document's citation
 * of a file (`cited-by`) is told from a file's citation of a document (`related-doc`).
 */
export type SpatialLinkKind = ExplorerLinkKind | "containment" | "cited-by";

/** Stable directory identity outside the source-file namespace. */
export const directoryNodeId = (directory: string): string => `directory:${directory}`;

/** A filtered, counted spatial graph, before the simulation adds positions. */
export interface SpatialGraphData {
  nodes: SpatialGraphNode[];
  links: FileConnection<SpatialLinkKind>[];
}

/**
 * Build the spatial graph the 3D page and the headless command share: the filtered files with their counted reference
 * pairs and, with the documentation overlay, the related documents. A document a file cites is drawn from the file to
 * the document (`related-doc`); a document that cites the file is drawn from the document to the file (`cited-by`,
 * 2026-10-22), so that the line's direction is the citation's, and the two are counted apart even between one pair. In
 * the structure layout (2026-10-14) every file and document also hangs from its directory's hub and every hub from its
 * parent's, up to the scan root, by one containment link each; the reference pairs stay in the data so that they can be
 * drawn on demand, and which links pull is the layout's to say. A hub that holds nothing but one child hub collapses
 * into it, as the 2D bands collapse such chains; the scan root stands whatever it holds.
 */
export function spatialGraphOf(graph: ExplorerGraphPayload, include: (node: ExplorerNodePayload) => boolean,
  relatedDocLinks: readonly RelatedDocLink[] = [], layout: SpatialLayout = "flow", rootName = "."): SpatialGraphData {
  const scaleRef = nodeScaleReferenceOf(graph.nodes);
  const nodes: SpatialGraphNode[] = graph.nodes.filter(include).map(node => ({ ...node, scaleRef }));
  const allowed = new Set(nodes.map(node => node.id));
  const id = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
  const links = graph.links.filter(link => allowed.has(id(link.source)) && allowed.has(id(link.target)))
    .map(link => ({ ...link, source: id(link.source), target: id(link.target) }));
  const projectedDocs = projectRelatedDocuments(graph, relatedDocLinks, { allowedSources: allowed });
  for (const docNode of projectedDocs.nodes) {
    if (allowed.has(docNode.id)) continue;
    nodes.push({ ...docNode });
    allowed.add(docNode.id);
  }
  const codeLinks = links.filter(link => link.kind !== "related-doc" && link.kind !== "cited-by");
  const graphDocLinks = links.filter(link => link.kind === "related-doc" || link.kind === "cited-by");
  const pairs: FileConnection<SpatialLinkKind>[] = fileConnections(codeLinks);
  const docPairMap = new Map<string, FileConnection<SpatialLinkKind>>();
  const addDocPair = (source: string, target: string, kind: "related-doc" | "cited-by", count: number): void => {
    const key = `${kind}|${source}|${target}`;
    const existing = docPairMap.get(key);
    if (existing) {
      existing.count += count;
      existing.forward += count;
    } else {
      docPairMap.set(key, { source, target, kind, count, forward: count, backward: 0 });
    }
  };
  for (const link of graphDocLinks) {
    addDocPair(link.source, link.target, link.kind as "related-doc" | "cited-by", link.referenceCount ?? 1);
  }
  for (const link of projectedDocs.links) {
    addDocPair(link.source, link.target, link.kind, link.referenceCount);
  }
  pairs.push(...docPairMap.values());
  if (layout === "structure") {
    const hubs = new Map<string, SpatialGraphNode>();
    const children = new Map<string, Set<string>>();
    const members = new Map<string, string[]>();

    function hubOf(path: string): SpatialGraphNode {
      const existing = hubs.get(path);
      if (existing) return existing;
      const hub: SpatialGraphNode = {
        id: directoryNodeId(path),
        name: path.split("/").pop() || rootName,
        codePath: path,
        codeRelativePath: path,
        archetype: "directory",
        directoryPath: path,
        directoryFileCount: 0,
        directoryDocCount: 0,
        publicSymbols: [],
        dependencies: [],
        dependents: [],
        missingDependencies: []
      };
      hubs.set(path, hub);
      children.set(path, new Set());
      members.set(path, []);
      if (path !== "") children.get(hubOf(parentDirectory(path)).directoryPath!)!.add(path);
      return hub;
    }

    for (const node of nodes) {
      const parent = hubOf(parentDirectory(node.codeRelativePath));
      members.get(parent.directoryPath!)!.push(node.id);
      for (let path = parent.directoryPath!; ; path = parentDirectory(path)) {
        const hub = hubs.get(path)!;
        if (isDocumentArchetypeLike(node.archetype)) hub.directoryDocCount = (hub.directoryDocCount ?? 0) + 1;
        else hub.directoryFileCount = (hub.directoryFileCount ?? 0) + 1;
        if (path === "") break;
      }
    }
    // A chain of hubs with nothing of their own stands as its deepest hub, named by the whole chain, deepest first so
    // that a longer chain collapses step by step.
    const deepestFirst = [...hubs.keys()].filter(path => path !== "").sort((a, b) => b.split("/").length - a.split("/").length);
    for (const path of deepestFirst) {
      const below = children.get(path)!;
      if (below.size !== 1 || members.get(path)!.length) continue;
      const [child] = below;
      const survivor = hubs.get(child)!;
      survivor.name = `${hubs.get(path)!.name}/${survivor.name}`;
      const siblings = children.get(parentDirectory(path))!;
      siblings.delete(path);
      siblings.add(child);
      hubs.delete(path);
      children.delete(path);
      members.delete(path);
    }
    for (const [path, hub] of hubs) {
      for (const child of children.get(path)!) pairs.push({ source: hub.id, target: hubs.get(child)!.id, kind: "containment", count: 1, forward: 1, backward: 0 });
      for (const member of members.get(path)!) pairs.push({ source: hub.id, target: member, kind: "containment", count: 1, forward: 1, backward: 0 });
    }
    nodes.push(...hubs.values());
  }
  return { nodes, links: pairs };
}

/** What a sphere's label reads of its node: a hub's directory, a file's name and path. */
export type LabelledNode = Pick<SpatialGraphNode, "id" | "name" | "codeRelativePath" | "directoryPath">;

/**
 * The name each sphere's label shows, by node id: a directory hub its path, the root its display name; a file its name,
 * or, when another node in the picture has that name, the shortest ending of its path that no other node's path ends
 * with, up to its whole path. The names and every path ending are counted once, so that naming the T3 bundle's 21,720
 * files costs a tenth of a second where asking every file about every other cost seventeen (measured 2026-10-27).
 * For a directory landmark, shorten a long path to its distinguishing folder and filename when still unambiguous.
 */
export function labelNamesOf(
  nodes: readonly LabelledNode[],
  landmarks?: ReadonlySet<string>,
  universe?: readonly LabelledNode[]
): Map<string, string> {
  const names = new Map<string, number>(), endings = new Map<string, number>();
  const short = landmarks?.size ? new Map<string, number>() : null;
  const count = (map: Map<string, number>, key: string): void => { map.set(key, (map.get(key) ?? 0) + 1); };
  const counted = universe ? new Set<string>() : null;
  const record = (node: LabelledNode): void => {
    count(names, node.name);
    const parts = node.codeRelativePath.split("/");
    for (let length = 1; length <= parts.length; length++) count(endings, parts.slice(-length).join("/"));
    if (short) for (const folder of parts.slice(0, -2)) count(short, `${folder}/…/${parts.at(-1)}`);
  };
  for (const node of nodes) {
    counted?.add(node.id);
    record(node);
  }
  if (universe && counted) {
    for (const node of universe) {
      if (node.directoryPath !== undefined || counted.has(node.id)) continue;
      counted.add(node.id);
      record(node);
    }
  }
  return new Map(nodes.map(node => {
    if (node.directoryPath !== undefined) return [node.id, node.directoryPath || node.name || "."];
    let name = node.name;
    if ((names.get(name) ?? 0) > 1) {
      const parts = node.codeRelativePath.split("/");
      for (let length = 2; length <= parts.length; length++) {
        name = parts.slice(-length).join("/");
        if ((endings.get(name) ?? 0) > 1) continue;
        if (length >= 4 && short && landmarks?.has(node.id)) {
          const candidate = `${parts.at(-length)}/…/${parts.at(-1)}`;
          if (short.get(candidate) === 1) name = candidate;
        }
        break;
      }
    }
    return [node.id, name];
  }));
}
