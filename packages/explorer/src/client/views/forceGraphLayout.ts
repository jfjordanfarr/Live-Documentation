/**
 * Shared 3D Local Map layout model: sphere and shell radii, coupling-weighted
 * spring lengths, placement of newly entering nodes, force-field assembly, and
 * the stillness-driven easing loop used both in the browser and headlessly.
 *
 * Moves nodes through `SpatialField` at a steady strength instead of D3's
 * cooling clock, settling only when the largest per-tick step stays below
 * visible motion across consecutive ticks.
 */

import { forceSimulation, type Force, type SimulationNodeDatum } from "d3-force-3d";

import { isDocumentArchetypeLike } from "../graph-helpers";
import { isCodeArchetype, type ForceGraphTuning, type SpatialLayout } from "../types";
import {
  computeFlowLandmarkSeeds, fromSpatialFrame, referenceBalance, SPATIAL_FRAME_FORWARD,
  SPATIAL_FRAME_RIGHT, transverseOf, VARIANT_A_HINGE_AXIS, type LandmarkEdge, type SpatialLayoutVariant
} from "./forceGraphLayoutVariants";
import { nodeScaleValue, type NodeScaleReference } from "./forceGraphNodeScale";
import { diagonalOf, SpatialField, SpatialMotion, type FieldDirectedEdge, type FieldPolarity, type MotionSettings, type MotionTick } from "./forceGraphPhysics";
import {
  characteristicFieldRadius,
  DEFAULT_DOOR_PULL,
  FLOW_POLARITY_PRESETS,
  MAX_DOOR_PULL,
  type FlowPolaritySettings,
  type SpatialNodePolarity
} from "./forceGraphPolarity";
import { nextRevealCount, REVEAL, revealLayers, type RevealAttention, type RevealSettings } from "./forceGraphReveal";
import { defaultHops, spatialScope, startHops, startOf, type StartableNode } from "./forceGraphScope";
import { under } from "./localView/directory-state";

/** The documented interface and mutable position of a file, or of a directory hub, in the spatial layout. */
export interface SpatialNode extends SimulationNodeDatum {
  /** Shared CSS radius limit and arrival distance for quiet root Flow stars. */
  overview?: Readonly<{ maxPx: number; baseDist: number }>;
  id: string;
  publicSymbols: readonly string[];
  /** The public-symbol count when the names are not at hand, as at a step of the history (2026-10-18); `publicSymbols.length` otherwise. */
  symbolCount?: number;
  /** A directory junction, including the scan root as the empty path; its size is independent of its descendants. */
  directoryPath?: string;
  /** A directory shell's count of the hidden files it holds (2026-11-05, `forceGraphShells.ts`): its size is theirs. */
  shellFiles?: number;
  /** A directory shell's radius, `shellRadius` of the files it holds as the tuning sizes them (2026-11-06). */
  shellBody?: number;
  /** The file's kind; `related-doc` for a document a Related Docs or Citing Docs switch shows, which is sized as a folder is. */
  archetype?: string;
  /** On-disk source file length in bytes when known (2026-12-07). */
  fileBytes?: number;
  /** Corpus-level positive medians computed once from unfiltered scan files (2026-12-07). */
  scaleRef?: NodeScaleReference;
}

/** Whether a node is a document (`document` or `related-doc`), drawn because a document switch is on. */
export const isDocumentNode = (node: Pick<SpatialNode, "archetype">): boolean => isDocumentArchetypeLike(node.archetype);

/**
 * How many public symbols a file exposes: the count it carries, or its names counted. A count that is not a number of
 * symbols, as a broken or hostile history file can carry, is none, so that one bad value cannot give a sphere a size the
 * motion refuses and stop the picture (2026-10-21).
 */
export const symbolCountOf = (node: Pick<SpatialNode, "publicSymbols" | "symbolCount">): number => {
  const count: unknown = node.symbolCount ?? node.publicSymbols.length;
  return typeof count === "number" && Number.isFinite(count) && count >= 0 ? count : 0;
};

/** One undirected file pair; count is the number of documented references in either direction. */
export interface SpatialLink<N extends SpatialNode = SpatialNode> {
  source: string | N;
  target: string | N;
  count: number;
  /** References where `source` uses `target` when carried on a `FileConnection` or bundled shell wire. */
  forward?: number;
  /** References where `target` uses `source` when carried on a `FileConnection` or bundled shell wire. */
  backward?: number;
  /** Containment remains a separate structural relationship in reports. */
  kind?: string;
  /**
   * The spring's rest length when the picture knows it better than the sizes do: a containment spoke of the structure
   * layout with Group Wrappers on, the child's distance from its hub in the packing of the hub's bubble (2026-11-08,
   * `structureSpokes`). None for every other link, whose length is ruled by the sizes and the gap.
   */
  rest?: number;
}

/**
 * Sphere volume in baseline units. Files grow with their exposed symbols; every directory is the same four-unit
 * junction, independent of depth, contents and symbol scaling. This is the moderate uniform marker of the October 24
 * comparison, reaffirmed November 1: hierarchy is carried by containment, not by large ancestors covering their children.
 *
 * A document is the same four-unit marker (2026-11-27). It offers no symbols, so by the files' rule it was the least
 * sphere there is, a file with none: with Show Related Docs on, `types.ts` at one hop drew its seven documents 3.0 to
 * 4.8 px in radius, and the root, looking for them, found none (Turn 10 of that day's record). A document is not on the
 * symbols' scale at all, as a folder is not, so it takes the folders' size, which the key says of both.
 */
export function spatialNodeValue(node: SpatialNode, tuning: ForceGraphTuning): number {
  return nodeScaleValue(node, tuning, node.scaleRef);
}

/**
 * The radius of so many files' volume, each a file with no symbols: the cube root of the count times that file's radius.
 * A wrapped island's seed keeps this much room beside a wrapper's padding (2026-11-05).
 */
export function filesRadius(files: number, tuning: Pick<ForceGraphTuning, "nodeSize">): number {
  return tuning.nodeSize * Math.cbrt(Math.max(1, files));
}

/** The room a shell's packing keeps around each of its files' spheres, in radii of a file with no symbols: a wrapper's padding (`wrapperPadding`). */
const SHELL_PADDING = 1.5;

/**
 * The share of a shell's volume its files' padded spheres fill (2026-11-06): about as densely as spheres of mixed sizes
 * pulled apart inside a ball settle, so that a shell's own files fit within it apart. A shell's subdirectories' balloons,
 * each this rule's size, fill it whole together and overlap a little where they are all it holds.
 */
export const SHELL_PACKING = 0.6;

/**
 * A directory shell's radius from its files' spheres' radii, its true size (2026-11-06): the volume of its files, each
 * sphere in a wrapper's padding, at the packing's density. It is the size its skin is drawn at and the room in which a
 * pop releases its files and its subdirectories' shells, each subdirectory's shell its own files' radius by the same
 * rule. The owner found the shells of November 5 drawn far smaller than what burst out of them, "a vast difference
 * between the skinned mesh and what emerges from it on click" (Turn 3 of the November 6 record, linked from this file's
 * Live Doc): their bodies were the files' volume alone, with no padding and no symbols, measured to rest faster on this repository's
 * picture pinned on `forceGraphView.ts` (924 frames at two and a half times that size against 334 with no shells). The
 * cost was not the size itself but the stiffness of a large body's contacts, which held every tick of the picture to two
 * substeps; a shell is now soft (`SHELL_SOFTNESS`) and born outside the mass (`placeNewSpheres`).
 */
export function shellRadiusOf(radii: readonly number[], tuning: Pick<ForceGraphTuning, "nodeSize">): number {
  const padding = SHELL_PADDING * tuning.nodeSize;
  let volume = 0;
  // Summed smallest first, so that the radius is the same to the last digit whatever order the files come in.
  for (const radius of [...radii].sort((a, b) => a - b)) volume += (radius + padding) ** 3;
  return Math.cbrt(Math.max(volume, (tuning.nodeSize + padding) ** 3) / SHELL_PACKING);
}

/** A directory shell's radius, its true size, from its files as the tuning sizes them (`shellRadiusOf`). */
export function shellRadius(files: readonly SpatialNode[], tuning: ForceGraphTuning): number {
  return shellRadiusOf(files.map(file => spatialNodeRadius(file, tuning)), tuning);
}

/**
 * How hard a shell pushes back on a sphere closer than their clearance, as a share of what two files do (2026-11-06): a
 * balloon gives. The motion's tick is one step while the stiffest sphere's stiffness stays under eight; a contact adds
 * twice the collision's stiffness, six, so that one light contact on a shell wired by springs worth more than two split
 * every tick of this repository's pinned picture in two (560 evaluations of the field to rest against 326 with no shells,
 * in the headless twin). At a third, a contact adds two, 383; but once the Live Docs were regenerated, three files rested
 * against `engine/src` and took it past eight again (650 against 314). At a sixth, a contact adds one, and a shell wired
 * like `engine/src` may rest against six (355 and 430 evaluations, before and after). The cost: a hub file pressed
 * between a shell and the mass sinks through the collision's five-unit gap and up to a unit past the skin.
 */
export const SHELL_SOFTNESS = 1 / 6;

/** The directions a new shell is tried in besides toward what it is wired to: 64, evenly over the sphere (third round). */
const SHELL_DIRECTIONS: ReadonlyArray<Placed> = Array.from({ length: 64 }, (_, i) => {
  const h = 1 - 2 * (i + 0.5) / 64, ring = Math.sqrt(1 - h * h), turn = i * Math.PI * (3 - Math.sqrt(5));
  return { x: ring * Math.cos(turn), y: h, z: ring * Math.sin(turn) };
});

/**
 * Actual sphere radius, shared by rendering, collision clearance and the command's report; a shell's is its body's, or,
 * told only how many files it holds, that of so many files with no symbols.
 */
export function spatialNodeRadius(node: SpatialNode, tuning: ForceGraphTuning): number {
  if (node.shellFiles !== undefined) return node.shellBody ?? shellRadiusOf(Array.from({ length: Math.max(1, node.shellFiles) }, () => tuning.nodeSize), tuning);
  return tuning.nodeSize * Math.cbrt(spatialNodeValue(node, tuning));
}

/**
 * More coupling reduces the desired surface gap with diminishing returns, without changing the node-size meaning; a link
 * that carries its own rest length, a structure spoke from its hub's packing (2026-11-08), keeps that.
 */
export function spatialLinkDistance(link: SpatialLink, tuning: ForceGraphTuning): number {
  if (typeof link.source === "string" || typeof link.target === "string") throw new Error("Spatial link endpoints must be resolved before measuring distance.");
  if (link.rest !== undefined && Number.isFinite(link.rest) && link.rest > 0) return link.rest;
  const sourceShell = link.source.shellFiles !== undefined, targetShell = link.target.shellFiles !== undefined;
  let gap: number;
  if (sourceShell && targetShell) {
    // Two macro shells wired by bundled references (Scan-root Flow emergent communities): pull heavily coupled
    // subsystems closer while keeping generous proportional air so bundled wires and every shell's label read clearly.
    const meanRadius = (spatialNodeRadius(link.source, tuning) + spatialNodeRadius(link.target, tuning)) / 2;
    const scaledGap = tuning.linkGap * 2.25 / (1 + 0.22 * Math.log2(Math.max(1, link.count)));
    gap = Math.max(96, meanRadius * 0.95, Math.max(tuning.collisionGap, scaledGap));
  } else if (sourceShell || targetShell) {
    // A directory shell aggregates many hidden files beyond the hops: keep it orbiting outside the active neighbourhood
    // instead of letting its summed wire count collapse the shell onto the pinned core (2026-11-25).
    gap = Math.max(tuning.collisionGap, tuning.linkGap * 1.35);
  } else {
    gap = Math.max(tuning.collisionGap, tuning.linkGap / (1 + tuning.coupling * Math.log2(Math.max(1, link.count))));
  }
  return spatialNodeRadius(link.source, tuning) + spatialNodeRadius(link.target, tuning) + gap;
}

/**
 * A member of a hand or a plate of the structure layout held in front of its hub (2026-12-02, `structureSpokes`): the
 * member, its hub, the hub's parent the formation faces away from, and the member's place in the hub's frame, z away
 * from the parent. The motion holds its height in front of the hub, z, by a lift (`FieldLift`) as hard as the member's
 * spoke holds its length.
 */
