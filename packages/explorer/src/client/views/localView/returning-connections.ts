/**
 * Counts 2D Local Map connections that run against left-to-right flow (drawn
 * cycle returns and folded hub cycles), maps that count to the 3D button's cue
 * strength, and routes hover arcs cleanly over intervening cards.
 *
 * Shared by card cycle footers and the 3D perspective button so both surfaces
 * always report the same count, excluding self-loops and bidirectional
 * documentation citations.
 */

import { greedyOrder, priceOf } from "./cycle-order";
import { linksOf } from "./directory-flow";
import type { LocalEdge } from "./types";

/**
 * The connections a 2D picture draws against its left-to-right order: the references between two different files that
 * the ranking reads backward, each a cycle's feedback, drawn as laces at its two pins with its whole route on hover. A
 * card's foot says how many touch the card ("6 connections return in a cycle"), and the 3D button lights for the
 * picture's number of them (2026-11-15). Both come from here, so that the cards and the button cannot disagree.
 */
export interface ReturningConnections {
  /** Every returning reference the picture draws, once each. */
  edges: LocalEdge[];
  /** How many connections they are, a pair line counted by the links it stands for: the picture's number, the button's. */
  total: number;
  /** The returning references at each file, at either of their two ends: a card's foot. */
  byFile: Map<string, LocalEdge[]>;
}

/** Whether a link represents a hand-authored documentation citation rather than a code dependency. */
const isDocCitation = (kind: string | undefined): boolean => kind === "related-doc" || kind === "cited-by";

/**
 * The returning references among `links`: each code dependency that runs between two different files, that `isBack`
 * says the ranking reads backward, and that `drawn` says the picture draws. A file's references to itself, its laces
 * within one card, join no two files and never count; mutual documentation citations (`related-doc` / `cited-by`) are
 * bidirectional cross-links rather than code dependency cycles and never trigger the 3D cycle cue.
 */
export function returningConnections(
  links: readonly LocalEdge[],
  isBack: (edge: LocalEdge) => boolean,
  drawn: (edge: LocalEdge) => boolean = () => true
): ReturningConnections {
  const edges = links.filter(edge => edge.sourceId !== edge.targetId && !isDocCitation(edge.kind) && isBack(edge) && drawn(edge));
  const byFile = new Map<string, LocalEdge[]>();
  for (const edge of edges) for (const id of [edge.sourceId, edge.targetId]) (byFile.get(id) ?? byFile.set(id, []).get(id)!).push(edge);
  return { edges, total: connectionCount(edges), byFile };
}

/** How many connections the given references are, a pair line counted by the links it stands for. */
export function connectionCount(edges: readonly LocalEdge[]): number {
  return edges.reduce((sum, edge) => sum + linksOf(edge), 0);
}

/** How strongly the 3D button calls: not at all, for some connections drawn against the order, or for many. */
export type BackwardStrength = "none" | "some" | "many";

/** The strengths, weakest first. */
export const BACKWARD_STRENGTHS: readonly BackwardStrength[] = ["none", "some", "many"];

/**
 * The fewest connections drawn against the order for which the 3D button calls at its stronger strength. Set on
 * 2026-11-15 from how often pictures light the cue: of 161 files each opened alone (every file of this repository's
 * Local Map folder, 59 spread over its packages, every file of the estate sample), 143 drew none, 14 drew one to four,
 * 4 drew five to nine (branch-renderer.ts and forceGraphScope.ts 8, core.ts 7, controller.ts 6) and none drew ten or
 * more. Five sets the stronger call on the few pictures that strain most, the owner's branch-renderer.ts among them.
 */
export const MANY_BACKWARD = 5;

/** The 3D button's strength for a picture's number of connections drawn against its left-to-right order. */
export function backwardStrength(count: number): BackwardStrength {
  return count >= MANY_BACKWARD ? "many" : count > 0 ? "some" : "none";
}

/** What {@link foldedCycleConnections} reads to detect genuine cycles hidden inside folded hub folders. */
export interface FoldedCycleInput {
  /** Files the hub fold folded around (the pinned/subject files when folding is active). */
  foldedAround: ReadonlySet<string>;
  /** Files currently drawn as cards in the picture; any neighbor outside this set was folded away. */
  drawnFiles: ReadonlySet<string>;
  /** Inter-file links of the graph currently shown (`source` uses `target`). */
  links: readonly { source: string | { id: string }; target: string | { id: string }; kind?: string }[];
  /** Display-filter predicate; defaults to including every file. */
  include?: (nodeId: string) => boolean;
}

/**
 * Returning references hidden when hub folding folds a cyclic file's neighbors into closed folders or cells (2026-12-05).
 * Only a strongly connected component (cycle) inside the filtered 1-hop neighborhood that contains BOTH a folded-around
 * file AND at least one undrawn (folded) neighbor counts: pure leaf/type hubs (e.g. `types.ts`, whose consumers may have
 * cycles among themselves without involving the hub) return 0, and cycles whose members are already drawn as cards return 0.
 * Mutual documentation citations (`related-doc` / `cited-by`) are excluded so documented leaf hubs never raise false alarms.
 * Counts returning references with the provider-first weighted greedy order (`greedyOrder`).
 */
