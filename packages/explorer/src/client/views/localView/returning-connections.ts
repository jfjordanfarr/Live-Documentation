/**
 * Finds the connections a 2D picture draws against its reading order because
 * the files use one another, maps their number to the strength of the 3D
 * button's cue, and routes hover arcs cleanly over intervening cards.
 *
 * The lines, the cards' feet and the 3D button all count from here, so that
 * they always agree. A file's references to itself and two documents that cite
 * each other never count.
 */

import type { ExplorerLinkPayload } from "../../../shared/types";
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

/** One line between two things of a held picture: `from` offers what `to` uses. */
interface HeldLine { from: string; to: string; links: readonly ExplorerLinkPayload[] }

const fileOf = (endpoint: string | { id: string }): string => typeof endpoint === "string" ? endpoint : endpoint.id;

/**
 * The references among what is held that run against the reading order because their files use one another. Where a
 * thing stands is the person's doing and says nothing about the code, so a line that only leads leftward is no return.
 * Two files that use each other cannot each stand left of the other: of their two lines, the one whose offering end
 * stands right of the using end, or below it in one column, is the way back.
 */
export function returningReferences(lines: readonly HeldLine[], boxes: ReadonlyMap<string, { left: number; top: number; width: number; height: number }>): Set<ExplorerLinkPayload> {
  const uses = new Map<string, Set<string>>();
  for (const line of lines) for (const link of line.links) {
    if (isDocCitation(link.kind)) continue;
    const user = fileOf(link.source), offers = fileOf(link.target);
    (uses.get(user) ?? uses.set(user, new Set()).get(user)!).add(offers);
  }
  const reaches = (start: string, end: string): boolean => {
    const seen = new Set([start]), waiting = [start];
    for (let file = waiting.pop(); file !== undefined; file = waiting.pop()) for (const next of uses.get(file) ?? []) {
      if (next === end) return true;
      if (!seen.has(next)) { seen.add(next); waiting.push(next); }
    }
    return false;
  };
  const returning = new Set<ExplorerLinkPayload>();
  for (const line of lines) {
    const from = boxes.get(line.from), to = boxes.get(line.to);
    if (!from || !to) continue;
    if (from.left < to.left + to.width && !(from.left + from.width > to.left && from.top > to.top)) continue;
    for (const link of line.links) {
      const user = fileOf(link.source), offers = fileOf(link.target);
      if (!isDocCitation(link.kind) && user !== offers && reaches(offers, user)) returning.add(link);
    }
  }
  return returning;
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
