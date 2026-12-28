/**
 * Directory shells in the 3D Local Map, experiment 2 of the shrink-wrap work behind the tuning's Group Wrappers
 * (2026-11-05): the files a picture leaves out of a group it partly shows are gathered, by directory, into shells, each
 * one body of the simulation standing for many files, a padded hull a click pops open into its files and the shells of
 * its subdirectories, a balloon full of balloons. The owner, correcting the first experiment's rule that only a
 * disconnected group may be wrapped: "The idea is to abstract a crapton of nodes into fewer ungulfing "nodes" (meshes that
 * wrap those nodes)" ([Turn 11 of the November 5 record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-11)),
 * and on November 4, of what to wrap, "If you think of it more from an optimization perspective (obscuring nodes which
 * aren't part of the hop chain in the current pin set, etc.) the problem of what to wrap and not wrap may resolve more
 * cleanly" ([Turn 17 of the November 3 record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-03/2026-11-03.1.record.md#turn-17--november-4)).
 *
 * The rule here is one of several the owner may compare: a hidden file belongs to the shell of its directory cut to the
 * Shell Depth under the scan root, a directory of fewer than two such files makes none and its one file stands as
 * itself where the shell would stand (2026-11-18), and a popped directory's files are shown while its subdirectories
 * become shells of their own. A shell's wires are its members' references bundled,
 * one wire for each pair of a shown file or shell with a shell, its count the references between them in both
 * directions, so that a route through hidden files still shows as a route through a shell. A shell is drawn over a
 * phantom packing of its members, a deterministic arrangement inside its body, never a layout of the files themselves:
 * the picture simulates the shown files and the shells, never the files the shells hold. Since November 6 the body is
 * the shell's true size and the skin shows within it the units a pop releases, its own files and its subdirectories'
 * balloons, where the pop leaves them; the owner had found the first shells "a replacement for the ring around a single
 * node rather than a computed mesh which is a stand-in for many many many nodes underneath it"
 * ([Turn 3 of the November 6 record](../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-06/2026-11-06.1.record.md#turn-3)).
 *
 * Pure-function module: no DOM, no GPU. The page draws, picks and pops what these functions describe.
 */

import { isDocumentArchetypeLike } from "../graph-helpers";
import type { ForceGraphTuning } from "../types";
import type { FileConnection } from "./fileConnections";
import { seededDirection, spatialNodeRadius, type Placed, type SpatialNode } from "./forceGraphLayout";
import { variantAStructureRootPlaces } from "./forceGraphLayoutVariants";
import { bakeBodySdf, type BodySdfNode, type MembraneEdge } from "./forceGraphMembraneSdf";
import type { EmergentCommunityShell, EmergentSubCommunityShell } from "./forceGraphScope";
import { computeKindWeights, selectDirectionalIndices, unitChamberSdf, type BodyOutlineEdge, type BodyUnit, type ChamberSdfMesh, type GroupMember, type GroupShape, type VeiledBagContents, type VeiledDotSample } from "./forceGraphWrappers";
import { parentDirectory } from "./localView/directory-bands";

/** The id of a directory's shell, outside the files' and the hubs' namespaces. */
export const shellId = (directory: string): string => `shell:${directory}`;

/** The directory a shell stands for, or undefined for an id that is not a shell's. */
export const shellDirectory = (id: string): string | undefined => (id.startsWith("shell:") ? id.slice("shell:".length) : undefined);

/** How many directories deep a path is: none for the scan root, one for `packages`, two for `packages/explorer`. */
export const depthOf = (directory: string): number => (directory === "" ? 0 : directory.split("/").length);

/** A directory cut to its first `depth` directories; a shallower directory is itself. */
export function directoryAt(directory: string, depth: number): string {
  return directory === "" ? "" : directory.split("/").slice(0, depth).join("/");
}

/** One shell: its id, its directory, and the hidden files it holds, in id order. */
export interface DirectoryShell {
  id: string;
  /** The deepest directory that holds all its files: a pop opens it, and its id names it. */
  directory: string;
  /** Its name: the last directory of the cut, and the chain below it that holds nothing else, as a hub's chain is named. */
  name: string;
  files: readonly string[];
}

/** How the hidden files of a picture are held. */
export interface ShellPartition {
  /** Every shell, in directory order. */
  shells: DirectoryShell[];
  /** The hidden files the pops show: a popped directory's own, and a lone file of a subdirectory a pop opened. */
  released: string[];
  /**
   * The files beyond the hops that no shell holds and no pop shows, each the only one of its directory at the cut: drawn
   * as itself, dimmed, where a shell would stand (2026-11-18), as the Structure layout draws a directory of one file as
   * the file (`structureCells`). Until then it was not drawn and a ring on a shown neighbour said so, a second sign beside
   * the shells for one meaning; the owner, of the rings still drawn beside the membranes: "Didn't we replace ringed nodes
   * with membranes?" (Turn 12 of the November 16 record, linked from this file's Live Doc).
   */
  lone: string[];
}

/**
 * Whether a directory is open: popped itself or, at the cut's depth or below it, above a popped directory, in the chain a
 * shell's name collapsed. Above the cut nothing collapses, so that a pop below the scan root opens none of its files.
 */
const openIn = (popped: ReadonlySet<string>, depth: number) => (directory: string): boolean => {
  if (popped.has(directory)) return true;
  if (depthOf(directory) < depth) return false;
  for (const at of popped) if (at.startsWith(`${directory}/`)) return true;
  return false;
};

/** The deepest directory holding every one of these directories. */
function commonDirectory(directories: readonly string[]): string {
  let common = directories[0].split("/");
  for (const directory of directories.slice(1)) {
    const parts = directory.split("/");
    let same = 0;
    while (same < common.length && same < parts.length && common[same] === parts[same]) same++;
    common = common.slice(0, same);
  }
  return common.join("/");
}

/**
 * Partition the hidden files by directory: a file belongs to the shell of its directory cut to `depth`, or, where that
 * directory is open, of its directory cut one deeper, until a directory not open; a file whose own directory is open is
 * released into the picture. A directory of fewer than two such files makes no shell: its file stands lone, unless a
 * pop opened its parent, when it is released with the popped directory's own files, so that a pop loses nothing it held.
 * A shell stands for the deepest directory holding all its files, so that a pop always opens onto more than one thing:
 * this repository's `packages/engine` shell, whose hidden files all lie under `src`, is `engine/src`, and a pop of it
 * opens `src` and the chain above it. Files are given by id with their path.
 */
export function partitionHidden(hidden: ReadonlyArray<{ id: string; path: string }>, depth: number, popped: ReadonlySet<string>, rootName = "."): ShellPartition {
  const paths = new Map(hidden.map(file => [file.id, file.path]));
  return partitionBy(hidden.map(file => file.id), id => paths.get(id), depth, popped, rootName);
}

/** The partition of the files named, each read by its path; a file with none is left out, as a document is. */
function partitionBy(hidden: readonly string[], pathOf: (id: string) => string | undefined, depth: number, popped: ReadonlySet<string>, rootName = "."): ShellPartition {
  if (!Number.isInteger(depth) || depth < 1) throw new Error("A shell's depth is a whole number of directories, at least one.");
  const open = openIn(popped, depth);
  const groups = new Map<string, string[]>(), fromPop = new Set<string>(), released: string[] = [], lone: string[] = [];
  // Where each directory's files go, worked out once a directory: the T3 sample hides 19,398 files in far fewer.
  const placeOf = new Map<string, string | null>();
  const place = (own: string): string | null => {
    let at = directoryAt(own, depth);
    while (open(at) && at !== own) at = directoryAt(own, depthOf(at) + 1);
    if (open(at)) return null;
    if (at !== directoryAt(own, depth)) fromPop.add(at);
    return at;
  };
  for (const id of hidden) {
    const path = pathOf(id);
    if (path === undefined) continue;
    const own = parentDirectory(path);
    let at = placeOf.get(own);
    if (at === undefined) placeOf.set(own, at = place(own));
    if (at === null) { released.push(id); continue; }
    (groups.get(at) ?? groups.set(at, []).get(at)!).push(id);
  }
  // Each cut's directories, for the deepest that holds them all.
  const owns = new Map<string, string[]>();
  for (const [own, at] of placeOf) if (at !== null) (owns.get(at) ?? owns.set(at, []).get(at)!).push(own);
  const shells: DirectoryShell[] = [];
  for (const cut of [...groups.keys()].sort()) {
    const files = groups.get(cut)!;
    // The scope lists each group's files in id order, so a shell of one group needs no sort.
    if (files.some((file, i) => i > 0 && files[i - 1] > file)) files.sort();
    if (files.length < 2) { (fromPop.has(cut) ? released : lone).push(...files); continue; }
    const directory = commonDirectory(owns.get(cut)!);
    const last = cut.split("/").pop() || rootName;
    shells.push({ id: shellId(directory), directory, name: directory === cut ? last : `${last}${directory.slice(cut.length)}`, files });
  }
  shells.sort((a, b) => (a.directory < b.directory ? -1 : a.directory > b.directory ? 1 : 0));
  return { shells, released: released.sort(), lone: lone.sort() };
}

/** A file the shells read: its id and path, and its kind, since a document is never held. */
export interface ShellCandidate {
  id: string;
  codeRelativePath: string;
  archetype?: string;
}

/** What a picture's shells are: the partition, the bundled wires and the counts of what is left out. */
export interface ShellPicture<T extends string = string> extends ShellPartition {
  /**
   * The bundled wires: one for each pair of a shown file or shell with a shell that its members' references join, its
   * ends in id order as a file pair's are, `forward` counting the references the source makes of the target and
   * `backward` the others, `count` their sum.
   */
  wires: FileConnection<T>[];
  /**
   * For each shown, released or lone file, how many of its connected files the picture leaves out: neither shown, nor
   * held by a shell, nor standing lone. Since 2026-11-18 that is only documents beyond the hops shown, which a shell never
   * holds (a kind that is switched off is no node of the graph and is counted by nothing); a file's name
   * counts them in its title, and no ring is drawn for them while the wrappers are on (`ringedSpheres`).
   */
  beyond: Map<string, number>;
  /**
   * The directories asked about whole at zero hops, as drawn (a trial, 2026-11-27): the shells that hold their files,
   * one for each such directory until a pop opens it, and the files of theirs that stand for themselves, which a pop
   * releases, in id order. Empty when none is asked about so.
   */
  pinned: { shells: DirectoryShell[]; standing: string[] };
}

/** A directory asked about whole at zero hops (a trial, 2026-11-27): the files of it the picture holds in its bubble. */
export interface PinnedDirectory {
  directory: string;
  /** Its files the picture asks about, but those asked about directly, which stand for themselves. */
  files: readonly string[];
}

/** What the shells of a picture are read from. */
export interface ShellSource<N extends ShellCandidate, T extends string = string> {
  rootName?: string;
  /** The picture's nodes, or the same by id when the caller has them so. */
  nodes: readonly N[] | ReadonlyMap<string, N>;
  /** The file pairs, each with its counts in both directions, as `spatialGraphOf` gives them. */
  links: readonly FileConnection<T>[];
  /** The ids the picture shows. */
  shown: ReadonlySet<string>;
  /** The files of the groups the picture shows in part that it leaves out (`SpatialScope.hidden`). */
  hidden: readonly string[];
  depth: number;
  popped: ReadonlySet<string>;
  /** Each node's connected neighbours, over the links that connect in the layout (`connectedNeighbours`). */
  beside: ReadonlyMap<string, ReadonlySet<string>>;
  /** Whether a link is a reference a shell's wire bundles: never containment nor a document's citation. */
  bundles: (link: FileConnection<T>) => boolean;
  /**
   * Whether files released by popping a neighbour shell stand for the horizon reckoning and pull in another step beyond
   * them: true by default (at one hop or more, the 2026-11-18 horizon trial), false at zero hops (2026-12-01, form d2),
   * where popping a neighbour shell releases only what that shell held (and its inner sub-shells) without drawing unwired
   * spheres two or more hops past what was asked about.
   */
  expandPops?: boolean;
  /**
   * The directories asked about whole at zero hops (a trial, 2026-11-27), each drawn as one bubble of its files: they are
   * held as a shell's are, cut at the directory itself, so that it is one bubble with its subdirectories as bubbles
   * inside it and no wire among its own cells, and a pop of it opens it one level as a shell's pop does. Its files are
   * among `shown`, and reach the next step as shown files do. Directories none of whose files are given are not drawn.
   */
  pinned?: readonly PinnedDirectory[];
  /** The pops of the pinned directories and of the bubbles inside them, kept apart from `popped`, whose shells they never cut. */
  pinnedPopped?: ReadonlySet<string>;
}

/**
 * The files of `hidden` one step past what stands in the picture, the horizon (a trial, 2026-11-18): those with a
 * connected neighbour among the files shown or released. When `expandPops` is true (one hop or more), a pop releases a
 * shell's files, which then stand, and the files one step past them join the edge, and so on over every directory popped,
 * until nothing more is brought to it; nothing two steps past what stands is held. When `expandPops` is false (zero
 * hops, 2026-12-01), only files one step past `shown` are held so a neighbour shell's pop releases only what that shell
 * held and pulls nothing past the zero-hop wire horizon. Documents are never held, as a shell never holds one. In the
 * order of `hidden`.
 *
 * Once a step has brought a file to the edge it stays there for that picture, even if a later step folds the released
 * file that reached it back into a shell (a directory's lone file, released by its parent's pop, becomes a shell when a
 * second file of it reaches the edge), so that the reckoning only grows and always ends; such a file stands beside the
 * shell that holds its neighbour.
 */