export function foldedCycleConnections(input: FoldedCycleInput): number {
  const { foldedAround, drawnFiles, links, include } = input;
  if (!foldedAround.size) return 0;
  const endpointOf = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;
  const neighborhood = new Set<string>(foldedAround);
  for (const link of links) {
    if (isDocCitation(link.kind)) continue;
    const source = endpointOf(link.source), target = endpointOf(link.target);
    if (source === target) continue;
    if (foldedAround.has(source) && (!include || include(target) || foldedAround.has(target))) neighborhood.add(target);
    if (foldedAround.has(target) && (!include || include(source) || foldedAround.has(source))) neighborhood.add(source);
  }
  const ids = [...neighborhood].sort();
  const successors = new Map(ids.map(id => [id, new Set<string>()]));
  const referencesOf = new Map<string, number>();
  for (const link of links) {
    if (isDocCitation(link.kind)) continue;
    const source = endpointOf(link.source), target = endpointOf(link.target);
    if (source === target || !neighborhood.has(source) || !neighborhood.has(target)) continue;
    // Provider-first: `source` uses `target`, so the flow edge runs from `target` (provider) to `source` (consumer).
    successors.get(target)!.add(source);
    const pair = `${target}\0${source}`;
    referencesOf.set(pair, (referencesOf.get(pair) ?? 0) + 1);
  }
  const index = new Map<string, number>(), low = new Map<string, number>();
  const stack: string[] = [], onStack = new Set<string>(), components: string[][] = [];
  const visit = (id: string): void => {
    index.set(id, index.size); low.set(id, index.get(id)!); stack.push(id); onStack.add(id);
    for (const next of successors.get(id)!) {
      if (!index.has(next)) { visit(next); low.set(id, Math.min(low.get(id)!, low.get(next)!)); }
      else if (onStack.has(next)) low.set(id, Math.min(low.get(id)!, index.get(next)!));
    }
    if (low.get(id) === index.get(id)) {
      const component: string[] = [];
      let member: string;
      do { member = stack.pop()!; onStack.delete(member); component.push(member); } while (member !== id);
      components.push(component);
    }
  };
  for (const id of ids) if (!index.has(id)) visit(id);
  let total = 0;
  for (const members of components) {
    if (members.length < 2) continue;
    if (!members.some(id => foldedAround.has(id)) || !members.some(id => !drawnFiles.has(id))) continue;
    const files = [...members].sort();
    const weight = files.map(provider => files.map(consumer => referencesOf.get(`${provider}\0${consumer}`) ?? 0));
    const order = greedyOrder(weight, true);
    total += priceOf(order, weight, order).backward;
  }
  return total;
}

/** A box the map lays out, a card's or a closed directory's, in the wires' frame. */
export interface LaidBox {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** How far a returning connection's route keeps from the boxes it passes over, and how far it turns out from its pins. */
export const RETURN_CLEARANCE = 12;

/**
 * A returning connection's route while a hover keeps it (2026-11-19): from the offering file's pin, out to the right of
 * its card, up and back over every box between the two pins, and down into the using file's pin from the left, so that
 * it crosses no card and no name. Until then it was the one curve from pin to pin, which crossed both cards, and once the
 * hubs stood at the names it struck both names through; a line through a name reads as its deletion. Running backward
 * above the picture it reads as the cycle's way back and cannot be taken for a forward wire, which runs left to right
 * between columns. The run stands `RETURN_CLEARANCE` above the highest box that a run at its height would meet between
 * the turns; a box above that height meets no run and does not lift it.
 */
export function returnRoute(from: { x: number; y: number }, to: { x: number; y: number }, boxes: readonly LaidBox[]): string {
  const turn = RETURN_CLEARANCE * 4 / 3;
  const left = Math.min(from.x, to.x) - RETURN_CLEARANCE, right = Math.max(from.x, to.x) + RETURN_CLEARANCE;
  const across = boxes.filter(box => box.right > left && box.left < right);
  let y = Math.min(from.y, to.y);
  for (let lifted = true; lifted;) {
    lifted = false;
    for (const box of across) {
      if (box.top - RETURN_CLEARANCE < y && box.bottom + RETURN_CLEARANCE > y) { y = box.top - RETURN_CLEARANCE; lifted = true; }
    }
  }
  return `M ${from.x} ${from.y} C ${from.x + turn} ${from.y} ${from.x + turn} ${y} ${from.x} ${y} L ${to.x} ${y} C ${to.x - turn} ${y} ${to.x - turn} ${to.y} ${to.x} ${to.y}`;
}