export interface MemberLift {
  member: string;
  hub: string;
  away: string;
  at: Placed;
}

/**
 * Which links pull in a layout: documented references place files by their analyzed connections, containment places
 * them by their declared directories. The other kind stays in the data to be drawn on demand and moves nothing. A
 * document's citation of a file pulls by the tuning's lever (`citedByPull`), which at zero leaves it drawn alone, so
 * that whether such a link should shape the picture can be seen before it is decided (the owner, 2026-10-22).
 */
export function linkPulls(link: Pick<SpatialLink, "kind">, layout: SpatialLayout, tuning?: Pick<ForceGraphTuning, "citedByPull">): boolean {
  if (layout === "structure") return link.kind === "containment";
  if (link.kind === "cited-by") return tuning === undefined || tuning.citedByPull > 0;
  return link.kind !== "containment";
}

/**
 * A place given in a hub's frame, its z leading away from the hub's parent, turned into the picture's (2026-12-02): the
 * offset from the hub along the line from `parent` through `hub`, and across it by two directions square to it, chosen
 * from the picture's axes the same way every time. A hub standing where its parent stands leaves the place unturned.
 */
export function framedOffset(at: Placed, hub: Placed, parent: Placed, parentTransverse?: readonly [number, number, number]): Placed {
  const ax = hub.x - parent.x, ay = hub.y - parent.y, az = hub.z - parent.z, length = Math.hypot(ax, ay, az);
  if (!(length > 1e-9)) return { ...at };
  const zx = ax / length, zy = ay / length, zz = az / length;
  // The picture's axis least along the frame's, crossed with it, is the frame's x; the frame's y completes it.
  const least = Math.abs(zx) <= Math.abs(zy) && Math.abs(zx) <= Math.abs(zz) ? 0 : Math.abs(zy) <= Math.abs(zz) ? 1 : 2;
  const wx = least === 0 ? 1 : 0, wy = least === 1 ? 1 : 0, wz = least === 2 ? 1 : 0;
  let xx = zy * wz - zz * wy, xy = zz * wx - zx * wz, xz = zx * wy - zy * wx;
  const across = Math.hypot(xx, xy, xz);
  xx /= across; xy /= across; xz /= across;
  if (parentTransverse) [xx, xy, xz] = transverseOf(hub, parent, parentTransverse);
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return { x: at.x * xx + at.y * yx + at.z * zx, y: at.x * xy + at.y * yy + at.z * zy, z: at.x * xz + at.y * yz + at.z * zz };
}

/** How hard a pulling link's spring pulls, as a share of a reference's: the tuning's lever for a document's citation, one for the rest. */
export function springShare(link: Pick<SpatialLink, "kind">, tuning: Pick<ForceGraphTuning, "citedByPull">): number {
  return link.kind === "cited-by" ? tuning.citedByPull : 1;
}

/** A point the simulation placed, or the carry did. */
export interface Placed { x: number; y: number; z: number }

/** What the placement of a new sphere reads of a node beside its position: for a hub its directory, for a file its path. */
export interface PlaceableNode extends SpatialNode {
  codeRelativePath?: string;
}

const isPlaced = (node: SpatialNode): node is SpatialNode & Placed => Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z);

/** A unit vector seeded by the id, the same on every machine, so that a born sphere's direction is reproducible headlessly. */
export function seededDirection(id: string): Placed {
  let hash = 2166136261;
  for (let index = 0; index < id.length; index++) { hash ^= id.charCodeAt(index); hash = Math.imul(hash, 16777619) >>> 0; }
  const u = (hash & 0xffff) / 0x10000, v = ((hash >>> 16) & 0xffff) / 0x10000;
  const z = 2 * v - 1, r = Math.sqrt(Math.max(0, 1 - z * z)), theta = 2 * Math.PI * u;
  return { x: r * Math.cos(theta), y: r * Math.sin(theta), z };
}

/**
 * How far out the largest placed group reaches: the greatest distance from the origin among the placed spheres of the
 * placed group with the most members, groups being joined by the pulling links. Zero when nothing is placed.
 */
function massRadiusOf<N extends PlaceableNode>(nodes: readonly N[], positionOf: (node: N) => Placed | undefined,
  neighbours: ReadonlyMap<string, Array<{ node: N; count: number }>>, radiusOf?: (node: N) => number): number {
  const placed = nodes.filter(node => positionOf(node));
  const seen = new Set<string>();
  let largest: N[] = [];
  let largestRadius = 0;
  for (const start of placed) {
    if (seen.has(start.id)) continue;
    const group: N[] = [start];
    seen.add(start.id);
    for (let i = 0; i < group.length; i++) {
      for (const { node: other } of neighbours.get(group[i].id) ?? []) {
        if (!seen.has(other.id) && positionOf(other)) { seen.add(other.id); group.push(other); }
      }
    }
    const groupExtent = group.reduce((radius, node) => {
      const at = positionOf(node)!;
      return Math.max(radius, Math.hypot(at.x, at.y, at.z) + (radiusOf ? radiusOf(node) : 0));
    }, 0);
    if (group.length > largest.length || (radiusOf !== undefined && group.length === largest.length && groupExtent > largestRadius)) {
      largest = group;
      largestRadius = groupExtent;
    }
  }
  return largestRadius;
}

/**
 * Where the spheres new to the picture start, read from the spheres that already stand somewhere (the carry of ticket C2
 * of the change-over-time plan): a hub new to the picture starts at the centroid of its placed members, at every depth; any
 * other new sphere starts beside what it is wired to by a pulling link, its hub in the structure layout or the files it
 * references in the connections layout, at the mean of those neighbours plus the spring's rest length in a direction seeded
 * by its id, so that nothing erupts from the origin, where D3 would otherwise seat it. A chain of new spheres is placed one
 * after another. A sphere with nothing placed to start from, a lone file or the first sphere of an island, is born on the
 * outside of the picture (2026-11-02): at the radius of the largest placed group, its farthest sphere from the origin,
 * plus a spring's length, in its seeded direction; before, D3 seated it on a spiral around the origin, inside the
 * mass, at most some hundred units out, and it spent the settle pushing its way through what had already settled, so that
 * the owner could not find the islands and orphans ("Nice little stars -- or maybe a kuiper belt -- of orphans"). An
 * island's first sphere is born there and its members are placed beside it as they enter, so the island is born outside
 * as a whole. A directory shell is born outside the mass on the side of what it is wired to (2026-11-06, below). A
 * child of the structure layout that `spokeOf` places about its hub, from the packing of the hub's bubble (2026-11-08,
 * `structureSpokes`), is born there once its hub is placed, where its spoke is at rest. The nodes are not changed; the
 * result is the start of each sphere placed here.
 */
