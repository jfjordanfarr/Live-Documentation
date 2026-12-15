/**
 * Carries the silhouettes of visible Flow Tunnels into real Directory Contours.
 * The field is temporary, in CSS pixels, and follows the very same projections
 * as the moving file tokens and cards. Neither layout takes input from it.
 */

import { pairKey } from "./forceGraphEmphasis";
import { minimumSpanningEdges, type MembraneGroup } from "./forceGraphMembraneSdf";
import { transitionEase, type TransitionPoint as Point } from "./perspectiveGeometry";

interface Member {
  id: string;
  folder: string;
  halo: number;
}

interface Pair {
  a: Member;
  b: Member;
}

interface Folder {
  members: Member[];
  seams: Pair[];
}

/** Only free spheres with an exact file card participate. Ignore closed boxes and out-of-frame projections. */
export function planContours(
  tunnels: readonly MembraneGroup[], cards: ReadonlyMap<string, { directory: string; file: Point }>
) {
  const bridges = new Map<string, number>();
  const folders = new Map<string, Folder>();
  const groups = tunnels.flatMap(({ nodes, edges }) => {
    const members = nodes.map(({ id, haloScale }) => {
      const card = cards.get(id);
      return card ? { id, folder: card.directory, halo: haloScale ?? 1 } : null;
    });
    const present = members.filter((m): m is Member => m !== null);
    if (!present.length) return [];
    const bonds: (Pair & { count: number })[] = [];
    for (const edge of edges) {
      const a = members[edge.a], b = members[edge.b];
      if (!a || !b) continue;
      const count = edge.refCount ?? 1;
      bonds.push({ a, b, count });
      if (a.folder !== b.folder) bridges.set(pairKey(a.id, b.id), count);
    }

    // Form a seam only between siblings leaving the same tunnel. Choose it once,
    // in their final order on the page, so passing a neighbour cannot change it.
    const byFolder = new Map<string, Member[]>();
    for (const member of present) {
      const siblings = byFolder.get(member.folder) ?? [];
      siblings.push(member);
      byFolder.set(member.folder, siblings);
    }
    const seams: Pair[] = [];
    for (const [id, siblings] of byFolder) {
      const folder = folders.get(id) ?? { members: [], seams: [] };
      folder.members.push(...siblings);
      folders.set(id, folder);
      if (!id || siblings.length < 2) continue;
      const tree = minimumSpanningEdges(siblings.map(m => ({ ...cards.get(m.id)!.file, z: 0 })));
      for (const { a, b } of tree) {
        const seam = { a: siblings[a], b: siblings[b] };
        folder.seams.push(seam);
        seams.push(seam);
      }
    }
    return [{ members: present, bonds, seams }];
  });
  return { groups, folders, bridges };
}

/** The clock runs from the room to the cards. The reverse journey simply reads it backwards. */
export function contourPhases(t: number) {
  const ramp = (start: number, end: number): number => transitionEase((t - start) / (end - start));
  return {
    pinch: ramp(.27, .45),
    join: ramp(.09, .28),
    split: ramp(.4, .48),
    flatten: ramp(.5, .83),
    wash: ramp(.28, .48) * (1 - ramp(.70, .96))
  };
}

/** A moving sphere and the corners of the page unfolding at its anchor. */
export interface MovingCard extends Point {
  radius: number;
  /** Projected corners of the unfolding card. Empty when the file is still a sphere. */
  corners: Point[];
}

/** A distance field over just the moving file silhouettes and the connections joining them. */
interface Shape {
  points: Point[];
  radius: number;
}

type Frame = { left: number; top: number; right: number; bottom: number };

/** Trace each source independently until the necks withdraw, then trace each arriving folder once. */
export function movingContours(
  plan: ReturnType<typeof planContours>, cards: ReadonlyMap<string, MovingCard>,
  targets: ReadonlyMap<string, { outline: Point[]; opacity: number }>, frame: Frame, t: number, fold: number,
  paint: (loops: Point[][], opacity: number) => void
): void {
  const { pinch, join, split, flatten } = contourPhases(t);
  const body = ({ id, halo }: Member): Shape => {
    const card = cards.get(id)!;
    return { points: card.corners.length ? card.corners : [card], radius: 8 + fold * (card.radius + 8 * halo) };
  };
  const fields: Array<NonNullable<ReturnType<typeof fieldOf>>> = [];
  const queue = (shapes: Shape[], opacity: number, outline: Point[] = [], morph = 0): void => {
    if (opacity <= 0) return;
    if (morph === 1) { paint([outline], opacity); return; }
    const field = fieldOf(shapes, outline, morph, opacity, frame);
    if (field) fields.push(field);
  };
  // Pull the tips apart instead of squeezing a long chord to subpixel thickness.
  const tips = (shapes: Shape[], { a, b }: Pair, radius: number, extent: number, single = false): void => {
    if (!extent) return;
    const from = cards.get(a.id)!, to = cards.get(b.id)!;
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    for (const [p, q] of [[from, to], [to, from]]) {
      // One reference reaches across only a little of the intervening space, even at a large zoom.
      const reach = extent * (single ? Math.min(.34, (p.radius + 24) / length) : .5);
      shapes.push({ points: [p, { x: p.x + (q.x - p.x) * reach, y: p.y + (q.y - p.y) * reach }], radius });
    }
  };
  if (split < 1) for (const { members, bonds, seams } of plan.groups) {
    const shapes = members.map(body);
    for (const edge of bonds) tips(shapes, edge, Math.min(24, 11 + 4 * Math.log2(edge.count)), 1 - pinch, edge.count === 1);
    for (const seam of seams) tips(shapes, seam, 13, join);
    queue(shapes, 1 - split);
  }
  if (split > 0) for (const [directory, { members, seams }] of plan.folders) {
    const target = targets.get(directory);
    // Loose files at the root have no folder outline. Let their silhouette go as the card opens.
    if ((!target && fold === 0) || target?.opacity === 1) continue;
    const shapes = members.map(body);
    for (const seam of seams) tips(shapes, seam, 13, join);
    queue(shapes, split * (target ? 1 - target.opacity : fold), target?.outline, target ? flatten : 0);
  }

  // Share one sampling budget across the visible frame, including the overlap of the two passes.
  const cost = fields.reduce((sum, f) => sum + f.width * f.height * f.cost, 0);
  const step = Math.max(3, Math.sqrt(cost / 225_000));
  for (const field of fields) paint(trace(field, step), field.opacity);
}