export function nextStepFiles(hidden: readonly string[], shown: ReadonlySet<string>, beside: ReadonlyMap<string, ReadonlySet<string>>,
  pathOf: (id: string) => string | undefined, depth: number, popped: ReadonlySet<string>, expandPops = true): string[] {
  const pool = new Set(hidden.filter(id => pathOf(id) !== undefined)), held = new Set<string>();
  let standing: Iterable<string> = shown;
  const reached = new Set<string>();
  for (;;) {
    let grew = false;
    for (const id of standing) {
      if (reached.has(id)) continue;
      reached.add(id);
      for (const neighbour of beside.get(id) ?? []) if (pool.has(neighbour) && !held.has(neighbour)) { held.add(neighbour); grew = true; }
    }
    if (!grew || !expandPops) break;
    // What the pops release of what is held now stands, and reaches a step further.
    standing = partitionBy([...held], pathOf, depth, popped).released;
  }
  return hidden.filter(id => held.has(id));
}

/**
 * The shells of a picture: the hidden files partitioned by directory (documents left hidden: a shell holds files), each
 * reference between a shown, released or lone file and a held file, or between files of two shells, bundled into one
 * wire per pair of ends, and the counts of what is left out. A lone file stands for itself as a released file does, so
 * that its references to shown files are the picture's own wires and those to a shell's files are bundled to the shell.
 */
export function shellPicture<N extends ShellCandidate, T extends string>(source: ShellSource<N, T>): ShellPicture<T> {
  const byId: ReadonlyMap<string, N> = source.nodes instanceof Map ? source.nodes : new Map((source.nodes as readonly N[]).map(node => [node.id, node]));
  const pathOf = (id: string): string | undefined => {
    const node = byId.get(id);
    return node && !isDocumentArchetypeLike(node.archetype) ? node.codeRelativePath : undefined;
  };
  const held = nextStepFiles(source.hidden, source.shown, source.beside, pathOf, source.depth, source.popped, source.expandPops ?? true);
  const partition = partitionBy(held, pathOf, source.depth, source.popped, source.rootName);
  // A directory asked about whole, cut at itself: one shell until popped, then its own files and its subdirectories' shells.
  const pinned: ShellPicture["pinned"] = { shells: [], standing: [] };
  for (const { directory, files } of source.pinned ?? []) {
    const part = partitionBy(files, pathOf, depthOf(directory), source.pinnedPopped ?? new Set(), source.rootName);
    pinned.shells.push(...part.shells);
    pinned.standing.push(...part.released, ...part.lone);
  }
  pinned.standing.sort();
  // Each end a link can have: a held file its shell's, a standing file its own. Read once a link, the T3 sample's 80,108.
  const ends = new Map<string, string>();
  for (const shell of partition.shells) for (const file of shell.files) ends.set(file, shell.id);
  for (const id of source.shown) ends.set(id, id);
  for (const id of [...partition.released, ...partition.lone]) ends.set(id, id);
  for (const shell of pinned.shells) for (const file of shell.files) ends.set(file, shell.id);
  const wires = new Map<string, FileConnection<T>>();
  for (const link of source.links) {
    const a = ends.get(link.source), b = ends.get(link.target);
    // A pair of standing files is the picture's own wire; a pair inside one shell is the shell's business; a document's end beyond the hops has none.
    if (a === undefined || b === undefined || a === b || (a === link.source && b === link.target) || !source.bundles(link)) continue;
    const ordered = a < b;
    const [from, to] = ordered ? [a, b] : [b, a];
    const forward = ordered ? link.forward : link.backward, backward = ordered ? link.backward : link.forward;
    const key = `${from}\0${to}`, wire = wires.get(key);
    if (wire) { wire.count += link.count; wire.forward += forward; wire.backward += backward; }
    else wires.set(key, { source: from, target: to, kind: link.kind, count: link.count, forward, backward });
  }
  const beyond = new Map<string, number>();
  for (const id of [...source.shown, ...partition.released, ...partition.lone]) {
    // A file of a pinned directory's bubble is drawn as a cell, not a sphere of its own, and wears no count.
    if (ends.get(id) !== id) continue;
    let count = 0;
    for (const neighbour of source.beside.get(id) ?? []) if (!ends.has(neighbour)) count++;
    if (count) beyond.set(id, count);
  }
  return { ...partition, wires: [...wires.values()].sort((x, y) => (x.source < y.source ? -1 : x.source > y.source ? 1 : x.target < y.target ? -1 : x.target > y.target ? 1 : 0)), beyond, pinned };
}

/** The golden angle, the turn between successive points of a Fibonacci sphere. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** A number in [0, 1) seeded by an id, the same on every machine. */
function seededFraction(id: string): number {
  let hash = 2166136261;
  for (let index = id.length - 1; index >= 0; index--) { hash ^= id.charCodeAt(index); hash = Math.imul(hash, 16777619) >>> 0; }
  return hash / 0x100000000;
}

/** The room a body keeps between two of its units' surfaces, and between its units and its skin, in a tuning's units. */
export interface BodyGaps {
  /** Between two units' surfaces: the collision's gap, so that what a pop releases stands clear of its neighbours. */
  gap: number;
  /** Between a bubble's units and its skin. */
  margin: number;
}

/** A body's gaps for a tuning: the collision's gap between units, half of it to the skin (2026-11-06, second round). */
export function bodyGaps(tuning: Pick<ForceGraphTuning, "collisionGap">): BodyGaps {
  return { gap: tuning.collisionGap, margin: tuning.collisionGap / 2 };
}

/** One sphere to pack: its id, radius, and optional bubbling priority (`+1` doorway/apical -> upper outer rim, `-1` basal -> floor). */
interface Packable {
  id: string;
  radius: number;
  priority?: number;
}

/** Below this many units a packing places each in turn and compares every pair; above it, it relaxes a spiral, through a grid. */
const PAIRWISE = 48;

/** The directions a sphere may touch another in, for a greedy packing: 64 along a Fibonacci sphere. */
const DIRECTIONS: ReadonlyArray<Placed> = Array.from({ length: 64 }, (_, i) => {
  const h = 1 - 2 * (i + 0.5) / 64, ring = Math.sqrt(1 - h * h), turn = i * Math.PI * (3 - Math.sqrt(5));
  return { x: ring * Math.cos(turn), y: h, z: ring * Math.sin(turn) };
});

/**
 * Pack spheres into a ball, apart by `gap` between their surfaces, about the origin (2026-11-06, second round): they start
 * on a Fibonacci ball, the largest nearest the centre, and are pulled toward the centre and pushed apart in turn, the
 * lighter of two moving the more, then only pushed apart until no two are closer than the gap by more than a hundredth
 * of it; one named `centre` stands at the origin throughout, as a wrapped group's seed does. A ball of mixed spheres
 * settles at about the density of spheres poured into a jar. The places depend only on the spheres given, not on their
 * order. Returns each sphere's place and the radius from the origin that holds them all.
 */
export function packBall(units: readonly Packable[], gap: number, centre?: string): { places: Map<string, Placed>; extent: number } {
  const hasPriority = units.some(unit => unit.priority !== undefined && unit.priority !== 0);
  const doorTier = (unit: Packable): number => ((unit.priority ?? 0) >= 0.5 ? 1 : 0);
  const order = [...units].sort((a, b) =>
    (a.id === centre ? -1 : b.id === centre ? 1 : 0)
    || (hasPriority ? doorTier(a) - doorTier(b) : 0)
    || b.radius - a.radius
    || seededFraction(a.id) - seededFraction(b.id)
    || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
  const n = order.length;
  const x = new Float64Array(n), y = new Float64Array(n), z = new Float64Array(n), r = Float64Array.from(order.map(unit => unit.radius));
  const prio = hasPriority ? Float64Array.from(order.map(unit => unit.priority ?? 0)) : null;
  const fixed = order.map(unit => unit.id === centre);
  let volume = 0;
  for (const radius of r) volume += (radius + gap / 2) ** 3;
  const start = Math.cbrt(volume / 0.5);
  if (n <= PAIRWISE) {
    // Few spheres, often of very different sizes: each, the largest first (or non-door core before door-bearing
    // units when bubbling priorities are supplied), stands touching one already placed where it reaches least far
    // from the middle of the first two — biased toward the upper outer sunlit rim for door-bearing units and toward
    // the lower floor for basal units.
    let mx = 0, my = 0, mz = 0;
    // Only a placed sphere nearer sphere j than a place's distance from j and that sphere's clearance together can block
    // the place (2026-11-07, third round), so that a place is tested against a handful of neighbours rather than every
    // sphere; and a place is tested only when it would reach less far than the best yet. Neither changes what is chosen.
    const neighbours = new Int32Array(n * n), nearFrom = new Int32Array(n + 1);
    for (let i = 1; i < n; i++) {
      if (fixed[i]) continue;
      let count = 0;
      for (let j = 0; j < i; j++) {
        nearFrom[j] = count;
        const reach = r[j] + r[i] + gap;
        for (let m = 0; m < i; m++) {
          const ex = x[j] - x[m], ey = y[j] - y[m], ez = z[j] - z[m], within = reach + r[m] + r[i] + gap + 1e-6 * (1 + reach);
          if (ex * ex + ey * ey + ez * ez < within * within) neighbours[count++] = m;
        }
      }
      nearFrom[i] = count;
      const pi = prio ? prio[i] : 0;
      let best = -1, bx = 0, by = 0, bz = 0;
      for (let j = 0; j < i; j++) for (let k = 0; k < DIRECTIONS.length; k++) {
        const d = DIRECTIONS[k], reach = r[j] + r[i] + gap;
        const cx = x[j] + d.x * reach, cy = y[j] + d.y * reach, cz = z[j] + d.z * reach;
        const dist = Math.sqrt((cx - mx) ** 2 + (cy - my) ** 2 + (cz - mz) ** 2);
        const dy = cy - my;
        const score = pi === 0
          ? dist + r[i]
          : (i === 1 && prio && prio[0] < 0 && pi < 0)
            ? dist + r[i] + 0.45 * Math.abs(dy)
            : dist + r[i] - pi * 0.45 * dy;
        if (!(best < 0 || score < best - 1e-9)) continue;
        let clear = true;
        for (let at = nearFrom[j], end = nearFrom[j + 1]; at < end && clear; at++) {
          const m = neighbours[at], ex = cx - x[m], ey = cy - y[m], ez = cz - z[m], least = r[m] + r[i] + gap - 1e-9;
          if (ex * ex + ey * ey + ez * ez < least * least) clear = false;
        }
        if (clear) { best = score; bx = cx; by = cy; bz = cz; }
      }
      x[i] = bx; y[i] = by; z[i] = bz;
      if (i === 1 && !fixed[0]) {
        // The middle of the ball that holds the first two, on the line between them.
        const d = Math.hypot(x[1] - x[0], y[1] - y[0], z[1] - z[0]) || 1, along = (d + r[1] - r[0]) / 2;
        mx = x[0] + (x[1] - x[0]) / d * along; my = y[0] + (y[1] - y[0]) / d * along; mz = z[0] + (z[1] - z[0]) / d * along;
      }
    }
  } else order.forEach((unit, i) => {
    if (fixed[i]) return;
    // The i-th of n along a Fibonacci spiral, at the depth the ball's volume puts the i-th sphere, turned by the id.
    // When bubbling priorities are active, door-bearing units already sit in the outer indices of `order` and bias
    // toward the upper sunlit hemisphere while basal units bias toward the lower floor.
    const k = i + 0.5;
    const pi = prio ? prio[i] : 0;
    const h = pi >= 0.5
      ? 0.25 + 0.72 * seededFraction(unit.id)
      : pi < -0.15
        ? -0.97 + 0.75 * seededFraction(unit.id)
        : 1 - 2 * k / n;
    const ring = Math.sqrt(Math.max(0, 1 - h * h)), turn = i * GOLDEN_ANGLE, jitter = seededDirection(unit.id);
    const dx = ring * Math.cos(turn) + 0.25 * jitter.x, dy = h + 0.25 * jitter.y, dz = ring * Math.sin(turn) + 0.25 * jitter.z;
    const length = Math.hypot(dx, dy, dz) || 1, depth = start * Math.cbrt(k / n);
    x[i] = dx / length * depth; y[i] = dy / length * depth; z[i] = dz / length * depth;
  });
  const mass = Float64Array.from(r, radius => radius ** 3);
  // A sphere more than twice the median's radius is large, compared with every sphere; the grid's cell holds the rest.
  const sortedRadii = Float64Array.from(r).sort(), median = sortedRadii[Math.floor((n - 1) / 2)];
  const large: number[] = [];
  let typical = 0;
  for (let i = 0; i < n; i++) if (r[i] > 2 * median) large.push(i); else typical = Math.max(typical, r[i]);
  const cellX = new Int32Array(n), cellY = new Int32Array(n), cellZ = new Int32Array(n), next = new Int32Array(n);
  let head = new Int32Array(0);
  /** Push apart each pair closer than their radii and the gap; the largest shortfall found. */
  const separate = (): number => {
    let worst = 0;
    const push = (i: number, j: number): void => {
      let dx = x[i] - x[j], dy = y[i] - y[j], dz = z[i] - z[j];
      const least = r[i] + r[j] + gap, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= least * least) return;
      let d = Math.sqrt(d2);
      const short = least - d;
      if (short > worst) worst = short;
      if (d < 1e-9) { const unit = seededDirection(`${order[Math.min(i, j)].id}\0${order[Math.max(i, j)].id}`); dx = unit.x; dy = unit.y; dz = unit.z; d = 1; }
      const share = fixed[i] ? 0 : fixed[j] ? 1 : mass[j] / (mass[i] + mass[j]);
      const ux = dx / d * short, uy = dy / d * short, uz = dz / d * short;
      x[i] += ux * share; y[i] += uy * share; z[i] += uz * share;
      x[j] -= ux * (1 - share); y[j] -= uy * (1 - share); z[j] -= uz * (1 - share);
    };
    if (n <= PAIRWISE) {
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) push(i, j);
      return worst;
    }
    // Through a dense grid whose cell holds two of the rest and the gap, each cell a list threaded through `next`; the
    // large spheres compared with every sphere.
    const cell = 2 * typical + gap;
    let lowX = Infinity, lowY = Infinity, lowZ = Infinity, highX = -Infinity, highY = -Infinity, highZ = -Infinity;
    for (let i = 0; i < n; i++) {
      if (r[i] > 2 * median) continue;
      const cx = cellX[i] = Math.floor(x[i] / cell), cy = cellY[i] = Math.floor(y[i] / cell), cz = cellZ[i] = Math.floor(z[i] / cell);
      if (cx < lowX) lowX = cx; if (cx > highX) highX = cx; if (cy < lowY) lowY = cy; if (cy > highY) highY = cy; if (cz < lowZ) lowZ = cz; if (cz > highZ) highZ = cz;
    }
    const spanX = highX - lowX + 1, spanY = highY - lowY + 1, spanZ = highZ - lowZ + 1, cells = spanX * spanY * spanZ;
    if (head.length < cells) head = new Int32Array(cells);
    head.fill(-1, 0, cells);
    for (let i = 0; i < n; i++) {
      if (r[i] > 2 * median) continue;
      const at = ((cellX[i] - lowX) * spanY + cellY[i] - lowY) * spanZ + cellZ[i] - lowZ;
      next[i] = head[at]; head[at] = i;
    }
    for (let i = 0; i < n; i++) {
      if (r[i] > 2 * median) continue;
      for (let ox = -1; ox <= 1; ox++) {
        const gx = cellX[i] + ox - lowX;
        if (gx < 0 || gx >= spanX) continue;
        for (let oy = -1; oy <= 1; oy++) {
          const gy = cellY[i] + oy - lowY;
          if (gy < 0 || gy >= spanY) continue;
          for (let oz = -1; oz <= 1; oz++) {
            const gz = cellZ[i] + oz - lowZ;
            if (gz < 0 || gz >= spanZ) continue;
            for (let j = head[(gx * spanY + gy) * spanZ + gz]; j >= 0; j = next[j]) if (i < j) push(i, j);
          }
        }
      }
    }
    for (const i of large) for (let j = 0; j < n; j++) if (j !== i && (r[j] <= 2 * median || j > i)) push(i, j);
    return worst;
  };
  /**
   * The centre of a small ball holding every sphere, after Bădoiu and Clarkson: from `start`, step toward the farthest
   * sphere's far side by a shrinking share, so that a ball of one large sphere and a few small ones is centred between
   * them rather than on the large one. The origin, when a sphere is fixed there.
   */
  const centreOf = (start: Placed, steps: number): Placed => {
    if (fixed.some(Boolean)) return { x: 0, y: 0, z: 0 };
    let cx = start.x, cy = start.y, cz = start.z;
    for (let step = 1; step <= steps; step++) {
      let far = -1, reach = -Infinity;
      for (let i = 0; i < n; i++) { const d = Math.sqrt((x[i] - cx) ** 2 + (y[i] - cy) ** 2 + (z[i] - cz) ** 2) + r[i]; if (d > reach) { reach = d; far = i; } }
      const d = Math.sqrt((x[far] - cx) ** 2 + (y[far] - cy) ** 2 + (z[far] - cz) ** 2) || 1, k = (d + r[far]) / d;
      const qx = cx + (x[far] - cx) * k, qy = cy + (y[far] - cy) * k, qz = cz + (z[far] - cz) * k;
      cx += (qx - cx) / (step + 1); cy += (qy - cy) / (step + 1); cz += (qz - cz) / (step + 1);
    }
    return { x: cx, y: cy, z: cz };
  };
  let middle: Placed = { x: 0, y: 0, z: 0 };
  if (n > 1) {
    // Drawn toward the middle of the ball that holds them and pushed apart, so that the ball closes up; then apart
    // alone, until no pair is short.
    for (let pass = 0; pass < (n <= PAIRWISE ? 20 : 40); pass++) {
      middle = centreOf(middle, 16);
      const squeeze = 0.985;
      const yBias = n > PAIRWISE ? 0.005 * start : 0;
      for (let i = 0; i < n; i++) if (!fixed[i]) {
        const pi = prio ? prio[i] : 0;
        x[i] = middle.x + (x[i] - middle.x) * squeeze;
        y[i] = middle.y + (y[i] - middle.y) * squeeze + pi * yBias;
        z[i] = middle.z + (z[i] - middle.z) * squeeze;
      }
      separate();
    }
    for (let pass = 0; pass < 150 && separate() > 1e-2 * Math.max(gap, 1e-3); pass++);
    middle = centreOf(middle, 200);
  }
  const places = new Map<string, Placed>();
  let extent = 0;
  // When bubbling priorities are active on an unfixed ball, rigidly rotate the settled ball so its
  // priority dipole (`sum_i prio[i] * (pos[i] - middle)`) points straight along `+Y`: preserves every
  // pairwise clearance and the exact bounding radius while aligning door-bearing units to the sunlit top
  // and basal units to the floor.
  let rotateMode: "none" | "flip" | "rodrigues" = "none";
  let cosA = 1, sinA = 0, kx = 0, kz = 0;
  if (prio && n > 1 && !fixed.some(Boolean)) {
    let dx = 0, dy = 0, dz = 0;
    for (let i = 0; i < n; i++) {
      const p = prio[i];
      if (p === 0) continue;
      dx += p * (x[i] - middle.x);
      dy += p * (y[i] - middle.y);
      dz += p * (z[i] - middle.z);
    }
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-9) {
      const rx = dx / len, ry = dy / len, rz = dz / len;
      sinA = Math.hypot(rx, rz);
      cosA = ry;
      if (sinA > 1e-9) {
        kx = -rz / sinA;
        kz = rx / sinA;
        rotateMode = "rodrigues";
      } else if (cosA < 0) {
        rotateMode = "flip";
      }
    }
  }
  order.forEach((unit, i) => {
    const px = x[i] - middle.x, py = y[i] - middle.y, pz = z[i] - middle.z;
    let at: Placed;
    if (rotateMode === "rodrigues") {
      // Axis k = (kx, 0, kz), so k x p = (-kz * py, kz * px - kx * pz, kx * py) and k . p = kx * px + kz * pz.
      const dot = kx * px + kz * pz;
      const oneMinus = 1 - cosA;
      at = {
        x: px * cosA - kz * py * sinA + kx * dot * oneMinus,
        y: py * cosA + (kz * px - kx * pz) * sinA,
        z: pz * cosA + kx * py * sinA + kz * dot * oneMinus
      };
    } else if (rotateMode === "flip") {
      at = { x: px, y: -py, z: -pz };
    } else {
      at = { x: px, y: py, z: pz };
    }
    places.set(unit.id, at);
    extent = Math.max(extent, Math.hypot(at.x, at.y, at.z) + r[i]);
  });
  return { places, extent };
}