export function placeNewSpheres<N extends PlaceableNode>(nodes: readonly N[], links: readonly SpatialLink<N>[], tuning: ForceGraphTuning, layout: SpatialLayout,
  spokeOf?: (id: string) => { hub: string; at: Placed; away?: string } | undefined, radiusOf?: (node: N) => number,
  variant: SpatialLayoutVariant = "control", verticalOf?: (id: string) => number, soleSubject?: string): Map<string, Placed> {
  if (soleSubject && variant === "var-b" && layout === "flow") {
    const survivors = nodes.filter(isPlaced);
    const anchor = survivors[0];
    if (survivors.length === 1 && anchor.id === soleSubject && isPlaced(anchor)) {
      const fresh = nodes.map(node => {
        const copy = { ...node };
        delete copy.x; delete copy.y; delete copy.z;
        return copy;
      });
      const unresolved = links.map(link => ({ ...link,
        source: typeof link.source === "string" ? link.source : link.source.id,
        target: typeof link.target === "string" ? link.target : link.target.id }));
      const seats = placeNewSpheres(fresh, unresolved, tuning, layout, spokeOf, radiusOf, variant, verticalOf);
      const origin = seats.get(soleSubject)!;
      seats.delete(soleSubject);
      for (const p of seats.values()) {
        p.x += anchor.x - origin.x; p.y += anchor.y - origin.y; p.z += anchor.z - origin.z;
      }
      return seats;
    }
  }
  const starts = new Map<string, Placed>();
  const byId = new Map(nodes.map(node => [node.id, node]));
  const positionOf = (node: N): Placed | undefined => starts.get(node.id) ?? (isPlaced(node) ? { x: node.x, y: node.y, z: node.z } : undefined);
  const relief = variant === "var-a" && layout === "flow";
  const coldVolume = variant === "var-b" && layout === "flow" && nodes.every(node => !isPlaced(node));
  const edges: LandmarkEdge[] = [];
  type Neighbour = { node: N; count: number; balance?: number };
  const neighbours = new Map<string, Neighbour[]>();
  const besideOf = (id: string): Neighbour[] => neighbours.get(id) ?? neighbours.set(id, []).get(id)!;
  for (const link of links) {
    if (!linkPulls(link, layout, tuning)) continue;
    const source = typeof link.source === "string" ? byId.get(link.source) : link.source;
    const target = typeof link.target === "string" ? byId.get(link.target) : link.target;
    if (!source || !target) continue;
    const forward: Neighbour = { node: target, count: link.count }, reverse: Neighbour = { node: source, count: link.count };
    if (relief) {
      forward.balance = referenceBalance(link);
      reverse.balance = -forward.balance;
    }
    if (coldVolume && byId.has(source.id) && byId.has(target.id)) {
      edges.push({ ...link, source: source.id, target: target.id, rest: spatialLinkDistance({ ...link, source, target }, tuning) });
    }
    besideOf(source.id).push(forward);
    besideOf(target.id).push(reverse);
  }
  const rank = new Map<string, number>();
  if (relief) [...byId.keys()].sort().forEach((id, index) => rank.set(id, index));
  // A stable turn per ID separates siblings even if their incident balances agree.
  const directionOf = (id: string, balance?: number): Placed => {
    if (!relief) return seededDirection(id);
    const index = rank.get(id) ?? 0;
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    // A disconnected component has no directional evidence. Preserve a volume for the outer population.
    if (balance === undefined) {
      const depth = (2 * index + 1) / rank.size - 1, r = Math.sqrt(1 - depth * depth);
      return fromSpatialFrame(r * Math.cos(angle), r * Math.sin(angle), depth);
    }
    if (!balance) return fromSpatialFrame(Math.cos(angle), Math.sin(angle), 0);
    const slope = .75, depth = .45 * Math.sin(angle);
    const scale = 1 / Math.hypot(1, slope, depth), sign = Math.sign(balance);
    return fromSpatialFrame(sign * scale, sign * slope * scale, depth * scale);
  };
  const transverse = new Map<string, typeof SPATIAL_FRAME_RIGHT>();
  // Reconstruct the inherited basis even when an ancestor came from a previous reveal.
  const basisOf = (id: string): typeof SPATIAL_FRAME_RIGHT => {
    const cached = transverse.get(id);
    if (cached) return cached;
    transverse.set(id, SPATIAL_FRAME_RIGHT);
    const spoke = spokeOf?.(id);
    const hub = spoke && byId.get(spoke.hub), child = byId.get(id);
    const parent = hub && positionOf(hub), current = child && positionOf(child);
    if (!current || !parent || !hub) return SPATIAL_FRAME_RIGHT;
    const axis = transverseOf(current, parent, basisOf(hub.id));
    transverse.set(id, axis);
    return axis;
  };
  const centroid = (points: readonly Placed[]): Placed => ({
    x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
    y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
    z: points.reduce((sum, point) => sum + point.z, 0) / points.length
  });
  const startOf = (node: N): Placed | undefined => {
    const spoke = spokeOf?.(node.id), hub = spoke ? byId.get(spoke.hub) : undefined, from = hub && positionOf(hub);
    if (variant !== "control" && spoke && hub && !from) return undefined;
    if (spoke && from) {
      // A member of a hand or a plate is born in its hub's frame, facing away from the hub's parent (2026-12-02).
      const parent = spoke.away !== undefined ? byId.get(spoke.away) : undefined, behind = parent && positionOf(parent);
      const at = behind ? framedOffset(spoke.at, from, behind, variant === "var-a" ? basisOf(spoke.hub) : undefined) : spoke.at;
      return { x: from.x + at.x, y: from.y + at.y, z: from.z + at.z };
    }
    if (node.directoryPath !== undefined) {
      const members = nodes.filter(other => other !== node && positionOf(other) && under(other.directoryPath ?? other.codeRelativePath ?? other.id, node.directoryPath!)).map(other => positionOf(other)!);
      if (members.length) return centroid(members);
    }
    const beside = (neighbours.get(node.id) ?? []).filter(({ node: other }) => positionOf(other));
    if (!beside.length) return undefined;
    const anchor = centroid(beside.map(({ node: other }) => positionOf(other)!));
    if (node.shellFiles !== undefined && !relief) return outside(node, anchor);
    const reach = beside.reduce((sum, { node: other, count }) => sum + spatialLinkDistance({ source: node, target: other, count }, tuning), 0) / beside.length;
    const direction = directionOf(node.id, relief ? beside.reduce((sum, entry) => sum + (entry.balance ?? 0), 0) : 0);
    return { x: anchor.x + reach * direction.x, y: anchor.y + reach * direction.y, z: anchor.z + reach * direction.z };
  };
  /**
   * Where a directory shell starts: outside the files placed, clear of every shell placed, at the place nearest what it
   * is wired to. Born beside its neighbours as a file is, in a seeded direction, a shell as large as what it holds
   * stood inside the mass and spent the settle shoving its way out: on the estate's picture pinned on its payment
   * service, at a Shell Depth of one, 315 evaluations of the field to rest against 223 born outside (the headless twin,
   * 2026-11-06). Born then beyond the farthest sphere placed toward its neighbours, measured from all placed, the shells
   * of one piece were each born beyond the last, since each drew the centre and its neighbours' centroid after it; the T3
   * sample's 43 shells were born in a line some 8,000 units long, 98.7 % of their spread along it, and the wires to them
   * lay along it as one white blade (2026-11-07, third round). So the files alone are the mass, and each direction is
   * tried: along it the shell stands as near the files' centroid as clears the files' rim and every shell placed, and of
   * those places it takes the one nearest the centroid of what it is wired to.
   */
  const outside = (node: N, anchor: Placed): Placed => {
    const placed = nodes.flatMap(other => { const at = other !== node ? positionOf(other) : undefined; return at ? [{ other, at }] : []; });
    const files = placed.filter(({ other }) => other.shellFiles === undefined), bodies = placed.filter(({ other }) => other.shellFiles !== undefined);
    const centre = centroid((files.length ? files : placed).map(({ at }) => at));
    const radius = spatialNodeRadius(node, tuning), gap = tuning.collisionGap;
    const towards = { x: anchor.x - centre.x, y: anchor.y - centre.y, z: anchor.z - centre.z }, length = Math.hypot(towards.x, towards.y, towards.z);
    const directions = [length > 1e-9 ? { x: towards.x / length, y: towards.y / length, z: towards.z / length } : seededDirection(node.id), ...SHELL_DIRECTIONS];
    // How far each direction reaches through the files, every direction at once in one pass over them.
    const rim = directions.map(() => 0);
    for (const { other, at } of files) {
      const ox = at.x - centre.x, oy = at.y - centre.y, oz = at.z - centre.z, own = spatialNodeRadius(other, tuning);
      directions.forEach((d, i) => { rim[i] = Math.max(rim[i], ox * d.x + oy * d.y + oz * d.z + own); });
    }
    const shells = bodies.map(({ other, at }) => ({ at, clearance: radius + spatialNodeRadius(other, tuning) + gap }));
    let best: Placed | null = null, nearest = Infinity;
    directions.forEach((d, i) => {
      // Along d the shell may not stand where it would overlap a shell placed: the stretches of the ray within each one's clearance.
      let reach = rim[i] + gap + radius;
      const blocked = shells.flatMap(({ at, clearance }) => {
        const ox = at.x - centre.x, oy = at.y - centre.y, oz = at.z - centre.z, along = ox * d.x + oy * d.y + oz * d.z;
        const room = along * along - (ox * ox + oy * oy + oz * oz - clearance * clearance);
        return room > 0 ? [[along - Math.sqrt(room), along + Math.sqrt(room)] as const] : [];
      }).sort((a, b) => a[0] - b[0]);
      for (const [from, to] of blocked) if (reach > from && reach < to) reach = to;
      const at = { x: centre.x + reach * d.x, y: centre.y + reach * d.y, z: centre.z + reach * d.z };
      const distance = Math.hypot(at.x - anchor.x, at.y - anchor.y, at.z - anchor.z);
      if (distance < nearest) { nearest = distance; best = at; }
    });
    return best!;
  };
  const waiting = nodes.filter(node => !isPlaced(node));
  if (relief) {
    waiting.sort((a,b) => rank.get(a.id)! - rank.get(b.id)!);
    for (const list of neighbours.values()) list.sort((a,b) => rank.get(a.node.id)! - rank.get(b.node.id)!);
  }
  if (variant !== "control" && layout === "structure" && spokeOf && nodes.every(node => !isPlaced(node))) {
    const roots = waiting.filter(node => !spokeOf(node.id) && neighbours.has(node.id));
    if (roots.length === 1) starts.set(roots[0].id, { x: 0, y: 0, z: 0 });
  }
  const besidePlaced = (): void => {
    for (let placed = true; placed;) {
      placed = false;
      for (const node of waiting) {
        if (starts.has(node.id)) continue;
        const start = startOf(node);
        if (start) { starts.set(node.id, start); placed = true; }
      }
    }
  };
  if (!coldVolume) besidePlaced();
  // The rest has no placed partner: each is born on the outside of the connected mass, in its own seeded direction, a
  // spring's length beyond the farthest sphere of the largest placed group (so that islands born one after another
  // share one belt, rather than each born beyond the last), the most connected first, so that an island's seed is born
  // and its members are then placed beside it.
  let mass = massRadiusOf(nodes, positionOf, neighbours, radiusOf);
  const degree = (node: N): number => (neighbours.get(node.id) ?? []).length;
  const radius = (node: N): number => radiusOf ? radiusOf(node) : spatialNodeRadius(node, tuning);
  let coldStart = radiusOf !== undefined && nodes.every(node => !positionOf(node));
  const islandSeat = (seed: N): Placed => {
    const reach = radiusOf !== undefined
      ? Math.max(mass + tuning.linkGap * 1.4, mass * 1.35) + 2 * radius(seed)
      : mass + tuning.linkGap + 2 * radius(seed);
    const direction = directionOf(seed.id);
    return { x: reach * direction.x, y: reach * direction.y, z: reach * direction.z };
  };
  const seedOrder = (a: N, b: N): number => {
    const degreeDifference = degree(b) - degree(a);
    if (degreeDifference !== 0) return degreeDifference;
    if (radiusOf) {
      const difference = radius(b) - radius(a);
      if (Math.abs(difference) > 1e-6) return difference;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  };
  if (coldVolume) {
    const volumes = new Map<string, Map<string, Placed>>();
    for (const { places } of computeFlowLandmarkSeeds(edges, verticalOf)) {
      for (const id of places.keys()) volumes.set(id, places);
    }
    // One seat per connected component. Sorting the seeds once avoids rescanning the entire
    // population for every disconnected pair or isolate in a large cold scan.
    for (const seed of waiting.sort(seedOrder)) {
      if (starts.has(seed.id)) continue;
      const at = coldStart ? { x: 0, y: 0, z: 0 } : islandSeat(seed);
      const places = volumes.get(seed.id);
      if (places) {
        for (const [id, p] of places) starts.set(id, { x: at.x + p.x, y: at.y + p.y, z: at.z + p.z });
      } else starts.set(seed.id, at);
      if (coldStart) {
        mass = massRadiusOf(nodes, positionOf, neighbours, radiusOf);
        coldStart = false;
      }
    }
    return starts;
  }
  for (;;) {
    const outside = waiting.filter(node => !starts.has(node.id));
    if (!outside.length) break;
    if (variant !== "control" && layout === "flow" && !coldStart && outside.every(node => !degree(node))) {
      for (const node of outside) starts.set(node.id, islandSeat(node));
      break;
    }
    const seed = outside.reduce((best, node) => seedOrder(node, best) < 0 ? node : best);
    if (coldStart) {
      // Place the primary (highest-degree / largest-body) component at the origin first, then seat outer islands
      // cleanly outside its true body extent rather than inside its belly.
      starts.set(seed.id, { x: 0, y: 0, z: 0 });
      besidePlaced();
      mass = massRadiusOf(nodes, positionOf, neighbours, radiusOf);
      coldStart = false;
      continue;
    }
    starts.set(seed.id, islandSeat(seed));
    besidePlaced();
  }
  return starts;
}

/**
 * The strength of each spring: count-weighted, sub-linear degree-normalized pull times `linkStrength` (2026-11-25).
 * Pure `1 / min(degA, degB)` starved high-degree architectural partners relative to 1-reference leaves, inverting radial
 * layout; weighting by `1 + 0.8 * log2(count)` over `min(degA, degB)^0.65` pulls multi-reference partners inward while
 * letting single-reference leaves float outward cleanly. Counts come from pulling links, once per set.
 */
export function springStrength<N extends SpatialNode, L extends SpatialLink<N>>(multiplier: number): (edge: L, index: number, links: L[]) => number {
  let counted: readonly L[] | null = null;
  const degrees = new Map<string | N, number>();
  return (edge, _index, links) => {
    if (counted !== links) {
      counted = links;
      degrees.clear();
      for (const link of links) {
        degrees.set(link.source, (degrees.get(link.source) ?? 0) + 1);
        degrees.set(link.target, (degrees.get(link.target) ?? 0) + 1);
      }
    }
    const minDegree = Math.min(degrees.get(edge.source) ?? 1, degrees.get(edge.target) ?? 1);
    const sourceShell = typeof edge.source !== "string" && edge.source.shellFiles !== undefined;
    const targetShell = typeof edge.target !== "string" && edge.target.shellFiles !== undefined;
    if (sourceShell && targetShell) {
      const countFactor = 0.5 + 0.22 * Math.log2(Math.max(1, edge.count ?? 1));
      return multiplier * countFactor / Math.pow(minDegree, 0.65);
    }
    const isShellEdge = sourceShell || targetShell;
    const countFactor = isShellEdge ? 0.55 : 1 + 0.8 * Math.log2(Math.max(1, edge.count ?? 1));
    return multiplier * countFactor / Math.pow(minDegree, 0.65);
  };
}

/** The motion's step and drag: the probe's smooth control, which the owner found "quite natural" (2026-10-19). */
export const MOTION: MotionSettings = { step: 0.5, drag: 0.2 };

/** How hard two spheres closer than their clearance push apart, per unit of overlap. */
export const COLLISION_STIFFNESS = 3;

/**
 * The largest move of a tick, as a share of the picture's diagonal, at or under which the spheres count as still: a
 * speed under what the eye follows. A picture framed whole at 1,440 by 900 draws a pixel at about a thousandth of its
 * diagonal, so this is some 0.02 to 0.03 px a tick, under 2 px a second at sixty frames (measured November 16, 2026, on
 * the estate's seed click and directory opening and this repository at one hop). Held for `QUIET_TICKS`, it has fired
 * within 4 to 20 frames of the picture coming within a pixel of where it rests.
 *
 * It judges a speed, not what is left to travel, and so it does not know a lull from a balance. On the estate's seed
 * click the directory shells glide off shallow balances one after another, some gathering speed, and the rule fires in a
 * lull from which a shell would glide 87 px further over some six thousand ticks if the motion ran on; that slowness is
 * the forces' matter, not the rule's. A rule that waited until what is left to move were under a pixel rested 1.4 to 6
 * times later on the pictures measured, and a looser speed froze pictures still visibly gliding, 88 px from where they
 * rest on the seed click at 10⁻⁴ (`AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-16/Screenshots/motion-rest/README.md`).
 */
export const STILL_FRACTION = 3e-5;

/** How many ticks in a row the largest move must stay at or under `STILL_FRACTION` before the easing ends. */
export const QUIET_TICKS = 10;

/**
 * While the 3D picture arrives after an act a person asked for (a change of what is shown, or of the forces), the motion
 * takes a larger part of each frame (2026-12-03), which `arrivingBudget` gives: at least what the drawing itself takes,
 * so that the picture draws at least half the frames a second it would; at least what keeps it drawing
 * `ARRIVING_FRAMES` frames a second where the drawing is quick; never more than `ARRIVING_CEILING`. Rationed to a fixed
 * ten milliseconds, the whole repository's picture after Whole (1,446 spheres, some 440 substeps of some 20 ms each to
 * reach its places) arrived in 21 to 44 s on a graphics card and would have taken some 11 minutes where WebGL is drawn
 * in software, at a frame and a half a second; the owner, of that press: "it takes a while for things to properly move
 * into their places". The motion is the same motion, substep for substep, and turns back no more often; only more of
 * it is taken in each frame. Arrived (`ARRIVED_PACE`), the motion goes back to its ten milliseconds, so that the last
 * approach to rest is as calm as before.
 */
export const ARRIVING_FRAMES = 15;
/** The most milliseconds of a frame the motion takes while the picture arrives, however slow the drawing. */
export const ARRIVING_CEILING = 500;
/**
 * The pace under which a picture has arrived: the last tick's largest move as a share of the picture's diagonal
 * (`MotionForce.pace`). Measured on Whole over the owner's picture, it ends the larger share within ten substeps of every
 * sphere standing within 3 px of where it comes to rest (2026-12-03).
 */
export const ARRIVED_PACE = 2e-4;

/**
 * The milliseconds of a frame the motion takes: the arriving share while the picture arrives after an act, and the frame
 * budget otherwise and whenever a hand is on the picture, holding a sphere or turning the camera, whose frames are the
 * hand's ("Manual camera gestures take control"). An orbit during the arrival drew 13.6 frames a second under the
 * arriving share against 23.9 once arrived, on the owner's picture after Whole on a graphics card (2026-12-03).
 */
export function motionFrameBudget(arriving: boolean, handOnPicture: boolean, drawingMs: number, frameBudget: number): number {
  return arriving && !handOnPicture ? arrivingBudget(drawingMs, frameBudget) : frameBudget;
}

/** The milliseconds of a frame the motion takes while the picture arrives, from the drawing's own milliseconds a frame. */
export function arrivingBudget(drawingMs: number, frameBudget: number): number {
  if (!(Number.isFinite(drawingMs) && drawingMs >= 0)) return frameBudget;
  return Math.min(ARRIVING_CEILING, Math.max(frameBudget, drawingMs, 1000 / ARRIVING_FRAMES - drawingMs));
}

/**
 * The largest move of a tick, as a share of the picture's diagonal, under which a picture unfolding from nothing has
 * calmed and the tether takes hold where it stands, after the requested membership has entered. A tenth of a percent:
 * the original repository pictures passed it after about
 * 210 to 250 ticks from the library's seed and are still some 140 ticks later; held from the seed, which is a ball a
 * hundredth of the picture's size, they would stay far too small (measured 2026-10-21). The same calm is when the Settle
 * Hold takes hold (2026-11-19).
 */
export const UNFOLDED_FRACTION = 1e-3;

/** Optional per-node physical weights for mass-weighted Scan-root Flow overview (charge, gravity, and represented files). */
export interface SpatialNodeWeights {
  isolate?: boolean;
  charge?: number;
  gravity?: number;
  files?: number;
}

/** Optional 3D Flow polarity input passed into {@link spatialFieldOf} and {@link easeSpatialLayout}. */
export interface SpatialPolarityInput<N extends SpatialNode = SpatialNode> {
  of: (node: N) => SpatialNodePolarity | undefined;
  settings: FlowPolaritySettings;
}

/**
 * Maximum total per-node incident directed-hinge curvature per unit mass (`sum(2 * k_e) / mass`, 2026-12-08):
 * preserves full directed vertical ordering on normal chains, trees, and macro shells while preventing high-degree
 * hubs (`types.ts`, `forceGraphView.ts`, etc.) from accumulating O(deg) extra curvature and multiplying Verlet substeps.
 */
export const MAX_DIRECTED_CURVATURE = 6;

/**
 * The field of a picture: its spheres' radii, a spring on each link that pulls in the layout with the rest length and
 * strength ruled above, and the tuning's repulsion with its reach and approximation, gravity, collision gap and tether.
 * Links whose ends are not among the nodes are left out, as D3 would refuse them. A sphere's radius in the field is its
 * own, or the larger that `clearance` asks for it: a wrapped group's seed keeps the room its wrapper takes (2026-11-05).
 * A directory shell's contacts are soft (`SHELL_SOFTNESS`, 2026-11-06); a picture without shells is the field it was.
 */
export function spatialFieldOf<N extends SpatialNode>(nodes: readonly N[], links: readonly SpatialLink<SpatialNode>[], tuning: ForceGraphTuning, layout: SpatialLayout,
  clearance?: (node: N) => number | undefined, lifts: readonly MemberLift[] = [], weights?: (node: N) => SpatialNodeWeights | undefined,
  polarity?: SpatialPolarityInput<N>, variant: SpatialLayoutVariant = "control"): SpatialField {
  const index = new Map(nodes.map((node, i) => [node.id, i]));
  const endpoint = (end: string | SpatialNode): N | undefined => {
    const at = index.get(typeof end === "string" ? end : end.id);
    return at === undefined ? undefined : nodes[at];
  };
  const pulling: SpatialLink<N>[] = [];
  for (const link of links) {
    if (!linkPulls(link, layout, tuning)) continue;
    const source = endpoint(link.source), target = endpoint(link.target);
    if (source && target && source !== target) pulling.push({ ...link, source, target });
  }
  const strengthOf = springStrength<N, SpatialLink<N>>(tuning.linkStrength);
  const springs = pulling.map((link, i) => ({
    a: index.get((link.source as N).id)!, b: index.get((link.target as N).id)!,
    rest: spatialLinkDistance(link, tuning), strength: strengthOf(link, i, pulling) * springShare(link, tuning)
  }));
  // A lift holds a member's height in front of its hub with its spoke's strength (2026-12-02).
  // The height is read over the hub's own spoke at rest, the line from its parent (`FieldLift`).
  const spokes = new Map<number, { hub: number; strength: number; rest: number }>();
  springs.forEach((spring, i) => { if (pulling[i].kind === "containment") spokes.set(spring.b, { hub: spring.a, strength: spring.strength, rest: spring.rest }); });
  const held = layout === "structure" ? lifts.flatMap(lift => {
    const m = index.get(lift.member), h = index.get(lift.hub), p = index.get(lift.away);
    const spoke = m === undefined ? undefined : spokes.get(m), line = h === undefined ? undefined : spokes.get(h);
    if (m === undefined || h === undefined || p === undefined || !spoke || spoke.hub !== h || !line || line.hub !== p) return [];
    return [{ m, h, p, height: lift.at.z, line: line.rest, strength: spoke.strength }];
  }) : [];
  const nodeWeights = weights ? nodes.map(node => weights(node)) : null;
  const hasChargeWeights = Boolean(nodeWeights?.some(w => w?.charge !== undefined));
  const hasGravityWeights = Boolean(nodeWeights?.some(w => w?.gravity !== undefined));
  const filesOf = (node: N, i: number): number | undefined => node.shellFiles ?? nodeWeights?.[i]?.files;
  const soft = nodes.some((node, i) => { const f = filesOf(node, i); return f !== undefined && f >= 2; });
  const radii = Float64Array.from(nodes.map(node => Math.max(spatialNodeRadius(node, tuning), clearance?.(node) ?? 0)));
  const chargeWeight = hasChargeWeights ? Float64Array.from(nodeWeights!.map(w => w?.charge ?? 1)) : undefined;
  const gravityWeight = hasGravityWeights ? Float64Array.from(nodeWeights!.map(w => w?.gravity ?? 1)) : undefined;
  let fieldPolarity: FieldPolarity | undefined;
  if (layout === "flow" && polarity && tuning.gravity > 0) {
    const ps = polarity.settings;
    const tuningDoorPull = (tuning as ForceGraphTuning & { doorPull?: number }).doorPull;
    const rawDoorPull = ps.doorPull ?? tuningDoorPull;
    const doorPull = rawDoorPull !== undefined
      ? Math.max(0, Math.min(MAX_DOOR_PULL, Number.isFinite(rawDoorPull) ? rawDoorPull : DEFAULT_DOOR_PULL))
      : (ps.outwardStrength > 0 ? DEFAULT_DOOR_PULL : 0);
    // Allow Door Pull to operate independently even when Flow Polarity is "off" (zero vertical stratification):
    // when doorPull === 0 outward tug is completely disabled; when doorPull > 0, `off` uses unit radial gain (1.0)
    // while presets (`gentle`, `hyphae`, `outward`) modulate radial gain via `ps.outwardStrength`.
    const presetOutwardMul = ps.outwardStrength > 0 ? ps.outwardStrength : 1;
    const effectiveDoorPull = doorPull > 0 ? doorPull * presetOutwardMul : 0;
    const directedActive = ps.directedStrength > 0 && ps.directedRiseFraction > 0;
    const active = ps.verticalStrength > 0 || directedActive || effectiveDoorPull > 0 || ps.gravityYScale < 1;
    if (active) {
      const vertical = new Float64Array(nodes.length);
      const outward = new Float64Array(nodes.length);
      const nodePolarities = Array.from<SpatialNodePolarity | undefined>({ length: nodes.length });
      let anySignal = false;
      for (let i = 0; i < nodes.length; i++) {
        const p = polarity.of(nodes[i]);
        nodePolarities[i] = p;
        if (!p) continue;
        vertical[i] = p.vertical;
        outward[i] = p.outward;
        if (p.vertical !== 0 || p.outward > 0) anySignal = true;
      }
      // Build conservative per-edge directed vertical ordering hinges (`up` uses `down`) on directed code
      // springs so dependency chains stack naturally upward without ever stretching wires past rest length.
      const directedEdges: FieldDirectedEdge[] = [];
      if (directedActive) {
        const isCodeOrShell = (node: N): boolean =>
          node.shellFiles !== undefined || (node.directoryPath === undefined && isCodeArchetype(node.archetype));
        for (let i = 0; i < springs.length; i++) {
          const link = pulling[i];
          if (link.kind === "containment" || link.kind === "related-doc" || link.kind === "cited-by") continue;
          const s = springs[i];
          if (!(s.strength > 0 && s.rest > 0)) continue;
          if (!isCodeOrShell(nodes[s.a]) || !isCodeOrShell(nodes[s.b])) continue;
          const fwd = link.forward !== undefined || link.backward !== undefined
            ? Math.max(0, link.forward ?? 0)
            : Math.max(0, link.count ?? 1);
          const bwd = link.forward !== undefined || link.backward !== undefined
            ? Math.max(0, link.backward ?? 0)
            : 0;
          const total = fwd + bwd;
          const diff = fwd - bwd;
          if (!(total > 0) || diff === 0) continue;
          const asymmetry = Math.abs(diff) / total;
          if (asymmetry < 0.05) continue;
          const up = diff > 0 ? s.a : s.b;
          const down = diff > 0 ? s.b : s.a;
          // Build-foundation manifests/configs (`.sln`, `.csproj`, `package.json`, `Web.config`) declare build
          // structure and must never push themselves upward above runtime code or other foundations.
          if (nodePolarities[up]?.buildFoundation) continue;
          directedEdges.push({
            up,
            down,
            ...(variant === "var-a" ? { axis: VARIANT_A_HINGE_AXIS } : {}),
            height: s.rest * ps.directedRiseFraction,
            strength: s.strength * ps.directedStrength * asymmetry
          });
        }
        if (directedEdges.length > 0) {
          const dirCurv = new Float64Array(nodes.length);
          for (const edge of directedEdges) {
            const c = 2 * edge.strength;
            dirCurv[edge.up] += c;
            dirCurv[edge.down] += c;
          }
          const nodeScale = new Float64Array(nodes.length).fill(1);
          for (let i = 0; i < nodes.length; i++) {
            const m = soft ? shellMass(filesOf(nodes[i], i)) : 1;
            const perMass = dirCurv[i] / m;
            if (perMass > MAX_DIRECTED_CURVATURE) nodeScale[i] = MAX_DIRECTED_CURVATURE / perMass;
          }
          for (const edge of directedEdges) {
            const scale = Math.min(nodeScale[edge.up], nodeScale[edge.down]);
            if (scale < 1) edge.strength *= scale;
          }
          anySignal = true;
        }
      }
      if (anySignal) {
        // Compute per-component characteristic radii and incident spring loads so tiny satellite fixtures
        // never inherit a giant main component's span, while keeping vertical anchors spring-respecting.
        const n = nodes.length;
        const parent = Uint32Array.from({ length: n }, (_, i) => i);
        const root = (idx: number): number => {
          while (parent[idx] !== idx) { parent[idx] = parent[parent[idx]]; idx = parent[idx]; }
          return idx;
        };
        const springLoad = new Float64Array(n);
        for (const s of springs) {
          if (s.strength > 0) {
            parent[root(s.b)] = root(s.a);
            springLoad[s.a] += s.strength;
            springLoad[s.b] += s.strength;
          }
        }
        const comps = new Map<number, number[]>();
        for (let i = 0; i < n; i++) {
          const r = root(i);
          const list = comps.get(r);
          if (list) list.push(i); else comps.set(r, [i]);
        }
        const springScale = Math.max(0.05, tuning.linkStrength * Math.max(0.5, tuning.coupling));
        const baseOutSpring = 0.24 * springScale;
        const baseOutGravity = 3.0 * tuning.gravity;
        const baseOutSum = baseOutSpring + baseOutGravity;
        const outwardCoeff = effectiveDoorPull > 0 ? effectiveDoorPull * baseOutSum : 0;
        const verticalSpans = new Float64Array(n);
        const verticalWeights = new Float64Array(n).fill(1);
        const gravityYScales = new Float64Array(n).fill(1);
        const outwardRadii = new Float64Array(n).fill(40);
        const outwardWeights = new Float64Array(n).fill(1);
        let largestFiles = 0;
        let primaryVerticalSpan = 0;
        let primaryOutwardRadius = 40;
        for (const group of comps.values()) {
          if (group.length < 2) continue;
          let effectiveFiles = 0;
          for (const i of group) effectiveFiles += filesOf(nodes[i], i) ?? 1;
          const rComp = characteristicFieldRadius(radii, tuning.linkGap, {
            charge: tuning.charge,
            chargeRange: tuning.chargeRange,
            gravity: tuning.gravity,
            chargeWeight,
            gravityWeight,
            connectedIndices: group
          });
          // Small 2–14 file satellites receive proportionally calmer vertical headroom, isotropic Y gravity,
          // and a smooth small-component door-pull guard so pairs and fixtures never stretch into skewers.
          const spanRamp = Math.min(1, 0.35 + 0.65 * Math.min(1, Math.max(0, (effectiveFiles - 2) / 12)));
          const vertStrengthRamp = Math.min(1, 0.4 + 0.6 * Math.min(1, Math.max(0, (effectiveFiles - 2) / 8)));
          const yRelaxRamp = Math.min(1, Math.max(0, (effectiveFiles - 4) / 12));
          const satT = Math.min(1, Math.max(0, (effectiveFiles - 4) / 14));
          const outStrengthRamp = 0.06 + 0.94 * satT * satT;
          const outRadiusRamp = 0.12 + 0.88 * satT;
          const compSpan = ps.verticalSpan * rComp * spanRamp;
          const compYScale = 1 - (1 - ps.gravityYScale) * yRelaxRamp;
          const presetRadiusScale = 1 + (ps.outwardRadiusScale - 1) * outRadiusRamp;
          const compOutRadius = Math.max(
            40,
            rComp * (1.10 + 0.12 * Math.min(doorPull, MAX_DOOR_PULL) * outRadiusRamp) * presetRadiusScale
          );
          for (const i of group) {
            verticalSpans[i] = compSpan;
            gravityYScales[i] = compYScale;
            outwardRadii[i] = compOutRadius;
            const gW = gravityWeight ? gravityWeight[i] : 1;
            // Soft shells (SHELL_SOFTNESS = 1/6, contact stiffness 0.5) yield 6x more easily than hard file spheres
            // (contact stiffness 3.0); tempering polarity weights on soft shells keeps shell-shell contacts clear while
            // still spreading doorway communities strongly toward the perimeter.
            const shellScale = (filesOf(nodes[i], i) ?? 1) >= 2 ? 0.35 : 1;
            // Calm spring-respecting vertical weight: never overpower incident code springs (directed hinges carry
            // local tier ordering while this gentle global field anchors basal foundations and lifts runtime doors).
            verticalWeights[i] = gW > 0
              ? shellScale * vertStrengthRamp * (1 + 0.25 * Math.log1p(springLoad[i] / gW))
              : 0;
            outwardWeights[i] = gW > 0
              ? shellScale * outStrengthRamp * (baseOutGravity + (baseOutSpring / gW) * (1 + 0.35 * springLoad[i])) / baseOutSum
              : 0;
          }
          if (effectiveFiles >= largestFiles) {
            largestFiles = effectiveFiles;
            primaryVerticalSpan = compSpan;
            primaryOutwardRadius = compOutRadius;
          }
        }
        fieldPolarity = {
          vertical,
          outward,
          verticalStiffness: ps.verticalStrength * tuning.gravity,
          verticalSpan: primaryVerticalSpan,
          verticalSpans,
          verticalWeights,
          gravityYScale: ps.gravityYScale,
          gravityYScales,
          outwardCoeff,
          outwardRadius: primaryOutwardRadius,
          outwardRadii,
          outwardWeights,
          ...(directedEdges.length > 0 ? { directedEdges } : {}),
          ...(ps.verticalStrength > 0 ? { componentBuoyancyStiffness: 1.4 * ps.verticalStrength * tuning.gravity } : {})
        };
      }
    }
  }
  return new SpatialField(radii, springs,
    { charge: tuning.charge, chargeRange: tuning.chargeRange, approximation: tuning.approximation, gravity: tuning.gravity, componentSeparation: tuning.componentSeparation, collisionGap: tuning.collisionGap, collisionStiffness: COLLISION_STIFFNESS, tether: tuning.tether,
      ...(layout === "flow" && nodeWeights?.some(w => w?.isolate) ? {
        equatorial: Float64Array.from(nodeWeights, w => w?.isolate
          ? .55 * tuning.gravity * (1 - (tuning.componentSeparation ?? 0)) * (w.gravity ?? 1) : 0)
      } : {}),
      ...(variant === "var-a" && tuning.gravity > 0 ? { depthAxis: SPATIAL_FRAME_FORWARD, depthStiffness: 2 * tuning.gravity } : {}) },
    (low, high) => seededDirection(`${nodes[low].id}\0${nodes[high].id}`),
    soft ? Float64Array.from(nodes.map((node, i) => { const f = filesOf(node, i); return f !== undefined && f >= 2 ? SHELL_SOFTNESS : 1; })) : undefined,
    soft ? Float64Array.from(nodes.map((node, i) => shellMass(filesOf(node, i)))) : undefined,
    held,
    chargeWeight,
    gravityWeight,
    fieldPolarity);
}

/**
 * A sphere's mass in the field (2026-11-07, third round): a file's is one, a directory shell's the cube root of the files
 * it holds, as a ball of them is wide. Weighed so, a large shell's many contacts and wires no longer shorten every tick's
 * step: this repository's reference picture took 351 evaluations of the field to rest in the headless twin, against
 * 570 without weight and 392 with the wrappers off. Weighed in proportion to the files it holds, the shell crept, held
 * back by a drag that takes the same share of every sphere's speed: 650 evaluations, and 390 at the square root.
 */
export function shellMass(files: number | undefined): number {
  return Math.max(1, Math.cbrt(files ?? 1));
}

/**
 * How a motion begins: held from where the spheres stand, for a change of what is shown or a hand, so that the picture
 * keeps a person's bearings; or unfolding freely until it calms and held there, for a first picture, a layout or new
 * forces, which rearrange the whole and leave the old places no reference.
 */
export type MotionStart = "hold" | "unfold";

/** Mass-scaled tether for files that stay in view through a Display change or while a directory opens or closes. */
export const FILTER_STAYING_TETHER = 1.5;
/**
 * The damping ratio of a staying sphere during a Display switch (2026-12-02): one, critical, so that it comes to its
 * new balance in the fewest swings' worth of ticks without passing it. Under the motion's own drag its tether was a
 * bell, a ratio near 0.08 (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/kind-switch-off/README.md`).
 * Damped for its tether alone, a hub held by many springs as well still passed its balance (by 1.0 of a picture 1,200
 * across, in the unit scene modelled on `types.ts`); damped for its tether and its springs together, by 0.04.
 */
export const FILTER_STAYING_DAMPING = 1;

/**
 * The drag that gives a sphere held by a pull of `stiffnessPerMass` (the pull's strength per unit of distance over the
 * sphere's mass) the damping ratio `ratio` at the motion's `strength`. The motion's acceleration is the strength times
 * the force over the mass, so the pull alone swings at the square root of `strength * stiffnessPerMass` per unit of
 * time, and the drag that damps it critically is twice that.
 */
export function dampingDrag(stiffnessPerMass: number, strength: number, ratio = FILTER_STAYING_DAMPING): number {
  return 2 * ratio * Math.sqrt(Math.max(0, strength * stiffnessPerMass));
}
/**
 * Ticks a Display switch's glide takes, one a frame, to the arrangement for the new set of switches: back to a cached
 * one (`wakeFilterReturn`), or to the one the motion has just found ahead of the drawing (`wakeFilterToggle`).
 */
export const FILTER_RETURN_STEPS = 16;
/**
 * The most milliseconds the motion runs ahead of the drawing, from its first call, to find the arrangement for a new
 * set of Display switches (2026-12-02): about the limit under which a response reads as immediate. A picture not still
 * by then glides to where it got, and its motion goes on from there on screen, its staying spheres critically damped, so
 * that they cannot ring. Headlessly, with no budget, it runs ahead until still, or `FILTER_AHEAD_TICKS`. One rule both
 * ways: the first OFF in the whole repository's picture, cut so, moved at 240 ms against 470 ms run to stillness.
 */
export const FILTER_AHEAD_MS = 150;
/**
 * The most ticks the motion runs ahead in one call with no budget, as headlessly, where no clock cuts it: a single call
 * takes the whole run ahead, and a picture that never fell still would hold it for ever. Past it, it is cut as above.
 */
export const FILTER_AHEAD_TICKS = 600;
/**
 * The share of a frame's budget the motion running ahead may take at a call (2026-12-02). Nothing on screen moves
 * while it runs, so it may take more than the motion on screen; what it costs is a hover's or a click's answer coming
 * that much later for at most `FILTER_AHEAD_MS`.
 */
export const FILTER_AHEAD_BUDGET_SHARE = 3;
/** Maximum `(scopeKey, filterKey)` settled poses retained in `FilterPoseCache` before LRU eviction. */
export const FILTER_POSE_CACHE_LIMIT = 16;

/** Cubic Hermite smoothstep on [0, 1]: zero slope at both ends, monotone with no overshoot. */
export function smoothstep(t: number): number {
  const u = Math.max(0, Math.min(1, t));
  return u * u * (3 - 2 * u);
}

/**
 * Bounded LRU cache of settled 3D positions keyed by `(scopeKey, filterKey)` (2026-12-01): remembers the equilibrium
 * of each Display-filter combination for the active question so toggling a kind OFF and back ON returns to the exact
 * prior arrangement (0.0 px round-trip drift). Cleared on drag or layout/force tuning changes.
 */
export class FilterPoseCache {
  private readonly entries = new Map<string, Map<string, Placed>>();

  constructor(private readonly maxEntries = FILTER_POSE_CACHE_LIMIT) {}

  private keyOf(scopeKey: string, filterKey: string): string {
    return `${scopeKey}\0${filterKey}`;
  }

  /** Retrieve the cached pose for `(scopeKey, filterKey)`, refreshing its LRU recency on hit. */
  get(scopeKey: string, filterKey: string): ReadonlyMap<string, Placed> | undefined {
    const key = this.keyOf(scopeKey, filterKey);
    const hit = this.entries.get(key);
    if (!hit) return undefined;
    this.entries.delete(key);
    this.entries.set(key, hit);
    return hit;
  }

  /** Store finite `(x, y, z)` positions for `(scopeKey, filterKey)`, evicting the least-recently-used entry past the cap. */
  set(scopeKey: string, filterKey: string, nodes: ReadonlyArray<{ id: string; x?: number; y?: number; z?: number }>): void {
    const pose = new Map<string, Placed>();
    for (const node of nodes) {
      if (Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z)) {
        pose.set(node.id, { x: node.x!, y: node.y!, z: node.z! });
      }
    }
    if (!pose.size) return;
    const key = this.keyOf(scopeKey, filterKey);
    this.entries.delete(key);
    this.entries.set(key, pose);
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }

  /** Discard all cached poses (e.g. after a manual sphere drag or a change to force/layout tuning). */
  clear(): void {
    this.entries.clear();
  }

  /** Number of cached `(scopeKey, filterKey)` equilibrium poses currently held. */
  get size(): number {
    return this.entries.size;
  }
}

