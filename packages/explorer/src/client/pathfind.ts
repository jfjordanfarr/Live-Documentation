/**
 * Resolve the newest pin and its destination on the displayed scan or historical moment.
 * The engine answers in the order asked. The Local Map draws provider first, reflecting
 * the layout when the starting file consumes the next one.
 */
import {
  neighboursOf, reachFrom, routeBetween, symbolReach, type Neighbours, type PathEnd, type PathGraph, type Route
} from "@live-documentation/engine/live-docs/pathfind";

import type { ExplorerLinkPayload, ExplorerNodePayload } from "../shared/types";
import { endFiles, type PathGround } from "./history/moment-paths";
import type { RetainedItem } from "./views/retained-state";

/** A file on the route and the row, if any, supported by its incident references. */
export interface PathHop {
  nodeId: string;
  node: ExplorerNodePayload;
  symbol?: string;
}

/** The route and its limits. The unproved parts refer to the order asked, even when the map is mirrored. */
export interface PathfindResult extends Pick<Route, "match" | "unproved"> {
  drawn: PathHop[];
  against: boolean;
  repeatedFile: boolean;
  searchedNodes: number;
  maxDepthReached: boolean;
}

/** File counts in both directions. From a named row a continuous path takes precedence over a file path. */
export interface Reach {
  /** Users of the start, in the default drawing order. */
  forward: Map<string, number>;
  /** Dependencies of the start. */
  reverse: Map<string, number>;
  /** Only the destination suggestions need the more expensive walk over rows. */
  named?: () => Pick<Reach, "forward" | "reverse"> & {
    returning?: { nodeId: string; symbols: Set<string> };
  };
  /** A nested destination changes which files the start stands for. Its distance is a separate question. */
  within?: ReadonlySet<string>;
}

/** The two readings of the bundle's links: a file's dependents, and the files it depends on. */
export interface Adjacency {
  /** The files that depend on a file: the direction the map draws. */
  dependents: Neighbours;
  /** The files a file depends on. */
  dependencies: Neighbours;
}

function endpointId(endpoint: ExplorerLinkPayload["source"]): string {
  return typeof endpoint === "string" ? endpoint : endpoint.id;
}

/** The links read both ways. A link runs from the file that depends to the file it depends on. */
export function adjacencyOf(links: readonly ExplorerLinkPayload[]): Adjacency {
  const dependents = new Map<string, Set<string>>();
  const dependencies = new Map<string, Set<string>>();
  const add = (map: Map<string, Set<string>>, key: string, value: string): void => {
    let set = map.get(key);
    if (!set) {
      set = new Set();
      map.set(key, set);
    }
    set.add(value);
  };
  for (const link of links) {
    const dependent = endpointId(link.source);
    const dependency = endpointId(link.target);
    add(dependents, dependency, dependent);
    add(dependencies, dependent, dependency);
  }
  const none: string[] = [];
  return {
    dependents: id => dependents.get(id) ?? none,
    dependencies: id => dependencies.get(id) ?? none
  };
}

/** The scan already has both adjacency lists. A past moment holds only links between files. */
function graphOf(ground: PathGround): PathGraph {
  if (ground.graph) return ground.graph;
  const { dependencies, dependents } = adjacencyOf(ground.links);
  return { outbound: dependencies, inbound: dependents };
}

function endpoint(item: RetainedItem, ground: PathGround): PathEnd {
  const files = endFiles(item, ground);
  if (item.kind === "pin" && item.pin.symbol !== "*" && files.length) {
    return { codePath: files[0], symbol: item.pin.symbol };
  }
  return { files };
}

/** Turn the engine's ordered steps into cards, never crediting a row just because the person asked about it. */
export function findPath(origin: RetainedItem, target: RetainedItem, ground: PathGround, maxHops = Infinity): PathfindResult {
  const result = routeBetween(graphOf(ground), endpoint(origin, ground), endpoint(target, ground), undefined, maxHops);
  const against = result.match !== "none" && result.direction === "outbound";
  const drawn = result.steps.map(({ codePath: nodeId, symbol }) => ({ nodeId, node: ground.nodesById.get(nodeId)!, symbol }));
  if (against) drawn.reverse();
  return {
    drawn, against, match: result.match, unproved: result.unproved,
    repeatedFile: new Set(drawn.map(hop => hop.nodeId)).size !== drawn.length,
    searchedNodes: result.search?.visited.size ?? 0,
    maxDepthReached: result.search?.frontier.some(stop => stop.reason === "max-depth") ?? false
  };
}

/** The destination distances, in files. One walk per direction and kind, never one per search result. */
export function reachOf(origin: RetainedItem, ground: PathGround): Reach {
  const graph = graphOf(ground);
  const start = endpoint(origin, ground);
  const from = "files" in start ? start.files : [start.codePath];
  const files = (hops: Map<string, number>): Map<string, number> => {
    for (const [id, count] of hops) hops.set(id, count + 1);
    return hops;
  };
  const reach: Reach = {
    forward: files(reachFrom(from, neighboursOf(graph, "inbound"))),
    reverse: files(reachFrom(from, neighboursOf(graph, "outbound")))
  };
  if (from.length > 1) reach.within = new Set(from);
  if (start.symbol !== undefined && "files" in graph) {
    reach.named = () => {
      const forward = symbolReach(graph, start, "inbound");
      const reverse = symbolReach(graph, start, "outbound");
      const symbols = new Set([...forward.returns, ...reverse.returns]);
      return {
        forward: files(forward.files), reverse: files(reverse.files),
        returning: symbols.size ? { nodeId: start.codePath, symbols } : undefined
      };
    };
  }
  return reach;
}

/**
 * The references between the files of a drawn path that run against it: an
 * earlier file, which the picture shows offering, depending on a later one.
 * The path drawer leaves them out, so the bar counts them aloud.
 */
export function referencesAgainstPath(pathNodeIds: readonly string[], links: ExplorerLinkPayload[]): number {
  const position = new Map(pathNodeIds.map((id, index) => [id, index] as const));
  let count = 0;
  for (const link of links) {
    const dependent = position.get(endpointId(link.source));
    const dependency = position.get(endpointId(link.target));
    if (dependent !== undefined && dependency !== undefined && dependent < dependency) {
      count += link.referenceCount ?? 1;
    }
  }
  return count;
}