/** One internal reference pair handed to Flow collapsed-body packing for component-aware lobes & bond-weighted SDF skins. */
export interface BodyFlowEdge {
  source: string;
  target: string;
  count: number;
}

/** One sphere a body is drawn over: a file, or a bubble of the files of a directory below it, about the body's centre. */
interface BodyNode {
  id: string;
  kind: "file" | "directory";
  radius: number;
  /** The files it holds, one for a file. */
  files: number;
  archetype?: string;
  /** Optional bubbling priority in `[-1, +1]` propagated bottom-up in 3D Flow. */
  priority?: number;
  /** Count of descendant runtime-doorway files (`priority >= 0.75`). */
  doorFiles?: number;
  /** A bubble's units, about its centre. */
  children: Array<{ node: BodyNode; x: number; y: number; z: number }>;
  /** Optional unit-to-unit reference weights between `children` indices for 3D Flow SDF baking. */
  outlineEdges?: BodyOutlineEdge[];
}

type FlowAdjacency = ReadonlyMap<string, ReadonlyMap<string, number>>;

/** Build symmetric file-level adjacency for internal edges touching `memberIds` so Flow packing stays O(local edges). */
function buildFlowAdjacency(memberIds: ReadonlySet<string>, flowEdges?: readonly BodyFlowEdge[]): FlowAdjacency | undefined {
  if (!flowEdges || flowEdges.length === 0) return undefined;
  const adj = new Map<string, Map<string, number>>();
  for (let i = 0; i < flowEdges.length; i++) {
    const e = flowEdges[i];
    if (e.source === e.target || !memberIds.has(e.source) || !memberIds.has(e.target)) continue;
    const w = Math.max(1, e.count);
    let mA = adj.get(e.source);
    if (!mA) { mA = new Map(); adj.set(e.source, mA); }
    mA.set(e.target, (mA.get(e.target) ?? 0) + w);
    let mB = adj.get(e.target);
    if (!mB) { mB = new Map(); adj.set(e.target, mB); }
    mB.set(e.source, (mB.get(e.source) ?? 0) + w);
  }
  return adj.size > 0 ? adj : undefined;
}

/** Collect every descendant file id inside `unit` into `ownerOf` mapped to `unitIndex`. */
function mapUnitFiles(unit: BodyNode, unitIndex: number, ownerOf: Map<string, number>): void {
  if (unit.kind === "file") {
    ownerOf.set(unit.id, unitIndex);
    return;
  }
  for (let i = 0; i < unit.children.length; i++) {
    mapUnitFiles(unit.children[i].node, unitIndex, ownerOf);
  }
}

/** A file the tree is built over: its id, radius, kind, optional bubbling priority, and its own directory's names. */
interface TreeFile {
  id: string;
  radius: number;
  archetype?: string;
  priority?: number;
  parts: readonly string[];
}

/** How many names two lists of directory names share from the start. */
function sharedNames(a: readonly string[], b: readonly string[]): number {
  let same = 0;
  while (same < a.length && same < b.length && a[same] === b[same]) same++;
  return same;
}

/** A body's building, a step at a time: each step one bubble packed (2026-11-07, third round). */
export type BodyBuilding = Generator<void, GroupShape, void>;

/**
 * Target packing density for a directory shell's depth-invariant closed radius (2026-12-17), matching `packBall`'s
 * own initial ball density (`0.5`) so a nested subtree is sized from its descendant files rather than compounding
 * `~0.30^d` bounding-sphere void across deep directory chains.
 */
const CLOSED_SHELL_PACKING = 0.5;

/** Share of `collisionGap` used between sibling units when packing a container that holds nested sub-bubbles. */
const INNER_LEVEL_GAP_SHARE = 0.5;

/**
 * Minimum uniform scale factor applied at any single nesting level when fitting packed children inside their
 * parent's depth-invariant closed radius (2026-12-17). Keeps the worst-case single-pop size step bounded at
 * `1 / 0.55 ≈ 1.82×` across both shallow 2-file splits and deep trees without re-introducing exponential bloat.
 */
export const MIN_NESTED_LEVEL_SCALE = 0.55;

/** Maps any scaled `BodyNode` clone back to its original unscaled standalone `BodyNode` for exact `innerShape()` pops. */
const unscaledNode = new WeakMap<BodyNode, BodyNode>();

/** Depth-invariant target radius for a closed shell from its descendant files' radii, sorted ascending for order invariance. */
function closedShellRadius(descendantRadii: readonly number[], gaps: BodyGaps): number {
  let volume = 0;
  for (const radius of [...descendantRadii].sort((a, b) => a - b)) {
    volume += (radius + gaps.gap / 2) ** 3;
  }
  return Math.cbrt(volume / CLOSED_SHELL_PACKING) + gaps.margin;
}

/** Recursively clone `node` with every radius and child offset scaled by `factor`, preserving a pointer to its unscaled root. */
function scaleBodyNode(node: BodyNode, factor: number): BodyNode {
  if (factor === 1) return node;
  const scaled: BodyNode = {
    ...node,
    radius: node.radius * factor,
    children: node.children.map(child => ({
      node: scaleBodyNode(child.node, factor),
      x: child.x * factor,
      y: child.y * factor,
      z: child.z * factor
    }))
  };
  unscaledNode.set(scaled, unscaledNode.get(node) ?? node);
  return scaled;
}

/**
 * Uniformly shrink a nested container's packed children (never below {@link MIN_NESTED_LEVEL_SCALE}) when their
 * raw bounding-sphere packing exceeds the container's depth-invariant {@link closedShellRadius}, while keeping the
 * full outer `gaps.margin` clearance between scaled children and `bubble.radius`.
 */
function compactNestedBubble(bubble: BodyNode, descendantRadii: readonly number[], gaps: BodyGaps): BodyNode {
  const target = closedShellRadius(descendantRadii, gaps);
  const rawExtent = bubble.radius - gaps.margin;
  if (!(rawExtent > 1e-9) || bubble.radius <= target) return bubble;
  const available = Math.max(0.5 * target, target - gaps.margin);
  const scale = Math.max(MIN_NESTED_LEVEL_SCALE, Math.min(1, available / rawExtent));
  if (scale >= 1) return bubble;
  return {
    ...bubble,
    radius: rawExtent * scale + gaps.margin,
    children: bubble.children.map(child => ({
      node: scaleBodyNode(child.node, scale),
      x: child.x * scale,
      y: child.y * scale,
      z: child.z * scale
    }))
  };
}

/**
 * The bubble of these files, from the leaves (2026-11-06, second round; depth-invariant proportional closed-shell
 * scaling, 2026-12-17): the deepest directory holding them all, so that a chain of directories holding nothing but one
 * subdirectory collapses into what it holds; its own files each a unit, each subdirectory of one file that file, and
 * each other subdirectory a bubble of its own, built the same way and first. Leaf directories stay unscaled at full
 * `gaps.gap`; containers that hold subdirectories pack with a halved inner gap and apply at most one bounded uniform
 * shrink (`>= MIN_NESTED_LEVEL_SCALE`) so their outer radius tracks their descendant files' true volume instead of
 * compounding `~0.30^d` spherical void across deep trees. Each bubble's unscaled standalone `BodyNode` is preserved for
 * `innerShape()` pops. It pauses after each bubble it packs, so that a large body's building can be spread over frames
 * (2026-11-07, third round).
 */