/** The one force that moves the 3D picture, with what the page asks of it. */
export interface MotionForce<N extends SpatialNode> extends Force<N> {
  /** Ease again from where the spheres stand, held there or unfolding first; held unless said. */
  wake(start?: MotionStart): void;
  /**
   * Glide to a new arrangement. Display switches hold `stayingIds` with a firmer mass-scaled tether. Directory
   * bubbles release that hold once the new files slow down. Connected group starts free (null). All run ahead of
   * the drawing until still or `FILTER_AHEAD_MS` have passed, glide there over `steps` ticks, then finish on screen.
   */
  wakeFilterToggle(stayingIds: ReadonlySet<string> | null, options?: { releaseAtCalm?: boolean; steps?: number }): void;
  /**
   * Smoothly glide spheres back to a cached equilibrium pose for this `(scopeKey, filterKey)` over `steps` ticks,
   * delivering exact round-trip return; cancelled immediately if a hand drags a sphere.
   */
  wakeFilterReturn(targets: ReadonlyMap<string, Placed>, steps?: number): void;
  /** Build the field again before the next tick, since the spheres' sizes, the links or the tuning changed. */
  invalidate(): void;
  /** Count stillness afresh without changing how the motion holds: spheres entered the picture while it moved (2026-10-28). */
  stir(): void;
  /** Whether the spheres have been still for `QUIET_TICKS` ticks since the last `wake`. */
  readonly still: boolean;
  /** Changes only when a force call writes different positions, including an accepted part of a tick. */
  readonly revision: number;
  /**
   * How many evaluations of the field the motion has taken since it was made, a substep each (a part of one counts as
   * its share): what a settle is measured in (2026-11-19). Since a frame may take several substeps, drawn frames to rest
   * depend on how many fit in the machine's frame; substeps belong to the picture alone, as frames did while a frame
   * took one.
   */
  readonly evaluations: number;
  /**
   * The largest move of the last tick, as a share of the picture's diagonal (2026-12-03): how fast the picture is still
   * travelling, which says when it has arrived after a change; infinite before the first tick.
   */
  readonly pace: number;
}