/** Distance to a point, line, or polygon. Negative inside a closed outline, even in Mirror. */
function distance(x: number, y: number, points: readonly Point[]): number {
  let a = points[points.length - 1];
  if (points.length === 1) return Math.sqrt((x - a.x) ** 2 + (y - a.y) ** 2);
  let min = Infinity, inside = false;
  for (let i = 0; i < points.length; i++) {
    const b = points[i], dx = b.x - a.x, dy = b.y - a.y;
    const u = x - a.x, v = y - a.y;
    const t = Math.max(0, Math.min(1, (u * dx + v * dy) / (dx * dx + dy * dy || 1)));
    min = Math.min(min, (u - t * dx) ** 2 + (v - t * dy) ** 2);
    if (points.length === 2) break;
    if ((a.y > y) !== (b.y > y) && u < v * dx / dy) inside = !inside;
    a = b;
  }
  return inside ? -Math.sqrt(min) : Math.sqrt(min);
}

/** Sample only the visible part, with a rim outside the frame so cropped contours close off screen. */
function fieldOf(shapes: Shape[], target: Point[], morph: number, opacity: number, frame: Frame) {
  const bounds = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
  let cost = 0;
  for (const { points, radius } of morph ? [...shapes, { points: target, radius: 0 }] : shapes) {
    cost += points.length;
    for (const { x, y } of points) {
      bounds.left = Math.min(bounds.left, x - radius);
      bounds.top = Math.min(bounds.top, y - radius);
      bounds.right = Math.max(bounds.right, x + radius);
      bounds.bottom = Math.max(bounds.bottom, y + radius);
    }
  }
  const x0 = Math.max(frame.left, bounds.left) - 16, y0 = Math.max(frame.top, bounds.top) - 16;
  const width = Math.min(frame.right, bounds.right) + 16 - x0, height = Math.min(frame.bottom, bounds.bottom) + 16 - y0;
  if (!(width > 0 && height > 0)) return null;
  return { shapes, target, morph, opacity, cost, x0, y0, width, height };
}

function trace(field: NonNullable<ReturnType<typeof fieldOf>>, step: number): Point[][] {
  const { shapes, target, morph, width, height, x0, y0 } = field;
  const nx = Math.max(3, Math.ceil(width / step)), ny = Math.max(3, Math.ceil(height / step));
  const dx = width / nx, dy = height / ny;
  const stride = nx + 1;
  const values = new Float32Array(stride * (ny + 1)).fill(1);
  for (let row = 1; row < ny; row++) {
    const y = y0 + dy * row;
    for (let col = 1; col < nx; col++) {
      const x = x0 + dx * col;
      let d = Infinity;
      for (const shape of shapes) {
        const next = distance(x, y, shape.points) - shape.radius;
        // Smooth union with a one-token-wide blend at the neck.
        const blend = Math.max(0, 16 - Math.abs(d - next));
        d = Math.min(d, next) - blend * blend / 64;
      }
      if (morph > 0) d += (distance(x, y, target) - d) * morph;
      values[row * stride + col] = d;
    }
  }

  // Marching squares. Each crossing is keyed by its grid vertex and axis. Walk clockwise
  // around negative corners so neighbouring cells chain without comparing floating points.
  const next = new Map<number, number>();
  for (let row = 0; row < ny; row++) for (let col = 0; col < nx; col++) {
    const i = row * stride + col, j = i + stride;
    const mask = Number(values[i] < 0) + 2 * Number(values[i + 1] < 0) + 4 * Number(values[j + 1] < 0) + 8 * Number(values[j] < 0);
    if (!mask || mask === 15) continue;
    const sides = [2 * i, 2 * i + 3, 2 * j, 2 * i + 1]; // top, right, bottom, left
    for (let k = 0; k < 4; k++) {
      if (!(mask & (1 << k)) || (mask & (1 << ((k + 3) % 4)))) continue;
      let last = k;
      while (mask & (1 << ((last + 1) % 4))) last = (last + 1) % 4;
      next.set(sides[(k + 3) % 4], sides[last]);
    }
  }
  const loops: Point[][] = [];
  for (const start of next.keys()) {
    const points: Point[] = [];
    let edge = start;
    do {
      const i = edge >> 1, vertical = edge % 2;
      const t = values[i] / (values[i] - values[i + (vertical ? stride : 1)]);
      points.push({ x: x0 + (i % stride + (vertical ? 0 : t)) * dx, y: y0 + (Math.floor(i / stride) + (vertical ? t : 0)) * dy });
      const following = next.get(edge)!;
      next.delete(edge);
      edge = following;
    } while (edge !== start);
    loops.push(points);
  }
  return loops;
}