function* bubbleOf(files: readonly TreeFile[], gaps: BodyGaps, flowAdj?: FlowAdjacency): Generator<void, BodyNode, void> {
  let depth = files[0].parts.length;
  for (const file of files) depth = Math.min(depth, sharedNames(files[0].parts, file.parts));
  const directory = files[0].parts.slice(0, depth).join("/");
  const units: BodyNode[] = [], groups = new Map<string, TreeFile[]>();
  const toFileNode = (file: TreeFile): BodyNode => ({
    id: file.id,
    kind: "file",
    radius: file.radius,
    files: 1,
    archetype: file.archetype,
    ...(file.priority !== undefined ? { priority: file.priority, doorFiles: file.priority >= 0.75 ? 1 : 0 } : {}),
    children: []
  });
  for (const file of files) {
    if (file.parts.length === depth) units.push(toFileNode(file));
    else (groups.get(file.parts[depth]) ?? groups.set(file.parts[depth], []).get(file.parts[depth])!).push(file);
  }
  let hasSubdirs = false;
  for (const group of groups.values()) {
    if (group.length === 1) {
      units.push(toFileNode(group[0]));
    } else {
      hasSubdirs = true;
      units.push(yield* bubbleOf(group, gaps, flowAdj));
    }
  }
  const levelGaps = hasSubdirs ? { gap: gaps.gap * INNER_LEVEL_GAP_SHARE, margin: gaps.margin } : gaps;
  const packed = enclose(directory, units, levelGaps, undefined, flowAdj);
  const bubble = hasSubdirs ? compactNestedBubble(packed, files.map(file => file.radius), gaps) : packed;
  yield;
  return bubble;
}

/** A bubble around these units, packed apart (component-aware in 3D Flow when `flowAdj` is supplied), its radius enclosing every unit plus margin. */
function enclose(id: string, units: BodyNode[], gaps: BodyGaps, centre?: string, flowAdj?: FlowAdjacency): BodyNode {
  const sortedUnits = [...units].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const hasPriority = sortedUnits.some(unit => unit.priority !== undefined && unit.priority !== 0);

  // Extract deterministic unit-to-unit internal Flow edges (indices in `sortedUnits`) when `flowAdj` is provided.
  let outlineEdges: BodyOutlineEdge[] | undefined;
  let places: Map<string, Placed> | undefined;
  if (flowAdj && sortedUnits.length >= 2) {
    const ownerOf = new Map<string, number>();
    for (let i = 0; i < sortedUnits.length; i++) mapUnitFiles(sortedUnits[i], i, ownerOf);
    const pairWeights = new Map<string, { a: number; b: number; refCount: number }>();
    for (const [fileId, uA] of ownerOf) {
      const nbs = flowAdj.get(fileId);
      if (!nbs) continue;
      for (const [otherId, weight] of nbs) {
        const uB = ownerOf.get(otherId);
        if (uB === undefined || uB <= uA) continue;
        const key = `${uA}:${uB}`;
        const existing = pairWeights.get(key);
        if (existing) existing.refCount += weight;
        else pairWeights.set(key, { a: uA, b: uB, refCount: weight });
      }
    }
    if (pairWeights.size > 0) {
      outlineEdges = [...pairWeights.values()].sort((x, y) => x.a - y.a || x.b - y.b);
      // 2-stage component-aware Flow packing (when unfixed and <= 128 immediate units): pack each multi-unit connected
      // sub-component tightly, then pack the sub-component balls + singletons so disconnected components form visibly
      // separated lobes while preserving `+Y` doorway bubbling and pairwise non-overlap for `releaseOf()` pops.
      if (centre === undefined && sortedUnits.length <= 128) {
        const adjIdx: number[][] = Array.from({ length: sortedUnits.length }, () => []);
        for (const e of outlineEdges) {
          adjIdx[e.a].push(e.b);
          adjIdx[e.b].push(e.a);
        }
        const visited = new Uint8Array(sortedUnits.length);
        const comps: number[][] = [];
        for (let i = 0; i < sortedUnits.length; i++) {
          if (visited[i]) continue;
          const comp = [i];
          visited[i] = 1;
          for (let q = 0; q < comp.length; q++) {
            for (const nb of adjIdx[comp[q]]) {
              if (!visited[nb]) { visited[nb] = 1; comp.push(nb); }
            }
          }
          comps.push(comp);
        }
        if (comps.length >= 2 && comps.some(c => c.length >= 2)) {
          const metaPackables: Packable[] = [];
          const compInners = new Map<string, Map<string, Placed>>();
          for (const comp of comps) {
            if (comp.length === 1) {
              const u = sortedUnits[comp[0]];
              metaPackables.push({ id: u.id, radius: u.radius, ...(u.priority !== undefined ? { priority: u.priority } : {}) });
              continue;
            }
            const subPackables: Packable[] = comp.map(idx => {
              const u = sortedUnits[idx];
              return { id: u.id, radius: u.radius, ...(u.priority !== undefined ? { priority: u.priority } : {}) };
            });
            const subPacked = packBall(subPackables, gaps.gap);
            const compId = `\0comp:${sortedUnits[comp[0]].id}`;
            compInners.set(compId, subPacked.places);
            let doorCount = 0;
            let fileTotal = 0;
            let weightedPrio = 0;
            for (const idx of comp) {
              const u = sortedUnits[idx];
              doorCount += u.doorFiles ?? 0;
              fileTotal += u.files;
              weightedPrio += (u.priority ?? 0) * u.files;
            }
            const compPriority = hasPriority
              ? (doorCount > 0 ? Math.min(1, 0.68 + 0.32 * Math.sqrt(doorCount / Math.max(1, fileTotal))) : weightedPrio / Math.max(1, fileTotal))
              : undefined;
            metaPackables.push({
              id: compId,
              radius: subPacked.extent + gaps.margin * 0.5,
              ...(compPriority !== undefined ? { priority: compPriority } : {})
            });
          }
          const outerPacked = packBall(metaPackables, gaps.gap);
          const flattened = new Map<string, Placed>();
          for (const item of metaPackables) {
            const origin = outerPacked.places.get(item.id)!;
            const inner = compInners.get(item.id);
            if (!inner) {
              flattened.set(item.id, origin);
            } else {
              for (const [unitId, rel] of inner) {
                flattened.set(unitId, { x: origin.x + rel.x, y: origin.y + rel.y, z: origin.z + rel.z });
              }
            }
          }
          places = flattened;
        }
      }
    }
  }

  if (!places) {
    places = packBall(
      sortedUnits.map(unit => ({ id: unit.id, radius: unit.radius, ...(unit.priority !== undefined ? { priority: unit.priority } : {}) })),
      gaps.gap,
      centre
    ).places;
  }

  let radius = 0;
  // In id order, so that what is built from the bubble does not depend on the order its files came in.
  const children = sortedUnits.map(node => {
    const at = places.get(node.id)!;
    radius = Math.max(radius, Math.hypot(at.x, at.y, at.z) + node.radius + gaps.margin);
    return { node, x: at.x, y: at.y, z: at.z };
  });
  const totalFiles = sortedUnits.reduce((sum, unit) => sum + unit.files, 0);
  if (!hasPriority) return { id, kind: "directory", radius, files: totalFiles, children, ...(outlineEdges ? { outlineEdges } : {}) };
  let doorFiles = 0;
  let weightedPriority = 0;
  for (const unit of sortedUnits) {
    doorFiles += unit.doorFiles ?? 0;
    weightedPriority += (unit.priority ?? 0) * unit.files;
  }
  const meanPriority = totalFiles > 0 ? weightedPriority / totalFiles : 0;
  const priority = doorFiles > 0
    ? Math.min(1, 0.68 + 0.32 * Math.sqrt(doorFiles / Math.max(1, totalFiles)))
    : meanPriority;
  return { id, kind: "directory", radius, files: totalFiles, priority, doorFiles, children, ...(outlineEdges ? { outlineEdges } : {}) };
}

/**
 * The most files a body draws within its skins (2026-11-06, second round), and a picture within all of them: over it,
 * the outside-in fair allocator (`allocatePictureUnits`, 2026-12-06) shares the budget across bodies and veils only
 * the deepest or below-clickable-target chambers as frosted-marble leaves; labels keep the true counts. Raised to 4,096
 * on 2026-12-06 after hardware GPU (RTX 3090, 55.6–60.2 fps) and 4×-throttled SwiftShader benchmarks showed 4,096 is
 * the sweet spot (opening medium repositories 100% while matching 2,048 within 1.5% on SwiftShader and avoiding the
 * 6,144 frame-time cliff).
 */
export const DRAWN_FILES = 4096;

/**
 * A body's packing of its files, as the tuning sizes them, built from the leaves (2026-11-06, second round). A directory
 * shell is the bubble of its directory (`bubbleOf`): every file a sphere inside the innermost bubble that holds it. A
 * wrapped group is one bubble of its files about its seed, which stands at the centre. The result names every file's
 * place about the body's centre (`members`), the spheres the hull is taken over, the body's own units (`outline`), its
 * radius, the margin the hull pads them by, and what its skin shows within it (`units`): every inner bubble and every
 * file but a group's seed, opened breadth-first from the body itself while the files shown stay within `DRAWN_FILES`,
 * a bubble that would pass it drawn veiled with nothing shown inside it. Nothing depends on the order the files are given in.
 */