/** What the motion force reads at every tick. */
export interface MotionSource<N extends SpatialNode> {
  variant?(): SpatialLayoutVariant;
  tuning(): ForceGraphTuning;
  layout(): SpatialLayout;
  /** Every link the page holds; the field takes the pulling ones. */
  links(): readonly SpatialLink<N>[];
  /** The constant strength of the easing now: one for the first picture, a hand or new forces, the update energy for a change. */
  strength(): number;
  /** Called once when the spheres fall still. */
  onStill?(): void;
  /** Called with the spheres the simulation hands the force, the array it was given: a piece of the picture has been applied (2026-10-28). */
  onNodes?(nodes: readonly N[]): void;
  /**
   * Target milliseconds for one call moving the spheres, used to size the next part from the previous part's cost;
   * the complete frame also pays for rendering and input. None, as headlessly
   * and during the library's hidden warm-up, takes a whole tick at every call.
   */
  budget?(): number | undefined;
  /** A cold picture cannot finish unfolding while some of its requested membership has yet to enter. */
  readyToAnchor?(): boolean;
  /** The room a sphere keeps beyond its own radius, when it keeps more: a wrapped group's seed keeps its wrapper's (2026-11-05). */
  clearance?(node: N): number | undefined;
  /** Optional per-node mass/charge/gravity weights for Scan-root Flow overview. */
  weights?(node: N): SpatialNodeWeights | undefined;
  /** Optional per-node apical/basal and outward polarity profile (3D Flow only, 2026-12-07). */
  polarity?(node: N): SpatialNodePolarity | undefined;
  /** Optional 3D Flow polarity settings; omit or zero to disable vertical polarity forces. */
  polaritySettings?(): FlowPolaritySettings | undefined;
  /** Optional continuous 3D Flow Door Pull multiplier (`0` disables outward door pull; overrides `tuning.doorPull` when provided). */
  doorPull?(): number;
  /** The members of the structure layout's hands and plates held round their hubs (2026-12-02); none in a ball. */
  lifts?(): readonly MemberLift[];
}

