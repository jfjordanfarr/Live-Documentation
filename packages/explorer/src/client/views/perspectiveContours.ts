/**
 * Turns the skin round a folder in the room into its outline on the plan, one shape all the way (2026-12-28: a skin in
 * the one means what an outline means in the other). The field is temporary, in CSS pixels, and follows the very same
 * projections as the moving balls and cards. Neither layout takes input from it.
 */

import { groupFieldParams, type MembraneGroup } from "./forceGraphMembraneSdf";
import { transitionEase, type TransitionPoint as Point } from "./perspectiveGeometry";

/**
 * A skin of the room in the pixels it was seen in: how far it stands from the middle of what it holds, and what ties that
 * together. A closed folder in it (`gathers`) is made on the way, of the files that have cards on the plan.
 */
export interface FolderShape {
  folder: string;
  members: readonly { id: string; stands: number; gathers?: boolean }[];
  ties: readonly (readonly [string, string])[];
  neck: number;
  blend: number;
}

/**
 * The skins drawn in the room, for as much of what they hold as was seen, by how wide each ball was drawn; `inside` tells
 * the files of a closed folder that have cards of their own on the plan.
 */
export function folderShapes(skins: readonly MembraneGroup[], radiusOf: (id: string) => number | undefined, inside: (id: string) => readonly string[] = () => []): FolderShape[] {
  return skins.flatMap(({ nodes, edges, directoryPath }) => {
    const seen = nodes.flatMap(node => { const drawn = radiusOf(node.id); return drawn === undefined ? [] : [{ ...node, drawn }]; });
    if (!seen.length || !directoryPath) return [];
    const { neck, k, padOf } = groupFieldParams(nodes), scale = seen.reduce((sum, { drawn, radius }) => sum + drawn / radius, 0) / seen.length, ids = new Set(seen.map(({ id }) => id));
    const members: FolderShape["members"][number][] = [], ties: (readonly [string, string])[] = edges.flatMap(({ a, b }) => ids.has(nodes[a].id) && ids.has(nodes[b].id) ? [[nodes[a].id, nodes[b].id] as const] : []);
    for (const node of seen) {
      const files = inside(node.id), pad = padOf(node) * scale;
      members.push({ id: node.id, stands: node.drawn + pad, ...(files.length ? { gathers: true } : null) });
      for (const file of files) { members.push({ id: file, stands: (radiusOf(file) ?? 0) + pad }); ties.push([node.id, file]); }
    }
    return [{ folder: directoryPath, neck: neck * scale, blend: Math.max(4, k * scale), members, ties }];
  });
}

/** How far a skin has become its outline, from the room (0) to the plan (1). The reverse journey reads it backwards. */
export const flattened = (t: number): number => transitionEase((t - .5) / .33);

/** A ball on its way, and the corners of the card that unfolds from it; none while it is a ball. */
export interface MovingThing extends Point {
  corners: Point[];
}

/** One part of a field: a point, a line or a polygon, and how far it reaches. */
interface Shape {
  points: Point[];
  radius: number;
}

type Frame = { left: number; top: number; right: number; bottom: number };

/** How far a skin stands off a card. */
const OFF_CARD = 8;

/** Trace each skin as it stands at this moment: round the balls, round the cards that come out of them, and then as the outline itself. */
export function movingContours(
  shapes: readonly FolderShape[], things: ReadonlyMap<string, MovingThing>,
  targets: ReadonlyMap<string, { outline: Point[]; opacity: number }>, frame: Frame, t: number, fold: number, move: number,
  paint: (loops: Point[][], opacity: number) => void
): void {
  const flat = flattened(t), fields: Array<NonNullable<ReturnType<typeof fieldOf>>> = [];
  for (const { folder, members, ties, neck, blend } of shapes) {
    const target = targets.get(folder);
    // A skin that has no outline on the plan goes as the cards open.
    const opacity = target ? 1 - target.opacity : fold, morph = target ? flat : 0;
    if (opacity <= 0) continue;
    if (morph === 1) { paint([target!.outline], opacity); continue; }
    const parts = members.flatMap(({ id, stands, gathers }): Shape[] => {
      const thing = things.get(id);
      return thing ? [{ points: thing.corners.length ? thing.corners : [thing], radius: gathers ? move * stands : OFF_CARD + fold * (stands - OFF_CARD) }] : [];
    });
    for (const [a, b] of ties) { const from = things.get(a), to = things.get(b); if (from && to) parts.push({ points: [from, to], radius: neck }); }
    const field = fieldOf(parts, blend, target?.outline ?? [], morph, opacity, frame);
    if (field) fields.push(field);
  }

  // Share one sampling budget across everything the frame shows.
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
function fieldOf(shapes: Shape[], blend: number, target: Point[], morph: number, opacity: number, frame: Frame) {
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
  return { shapes, blend, target, morph, opacity, cost, x0, y0, width, height };
}

function trace(field: NonNullable<ReturnType<typeof fieldOf>>, step: number): Point[][] {
  const { shapes, blend, target, morph, width, height, x0, y0 } = field;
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
        // Smooth union, as the skin itself is made.
        const near = Math.max(0, blend - Math.abs(d - next));
        d = Math.min(d, next) - near * near / (4 * blend);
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