export function bodyShape<N extends SpatialNode & { codeRelativePath?: string; archetype?: string }>(seed: string, files: readonly N[], tuning: ForceGraphTuning,
  centre?: string, directory?: string, priorityOf?: (file: N) => number, flowEdges?: readonly BodyFlowEdge[]): GroupShape {
  const steps = bodySteps(seed, files, tuning, centre, directory, priorityOf, flowEdges);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/**
 * `bodyShape` a bubble at a time (2026-11-07, third round): the page builds a large picture's bodies over frames, a few
 * bubbles a frame, rather than all in the frame that names them, a stall of one to two seconds on the T3 sample. The
 * result is `bodyShape`'s, whatever the steps are spread over.
 */
export function* bodySteps<N extends SpatialNode & { codeRelativePath?: string; archetype?: string }>(seed: string, files: readonly N[], tuning: ForceGraphTuning,
  centre?: string, directory?: string, priorityOf?: (file: N) => number, flowEdges?: readonly BodyFlowEdge[]): BodyBuilding {
  const gaps = bodyGaps(tuning);
  const memberIds = new Set(files.map(file => file.id));
  const flowAdj = buildFlowAdjacency(memberIds, flowEdges);
  const tree: TreeFile[] = files.map(file => {
    const own = parentDirectory(file.codeRelativePath ?? file.id);
    const priority = priorityOf ? Math.max(-1, Math.min(1, priorityOf(file))) : undefined;
    return {
      id: file.id,
      radius: spatialNodeRadius(file, tuning),
      archetype: file.archetype,
      ...(priority !== undefined ? { priority } : {}),
      parts: own === "" ? [] : own.split("/")
    };
  });
  const root = directory === undefined || tree.length < 2
    ? enclose(seed, tree.map(file => ({
      id: file.id,
      kind: "file" as const,
      radius: file.radius,
      files: 1,
      archetype: file.archetype,
      ...(file.priority !== undefined ? { priority: file.priority, doorFiles: file.priority >= 0.75 ? 1 : 0 } : {}),
      children: []
    })), gaps, centre, flowAdj)
    : yield* bubbleOf(tree, gaps, flowAdj);
  return assembled(seed, root, gaps, centre);
}

/**
 * Pack an emergent community's files into nested chambers derived purely from its coarsened Leiden sub-communities
 * (zero directory boundaries, zero 1-cell embryos, 2026-12-06): each multi-file sub-community (`>= 2` files) forms an
 * inner chamber packed via `enclose`, while loose files stand directly as file spheres inside the outer skin. Yields
 * once per inner chamber so packing spreads smoothly over frames just like `bodySteps`.
 */
export function* communityBodySteps<N extends SpatialNode & { codeRelativePath?: string; archetype?: string }>(
  seed: string,
  files: readonly N[],
  subCommunities: readonly EmergentSubCommunityShell[],
  tuning: ForceGraphTuning,
  priorityOf?: (file: N) => number,
  flowEdges?: readonly BodyFlowEdge[]
): BodyBuilding {
  const gaps = bodyGaps(tuning);
  const byId = new Map(files.map(file => [file.id, file]));
  const flowAdj = buildFlowAdjacency(new Set(files.map(file => file.id)), flowEdges);
  const fileUnit = (file: N): BodyNode => {
    const priority = priorityOf ? Math.max(-1, Math.min(1, priorityOf(file))) : undefined;
    return {
      id: file.id,
      kind: "file",
      radius: spatialNodeRadius(file, tuning),
      files: 1,
      archetype: file.archetype,
      ...(priority !== undefined ? { priority, doorFiles: priority >= 0.75 ? 1 : 0 } : {}),
      children: []
    };
  };
  const multiSubs = subCommunities
    .map(sub => ({ id: sub.id, resolved: sub.files.flatMap(id => byId.get(id) ?? []) }))
    .filter(entry => entry.resolved.length >= 2);
  if (multiSubs.length < 2) {
    const units = files.map(fileUnit);
    const root = enclose(seed, units, gaps, undefined, flowAdj);
    yield;
    return assembled(seed, root, gaps);
  }
  const covered = new Set<string>();
  const topUnits: BodyNode[] = [];
  for (const sub of multiSubs) {
    for (const file of sub.resolved) covered.add(file.id);
    topUnits.push(enclose(sub.id, sub.resolved.map(fileUnit), gaps, undefined, flowAdj));
    yield;
  }
  // Any loose file not inside a multi-file sub-community stands directly as a bare file sphere (never a 1-cell embryo).
  for (const file of files) {
    if (!covered.has(file.id)) topUnits.push(fileUnit(file));
  }
  const levelGaps = { gap: gaps.gap * INNER_LEVEL_GAP_SHARE, margin: gaps.margin };
  const packed = enclose(seed, topUnits, levelGaps, undefined, flowAdj);
  const root = compactNestedBubble(packed, files.map(file => spatialNodeRadius(file, tuning)), gaps);
  yield;
  return assembled(seed, root, gaps);
}

/** Synchronous companion to `communityBodySteps` for unit tests and headless layout checks. */
export function communityBodyShape<N extends SpatialNode & { codeRelativePath?: string; archetype?: string }>(
  seed: string,
  files: readonly N[],
  subCommunities: readonly EmergentSubCommunityShell[],
  tuning: ForceGraphTuning,
  priorityOf?: (file: N) => number,
  flowEdges?: readonly BodyFlowEdge[]
): GroupShape {
  const steps = communityBodySteps(seed, files, subCommunities, tuning, priorityOf, flowEdges);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** One emergent community shell drawn in Scan-root 3D Flow (macro community or popped sub-community). */
export interface CommunityShell {
  id: string;
  hub: string;
  name: string;
  files: readonly string[];
  subCommunities: readonly EmergentSubCommunityShell[];
  /** Parent macro community id when this shell is a popped sub-community. */
  parentId?: string;
}

/** Visible emergent shells, released files, and bundled reference wires for Scan-root 3D Flow. */
export interface CommunityPicture<T extends string = string> {
  shells: CommunityShell[];
  released: string[];
  wires: FileConnection<T>[];
}

/**
 * Partition emergent communities into visible shells (unpopped macro communities, plus coarsened multi-file
 * sub-community shells of popped macro communities), released files, and bundled reference wires. Strictly enforces
 * zero 1-cell embryos: any singleton or loose file is released directly as a free sphere.
 */
export function communityPicture<T extends string>(source: {
  communities: readonly EmergentCommunityShell[];
  links: readonly FileConnection<T>[];
  popped: ReadonlySet<string>;
  bundles: (link: FileConnection<T>) => boolean;
}): CommunityPicture<T> {
  const shells: CommunityShell[] = [];
  const released: string[] = [];
  const ends = new Map<string, string>();
  for (const community of source.communities) {
    if (community.files.length < 2) {
      for (const file of community.files) { released.push(file); ends.set(file, file); }
      continue;
    }
    if (!source.popped.has(community.id)) {
      shells.push({
        id: community.id,
        hub: community.hub,
        name: community.name,
        files: community.files,
        subCommunities: community.subCommunities
      });
      for (const file of community.files) ends.set(file, community.id);
    } else if (community.subCommunities.length >= 2 && community.files.length > 12) {
      const covered = new Set<string>();
      for (const sub of community.subCommunities) {
        for (const file of sub.files) covered.add(file);
        if (sub.files.length < 2 || source.popped.has(sub.id)) {
          for (const file of sub.files) { released.push(file); ends.set(file, file); }
        } else {
          shells.push({
            id: sub.id,
            hub: sub.hub,
            name: sub.name,
            files: sub.files,
            subCommunities: [],
            parentId: community.id
          });
          for (const file of sub.files) ends.set(file, sub.id);
        }
      }
      for (const file of community.files) {
        if (!covered.has(file)) { released.push(file); ends.set(file, file); }
      }
    } else {
      for (const file of community.files) { released.push(file); ends.set(file, file); }
    }
  }
  released.sort();
  const wires = new Map<string, FileConnection<T>>();
  for (const link of source.links) {
    if (!source.bundles(link)) continue;
    const a = ends.get(link.source), b = ends.get(link.target);
    if (a === undefined || b === undefined || a === b || (a === link.source && b === link.target)) continue;
    const ordered = a < b;
    const [from, to] = ordered ? [a, b] : [b, a];
    const forward = ordered ? link.forward : link.backward, backward = ordered ? link.backward : link.forward;
    const bundleKind = link.kind === "related-doc" || link.kind === "cited-by" ? link.kind : "ref";
    const key = `${bundleKind}\0${from}\0${to}`, wire = wires.get(key);
    if (wire) { wire.count += link.count; wire.forward += forward; wire.backward += backward; }
    else wires.set(key, { source: from, target: to, kind: link.kind, count: link.count, forward, backward });
  }
  return {
    shells,
    released,
    wires: [...wires.values()].sort((x, y) => (x.source < y.source ? -1 : x.source > y.source ? 1 : x.target < y.target ? -1 : x.target > y.target ? 1 : 0))
  };
}

/** The bubbles each body was assembled from, so that a bubble inside it can be a body of its own without packing it again. */
const assembledFrom = new WeakMap<GroupShape, { root: BodyNode; gaps: BodyGaps; centre?: string }>();

/**
 * The body a bubble inside this one would be as the shell of its directory (2026-11-07, third round): what a pop makes
 * of each bubble it releases. Since a bubble's packing depends only on what it holds, this is the shape `bodyShape`
 * would build for the bubble's files, taken from the packing already made instead of packing again; undefined when no
 * bubble directly inside the body is that directory's. Its seed is the shell's id, or, in the Structure layout, the
 * directory's hub's (`seed`, 2026-11-07).
 */
export function innerShape(shape: GroupShape, directory: string, seed = shellId(directory)): GroupShape | undefined {
  const from = assembledFrom.get(shape);
  const bubble = from?.root.children.find(child => child.node.kind === "directory" && child.node.id === directory)?.node;
  return bubble && from ? assembled(seed, unscaledNode.get(bubble) ?? bubble, from.gaps) : undefined;
}

/**
 * Maximum nesting depth of directory cell bags drawn inside a veiled body or veiled directory (2026-12-05): four levels
 * (`0..3`) let deep wrapper chains (e.g. `1.1.1/Sources/WebPortal/DesktopModules`) open onto their major sub-chambers
 * while the visible-size floor naturally stops shallower trees earlier.
 */
export const VEILED_BAG_DEPTH = 4;

/**
 * Visible-size floor for nested directory cell bags inside a veiled body (2026-12-05), as a share of the outer body's
 * radius: smaller subdirectories would read as noise from outside the outer membrane.
 */
export const VEILED_MIN_RADIUS_SHARE = 0.1;

/** Maximum number of nested directory cell bags emitted for one veiled body (or across veiled subtrees of one body), bounding WebGL draw cost. */
export const VEILED_MAX_BAGS = 40;

/**
 * Minimum share of a container directory's files its admitted child bags must cover before replacing its milky veil with
 * nested bags (2026-12-05), so a mostly-flat folder with one tiny subdirectory never renders as a nearly empty shell.
 */
export const VEILED_MIN_COVERED_SHARE = 0.25;

/**
 * Minimum ratio of a subdirectory's radius to its outer body's radius to split deeper sub-chambers inside an over-budget
 * body (2026-12-06): smaller chambers project below distinct clickable target size from outside the body, so they either
 * draw their files flat when within budget or wrap cleanly into one veiled frosted-marble leaf without spawning
 * micro-balloons.
 */
export const FAIR_MIN_TARGET_SHARE = 0.08;

/** Maximum inner directory balloons emitted inside a single over-budget body so large repositories stay crisp rather than turning into glass haze (2026-12-06). */
export const FAIR_MAX_BODY_BALLOONS = 120;

/** Maximum deterministic interior file samples stored per veiled leaf bag for CPU marble atlas baking (2026-12-06). */
export const MAX_VEILED_DOT_SAMPLES = 180;

/** Cached hidden-file composition and normalized 3D dot samples for any packed `BodyNode` (2026-12-06). */
const veiledContentsCache = new WeakMap<BodyNode, VeiledBagContents>();

/**
 * Collect exact archetype counts and deterministic normalized 3D interior dot coordinates for every hidden file under
 * `node`, normalized by `node.radius` into the unit sphere. Cached per `BodyNode` so palette switches or re-allocations
 * never re-walk the tree.
 */
function veiledBagContents(node: BodyNode, centre?: string): VeiledBagContents {
  if (centre === undefined) {
    const cached = veiledContentsCache.get(node);
    if (cached) return cached;
  }
  const archetypes = new Map<string, number>();
  const raw: Array<{ id: string; x: number; y: number; z: number; r: number; archetype?: string }> = [];
  const collect = (cur: BodyNode, ox: number, oy: number, oz: number): void => {
    for (const child of cur.children) {
      const x = ox + child.x, y = oy + child.y, z = oz + child.z;
      if (child.node.kind === "file") {
        if (child.node.id === centre) continue;
        const arch = child.node.archetype ?? "";
        archetypes.set(arch, (archetypes.get(arch) ?? 0) + 1);
        raw.push({ id: child.node.id, x, y, z, r: child.node.radius, ...(child.node.archetype !== undefined ? { archetype: child.node.archetype } : {}) });
      } else {
        collect(child.node, x, y, z);
      }
    }
  };
  collect(node, 0, 0, 0);
  const invR = node.radius > 0 ? 1 / node.radius : 0;
  // Uniform deterministic hash order preserves spatial coverage and archetype proportions when sub-sampling huge bags.
  const sampled = raw.length <= MAX_VEILED_DOT_SAMPLES
    ? raw
    : [...raw].sort((a, b) => seededFraction(a.id) - seededFraction(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, MAX_VEILED_DOT_SAMPLES);
  const dots: VeiledDotSample[] = sampled.map(item => ({
    x: item.x * invR,
    y: item.y * invR,
    z: item.z * invR,
    r: item.r * invR,
    ...(item.archetype !== undefined ? { archetype: item.archetype } : {})
  }));
  const plainArchetypes: Record<string, number> = {};
  for (const key of [...archetypes.keys()].sort()) plainArchetypes[key] = archetypes.get(key)!;
  const contents: VeiledBagContents = { archetypes: plainArchetypes, total: raw.length, dots };
  if (centre === undefined) veiledContentsCache.set(node, contents);
  return contents;
}

/**
 * Collect visible nested directory cell bags inside a veiled `container`, walking breadth-first up to `VEILED_BAG_DEPTH`
 * levels and `maxBags` bags while enforcing the `outerRadius * VEILED_MIN_RADIUS_SHARE` visible-size floor. Any bag
 * that admits visible children inside it flips to translucent (`veiled: false`) so it never occludes them; leaf bags
 * where recursion stops remain veiled (`veiled: true`) and carry their hidden `veiledContents`. Draws zero file dots.
 */
function veiledSubtreeBags(
  container: BodyNode,
  ox: number,
  oy: number,
  oz: number,
  startDepth: number,
  parentId: string | undefined,
  outerRadius: number,
  maxBags = VEILED_MAX_BAGS
): BodyUnit[] {
  const minRadius = outerRadius * VEILED_MIN_RADIUS_SHARE;
  if (!(minRadius > 0) || maxBags <= 0) return [];
  const bySize = (a: BodyNode["children"][number], b: BodyNode["children"][number]): number =>
    b.node.radius - a.node.radius || b.node.files - a.node.files || (a.node.id < b.node.id ? -1 : a.node.id > b.node.id ? 1 : 0);
  const bags: BodyUnit[] = [];
  const nodesForBag: BodyNode[] = [];
  let frontier: Array<{ node: BodyNode; x: number; y: number; z: number; bagIndex: number; id: string | undefined }> = [
    { node: container, x: ox, y: oy, z: oz, bagIndex: -1, id: parentId }
  ];
  for (let level = 0; level < VEILED_BAG_DEPTH && frontier.length > 0 && bags.length < maxBags; level++) {
    // Open the largest chambers at this level first so major subtrees claim slots before smaller siblings.
    const parents = level === 0 ? frontier : [...frontier].sort((a, b) =>
      b.node.radius - a.node.radius || b.node.files - a.node.files || (a.node.id < b.node.id ? -1 : a.node.id > b.node.id ? 1 : 0));
    const nextFrontier: typeof frontier = [];
    for (const parent of parents) {
      const remaining = maxBags - bags.length;
      if (remaining <= 0) break;
      const eligible = parent.node.children.filter(child => child.node.kind === "directory" && child.node.radius >= minRadius).sort(bySize);
      if (!eligible.length) continue;
      const eligibleFiles = eligible.reduce((sum, child) => sum + child.node.files, 0);
      const admitted = eligible.slice(0, remaining);
      const admittedFiles = admitted.reduce((sum, child) => sum + child.node.files, 0);
      if (admittedFiles < parent.node.files * VEILED_MIN_COVERED_SHARE) continue;
      // Avoid half-chopping an inner chamber when only a couple of budget slots remain; keep it as a clean veiled leaf instead.
      if (level > 0 && admitted.length < eligible.length && admittedFiles < eligibleFiles * 0.5) continue;
      if (parent.bagIndex >= 0) bags[parent.bagIndex].veiled = false;
      for (const child of admitted) {
        const x = parent.x + child.x, y = parent.y + child.y, z = parent.z + child.z;
        const bagIndex = bags.length;
        bags.push({
          id: child.node.id,
          kind: "directory",
          x,
          y,
          z,
          radius: child.node.radius,
          reach: child.node.radius,
          files: child.node.files,
          depth: startDepth + level,
          veiled: true,
          ...(parent.id !== undefined ? { parent: parent.id } : {})
        });
        nodesForBag.push(child.node);
        nextFrontier.push({ node: child.node, x, y, z, bagIndex, id: child.node.id });
      }
    }
    frontier = nextFrontier;
  }
  for (let i = 0; i < bags.length; i++) {
    if (bags[i].veiled) bags[i].veiledContents = veiledBagContents(nodesForBag[i]);
  }
  return bags;
}

/**
 * What a body's skin shows when its individual files are not drawn (2026-11-06; nested directory cell bags, 2026-12-05;
 * frosted-marble veiled composition, 2026-12-06): when the body was assembled from a directory or community tree with
 * chambers large enough to read from outside (`VEILED_MIN_RADIUS_SHARE`), it shows those chambers as nested cell bags
 * up to `VEILED_BAG_DEPTH` levels and `VEILED_MAX_BAGS` bags, with intermediate container bags translucent and leaf
 * bags veiled; otherwise it falls back to one veiled frosted-marble bubble filling its skin, never an empty skin.
 */
export function veiledUnits(shape: Pick<GroupShape, "seed" | "radius" | "margin" | "files">): BodyUnit[] {
  const from = assembledFrom.get(shape as GroupShape);
  if (from) {
    const bags = veiledSubtreeBags(from.root, 0, 0, 0, 0, undefined, from.root.radius);
    if (bags.length) return bags;
  }
  const radius = shape.radius ?? 0;
  return [{
    id: shape.seed,
    kind: "directory",
    x: 0,
    y: 0,
    z: 0,
    radius: Math.max(0, radius - (shape.margin ?? 0)),
    reach: radius,
    files: shape.files ?? 0,
    depth: -1,
    veiled: true,
    ...(from ? { veiledContents: veiledBagContents(from.root, from.centre) } : {})
  }];
}

/** Lazy directory-id index per packed `BodyNode` root so `innerChamberSdf` resolves any nested chamber in O(1). */
const bodyNodeIndexCache = new WeakMap<BodyNode, Map<string, BodyNode>>();

function bodyNodeIndexOf(root: BodyNode): Map<string, BodyNode> {
  let index = bodyNodeIndexCache.get(root);
  if (index) return index;
  index = new Map<string, BodyNode>();
  const walk = (node: BodyNode): void => {
    if (node.kind === "directory") index.set(node.id, node);
    for (const child of node.children) {
      if (child.node.kind === "directory") walk(child.node);
    }
  };
  walk(root);
  bodyNodeIndexCache.set(root, index);
  return index;
}

/** Cached bottom-up concave SDF meshes per packed `BodyNode` (unveiled inner chambers at axis 12; veiled leaves at axis 10). */
const unveiledChamberCache = new WeakMap<BodyNode, ChamberSdfMesh>();
const veiledChamberCache = new WeakMap<BodyNode, ChamberSdfMesh>();

/**
 * Bake or reuse the cached local-space concave electron-density SDF mesh for one nested directory/cluster chamber
 * inside `shape` (2026-12-14, Slice 2B-2). Unveiled chambers bake at `axis = 12` over their immediate children (with
 * Flow `outlineEdges` when present); veiled leaf chambers bake at `axis = 10` and carry spatially localized 4-channel
 * archetype weights (`aKindWeights`) derived from `veiledContents.dots` so mixed-kind leaves show distinct code/test/doc
 * lobes with full 3D orbit parallax and `0 ms` palette switching. Strictly bounded inside `unit.radius`.
 */
export function innerChamberSdf(
  shape: GroupShape,
  unit: Pick<BodyUnit, "id" | "radius" | "depth" | "veiled" | "veiledContents">
): ChamberSdfMesh {
  const veiled = Boolean(unit.veiled);
  const maxR = Math.max(0.5, unit.radius);
  const from = assembledFrom.get(shape);
  const node = from
    ? (unit.depth === -1 ? from.root : bodyNodeIndexOf(from.root).get(unit.id))
    : undefined;

  if (node) {
    const cache = veiled ? veiledChamberCache : unveiledChamberCache;
    const hit = cache.get(node);
    if (hit) return hit;

    const rawChildren: BodySdfNode[] = node.children.map(child => ({
      x: child.x,
      y: child.y,
      z: child.z,
      radius: Math.max(0.25, child.node.radius)
    }));
    const limit = veiled ? 36 : 48;
    const margin = Math.min(from!.gaps.margin * (veiled ? 0.48 : 0.55), maxR * 0.14);
    const keptIndices = selectDirectionalIndices(rawChildren, limit, margin);
    const keptNodes = keptIndices.map(i => rawChildren[i]);

    let edges: MembraneEdge[] | undefined;
    if (node.outlineEdges && node.outlineEdges.length > 0) {
      const remap = new Map<number, number>();
      keptIndices.forEach((orig, idx) => remap.set(orig, idx));
      const mapped: MembraneEdge[] = [];
      for (const edge of node.outlineEdges) {
        const a = remap.get(edge.a);
        const b = remap.get(edge.b);
        if (a !== undefined && b !== undefined && a !== b) {
          mapped.push({ a, b, weight: 1, refCount: edge.refCount });
        }
      }
      if (mapped.length > 0) edges = mapped;
    }

    const baked = bakeBodySdf(keptNodes, {
      margin,
      maxGridAxis: 12,
      edges,
      maxRadius: maxR * 0.992
    });
    const positions = Float32Array.from(baked.positions);
    const normals = Float32Array.from(baked.normals);
    const contents = veiled ? (unit.veiledContents ?? veiledBagContents(node, unit.depth === -1 ? from!.centre : undefined)) : undefined;
    const kindWeights = veiled
      ? computeKindWeights(positions, maxR, contents)
      : new Float32Array((positions.length / 3) * 4);
    const mesh: ChamberSdfMesh = {
      positions,
      normals,
      kindWeights,
      indices: baked.triangles,
      radius: baked.radius
    };
    cache.set(node, mesh);
    return mesh;
  }

  // Fallback for synthetic units without a packed `BodyNode`: bake from veiled dots when present, else scaled unit SDF sphere.
  if (veiled && unit.veiledContents && unit.veiledContents.dots.length >= 2) {
    const dotNodes: BodySdfNode[] = unit.veiledContents.dots.slice(0, 36).map(dot => ({
      x: dot.x * maxR,
      y: dot.y * maxR,
      z: dot.z * maxR,
      radius: Math.max(maxR * 0.08, dot.r * maxR)
    }));
    const baked = bakeBodySdf(dotNodes, { margin: maxR * 0.08, maxGridAxis: 12, maxRadius: maxR * 0.992 });
    const positions = Float32Array.from(baked.positions);
    const normals = Float32Array.from(baked.normals);
    return {
      positions,
      normals,
      kindWeights: computeKindWeights(positions, maxR, unit.veiledContents),
      indices: baked.triangles,
      radius: baked.radius
    };
  }
  const unitSphere = unitChamberSdf();
  const positions = new Float32Array(unitSphere.positions.length);
  for (let i = 0; i < positions.length; i++) positions[i] = unitSphere.positions[i] * maxR;
  return {
    positions,
    normals: unitSphere.normals,
    kindWeights: veiled ? computeKindWeights(positions, maxR, unit.veiledContents) : unitSphere.kindWeights,
    indices: unitSphere.indices,
    radius: maxR
  };
}

/** One wrapped body handed to the scene-wide outside-in fair budget allocator (`allocatePictureUnits`, 2026-12-06). */
export interface PictureBodySpec {
  id: string;
  shape: GroupShape;
  hop?: number;
  whole?: boolean;
  /** Optional projected screen radius in CSS pixels used to prioritize approached shells under budget pressure. */
  screenRadius?: number;
  /** Optional camera frustum visibility flag (`false` yields budget slots to visible shells when over budget). */
  inFrustum?: boolean;
}

/** Allocation result for one body: the exact units to render, how many file dots it drew, and whether any chamber is veiled. */
export interface PictureBodyAllocation {
  units: BodyUnit[];
  drawnFiles: number;
  hasVeiled: boolean;
}

/** Max-min fair ("water-filling") split of `budget` across `demands`, deterministic in `(need, id)`. */
function waterFillBudgets(demands: ReadonlyArray<{ id: string; need: number }>, budget: number): Map<string, number> {
  const allocated = new Map<string, number>();
  if (!demands.length || budget <= 0) {
    for (const item of demands) allocated.set(item.id, 0);
    return allocated;
  }
  const sorted = [...demands].sort((a, b) => a.need - b.need || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  let remaining = budget;
  for (let i = 0; i < sorted.length; i++) {
    const left = sorted.length - i;
    const share = Math.floor(remaining / left);
    if (sorted[i].need <= share) {
      allocated.set(sorted[i].id, sorted[i].need);
      remaining -= sorted[i].need;
    } else {
      const extra = remaining - share * left;
      const rest = sorted.slice(i).sort((a, b) => b.need - a.need || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      rest.forEach((item, index) => allocated.set(item.id, share + (index < extra ? 1 : 0)));
      break;
    }
  }
  return allocated;
}

/** Emit every file and inner bubble of `root` completely unveiled (used when a body fits inside its fair budget). */
function emitAllUnits(root: BodyNode, gaps: BodyGaps, centre?: string): PictureBodyAllocation {
  const units: BodyUnit[] = [];
  let drawnFiles = 0;
  const walk = (node: BodyNode, ox: number, oy: number, oz: number, depth: number, parentId: string | undefined): void => {
    for (const child of node.children) {
      const x = ox + child.x, y = oy + child.y, z = oz + child.z;
      if (child.node.kind === "file") {
        if (child.node.id === centre) continue;
        units.push({ id: child.node.id, kind: "file", x, y, z, radius: child.node.radius, reach: child.node.radius + gaps.gap / 2, files: 1, archetype: child.node.archetype, depth, ...(parentId !== undefined ? { parent: parentId } : {}) });
        drawnFiles++;
      } else {
        units.push({ id: child.node.id, kind: "directory", x, y, z, radius: child.node.radius, reach: child.node.radius, files: child.node.files, depth, veiled: false, ...(parentId !== undefined ? { parent: parentId } : {}) });
        walk(child.node, x, y, z, depth + 1, child.node.id);
      }
    }
  };
  walk(root, 0, 0, 0, 0, undefined);
  return { units, drawnFiles, hasVeiled: false };
}

/**
 * Allocate units inside a single body given its fair file-dot `budget`, expanding outside-in breadth-first from the
 * body's root and wrapping only the deepest / below-target-size sub-chambers `{maxDepth + 1}` as veiled frosted-marble
 * leaf bags (2026-12-06). Every emitted unit stands strictly within its parent's packed radius with zero overlaps.
 */
function allocateBodyUnits(shape: GroupShape, budget: number): PictureBodyAllocation {
  const from = assembledFrom.get(shape);
  if (!from) {
    const existing = shape.units ?? [];
    const files = existing.filter(unit => unit.kind === "file").length;
    if (files <= budget) return { units: existing, drawnFiles: files, hasVeiled: existing.some(unit => unit.veiled) };
    const veiled = veiledUnits(shape);
    return { units: veiled, drawnFiles: 0, hasVeiled: true };
  }
  const { root, gaps, centre } = from;
  const bodyNeed = Math.max(0, root.files - (centre !== undefined ? 1 : 0));
  if (bodyNeed <= budget) return emitAllUnits(root, gaps, centre);
  if (budget <= 0) {
    const veiled = veiledUnits(shape);
    return { units: veiled, drawnFiles: 0, hasVeiled: true };
  }

  const directFilesOf = (node: BodyNode): BodyNode["children"] =>
    node.children.filter(child => child.node.kind === "file" && child.node.id !== centre);
  const subDirsOf = (node: BodyNode): BodyNode["children"] =>
    node.children.filter(child => child.node.kind === "directory");

  const rootDirect = directFilesOf(root);
  if (rootDirect.length > budget) {
    const veiled = veiledUnits(shape);
    return { units: veiled, drawnFiles: 0, hasVeiled: true };
  }

  const units: BodyUnit[] = [];
  let remaining = budget;
  let drawnFiles = 0;

  for (const child of rootDirect) {
    units.push({
      id: child.node.id,
      kind: "file",
      x: child.x,
      y: child.y,
      z: child.z,
      radius: child.node.radius,
      reach: child.node.radius + gaps.gap / 2,
      files: 1,
      archetype: child.node.archetype,
      depth: 0
    });
    drawnFiles++;
    remaining--;
  }

  const minTargetRadius = root.radius * FAIR_MIN_TARGET_SHARE;
  type Chamber = { node: BodyNode; x: number; y: number; z: number; depth: number; unitIndex: number; flatOnly?: boolean };
  const chambers: Chamber[] = [];
  let frontier: Chamber[] = [];

  for (const child of subDirsOf(root)) {
    const unitIndex = units.length;
    units.push({
      id: child.node.id,
      kind: "directory",
      x: child.x,
      y: child.y,
      z: child.z,
      radius: child.node.radius,
      reach: child.node.radius,
      files: child.node.files,
      depth: 0,
      veiled: true
    });
    const entry: Chamber = { node: child.node, x: child.x, y: child.y, z: child.z, depth: 0, unitIndex };
    chambers.push(entry);
    frontier.push(entry);
  }

  /** Emit all descendant files of `node` directly inside `parentId` (skipping microscopic sub-balloons inside tiny chambers). */
  const emitSubtreeFilesFlat = (node: BodyNode, ox: number, oy: number, oz: number, depth: number, parentId: string): void => {
    for (const child of node.children) {
      const x = ox + child.x, y = oy + child.y, z = oz + child.z;
      if (child.node.kind === "file") {
        if (child.node.id === centre) continue;
        units.push({
          id: child.node.id,
          kind: "file",
          x,
          y,
          z,
          radius: child.node.radius,
          reach: child.node.radius + gaps.gap / 2,
          files: 1,
          archetype: child.node.archetype,
          depth,
          parent: parentId
        });
        drawnFiles++;
        remaining--;
      } else {
        emitSubtreeFilesFlat(child.node, x, y, z, depth, parentId);
      }
    }
  };

  let balloonCount = chambers.length;
  while (frontier.length > 0 && remaining > 0) {
    // Open clickable-target chambers first in deterministic file-count order (never symbol-count-dependent radius,
    // which would jitter which sibling is veiled while scrubbing history commits). Smaller chambers open before larger
    // siblings so small folders never stay veiled while one giant sibling consumes the budget.
    frontier.sort((a, b) => {
      const aLeaf = a.flatOnly || a.node.radius < minTargetRadius || subDirsOf(a.node).length === 0 ? 1 : 0;
      const bLeaf = b.flatOnly || b.node.radius < minTargetRadius || subDirsOf(b.node).length === 0 ? 1 : 0;
      if (aLeaf !== bLeaf) return aLeaf - bLeaf;
      if (aLeaf === 0) {
        return directFilesOf(a.node).length - directFilesOf(b.node).length
          || a.node.files - b.node.files
          || (a.node.id < b.node.id ? -1 : a.node.id > b.node.id ? 1 : 0);
      }
      return a.node.files - b.node.files
        || (a.node.id < b.node.id ? -1 : a.node.id > b.node.id ? 1 : 0);
    });
    const nextFrontier: Chamber[] = [];
    for (const item of frontier) {
      const kids = subDirsOf(item.node);
      // Below the distinct clickable target-size floor, or deferred flat-only after hitting the body balloon cap:
      // emit its files directly if they fit without spawning microscopic or excessive sub-balloons.
      if (item.flatOnly || item.node.radius < minTargetRadius) {
        if (item.node.files <= remaining) {
          units[item.unitIndex].veiled = false;
          emitSubtreeFilesFlat(item.node, item.x, item.y, item.z, item.depth + 1, item.node.id);
        }
        continue;
      }
      const direct = directFilesOf(item.node);
      if (direct.length > remaining) continue;
      if (kids.length > 0 && balloonCount + kids.length > FAIR_MAX_BODY_BALLOONS) {
        // Defer flat emission to the next BFS wave so smaller depth-(d+1) chambers open first rather than letting
        // balloon-capped depth-d siblings jump ahead and exhaust the remaining dot budget.
        nextFrontier.push({ ...item, flatOnly: true });
        continue;
      }
      units[item.unitIndex].veiled = false;
      for (const child of direct) {
        units.push({
          id: child.node.id,
          kind: "file",
          x: item.x + child.x,
          y: item.y + child.y,
          z: item.z + child.z,
          radius: child.node.radius,
          reach: child.node.radius + gaps.gap / 2,
          files: 1,
          archetype: child.node.archetype,
          depth: item.depth + 1,
          parent: item.node.id
        });
        drawnFiles++;
        remaining--;
      }
      for (const child of kids) {
        const x = item.x + child.x, y = item.y + child.y, z = item.z + child.z;
        const unitIndex = units.length;
        units.push({
          id: child.node.id,
          kind: "directory",
          x,
          y,
          z,
          radius: child.node.radius,
          reach: child.node.radius,
          files: child.node.files,
          depth: item.depth + 1,
          veiled: true,
          parent: item.node.id
        });
        const entry: Chamber = { node: child.node, x, y, z, depth: item.depth + 1, unitIndex };
        chambers.push(entry);
        nextFrontier.push(entry);
        balloonCount++;
      }
    }
    frontier = nextFrontier;
  }

  // Reveal major nested veiled chambers inside any large veiled chamber that could not open its files (0 extra dots).
  const largeVeiled = chambers
    .filter(item => units[item.unitIndex].veiled && item.node.radius >= root.radius * VEILED_MIN_RADIUS_SHARE)
    .sort((a, b) => b.node.radius - a.node.radius || b.node.files - a.node.files || (a.node.id < b.node.id ? -1 : a.node.id > b.node.id ? 1 : 0));
  let nestedRemaining = VEILED_MAX_BAGS;
  for (const item of largeVeiled) {
    if (nestedRemaining <= 0) break;
    const nested = veiledSubtreeBags(item.node, item.x, item.y, item.z, item.depth + 1, item.node.id, root.radius, nestedRemaining);
    if (!nested.length) continue;
    units[item.unitIndex].veiled = false;
    units.push(...nested);
    nestedRemaining -= nested.length;
  }

  // Attach hidden semantic composition & normalized interior dots to every remaining veiled leaf bag.
  let hasVeiled = false;
  for (const item of chambers) {
    const unit = units[item.unitIndex];
    if (unit.veiled) {
      unit.veiledContents = veiledBagContents(item.node);
      hasVeiled = true;
    }
  }
  if (!hasVeiled) hasVeiled = units.some(unit => unit.veiled);
  return { units, drawnFiles, hasVeiled };
}

/**
 * Scene-wide outside-in fair budget allocator (2026-12-06): allocates the global `limit` (default `DRAWN_FILES`)
 * fairly across bodies in hop-priority tiers using max-min water-filling, then opens each over-budget body outside-in
 * breadth-first down to its deepest / below-clickable-target chambers `{maxDepth + 1}`. Guarantees
 * `sum(drawnFiles) <= limit`, determinism regardless of input order, and zero overlapping bags.
 */
export function allocatePictureUnits(bodies: ReadonlyArray<PictureBodySpec>, limit = DRAWN_FILES): Map<string, PictureBodyAllocation> {
  const result = new Map<string, PictureBodyAllocation>();
  if (!bodies.length) return result;

  const needOf = (spec: PictureBodySpec): number => {
    const from = assembledFrom.get(spec.shape);
    if (from) return Math.max(0, from.root.files - (from.centre !== undefined ? 1 : 0));
    return spec.shape.units?.filter(unit => unit.kind === "file").length ?? spec.shape.files ?? 0;
  };

  const items = bodies.map(spec => ({ spec, need: needOf(spec), hop: spec.hop ?? Infinity }));
  const totalNeed = items.reduce((sum, item) => sum + item.need, 0);

  // Fast path: when every body in the scene fits cleanly inside the budget, open everything with zero veiling.
  if (totalNeed <= limit) {
    for (const item of items) result.set(item.spec.id, allocateBodyUnits(item.spec.shape, item.need));
    return result;
  }

  // Preserve an unsplit start archipelago's main body (largest whole group at hop 0) in its own top priority sub-tier
  // when no explicit shells or emergent community chambers stand at hop 0.
  const hasHopZeroShell = items.some(item => !item.spec.whole && item.hop === 0);
  const mainWholeId = hasHopZeroShell
    ? undefined
    : items
        .filter(item => item.spec.whole && item.hop === 0)
        .sort((a, b) => b.need - a.need || (a.spec.id < b.spec.id ? -1 : a.spec.id > b.spec.id ? 1 : 0))[0]?.spec.id;

  const tiers = new Map<string, typeof items>();
  const tierKeys: Array<{ hop: number; sub: number; key: string }> = [];
  const addTier = (hop: number, sub: number, item: (typeof items)[number]): void => {
    const key = `${hop}:${sub}`;
    let group = tiers.get(key);
    if (!group) { group = []; tiers.set(key, group); tierKeys.push({ hop, sub, key }); }
    group.push(item);
  };
  const hasCameraPriority = items.some(item => item.spec.screenRadius !== undefined || item.spec.inFrustum !== undefined);
  if (hasCameraPriority) {
    const approached = items
      .filter(item => item.spec.inFrustum !== false && (item.spec.screenRadius ?? 0) >= 75)
      .sort((a, b) => (b.spec.screenRadius ?? 0) - (a.spec.screenRadius ?? 0) || (a.spec.id < b.spec.id ? -1 : a.spec.id > b.spec.id ? 1 : 0));
    const approachedRank = new Map<string, number>();
    approached.forEach((item, rank) => approachedRank.set(item.spec.id, rank));
    for (const item of items) {
      const rank = approachedRank.get(item.spec.id);
      if (rank !== undefined) {
        // Shells approached closely in frustum unpack their interior spheres first, largest on screen first.
        addTier(-2, rank, item);
      } else if (item.spec.inFrustum === false) {
        // Off-screen shells yield their file-dot budget to visible shells when total scene demand exceeds limit.
        addTier(1_000_000 + (Number.isFinite(item.hop) ? item.hop : 100_000), 1, item);
      } else {
        addTier(item.hop, item.spec.id === mainWholeId ? 0 : 1, item);
      }
    }
  } else {
    for (const item of items) addTier(item.hop, item.spec.id === mainWholeId ? 0 : 1, item);
  }
  tierKeys.sort((a, b) => (a.hop - b.hop) || (a.sub - b.sub));

  let remainingGlobal = Math.max(0, limit);
  const partialBodies: Array<{ spec: PictureBodySpec; need: number; budget: number }> = [];

  for (const { key } of tierKeys) {
    const group = tiers.get(key)!;
    const tierDemand = group.reduce((sum, item) => sum + item.need, 0);
    if (tierDemand <= remainingGlobal) {
      for (const item of group) {
        const alloc = allocateBodyUnits(item.spec.shape, item.need);
        result.set(item.spec.id, alloc);
        remainingGlobal -= alloc.drawnFiles;
      }
      continue;
    }
    const budgets = waterFillBudgets(group.map(item => ({ id: item.spec.id, need: item.need })), remainingGlobal);
    let tierUsed = 0;
    for (const item of group) {
      const b = budgets.get(item.spec.id) ?? 0;
      const alloc = allocateBodyUnits(item.spec.shape, b);
      result.set(item.spec.id, alloc);
      tierUsed += alloc.drawnFiles;
      if (alloc.hasVeiled && alloc.drawnFiles < item.need) {
        partialBodies.push({ spec: item.spec, need: item.need, budget: b });
      }
    }
    remainingGlobal = Math.max(0, remainingGlobal - tierUsed);
  }

  // Reclaim any unused dots left over by indivisible flat bodies (or discrete chamber rounding) and offer them to
  // partially-opened structured bodies in one clean pass so budget is never wasted unnecessarily.
  if (remainingGlobal > 0 && partialBodies.length > 0) {
    const extraDemands = partialBodies
      .filter(entry => {
        const current = result.get(entry.spec.id)!;
        const from = assembledFrom.get(entry.spec.shape);
        const rootDirect = from ? from.root.children.filter(c => c.node.kind === "file" && c.node.id !== from.centre).length : 0;
        return current.drawnFiles > 0 || rootDirect <= entry.budget + remainingGlobal;
      })
      .map(entry => ({ entry, deficit: entry.need - result.get(entry.spec.id)!.drawnFiles }))
      .filter(item => item.deficit > 0);
    if (extraDemands.length > 0) {
      const bonus = waterFillBudgets(extraDemands.map(item => ({ id: item.entry.spec.id, need: item.deficit })), remainingGlobal);
      for (const { entry } of extraDemands) {
        const add = bonus.get(entry.spec.id) ?? 0;
        if (add <= 0) continue;
        const prev = result.get(entry.spec.id)!;
        const nextBudget = prev.drawnFiles + add;
        const nextAlloc = allocateBodyUnits(entry.spec.shape, nextBudget);
        if (nextAlloc.drawnFiles > prev.drawnFiles && nextAlloc.drawnFiles - prev.drawnFiles <= remainingGlobal) {
          remainingGlobal -= nextAlloc.drawnFiles - prev.drawnFiles;
          result.set(entry.spec.id, nextAlloc);
        }
      }
    }
  }

  return result;
}

/** A body's shape from its packed bubble: every file's place, the units its skin shows within `DRAWN_FILES`, its outline. */
function assembled(seed: string, root: BodyNode, gaps: BodyGaps, centre?: string): GroupShape {
  const members: GroupMember[] = [], units: BodyUnit[] = [];
  /** Every file's place, depth first. */
  const place = (node: BodyNode, ox: number, oy: number, oz: number): void => {
    for (const child of node.children) {
      const x = ox + child.x, y = oy + child.y, z = oz + child.z;
      if (child.node.kind === "file") members.push({ id: child.node.id, x, y, z, radius: child.node.radius });
      else place(child.node, x, y, z);
    }
  };
  place(root, 0, 0, 0);
  // What the skin shows: opened breadth-first, a bubble's own files counted against the limit when it opens.
  let shown = 0;
  const queue: Array<{ node: BodyNode; x: number; y: number; z: number; depth: number }> = [{ node: root, x: 0, y: 0, z: 0, depth: 0 }];
  const veiledQueue: Array<{ node: BodyNode; x: number; y: number; z: number; depth: number; unitIndex: number }> = [];
  const fileCount = (node: BodyNode): number => node.children.filter(child => child.node.kind === "file" && child.node.id !== centre).length;
  let veiled = false;
  if (fileCount(root) > DRAWN_FILES) veiled = true;
  else shown += fileCount(root);
  for (let at = 0; !veiled && at < queue.length; at++) {
    const { node, x: ox, y: oy, z: oz, depth } = queue[at];
    // The smaller bubbles open first, so that as many as can be are seen open.
    for (const child of [...node.children].sort((a, b) => a.node.files - b.node.files || (a.node.id < b.node.id ? -1 : 1))) {
      const x = ox + child.x, y = oy + child.y, z = oz + child.z;
      if (child.node.kind === "file") {
        if (child.node.id !== centre) units.push({ id: child.node.id, kind: "file", x, y, z, radius: child.node.radius, reach: child.node.radius + gaps.gap / 2, files: 1, archetype: child.node.archetype, depth, parent: node === root ? undefined : node.id });
        continue;
      }
      const inner = fileCount(child.node), open = shown + inner <= DRAWN_FILES;
      if (open) shown += inner;
      const unitIndex = units.length;
      units.push({ id: child.node.id, kind: "directory", x, y, z, radius: child.node.radius, reach: child.node.radius, files: child.node.files, depth, veiled: !open, parent: node === root ? undefined : node.id });
      if (open) queue.push({ node: child.node, x, y, z, depth: depth + 1 });
      else veiledQueue.push({ node: child.node, x, y, z, depth, unitIndex });
    }
  }
  // When a child directory could not open its individual files, still reveal its visible subdirectories as nested cell
  // bags (largest chambers first, sharing the body's VEILED_MAX_BAGS cap, drawing zero extra file dots).
  if (!veiled && veiledQueue.length) {
    veiledQueue.sort((a, b) => b.node.radius - a.node.radius || b.node.files - a.node.files || (a.node.id < b.node.id ? -1 : a.node.id > b.node.id ? 1 : 0));
    let remaining = VEILED_MAX_BAGS;
    for (const item of veiledQueue) {
      if (remaining > 0) {
        const nested = veiledSubtreeBags(item.node, item.x, item.y, item.z, item.depth + 1, item.node.id, root.radius, remaining);
        if (nested.length) {
          units[item.unitIndex].veiled = false;
          units.push(...nested);
          remaining -= nested.length;
          continue;
        }
      }
      units[item.unitIndex].veiledContents = veiledBagContents(item.node);
    }
  }
  const outline = root.children.map(child => ({ id: child.node.id, x: child.x, y: child.y, z: child.z, radius: child.node.radius }));
  const shape: GroupShape = {
    seed,
    members,
    outline,
    ...(root.outlineEdges?.length ? { outlineEdges: root.outlineEdges } : {}),
    units,
    radius: root.radius,
    margin: gaps.margin,
    veiled,
    files: root.files
  };
  // Register before veiledUnits(shape) so a veiled directory body can read its packed tree for nested cell bags.
  assembledFrom.set(shape, { root, gaps, ...(centre !== undefined ? { centre } : {}) });
  if (veiled) units.push(...veiledUnits(shape));
  return shape;
}

/** The pops of a picture after `directory` is popped open, or wrapped again with every pop beneath it. */
export function poppedAfter(popped: ReadonlySet<string>, directory: string, open: boolean): Set<string> {
  const next = new Set(popped);
  if (open) { next.add(directory); return next; }
  for (const at of popped) if (at === directory || directory === "" || at.startsWith(`${directory}/`)) next.delete(at);
  return next;
}

/**
 * What a body's pop releases, about the place the body stood (2026-11-05; the third round's bodies, 2026-11-07): each of
 * its files where its packing held it, and each bubble of its own skin where the skin showed it, as the body of its
 * directory, its packing taken from the popped body's (`innerShape`). A bubble is named by `bubbleId`: a directory
 * shell's id in the Flow layout, the directory's hub's in the Structure layout, where the bubbles are hubs.
 */
export function releaseOf(shape: GroupShape, place: Placed, bubbleId: (directory: string) => string = shellId): { born: Map<string, Placed>; bodies: Map<string, GroupShape> } {
  const born = new Map<string, Placed>(), bodies = new Map<string, GroupShape>();
  for (const member of shape.members) born.set(member.id, { x: place.x + member.x, y: place.y + member.y, z: place.z + member.z });
  for (const unit of shape.units ?? []) if (unit.kind === "directory" && unit.depth === 0) born.set(bubbleId(unit.id), { x: place.x + unit.x, y: place.y + unit.y, z: place.z + unit.z });
  for (const part of shape.outline ?? []) {
    const inner = innerShape(shape, part.id, bubbleId(part.id));
    if (inner) bodies.set(bubbleId(part.id), inner);
  }
  return { born, bodies };
}

/** One bubble of the Structure layout: a directory's hub drawn as the body of what stands under it, by the hub's id. */
export interface StructureCell {
  id: string;
  directory: string;
  /** Every file and document under the directory, at any depth, that the picture does not show, in id order. */
  files: string[];
}

/**
 * The bubbles of the Structure layout with Group Wrappers on (2026-11-07, the bag of cells): every directory hub the
 * picture shows none of whose children it shows, a hub at the frontier of the hops or one not opened, is drawn as the
 * body of everything under its directory, built from the leaves as a shell's body is, and keeps the hub's place, its
 * containment wire to its parent and its actions; a hub whose children the picture shows stays a hub with its spokes.
 * The owner, of the shells of the Connections layout, "I LOOOOOOOOVE seeing the cells in these embryos", and then "can
 * we also get the bag-of-cells look for the "structure" part too?" (Turn 8 of the November 6 record, linked from this file's
 * Live Doc).
 * The tree is read from the containment links, a hub's to its child hubs and to its own files and documents; a bubble
 * holds what under it the picture does not show, so that nothing is drawn twice. In directory order.
 *
 * No bubble shows one cell (the owner, November 7: "Make no embryos which appear to have only one cell"): a hub at the
 * frontier with one file under it is no bubble; that file stands in the hub's place, on the hub's wire to its parent
 * (`lone`), as a bubble's packing holds a subdirectory of one file as that file. It stands for the hub when it is asked
 * about too, so that holding it moves nothing; only a hub that is itself `opened` stands beside its one file.
 */
export function structureCells(nodes: ReadonlyArray<{ id: string; directoryPath?: string }>,
  links: ReadonlyArray<{ source: string | { id: string }; target: string | { id: string }; kind?: string }>, shown: ReadonlySet<string>, opened: ReadonlySet<string> = new Set()):
  { cells: StructureCell[]; lone: Array<{ hub: string; file: string; parent?: string }> } {
  const end = (endpoint: string | { id: string }): string => (typeof endpoint === "string" ? endpoint : endpoint.id);
  const children = new Map<string, string[]>(), parents = new Map<string, string>();
  for (const link of links) if (link.kind === "containment") {
    const parent = end(link.source);
    (children.get(parent) ?? children.set(parent, []).get(parent)!).push(end(link.target));
    parents.set(end(link.target), parent);
  }
  const hubs = new Set(nodes.filter(node => node.directoryPath !== undefined).map(node => node.id));
  const cells: StructureCell[] = [], lone: Array<{ hub: string; file: string; parent?: string }> = [];
  for (const node of nodes) {
    if (node.directoryPath === undefined || !shown.has(node.id)) continue;
    const below = children.get(node.id) ?? [];
    if (below.length === 1 && !hubs.has(below[0]) && shown.has(below[0]) && !opened.has(node.id)) {
      lone.push({ hub: node.id, file: below[0], ...(parents.has(node.id) ? { parent: parents.get(node.id) } : {}) });
      continue;
    }
    if (!below.length || below.some(id => shown.has(id))) continue;
    // Every leaf beneath it, whatever the depth, but what the picture shows apart from it: a pinned file, or a directory
    // opened deep inside, whose chain of hubs the hops did not join to this one, stands for itself and is not held twice.
    const files: string[] = [], stack = [...below];
    while (stack.length) {
      const id = stack.pop()!;
      if (shown.has(id)) continue;
      if (hubs.has(id)) stack.push(...(children.get(id) ?? []));
      else files.push(id);
    }
    if (files.length > 1) cells.push({ id: node.id, directory: node.directoryPath, files: files.sort() });
    else if (files.length === 1) lone.push({ hub: node.id, file: files[0], ...(parents.has(node.id) ? { parent: parents.get(node.id) } : {}) });
  }
  return { cells: cells.sort((a, b) => (a.directory < b.directory ? -1 : a.directory > b.directory ? 1 : 0)), lone: lone.sort((a, b) => (a.hub < b.hub ? -1 : a.hub > b.hub ? 1 : 0)) };
}

/**
 * Where a child of the structure layout stands about its hub: the hub's id, its spoke's rest length, its place about the
 * hub. In a hand (2026-12-02) the place is in the hub's own frame, whose z leads away from the hub's parent, `away`:
 * the spoke holds how far the child stands from its hub, and a lift of the motion (`FieldLift`) how far in front from
 * the parent's side, so that the formation turns with the hub's line to its parent.
 */
export interface Spoke {
  hub: string;
  rest: number;
  at: Placed;
  away?: string;
}

/**
 * How far round from the axis a hand opens (2026-12-02): 75 degrees, 150 across, short of the hub's own plane. Opened to
 * the plane, the repulsion of a hand of 128 pressed the members at its rim 37 units behind it in the headless twin of
 * the owner's picture, 29 of them behind the hub; at 75 degrees the rim's height in front of the hub holds them.
 */
export const HAND_OPENING = 75 * Math.PI / 180;

/**
 * The directions a member of a hand may stand in from its hub (2026-12-02): the axis away from the hub's parent first,
 * then 255 along a Fibonacci cap about it, nearest the axis first, out to `HAND_OPENING`, never behind the hub.
 */
const HAND_DIRECTIONS: ReadonlyArray<Placed> = [{ x: 0, y: 0, z: 1 }, ...Array.from({ length: 255 }, (_, i) => {
  const h = 1 - (i + 1) / 255 * (1 - Math.cos(HAND_OPENING)), ring = Math.sqrt(Math.max(0, 1 - h * h)), turn = (i + 1) * GOLDEN_ANGLE;
  return { x: ring * Math.cos(turn), y: ring * Math.sin(turn), z: h };
})];

/**
 * How far along a unit direction from the origin, at `from` or beyond, a sphere of `radius` first stands clear of every
 * sphere placed by `gap` between their surfaces; `beyond` or more when it cannot stand nearer than that.
 */
function clearAlong(d: Placed, from: number, radius: number, gap: number, placed: ReadonlyArray<Placed & { r: number }>, beyond: number): number {
  let reach = from;
  for (let moved = true; moved && reach < beyond;) {
    moved = false;
    for (const p of placed) {
      const clearance = radius + p.r + gap, along = d.x * p.x + d.y * p.y + d.z * p.z;
      const room = along * along - (p.x * p.x + p.y * p.y + p.z * p.z - clearance * clearance);
      if (room <= 0) continue;
      const root = Math.sqrt(room);
      if (reach > along - root && reach < along + root) { reach = along + root; moved = true; }
    }
  }
  return reach;
}

/** Largest first, then by a number seeded by the id, then by the id: an order that does not depend on the order given. */
const largestFirst = (a: Packable, b: Packable): number => b.radius - a.radius || seededFraction(a.id) - seededFraction(b.id) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/**
 * A hub's members as a hand (2026-12-02, the owner: "spread them like hands, trying to use only like 180 degrees of the
 * space and extruding items out farther as needed to space things out"; designers know it as a cone tree, Robertson,
 * Mackinlay and Card, 1991): about a hub of `hubRadius` at the origin, in the half of space where z is not negative, z
 * leading away from the hub's parent. Each member, the largest first, stands as near the hub as it can clear the hub
 * and every member placed by `gap` between their surfaces, in whichever direction allows the nearest, the one nearest
 * the axis of those as near: so the nearest tier fills first, from the axis out to the hub's own plane, and the next
 * stands farther out as the count grows. Returns each member's place and the radius about the hub that holds them all.
 */
export function packHand(units: readonly Packable[], hubRadius: number, gap: number): { places: Map<string, Placed>; extent: number } {
  const places = new Map<string, Placed>(), placed: Array<Placed & { r: number }> = [];
  let extent = hubRadius;
  for (const unit of [...units].sort(largestFirst)) {
    const from = hubRadius + unit.radius + gap;
    let best = Infinity, toward = HAND_DIRECTIONS[0];
    for (const d of HAND_DIRECTIONS) {
      const reach = clearAlong(d, from, unit.radius, gap, placed, best);
      if (reach < best - 1e-9) { best = reach; toward = d; }
    }
    const at = { x: toward.x * best, y: toward.y * best, z: toward.z * best };
    places.set(unit.id, at);
    placed.push({ ...at, r: unit.radius });
    extent = Math.max(extent, best + unit.radius);
  }
  return { places, extent };
}

/**
 * The spokes of the structure layout's bag of cells (2026-11-08, hand formation chosen by the owner 2026-12-02): each
 * hub with a shown parent stands its children in front of it, away from its parent (`packHand`), each child's place in
 * the hub's frame (`Spoke`). Root branches start on a common arc and settle at their own spring lengths.
 * Each file occupies its sphere, a bubble its body, and an open subdirectory hub
 * the reach of its own formation, packed first, so that what an open subdirectory spreads around it has its room.
 *
 * The skins keep their own packing, free of their hubs: a ball centred on a small hub must be twice as wide as its
 * largest child, and nested so, the bubble of this repository's tests grew tenfold (545 units to 5,748, tried on
 * 2026-11-08). So a pop releases its children where the skin showed them, and they move from there to where their
 * spokes rest. By the child's id; the containment links read are those between shown nodes.
 */
export function structureSpokes(links: ReadonlyArray<{ source: string | { id: string }; target: string | { id: string }; kind?: string }>, shown: ReadonlySet<string>,
  radiusOf: (id: string) => number, gap: number): Map<string, Spoke> {
  const end = (endpoint: string | { id: string }): string => (typeof endpoint === "string" ? endpoint : endpoint.id);
  const children = new Map<string, string[]>(), parents = new Map<string, string>();
  for (const link of links) {
    if (link.kind !== "containment") continue;
    const hub = end(link.source), child = end(link.target);
    if (shown.has(hub) && shown.has(child)) { (children.get(hub) ?? children.set(hub, []).get(hub)!).push(child); parents.set(child, hub); }
  }
  const spokes = new Map<string, Spoke>(), extents = new Map<string, number>();
  const extentOf = (hub: string, path: Set<string>): number => {
    const known = extents.get(hub);
    if (known !== undefined) return known;
    const own = radiusOf(hub), below = children.get(hub) ?? [];
    if (!below.length || path.has(hub)) return own;
    path.add(hub);
    const units: Packable[] = below.map(child => ({ id: child, radius: children.has(child) ? extentOf(child, path) : radiusOf(child) }));
    path.delete(hub);
    // Child hands face away from their parent. Root branches share the resting eye’s plane.
    const parent = parents.get(hub), framed = parent !== undefined;
    const packing: { places: Map<string, Placed>; extent: number; rests?: Map<string, number> } = framed
      ? packHand(units, own, gap)
      : variantAStructureRootPlaces(units, own, gap);
    const { places, extent, rests } = packing;
    for (const child of below) {
      const at = places.get(child)!;
      spokes.set(child, { hub, rest: rests?.get(child) ?? Math.hypot(at.x, at.y, at.z), at, ...(framed ? { away: parent } : {}) });
    }
    extents.set(hub, extent);
    return extent;
  };
  for (const hub of [...children.keys()].sort()) extentOf(hub, new Set());
  return spokes;
}