/** The fewest spheres one part of a tick evaluates, whatever the budget, so that a tick always goes forward. */
const PART_FLOOR = 256;

/**
 * The most whole ticks one paced call takes while a hand holds a sphere (2026-11-22), within the call's budget: the
 * owner asked for the forces to be live "when I'm clicking and dragging an item and swinging the graph around with me".
 * One tick a frame is the motion's pace at sixty frames a second; this repository's pinned picture gave a frame every 64
 * to 88 ms under a drag on a graphics card and some 290 ms on a slowed machine, four to eighteen frames' worth, so the picture came
 * after the hand that many times slower than it settles. Eight is a starting value for the owner's hand to judge.
 */
export const HAND_TICKS = 8;

/**
 * D3's simulation drives the ticks, this force does all the moving (2026-10-21). Each tick it reads the spheres where they
 * stand, since the carry of a change and a hand move them between ticks, holds every sphere D3 has fixed (`fx`, a hand's
 * drag), steps the damped motion through the field at the source's strength, writes the positions back and zeroes D3's
 * velocities, so that D3's own integration adds nothing. A sphere keeps its velocity and its anchor by id when the field is
 * built again. A picture that has never moved unfolds first. Alpha is ignored: the easing has no schedule, and ends when
 * the tether holds and the largest move of a tick has stayed under `STILL_FRACTION` of the picture's diagonal for
 * `QUIET_TICKS` ticks with no sphere held by a hand. With a budget from the source, a call takes a part of a tick, as
 * many spheres of evaluation as the last part's time suggests the budget allows, and the bookkeeping of a tick waits for
 * its last part (2026-10-28); the spheres are written back after every part, so the picture moves as the substeps land.
 *
 * A Display switch is the exception (2026-12-01, 2026-12-02): once its newcomers are all in, its spheres glide, one step
 * a tick, to the arrangement for the new set of switches, which is either one cached when that set was last at rest or
 * one the motion finds by running ahead of the drawing, whole ticks within the budget, without writing a sphere back,
 * until it is still or `FILTER_AHEAD_MS` have passed; then the spheres glide to where it got and the rest plays on
 * screen. Each staying sphere is held by a tether of `FILTER_STAYING_TETHER`, seventy-five times the tuning's; under the
 * motion's own drag that was a bell (a damping ratio near 0.08) that overshot its new balance by some forty percent and
 * rang for some forty frames, so each is given the drag that damps critically its tether and its springs together
 * (`dampingDrag`), and comes to its balance in about a tenth of the ticks without passing it
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/kind-switch-off/README.md`).
 */
