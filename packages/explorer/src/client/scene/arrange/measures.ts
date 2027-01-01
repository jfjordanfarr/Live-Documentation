/**
 * @file measures.ts
 * @description What is measured of a system's files before they are placed: how large each is, by what it offers and its
 * bytes, as in the Explorer; how much it is used, which is the cloud round it; and how often each two use one another.
 */
import { graphCommunities } from "@live-documentation/engine/live-docs/communities";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { nodeRadiusMultiplier, nodeScaleReferenceOf } from "../../views/forceGraphNodeScale";
import type { Tie } from "./grow";

/** What is measured of every file: how large it is drawn, how many use it, which cloud it belongs to, and whom it is tied to. */
export interface Measures { radius: Map<string, number>; /** Files that use it. */ usedBy: Map<string, number>; cloud: Map<string, number>; ties: Tie[]; uses: Map<string, Map<string, number>>; cloudOf: Map<string, number>; /** How large a file with so many names and bytes is drawn beside these, as on a day when it was smaller. */ sizeThen: (path: string, names: number, bytes: number | undefined) => number }
/** The radius of a file that offers nothing, as in the Explorer. */
const SMALLEST = 4;
/** How far a file's cloud stands out from it: nothing for one that nobody uses, and as much again for each doubling. */
export const cloudAt = (users: number): number => 1.5 * Math.log2(1 + users);

/** Which files belong together by use alone, as `inspect --communities` says it: a number for each group. */
export const cloudsIn = (graph: LiveDocGraph): Map<string, number> => new Map(graphCommunities(graph).mainComponent.communities.flatMap((cloud, i) => cloud.files.map(file => [file, i] as const)));

/** Measures a whole scan. */
export function measuresOf(graph: LiveDocGraph): Measures {
  const files = Object.entries(graph.files), scaled = new Map(files.map(([path, file]) => [path, { publicSymbols: file.symbols.map(symbol => symbol.name), fileBytes: file.fileBytes, archetype: file.archetype }])), reference = nodeScaleReferenceOf([...scaled.values()]);
  const uses = new Map<string, Map<string, number>>(files.map(([path]) => [path, new Map()])), both = new Map<string, Tie>(), users = new Map<string, number>(files.map(([path]) => [path, 0]));
  for (const [a, file] of files) {
    const own = uses.get(a)!; for (const to of file.outbound) if (to !== a && uses.has(to)) own.set(to, 0); for (const edge of file.edges) if (edge.to !== undefined && own.has(edge.to)) own.set(edge.to, own.get(edge.to)! + 1);
    for (const [b, n] of own) { const count = Math.max(1, n); own.set(b, count); users.set(b, users.get(b)! + 1); const key = a < b ? `${a}\0${b}` : `${b}\0${a}`, tie = both.get(key) ?? { a: a < b ? a : b, b: a < b ? b : a, count: 0, up: 0 }; tie.count += count; tie.up += a < b ? count : -count; both.set(key, tie); }
  }
  return {
    radius: new Map([...scaled].map(([path, node]) => [path, SMALLEST * nodeRadiusMultiplier(node, reference)])), usedBy: users, cloud: new Map([...users].map(([path, n]) => [path, cloudAt(n)])), ties: [...both.values()], uses,
    cloudOf: cloudsIn(graph), sizeThen: (path, names, fileBytes) => SMALLEST * nodeRadiusMultiplier({ publicSymbols: [], symbolCount: names, fileBytes, archetype: graph.files[path]?.archetype }, reference)
  };
}