export function motionForce<N extends SpatialNode>(source: MotionSource<N>): MotionForce<N> {
  let nodes: N[] = [];
  let motion: SpatialMotion | null = null;
  let builtFor: readonly string[] = [];
  let variant = source.variant?.() ?? "control";
  /** `settled`: whether the Settle Hold has taken hold since the last wake or membership change; `settledHold`: its added tether strength. */
  let quiet = 0, still = false, holding = false, settled = false, settledHold = 0;
  let revision = 0, evaluations = 0, pace = Infinity;
  /** The spheres of a part held to one evaluation, sized as every part was before 2026-11-19; and of a part that may reach further. */
  let part = Infinity, reach = Infinity;
  /** Whether a piece has been applied since the last call: its first call is one evaluation at most, as it always was. */
  let arrived = false;
  let begin: MotionStart | null = "unfold";
  /** A directory borrows the Display hold only until the new arrangement takes shape. */
  let filterTether: { stayingIds: ReadonlySet<string>; releaseAtCalm: boolean } | null = null;
  /**
   * The motion running ahead of the drawing for a Display switch: where the spheres were drawn when it began (none
   * until its first call), the glide's length, its ticks, whether it has been still for `QUIET_TICKS`, and when its
   * first call ran, which `FILTER_AHEAD_MS` counts from.
   */
  let ahead: { from: Float64Array | null; steps: number; ticks: number; rested: boolean; startedAt?: number } | null = null;
  /** Active smooth glide back to a cached `(scopeKey, filterKey)` equilibrium pose. */
  let pendingReturn: { targets: ReadonlyMap<string, Placed>; steps: number } | null = null;
  /**
   * A glide in progress: to a cached arrangement (`cached`), or to the one the motion found ahead, which it reached at
   * rest (`rested`) or was cut short of at `FILTER_AHEAD_TICKS` (`cut`), when its motion goes on on screen after.
   */
  let returnGlide: { from: Float64Array; to: Float64Array; step: number; steps: number; end: "cached" | "rested" | "cut" } | null = null;
  /** Run the motion ahead again from where the spheres are drawn, when its field was rebuilt under it. */
  const restartAhead = (): void => {
    if (!ahead) return;
    ahead = { from: null, steps: ahead.steps, ticks: 0, rested: false, startedAt: ahead.startedAt };
    quiet = 0; begin = filterTether ? "hold" : "unfold"; settled = false; settledHold = 0;
  };
  /**
   * How a Display switch holds the spheres: each staying sphere by a tether of `FILTER_STAYING_TETHER` times its mass, with the
   * drag that damps critically, at the source's strength, the pulls that hold it, its tether and its springs together
   * (`dampingDrag`), never less than the motion's own; every other sphere by the field's own tether and the motion's own
   * drag. Damped the same way, the newcomers crowded the staying spheres for longer: in the whole repository's picture,
   * Show Tests on, a staying sphere went 16.9 px beyond where it came to rest against 7.9 px, and the motion took 19 s to
   * be still ahead of the drawing; and their own drag is what leaves their arrangement at rest the forces' own.
   */
  const filterHold = (field: SpatialField, stayingIds: ReadonlySet<string>): { tethers: Float64Array; drags: Float64Array } => {
    const baseTether = field.settings.tether, perMass = Math.max(baseTether, FILTER_STAYING_TETHER), strength = source.strength();
    const springs = new Float64Array(nodes.length);
    for (const spring of field.springs) { springs[spring.a] += spring.strength; springs[spring.b] += spring.strength; }
    for (const edge of field.polarity?.directedEdges ?? []) {
      springs[edge.up] += 2 * edge.strength;
      springs[edge.down] += 2 * edge.strength;
    }
    const tethers = new Float64Array(nodes.length), drags = new Float64Array(nodes.length);
    for (let i = 0; i < nodes.length; i++) {
      const mass = field.mass?.[i] ?? 1;
      const staying = stayingIds.has(nodes[i].id);
      tethers[i] = staying ? perMass * mass : baseTether;
      drags[i] = staying ? Math.max(MOTION.drag, dampingDrag(perMass + springs[i] / mass, strength)) : MOTION.drag;
    }
    return { tethers, drags };
  };
  const kept = new Map<string, { velocity: number[]; anchor: number[] }>();
  const keep = (): void => {
    const last = motion;
    if (!last) return;
    builtFor.forEach((id, i) => kept.set(id, {
      velocity: Array.from(last.velocity.subarray(3 * i, 3 * i + 3)),
      anchor: Array.from(last.anchor.subarray(3 * i, 3 * i + 3))
    }));
  };
  const build = (): SpatialMotion => {
    keep();
    const tuning = source.tuning();
    const polSettings = source.polaritySettings?.();
    const tuningDoorPull = (tuning as ForceGraphTuning & { doorPull?: number }).doorPull;
    const explicitDoorPull = source.doorPull?.() ?? tuningDoorPull;
    const effectivePolSettings = polSettings
      ? (polSettings.doorPull === undefined && explicitDoorPull !== undefined
          ? { ...polSettings, doorPull: explicitDoorPull }
          : polSettings)
      : (explicitDoorPull !== undefined && explicitDoorPull > 0
          ? { ...FLOW_POLARITY_PRESETS.off, doorPull: explicitDoorPull }
          : undefined);
    const field = spatialFieldOf(nodes, source.links(), tuning, source.layout(), source.clearance ? node => source.clearance!(node) : undefined, source.lifts?.() ?? [], source.weights ? node => source.weights!(node) : undefined,
      source.polarity && effectivePolSettings ? { of: node => source.polarity!(node), settings: effectivePolSettings } : undefined, variant);
    const places = nodes.map(node => [node.x ?? 0, node.y ?? 0, node.z ?? 0]);
    const positions = Float64Array.from(places.flat());
    const velocity = Float64Array.from(nodes.flatMap(node => kept.get(node.id)?.velocity ?? [0, 0, 0]));
    // A sphere new to the picture is held where it was placed.
    const anchor = Float64Array.from(nodes.flatMap((node, i) => kept.get(node.id)?.anchor ?? places[i]));
    kept.clear();
    builtFor = nodes.map(node => node.id);
    let perSphere: Float64Array | undefined, drags: Float64Array | undefined;
    if (holding && filterTether) {
      ({ tethers: perSphere, drags } = filterHold(field, filterTether.stayingIds));
      for (let i = 0; i < nodes.length; i++) perSphere[i] += settledHold;
    }
    const next = new SpatialMotion(field, positions, MOTION, velocity, anchor, field.settings.tether + settledHold, perSphere, drags);
    if (!holding) next.release();
    return next;
  };
  /** The spheres tied to the held ones by pulling links, the held ones left out; found once for a hold. */
  let tied: { held: string; nodes: N[]; spheres: number[] } | null = null;
  const tiedTo = (fixed: ReadonlySet<number>): number[] => {
    const held = [...fixed].map(i => nodes[i].id).join("\0");
    if (tied && tied.held === held && tied.nodes === nodes) return tied.spheres;
    const index = new Map(nodes.map((node, i) => [node.id, i]));
    const beside = new Map<number, number[]>();
    const end = (value: string | N): number | undefined => index.get(typeof value === "string" ? value : value.id);
    for (const link of source.links()) {
      if (!linkPulls(link, source.layout(), source.tuning())) continue;
      const a = end(link.source), b = end(link.target);
      if (a === undefined || b === undefined || a === b) continue;
      (beside.get(a) ?? beside.set(a, []).get(a)!).push(b);
      (beside.get(b) ?? beside.set(b, []).get(b)!).push(a);
    }
    const reached = new Set(fixed), queue = [...fixed];
    for (let at = 0; at < queue.length; at++) for (const next of beside.get(queue[at]) ?? []) if (!reached.has(next)) { reached.add(next); queue.push(next); }
    tied = { held, nodes, spheres: queue.filter(i => !fixed.has(i)) };
    return tied.spheres;
  };
  const force = ((): void => {
    if (!nodes.length) return;
    const selected = source.variant?.() ?? "control";
    if (variant !== selected) {
      variant = selected;
      force.invalidate();
      force.wake("unfold");
    }
    const anyFixed = nodes.some(node => node.fx != null || node.fy != null || node.fz != null);
    // A hand grabbing a sphere immediately cancels any filter-toggle glide or calm tether so Swings responds at full strength.
    if (anyFixed && (pendingReturn || returnGlide || filterTether || ahead)) {
      // What the motion found ahead, or the glide's end, is not where the spheres are drawn: the hand starts from what is drawn.
      if (motion && (ahead || returnGlide)) motion.velocity.fill(0);
      pendingReturn = null;
      returnGlide = null;
      filterTether = null;
      ahead = null;
      begin = "hold";
    }
    // A Display switch's newcomers enter in pieces, as any membership change's do (2026-10-28): until the whole is in,
    // every sphere stands where it is drawn, and the glide or the motion ahead begins from the whole.
    if ((pendingReturn || ahead) && !(source.readyToAnchor?.() ?? true)) return;
    if (pendingReturn) {
      if (!(source.strength() > 0)) return;
      const { targets, steps } = pendingReturn;
      pendingReturn = null;
      if (nodes.every(node => targets.has(node.id))) {
        const from = new Float64Array(3 * nodes.length);
        const to = new Float64Array(3 * nodes.length);
        nodes.forEach((node, i) => {
          const target = targets.get(node.id)!;
          const a = 3 * i;
          from[a] = Number.isFinite(node.x) ? node.x! : target.x;
          from[a + 1] = Number.isFinite(node.y) ? node.y! : target.y;
          from[a + 2] = Number.isFinite(node.z) ? node.z! : target.z;
          to[a] = target.x; to[a + 1] = target.y; to[a + 2] = target.z;
        });
        returnGlide = { from, to, step: 0, steps, end: "cached" };
      } else {
        const stayingIds = new Set(nodes.filter(node => Number.isFinite(node.x)).map(node => node.id));
        begin = "hold";
        filterTether = { stayingIds, releaseAtCalm: false };
        ahead = { from: null, steps, ticks: 0, rested: false };
      }
    }
    if (returnGlide) {
      glide();
      return;
    }
    motion ??= build();
    const x = motion.positions;
    const fixed = new Set<number>();
    // Spheres moved from outside since the last call: by the carry of a change, or by a hand that holds them (`fx`).
    // While the motion runs ahead of the drawing, the spheres drawn are not its positions and nothing is carried.
    let moved = false, carriedByHand = false;
    if (!ahead?.from) nodes.forEach((node, i) => {
      const a = 3 * i;
      const at = [node.fx ?? node.x ?? 0, node.fy ?? node.y ?? 0, node.fz ?? node.z ?? 0];
      const held = node.fx != null || node.fy != null || node.fz != null;
      if (held) fixed.add(i);
      for (let k = 0; k < 3; k++) if (x[a + k] !== at[k]) { x[a + k] = at[k]; if (held) carriedByHand = true; else moved = true; }
    });
    if (moved || carriedByHand) motion.refresh();
    if (begin) {
      holding = begin === "hold";
      if (holding && filterTether) {
        const { tethers, drags } = filterHold(motion.field, filterTether.stayingIds);
        motion.anchorWithTethers(tethers, drags);
        motion.velocity.fill(0);
      } else if (holding) motion.anchorHere();
      else motion.release();
      begin = null;
    }
    // A drag swings what it holds (the owner, 2026-11-22: "the one place I would want that responsiveness back is when
    // I'm clicking and dragging an item and swinging the graph around with me"). While a hand holds a sphere, the files
    // and shells tied to it, by a pulling link or a chain of them, let go of where they stood: their anchors are brought
    // to where they stand at every call, so that the tether pulls them nowhere and they follow the hand by their ties
    // alone; let go, the picture is held from where it lies, as after any drag. Every other sphere is still held toward
    // where it stood. Held toward where they stood too, the tied files came about half the hand's way and the sphere,
    // let go, was pulled back by them; the two were tried side by side as Tuning's Drag, and the owner chose this one
    // (2026-11-23: "I like \"Swings\" a little bettter"), so the lever went.
    if (fixed.size && holding) {
      const anchor = motion.anchor;
      for (const i of tiedTo(fixed)) for (let k = 0; k < 3; k++) anchor[3 * i + k] = x[3 * i + k];
      motion.refresh();
    }
    const stepStrength = source.strength();
    const budget = source.budget?.();
    if (ahead) {
      // A Display switch: the motion runs ahead of the drawing, whole ticks for as long as the budget holds, and the
      // spheres stay where they are drawn until it is still; then they glide there, a step at each call from this one.
      // Past `FILTER_AHEAD_MS` from its first call, the spheres glide to where it has got, and the rest plays on screen.
      const running = ahead;
      running.from ??= Float64Array.from(x);
      const started = performance.now();
      running.startedAt ??= started;
      const timeUp = (): boolean => budget !== undefined && performance.now() - running.startedAt! >= FILTER_AHEAD_MS;
      const share = budget === undefined ? Infinity : FILTER_AHEAD_BUDGET_SHARE * budget;
      for (let first = true; !running.rested && running.ticks < FILTER_AHEAD_TICKS && !timeUp() && (first || performance.now() - started < share); first = false) {
        const tick = motion.tick(stepStrength, fixed);
        evaluations += motion.evaluated / motion.field.count;
        running.ticks++;
        settle(tick, fixed);
      }
      if (!running.rested && running.ticks < FILTER_AHEAD_TICKS && !timeUp()) return;
      ahead = null;
      returnGlide = { from: running.from, to: Float64Array.from(x), step: 0, steps: running.steps, end: running.rested ? "rested" : "cut" };
      glide();
      return;
    }
    let tick: MotionTick | null;
    if (budget === undefined) {
      tick = motion.tick(stepStrength, fixed);
      evaluations += motion.evaluated / motion.field.count;
    }
    else {
      // While the picture still enters, a piece a frame, and at the first call after a piece or a hand moved spheres, a
      // part is at most one evaluation of the field, as every part was before, so that whatever arrives from outside
      // the motion meets it at the moment it always has and a new piece is drawn first where it was placed; otherwise a
      // part reaches through as many of a tick's substeps as the budget holds, never past the tick's end. Every sphere
      // then takes the path it took when a frame drew one substep, in fewer frames: held to one evaluation, a stiff
      // picture whose tick takes several substeps took as many frames as substeps, however little of the frame they
      // used, and this repository's grown group took 5,535 frames to rest (2026-11-19). A hand that carries its own
      // sphere is no such arrival (2026-11-22): it moves at every frame for as long as the drag lasts, and held to one
      // evaluation for it, a call only read the forces again and the picture trailed the hand a substep a frame or
      // less, which the owner met as a graph that had stopped simulating where they most wanted it live ("when I'm
      // clicking and dragging an item and swinging the graph around with me"). While a hand moves, a call reaches as
      // far as the budget holds, and what is tied to the sphere follows it.
      const count = motion.field.count, entering = arrived || moved || !(source.readyToAnchor?.() ?? true);
      arrived = false;
      if (!(part <= count)) part = count;
      const asked = entering || !Number.isFinite(reach) ? part : reach;
      const started = performance.now();
      tick = motion.advance(stepStrength, fixed, asked);
      const took = Math.max(performance.now() - started, 0.1);
      // Aim the next part at the budget by this part's time: more spheres when it was quick, fewer when it was slow.
      if (entering) part = Math.max(PART_FLOOR, Math.min(count, Math.round(part * budget / took)));
      reach = Math.max(PART_FLOOR, Math.round(motion.evaluated * budget / took));
      evaluations += motion.evaluated / count;
      // While a hand holds a sphere the call goes on, a whole tick after another, for as long as the budget holds and
      // no further than `HAND_TICKS`: a picture that takes long to draw gave the motion one tick to each slow frame, and
      // what was tied to the dragged sphere came after the hand at a few ticks a second.
      if (fixed.size && !entering) {
        for (let whole = tick ? 1 : 0; whole < HAND_TICKS && performance.now() - started < budget;) {
          const next = motion.advance(stepStrength, fixed, reach);
          evaluations += motion.evaluated / count;
          if (next) { tick = next; whole++; }
        }
      }
    }
    let changed = false;
    nodes.forEach((node, i) => {
      changed ||= node.x !== x[3 * i] || node.y !== x[3 * i + 1] || node.z !== x[3 * i + 2];
      node.x = x[3 * i]; node.y = x[3 * i + 1]; node.z = x[3 * i + 2];
      node.vx = 0; node.vy = 0; node.vz = 0;
    });
    if (changed) revision++;
    if (!tick) return;
    settle(tick, fixed);
  }) as unknown as MotionForce<N>;
  /**
   * A tick's bookkeeping, on screen or ahead of the drawing: the tether taking hold once an unfolding picture calms, the
   * Settle Hold, and stillness, which on screen ends the easing and ahead of it begins the glide.
   */
  function settle(tick: MotionTick, fixed: ReadonlySet<number>): void {
    const x = motion!.positions;
    const diagonal = diagonalOf(x, motion!.field.radii);
    pace = diagonal > 0 ? tick.moveMax / diagonal : 0;
    const entered = source.readyToAnchor?.() ?? true, calm = tick.moveMax <= UNFOLDED_FRACTION * diagonal;
    // A directory's neighbours guide the opening. Let the field find its own balance from there, or the
    // next tiny change to a force can send them across the screen. This can happen before or after the glide.
    if (filterTether?.releaseAtCalm && entered && calm) {
      filterTether = null;
      holding = false;
      motion!.velocity.fill(0);
      motion!.release();
      return;
    }
    if (!holding && entered && calm) {
      motion!.anchorHere();
      holding = true;
    }
    // The Settle Hold (2026-11-19, a trial for the owner's eye, off by default): once the whole picture has entered and
    // calmed, with no hand on a sphere, each sphere is also held where it stands then. Measured on this repository's
    // grown discovery group, the picture calms 149 ticks after its last piece and its 204 new spheres then rearrange for
    // 2,450 more, a median of 205 units each, against their tethers to the places they were born.
    const hold = source.tuning().settleHold ?? 0;
    if (!settled && hold > 0 && holding && entered && calm && !fixed.size) {
      motion!.settleHere(hold);
      settled = true;
      settledHold = hold;
    }
    if (still) return;
    quiet = holding && !fixed.size && tick.moveMax <= STILL_FRACTION * diagonal ? quiet + 1 : 0;
    if (quiet < QUIET_TICKS) return;
    if (ahead) { ahead.rested = true; return; }
    still = true;
    source.onStill?.();
  }
  /**
   * One step of a glide: every sphere drawn a smoothstep's share further from where it was drawn toward where it goes,
   * at the last step exactly there. A glide to a cached arrangement then holds the spheres there, still; a glide to
   * what the motion found ahead leaves the motion as it was there, still when it was found still, and moving on from
   * there when it was cut short.
   */
  function glide(): void {
    const running = returnGlide!;
    if (!(source.strength() > 0)) return;
    running.step++;
    const k = smoothstep(running.step / running.steps);
    const { from, to } = running;
    let changed = false;
    nodes.forEach((node, i) => {
      const a = 3 * i;
      const nx = k === 1 ? to[a] : from[a] + (to[a] - from[a]) * k;
      const ny = k === 1 ? to[a + 1] : from[a + 1] + (to[a + 1] - from[a + 1]) * k;
      const nz = k === 1 ? to[a + 2] : from[a + 2] + (to[a + 2] - from[a + 2]) * k;
      changed ||= node.x !== nx || node.y !== ny || node.z !== nz;
      node.x = nx; node.y = ny; node.z = nz;
      node.vx = 0; node.vy = 0; node.vz = 0;
    });
    if (changed) revision++;
    if (running.step < running.steps) return;
    returnGlide = null;
    if (running.end === "cut") {
      // The rest goes on from where the glide set the spheres down, at rest as the glide ends, so that it eases in
      // again instead of carrying a speed the drawing never showed.
      motion?.velocity.fill(0);
      motion?.refresh();
      quiet = 0;
      return;
    }
    if (running.end === "cached") {
      if (motion) {
        motion.positions.set(to);
        motion.velocity.fill(0);
        motion.anchorHere();
      } else kept.clear();
      holding = true;
    }
    still = true;
    quiet = QUIET_TICKS;
    source.onStill?.();
  }
  Object.assign(force, {
    initialize: (next: N[]): void => { keep(); motion = null; nodes = next; pace = Infinity; arrived = true; settled = false; settledHold = 0; returnGlide = null; restartAhead(); source.onNodes?.(next); },
    wake: (start: MotionStart = "hold"): void => { pace = Infinity; still = false; quiet = 0; begin = start; settled = false; settledHold = 0; filterTether = null; ahead = null; pendingReturn = null; returnGlide = null; },
    wakeFilterToggle: (stayingIds: ReadonlySet<string> | null, { releaseAtCalm = false, steps = FILTER_RETURN_STEPS }: { releaseAtCalm?: boolean; steps?: number } = {}): void => {
      still = false; quiet = 0; begin = stayingIds ? "hold" : "unfold"; settled = false; settledHold = 0;
      filterTether = stayingIds ? { stayingIds: new Set(stayingIds), releaseAtCalm } : null;
      ahead = { from: null, steps: Math.max(1, Math.round(steps)), ticks: 0, rested: false };
      pendingReturn = null; returnGlide = null;
    },
    wakeFilterReturn: (targets: ReadonlyMap<string, Placed>, steps = FILTER_RETURN_STEPS): void => {
      still = false; quiet = 0; begin = null; settled = false; settledHold = 0;
      filterTether = null; ahead = null; returnGlide = null;
      pendingReturn = { targets, steps: Math.max(1, Math.round(steps)) };
    },
    invalidate: (): void => { keep(); motion = null; restartAhead(); },
    stir: (): void => { still = false; quiet = 0; }
  });
  Object.defineProperty(force, "still", { get: () => still });
  Object.defineProperty(force, "revision", { get: () => revision });
  Object.defineProperty(force, "evaluations", { get: () => evaluations });
  Object.defineProperty(force, "pace", { get: () => pace });
  return force;
}

/** How a headless easing runs: its constant strength, how it begins, and the most ticks it may take. */
export interface EaseOptions {
  variant?: SpatialLayoutVariant;
  strength?: number;
  start?: MotionStart;
  maxTicks?: number;
  /** Optional explicit hop count around asked nodes (defaults to {@link defaultHops} when omitted). */
  hops?: number;
  /**
   * How the picture is revealed: what was asked about enters first, directly or as an open directory's files, and the
   * warm-up defaults to `REVEAL`; the frames the whole takes are the tuning's. Asked about something that is in the
   * picture, the picture is scoped as the page scopes it (2026-10-31); asked about nothing that is, every node given is
   * eased, entering from where the page would start (`startOf`).
   */
  reveal?: Partial<RevealSettings> & Partial<RevealAttention>;
  /** Optional 3D Flow apical/basal and outward polarity settings for headless sweeps and layout parity. */
  polarity?: SpatialPolarityInput<SpatialNode>;
}

/**
 * Ease a picture headlessly as the page does: D3's simulation seats the spheres without a position, as the library does,
 * resolves the links and drives the ticks, and the motion force moves the spheres at the strength given until they are
 * still or `maxTicks` have passed. The picture is the page's (2026-10-31): what was asked about and its hops around it,
 * with the seeds of the groups the hops do not reach, or the start where nothing was asked, the archipelago in the
 * connections layout and the root with its hops in the structure layout (2026-11-02); a whole picture is asked for as
 * members. It enters in pieces as the page reveals it (2026-10-28): the first piece, the first layer of the order,
 * warmed for the hidden ticks the page gives its first picture, then a share of the whole at every tick so that the
 * whole is in within the tuning's frames, each sphere placed beside what holds it as it enters. A first picture unfolds
 * (the default); a change carried from a still picture is held from where its spheres stand. Inputs are not mutated;
 * the result says whether the picture came to rest, over the spheres shown.
 */
export function easeSpatialLayout(nodes: readonly StartableNode[], links: readonly SpatialLink[], tuning: ForceGraphTuning, layout: SpatialLayout,
  { strength = 1, start = "unfold", maxTicks = 20_000, hops, reveal = {}, polarity, variant = "control" }: EaseOptions = {}): { nodes: SpatialNode[]; links: SpatialLink[]; ticks: number; still: boolean } {
  if (!Number.isInteger(maxTicks) || maxTicks < 0) throw new Error("Spatial easing's tick bound must be a nonnegative integer.");
  // D3 treats NaN positions/velocities as a request for its seed. Missing coordinates are a new sphere; corrupted
  // coordinates are a failure, never a replacement picture that the caller could mistake for a successful easing.
  for (const node of nodes) {
    if ([node.x, node.y, node.z, node.vx, node.vy, node.vz, node.fx, node.fy, node.fz].some(value => value != null && !Number.isFinite(value))) {
      throw new Error(`Spatial node ${JSON.stringify(node.id)} needs finite coordinates and velocities when provided.`);
    }
  }
  const { warmup = REVEAL.warmup } = reveal;
  const pulls = (link: SpatialLink): boolean => linkPulls(link, layout, tuning);
  const idOf = (end: string | SpatialNode): string => typeof end === "string" ? end : end.id;
  const given: SpatialLink[] = links.map(link => ({ ...link, source: idOf(link.source), target: idOf(link.target) }));
  const ids = new Set(nodes.map(node => node.id));
  const present = (set?: ReadonlySet<string>): Set<string> => new Set([...(set ?? [])].filter(id => ids.has(id)));
  // Told nothing of what was asked, a headless easing takes the whole picture it is given, as members; told what was
  // asked, even nothing present, it shows what the page would: the hops, or the start.
  const wholePicture = reveal.asked === undefined && reveal.members === undefined;
  const members = wholePicture ? ids : present(reveal.members);
  const given_asked = present(reveal.asked);
  const scoped = given_asked.size > 0 || members.size > 0;
  const asked = scoped ? given_asked : startOf(nodes, given, layout, pulls);
  // As on the page: 1 hop in Structure or with Group Wrappers Off, 0 hops in Flow with wrappers on (2026-11-27),
  // or around the start what the start shows (2026-11-02).
  const scope = spatialScope(nodes, given, new Set([...asked, ...members]), scoped ? (hops ?? defaultHops(layout, tuning.groupWrappers)) : startHops(layout), pulls, { question: scoped });
  const placed: SpatialNode[] = nodes.filter(node => scope.hops.has(node.id)).map(node => ({ ...node }));
  const byId = new Map(placed.map(node => [node.id, node]));
  const edges = given.filter(link => byId.has(idOf(link.source)) && byId.has(idOf(link.target)));
  // A sphere that already stands somewhere is kept, as the page keeps what is shown through a change, and enters first;
  // the rest enter by the layers. The first piece: what is kept and what was asked about directly with its first hop,
  // as on the page; an open directory's first layer alone when nothing was asked directly.
  const kept = placed.filter(node => Number.isFinite(node.x) && Number.isFinite(node.y) && Number.isFinite(node.z)).map(node => node.id);
  const keptIds = new Set(kept);
  const layers = revealLayers(placed, edges, { asked, members }, pulls).map(layer => layer.filter(id => !keptIds.has(id))).filter(layer => layer.length);
  const order = kept.concat(layers.flat());
  const first = (layers[0]?.length ?? 0) + (asked.size ? layers[1]?.length ?? 0 : 0);
  let shown = kept.length ? Math.max(kept.length, Math.min(order.length, kept.length + first)) : first;
  const simulation = forceSimulation<SpatialNode>([], 3).stop();
  const motion = motionForce<SpatialNode>({ tuning: () => tuning, layout: () => layout, links: () => edges, strength: () => strength,
    variant: () => variant, readyToAnchor: () => shown >= order.length,
    ...(polarity ? { polarity: node => polarity.of(node), polaritySettings: () => polarity.settings } : {}) });
  simulation.force("motion", motion);
  // Fit the geodesic bearings once on the complete scope, before a progressive reveal can fragment it.
  if (variant === "var-b" && layout === "flow" && !kept.length) {
    for (const [id, at] of placeNewSpheres(placed, edges, tuning, layout, undefined, undefined, variant,
      id => polarity?.of(byId.get(id)!)?.vertical ?? 0)) Object.assign(byId.get(id)!, at);
  }
  const feed = (): void => {
    const ids = new Set(order.slice(0, shown));
    const shownNodes = placed.filter(node => ids.has(node.id));
    const shownLinks = edges.filter(link => ids.has(idOf(link.source)) && ids.has(idOf(link.target)));
    // Resolve at the membership change, as the page does, instead of running an inert spring force every tick.
    for (const link of shownLinks) {
      link.source = byId.get(idOf(link.source))!;
      link.target = byId.get(idOf(link.target))!;
    }
    for (const [id, at] of placeNewSpheres(shownNodes, shownLinks, tuning, layout, undefined, undefined, variant)) { const node = byId.get(id)!; node.x = at.x; node.y = at.y; node.z = at.z; }
    simulation.nodes(shownNodes);
  };
  feed();
  motion.wake(start);
  let ticks = 0;
  // A picture still part way through its reveal is not still: the rest enters first, as on the page.
  if (strength > 0) while ((!motion.still || shown < order.length) && ticks < maxTicks) {
    simulation.tick(); ticks++;
    // The page grows after each engine tick that follows the hidden warm-up; the piece applies before the next tick.
    if (ticks > warmup && shown < order.length) { shown = nextRevealCount(shown, order.length, tuning.revealFrames); feed(); motion.stir(); }
  }
  return { nodes: placed, links: edges, ticks, still: motion.still };
}
