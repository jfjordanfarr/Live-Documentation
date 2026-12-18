/**
 * The World Map's geometry: how big a piece is, where the board's edges are,
 * where a door sits on a wall, how a wire hangs between two doors, and where a
 * thing goes when nobody has placed it. Pure functions; the renderer draws
 * what they return.
 */

import { bezierAt, cuboidFaces, depthOf, facing, pointInPolygon, project, ring, rotate, unprojectAtHeight, unrotate, type Box, type Camera, type Pivot, type Point2, type Point3, type Screen, type WorldZoomLodBand } from "./projection";

/** One board unit, the unit of a board's Layout lines, in board pixels. */
export const UNIT = 60;
/** How high above the board a piece floats. */
export const FLOAT = 46;
/** How much higher a piece floats while it is dragged. */
export const LIFT = 30;
/** The snapping grid, in board pixels. */
export const GRID = 50;

/** The shape words the legend may use; the tool ships a solid for each. */
export type Shape = "cube" | "tile" | "drum" | "figure" | "sheet" | "cloud";

/** A solid: a block with a footprint and a height, or a round tank with a radius. */
export interface Solid {
  form: "block" | "tank";
  w: number;
  d: number;
  h: number;
  r: number;
}

/** The solid drawn for a shape word. */
export function solidFor(shape: Shape): Solid {
  switch (shape) {
    case "tile":
      return { form: "block", w: 84, d: 84, h: 8, r: 0 };
    case "drum":
      return { form: "tank", w: 80, d: 80, h: 56, r: 40 };
    case "figure":
      return { form: "block", w: 34, d: 34, h: 104, r: 0 };
    case "sheet":
      return { form: "block", w: 84, d: 12, h: 72, r: 0 };
    case "cloud":
      return { form: "tank", w: 104, d: 104, h: 16, r: 52 };
    case "cube":
    default:
      return { form: "block", w: 84, d: 84, h: 84, r: 0 };
  }
}

/** A piece placed on the board, in board pixels. */
export interface Placed extends Box {
  name: string;
  shape: Shape;
  form: "block" | "tank";
  cx: number;
  cy: number;
  r: number;
}

/** A piece's box around its centre, floating, and lifted a little more while dragged. */
export function placePiece(name: string, shape: Shape, center: Point2, lifted = false): Placed {
  const solid = solidFor(shape);
  const z0 = FLOAT + (lifted ? LIFT : 0);
  return { name, shape, form: solid.form, cx: center[0], cy: center[1], r: solid.r, x: center[0] - solid.w / 2, y: center[1] - solid.d / 2, w: solid.w, d: solid.d, h: solid.h, z0 };
}

/** A rectangle on the board. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  d: number;
}

/** The rectangle around some rectangles, with padding; nothing when there are none. */
export function rectAround(rects: Rect[], pad: number): Rect | undefined {
  if (rects.length === 0) {
    return undefined;
  }
  const x0 = Math.min(...rects.map((rect) => rect.x)) - pad;
  const y0 = Math.min(...rects.map((rect) => rect.y)) - pad;
  const x1 = Math.max(...rects.map((rect) => rect.x + rect.w)) + pad;
  const y1 = Math.max(...rects.map((rect) => rect.y + rect.d)) + pad;
  return { x: x0, y: y0, w: x1 - x0, d: y1 - y0 };
}

/** The corners of a rectangle, clockwise from the top left. */
export function corners(rect: Rect): Point2[] {
  return [[rect.x, rect.y], [rect.x + rect.w, rect.y], [rect.x + rect.w, rect.y + rect.d], [rect.x, rect.y + rect.d]];
}

/** Whether a board point lies in a rectangle. */
export function inRect(rect: Rect, point: Point2): boolean {
  return point[0] >= rect.x && point[0] <= rect.x + rect.w && point[1] >= rect.y && point[1] <= rect.y + rect.d;
}

/** A board point in board units, as pixels on the plane. */
export function unitsToPixels(units: Point2): Point2 {
  return [units[0] * UNIT, units[1] * UNIT];
}

/** A point on the plane in pixels, as board units rounded to hundredths, which is how the Layout section writes them. */
export function pixelsToUnits(pixels: Point2): Point2 {
  return [Math.round((pixels[0] / UNIT) * 100) / 100, Math.round((pixels[1] / UNIT) * 100) / 100];
}

/** A run of things to place together: the members of one region, or the things in none. */
export interface PlacementGroup {
  names: string[];
}

/**
 * Chooses the most balanced multi-row column count for `count >= 4` region groups:
 * minimizes empty grid slots first, then prefers aspect ratio `cols / rows` closest to `1.5` (favoring `cols >= rows`).
 */
function bestRegionGridColumns(count: number): number {
  const maxCols = Math.min(count - 1, Math.ceil(Math.sqrt(count)) + 2);
  let bestCols = Math.ceil(Math.sqrt(count));
  let bestWaste = Number.POSITIVE_INFINITY;
  let bestAspectDelta = Number.POSITIVE_INFINITY;
  let bestWide = false;
  for (let cols = 2; cols <= maxCols; cols += 1) {
    const rows = Math.ceil(count / cols);
    if (rows < 2) {
      continue;
    }
    const waste = cols * rows - count;
    const wide = cols >= rows;
    const aspectDelta = Math.abs(cols / rows - 1.5);
    if (
      waste < bestWaste
      || (waste === bestWaste && (
        aspectDelta < bestAspectDelta - 1e-9
        || (Math.abs(aspectDelta - bestAspectDelta) <= 1e-9 && wide && !bestWide)
      ))
    ) {
      bestCols = cols;
      bestWaste = waste;
      bestAspectDelta = aspectDelta;
      bestWide = wide;
    }
  }
  return bestCols;
}

/**
 * Positions, in board units, for things nobody has placed, keeping each region's
 * members together. One to three non-empty groups stack vertically below what is
 * already placed; four or more wrap into a compact multi-row grid chosen to
 * minimize empty slots (e.g. `4 -> 2×2`, `6 -> 3×2`, `8 -> 4×2`, `9 -> 3×3`).
 */
export function autoPlace(groups: PlacementGroup[], placed: Iterable<Point2>, columns = 4, step = 3): Map<string, Point2> {
  const taken = [...placed];
  const startX = taken.length ? Math.min(...taken.map((p) => p[0])) : 1;
  let row = taken.length ? Math.max(...taken.map((p) => p[1])) + step + 1 : 1;
  const positions = new Map<string, Point2>();
  const nonEmpty = groups.filter((group) => group.names.length > 0);
  if (nonEmpty.length < 4) {
    for (const group of nonEmpty) {
      group.names.forEach((name, index) => {
        positions.set(name, [startX + (index % columns) * step, row + Math.floor(index / columns) * step]);
      });
      row += Math.ceil(group.names.length / columns) * step + 1;
    }
    return positions;
  }
  const gridCols = bestRegionGridColumns(nonEmpty.length);
  const groupGap = 2;
  const measures = nonEmpty.map((group) => ({
    group,
    width: Math.min(group.names.length, columns) * step,
    height: Math.ceil(group.names.length / columns) * step
  }));
  const colWidths = new Array<number>(gridCols).fill(0);
  for (let i = 0; i < measures.length; i += 1) {
    const col = i % gridCols;
    if (measures[i].width > colWidths[col]) {
      colWidths[col] = measures[i].width;
    }
  }
  for (let rowStart = 0; rowStart < measures.length; rowStart += gridCols) {
    let cursorX = startX;
    let rowMaxHeight = 0;
    for (let col = 0; col < gridCols && rowStart + col < measures.length; col += 1) {
      const { group, height } = measures[rowStart + col];
      group.names.forEach((name, index) => {
        positions.set(name, [cursorX + (index % columns) * step, row + Math.floor(index / columns) * step]);
      });
      cursorX += colWidths[col] + groupGap;
      if (height > rowMaxHeight) {
        rowMaxHeight = height;
      }
    }
    row += rowMaxHeight + groupGap;
  }
  return positions;
}

/** A wall of a block, by its outward direction on the board. */
export type Wall = "N" | "E" | "S" | "W";
/** Each wall's outward direction on the board plane. */
export const NORMALS: Record<Wall, Point2> = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] };

/** The wall that faces a counterpart best, among the walls the viewer can see. */
export function wallOf(camera: Camera, placed: Placed, toward: Point2): Wall {
  const dx = toward[0] - placed.cx;
  const dy = toward[1] - placed.cy;
  const length = Math.hypot(dx, dy) || 1;
  const seenFromAbove = Math.cos(camera.phi) < 0.08;
  const ranked = (Object.entries(NORMALS) as Array<[Wall, Point2]>)
    .map(([wall, normal]) => ({ wall, score: (normal[0] * dx + normal[1] * dy) / length, seen: seenFromAbove || facing(camera, normal) > 0.05 }))
    .sort((a, b) => b.score - a.score);
  return (ranked.find((entry) => entry.seen) ?? ranked[0]).wall;
}

/** Where a door sits: a point at mid-height on the board, and the direction a wire leaves it. */
export interface Anchor {
  p: Point3;
  out: Point2;
}

/**
 * Balanced fraction along a block wall for the `index`-th of `count` doors, keeping pairs clear of each other and of
 * wall corners. Dense walls (`count >= 6`) smoothly widen toward `0.10..0.90` while leaving `count <= 5` unchanged.
 */
export function wallSlotFraction(index: number, count: number): number {
  if (count <= 1) {
    return 0.5;
  }
  const edge = count <= 2
    ? 0.24
    : count <= 5
      ? 0.18
      : Math.max(0.10, 0.18 - (count - 5) * 0.015);
  return edge + ((1 - 2 * edge) * index) / (count - 1);
}

/**
 * Orders doors sharing a block wall by the signed angle of each target relative to the wall's outward normal
 * (around the wall's midpoint), preventing tie-induced wire crossings when targets share a board coordinate.
 */
export function sortWallDoors<T extends { key: string; toward: Point2 }>(doors: readonly T[], placed: Placed, wall: Wall): T[] {
  const [ox, oy] = NORMALS[wall];
  const [tx, ty]: Point2 = wall === "E" || wall === "W" ? [0, 1] : [1, 0];
  const midX = wall === "E" ? placed.x + placed.w : wall === "W" ? placed.x : placed.x + placed.w / 2;
  const midY = wall === "S" ? placed.y + placed.d : wall === "N" ? placed.y : placed.y + placed.d / 2;
  const angleOf = (door: T): number => {
    const vx = door.toward[0] - midX;
    const vy = door.toward[1] - midY;
    return Math.atan2(vx * tx + vy * ty, vx * ox + vy * oy);
  };
  return [...doors].sort((a, b) => angleOf(a) - angleOf(b) || a.key.localeCompare(b.key));
}

function pointToPolygonDistance(point: Point2, polygon: readonly Point2[]): number {
  let best = Number.POSITIVE_INFINITY;
  const n = polygon.length;
  for (let i = 0; i < n; i += 1) {
    const a = polygon[i];
    const b = polygon[(i + 1) % n];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = clamp(((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const d = Math.hypot(point[0] - a[0] - t * dx, point[1] - a[1] - t * dy);
    if (d < best) best = d;
  }
  return best;
}

/**
 * Shortens a fixed CSS-pixel ghost/declared stub arm when its terminal tip would intrude within `clearance`
 * pixels of another piece's projected silhouette, keeping a visible stub of at least `minArm` pixels.
 */
export function clampStubArmLength(
  origin: Point2,
  dir: Point2,
  obstacles: ReadonlyArray<Point2[]>,
  minArm: number,
  maxArm: number,
  clearance: number
): number {
  if (obstacles.length === 0 || maxArm <= minArm) {
    return maxArm;
  }
  for (let arm = maxArm; arm >= minArm; arm -= 1) {
    const tip: Point2 = [origin[0] + dir[0] * arm, origin[1] + dir[1] * arm];
    const blocked = obstacles.some((poly) => poly.length >= 3 && (pointInPolygon(poly, tip) || pointToPolygonDistance(tip, poly) < clearance));
    if (!blocked) {
      return arm;
    }
  }
  return minArm;
}

/**
 * Places every door of a round tank across its single visible front rim (or full circumference when viewed straight
 * down), preserving target order, separating adjacent doors along the rim, and staggering height slightly when a
 * cluster sits near a silhouette tangent so parallel ports do not stack collinearly along an incoming wire.
 */
export function tankRimAnchors(camera: Camera, placed: Placed, targets: readonly Point2[]): Anchor[] {
  const count = targets.length;
  if (count === 0) {
    return [];
  }
  const midZ = placed.z0 + placed.h / 2;
  const seenFromAbove = Math.cos(camera.phi) < 0.08;
  const anchorAt = (cameraAngle: number, z = midZ): Anchor => {
    const a = cameraAngle - camera.theta;
    return { p: [placed.cx + placed.r * Math.cos(a), placed.cy + placed.r * Math.sin(a), z], out: [Math.cos(a), Math.sin(a)] };
  };
  const result = new Array<Anchor>(count);
  if (seenFromAbove) {
    const entries = targets
      .map((toward, index) => {
        const raw = Math.atan2(toward[1] - placed.cy, toward[0] - placed.cx) + camera.theta;
        return { index, angle: Math.atan2(Math.sin(raw), Math.cos(raw)) };
      })
      .sort((a, b) => a.angle - b.angle || a.index - b.index);
    const minGap = Math.min(0.78, (Math.PI * 2) / count);
    const pos = entries.map((entry) => entry.angle);
    for (let i = 1; i < count; i++) {
      pos[i] = Math.max(pos[i], pos[i - 1] + minGap);
    }
    const overflow = pos[count - 1] + minGap - (pos[0] + Math.PI * 2);
    if (overflow > 0) {
      pos[count - 1] = pos[0] + Math.PI * 2 - minGap;
      for (let i = count - 2; i >= 0; i--) {
        pos[i] = Math.min(pos[i], pos[i + 1] - minGap);
      }
    }
    entries.forEach((entry, i) => {
      result[entry.index] = anchorAt(pos[i]);
    });
    return result;
  }
  const frontCenter = Math.PI / 4;
  // Dense tank rims (5+ doors) pull slightly further inward from the cylinder silhouette tangent while keeping sparse rims (e.g. sqlserver) unchanged.
  const margin = count >= 5 ? 0.34 : 0.25;
  const low = -Math.PI / 4 + margin;
  const high = (3 * Math.PI) / 4 - margin;
  const entries = targets
    .map((toward, index) => {
      const raw = Math.atan2(toward[1] - placed.cy, toward[0] - placed.cx) + camera.theta;
      const unwrapped = frontCenter + Math.atan2(Math.sin(raw - frontCenter), Math.cos(raw - frontCenter));
      return { index, unwrapped, clamped: clamp(unwrapped, low, high) };
    })
    .sort((a, b) => a.clamped - b.clamped || a.unwrapped - b.unwrapped || a.index - b.index);
  const pos = entries.map((entry) => entry.clamped);
  const minGap = count > 1 ? Math.min(0.56, (high - low) / (count - 1)) : 0;
  if (count > 1) {
    for (let i = 1; i < count; i++) {
      pos[i] = Math.max(pos[i], pos[i - 1] + minGap);
    }
    if (pos[count - 1] > high) {
      pos[count - 1] = high;
      for (let i = count - 2; i >= 0; i--) {
        pos[i] = Math.min(pos[i], pos[i + 1] - minGap);
      }
    }
    if (pos[0] < low) {
      pos[0] = low;
      for (let i = 1; i < count; i++) {
        pos[i] = Math.max(pos[i], pos[i - 1] + minGap);
      }
    }
  }
  const zs = entries.map(() => midZ);
  if (placed.h >= 32 && count > 1) {
    const maxSpan = Math.min(20, placed.h - 16);
    let start = 0;
    while (start < count) {
      let end = start;
      while (end + 1 < count && pos[end + 1] - pos[end] <= minGap + 0.15) {
        end += 1;
      }
      const len = end - start + 1;
      const nearHigh = high - pos[end] <= 0.35;
      const nearLow = pos[start] - low <= 0.35;
      if (len >= 2 && (nearHigh || nearLow)) {
        const sign = nearHigh && !nearLow ? 1 : -1;
        const step = Math.min(14, maxSpan / (len - 1));
        for (let i = 0; i < len; i += 1) {
          zs[start + i] = midZ + sign * (i - (len - 1) / 2) * step;
        }
      }
      start = end + 1;
    }
  }
  entries.forEach((entry, i) => {
    result[entry.index] = anchorAt(pos[i], zs[i]);
  });
  return result;
}

/** The point on a wall, at a fraction along it, where a door sits; on a drum, a point on the visible half of the rim facing the counterpart. */
export function wallPoint(camera: Camera, placed: Placed, wall: Wall, toward: Point2, t: number): Anchor {
  const z = placed.z0 + placed.h / 2;
  if (placed.form === "tank") {
    const raw = Math.atan2(toward[1] - placed.cy, toward[0] - placed.cx) + camera.theta;
    let cameraAngle = Math.atan2(Math.sin(raw), Math.cos(raw)) + (t - 0.5) * 0.7;
    if (Math.cos(camera.phi) >= 0.08) {
      const frontCenter = Math.PI / 4;
      const low = -Math.PI / 4 + 0.34;
      const high = (3 * Math.PI) / 4 - 0.34;
      const unwrapped = frontCenter + Math.atan2(Math.sin(raw - frontCenter), Math.cos(raw - frontCenter));
      cameraAngle = clamp(clamp(unwrapped, low, high) + (t - 0.5) * 0.7, low, high);
    }
    const a = cameraAngle - camera.theta;
    return { p: [placed.cx + placed.r * Math.cos(a), placed.cy + placed.r * Math.sin(a), z], out: [Math.cos(a), Math.sin(a)] };
  }
  switch (wall) {
    case "E":
      return { p: [placed.x + placed.w, placed.y + placed.d * t, z], out: [1, 0] };
    case "W":
      return { p: [placed.x, placed.y + placed.d * t, z], out: [-1, 0] };
    case "S":
      return { p: [placed.x + placed.w * t, placed.y + placed.d, z], out: [0, 1] };
    case "N":
    default:
      return { p: [placed.x + placed.w * t, placed.y, z], out: [0, -1] };
  }
}

/** A wire between two doors: a cable in the air that hangs a little. */
export function roadCurve(from: Anchor, to: Anchor): [Point3, Point3, Point3, Point3] {
  const distance = Math.hypot(to.p[0] - from.p[0], to.p[1] - from.p[1]);
  const reach = clamp(distance * 0.4, 30, 170);
  const sag = clamp(distance * 0.07, 6, 26);
  return [from.p, [from.p[0] + from.out[0] * reach, from.p[1] + from.out[1] * reach, from.p[2] - sag], [to.p[0] + to.out[0] * reach, to.p[1] + to.out[1] * reach, to.p[2] - sag], to.p];
}

/** Curves stay in board space so the same wire can be drawn, labelled and picked through a camera turn. */
export type RoadCurve = [Point3, Point3, Point3, Point3];

/**
 * Keep a clear ground connection straight. Bend past intervening stations so a direct dependency doesn't look
 * like a chain. A pair that uses each other departs on opposite sides. Give parallel links their own bend. Weight a station by how close it is to
 * the open segment so moving a piece changes the bend continuously. Both controls stay inside the board.
 */
export function groundCurve(from: Point2, to: Point2, bounds: Rect, stations: Iterable<Point2> = [], reciprocal = false, parallel = 0): RoadCurve {
  const [x, y] = from;
  const dx = to[0] - x;
  const dy = to[1] - y;
  const length = Math.hypot(dx, dy) || 1;
  const nx = dy / length;
  const ny = -dx / length;
  let bend = UNIT * 0.7 * (Number(reciprocal) + parallel);
  for (const [px, py] of stations) {
    const along = (py - y) * nx - (px - x) * ny;
    const across = Math.abs((px - x) * nx + (py - y) * ny);
    bend += clamp(Math.min(along, length - along, UNIT - across), 0, UNIT);
  }
  // A cubic's midpoint receives three quarters of the controls' perpendicular offset.
  const offset = Math.min(length / 2, bend * 4 / 3);
  const control = (t: number): Point3 => [
    clamp(x + dx * t + nx * offset, bounds.x, bounds.x + bounds.w),
    clamp(y + dy * t + ny * offset, bounds.y, bounds.y + bounds.d),
    0
  ];
  return [[x, y, 0], control(1 / 3), control(2 / 3), [to[0], to[1], 0]];
}

/** Among overlapping SVG hit areas, pick the nearest stroke. Prefer the subject's wires in a near tie. */
export function nearestRoads(point: Point2, hits: { id: string; curve: RoadCurve; dim: boolean }[], camera: Camera, pivot: Pivot, zoom: number): string[] {
  if (hits.length < 2) return hits.map((hit) => hit.id);
  const distance = (curve: RoadCurve): number => {
    let [x, y] = project(camera, pivot, ...curve[0]);
    let best = Infinity;
    // Work in the picture plane. Subdivide more finely at high zoom, where the pointer can distinguish nearby bends.
    const steps = Math.ceil(24 * Math.sqrt(zoom));
    for (let i = 1; i <= steps; i++) {
      const [u, v] = project(camera, pivot, ...bezierAt(curve, i / steps));
      const dx = u - x;
      const dy = v - y;
      const t = clamp(((point[0] - x) * dx + (point[1] - y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      best = Math.min(best, Math.hypot(point[0] - x - t * dx, point[1] - y - t * dy));
      x = u;
      y = v;
    }
    return best * zoom;
  };
  // A faded stroke cannot steal a near tie, but it remains possible to aim at that stroke itself.
  const tie = 3;
  const ranked = hits.map(({ id, curve, dim }) => ({ id, d: distance(curve), dim }))
    .sort((a, b) => a.d - b.d);
  const close = ranked.filter((hit) => hit.d <= ranked[0].d + tie);
  return close.sort((a, b) => Number(a.dim) - Number(b.dim)).map((hit) => hit.id);
}

/**
 * Pushes each seed away from every obstacle and from the seeds placed before
 * it, within bounds, so that tokens on the board sit clear of the pieces and
 * of each other.
 */
export function spreadTokens(seeds: Point2[], obstacles: Point2[], clearSeed: number, clearObstacle: number, bounds: Rect): Point2[] {
  const placed: Point2[] = [];
  for (const seed of seeds) {
    let [cx, cy] = seed;
    for (let round = 0; round < 40; round += 1) {
      let moved = false;
      for (const [x, y] of placed) {
        const distance = Math.hypot(x - cx, y - cy);
        if (distance < clearSeed) {
          const angle = distance < 1 ? Math.PI / 2 : Math.atan2(cy - y, cx - x);
          cx += Math.cos(angle) * (clearSeed - distance + 4);
          cy += Math.sin(angle) * (clearSeed - distance + 4);
          moved = true;
        }
      }
      for (const [x, y] of obstacles) {
        const distance = Math.hypot(x - cx, y - cy);
        if (distance < clearObstacle) {
          const angle = distance < 1 ? Math.PI / 2 : Math.atan2(cy - y, cx - x);
          cx += Math.cos(angle) * (clearObstacle - distance + 4);
          cy += Math.sin(angle) * (clearObstacle - distance + 4);
          moved = true;
        }
      }
      cx = clamp(cx, bounds.x + 60, bounds.x + bounds.w - 60);
      cy = clamp(cy, bounds.y + 60, bounds.y + bounds.d - 60);
      if (!moved) {
        break;
      }
    }
    placed.push([cx, cy]);
  }
  return placed;
}

/** The order to draw pieces in: far ones first. */
export function drawOrder(camera: Camera, pivot: Pivot, pieces: Placed[]): Placed[] {
  return [...pieces].sort((a, b) => depthOf(camera, pivot, a.cx, a.cy) - depthOf(camera, pivot, b.cx, b.cy));
}

/**
 * A piece's outline on the picture plane: the convex hull of its corners, or of
 * a drum's two rims as they are drawn. Everything the piece's faces paint lies
 * inside it, so a label kept off it is kept off the piece.
 */
export function silhouette(camera: Camera, pivot: Pivot, placed: Placed, count = 40): Point2[] {
  const points: Point2[] = [];
  for (const z of [placed.z0, placed.z0 + placed.h]) {
    if (placed.form === "tank") {
      for (const p of ring(placed.cx, placed.cy, placed.r, z, count)) {
        points.push(project(camera, pivot, p[0], p[1], p[2]));
      }
    } else {
      for (const [x, y] of corners({ x: placed.x, y: placed.y, w: placed.w, d: placed.d })) {
        points.push(project(camera, pivot, x, y, z));
      }
    }
  }
  return convexHull(points);
}

/**
 * A piece's interactive hit silhouette on the picture plane: the convex hull of its floating solid together with its
 * ground footprint and shadow on the board plane (`z = 0`), so clicking the lower footprint, strands gap, or shadow of
 * a piece selects that piece rather than falling through to an enclosing region.
 */
export function pieceFootprintSilhouette(camera: Camera, pivot: Pivot, placed: Placed, count = 24): Point2[] {
  const points: Point2[] = [];
  const pushFootprint = (dx: number, dy: number, z: number): void => {
    if (placed.form === "tank") {
      for (const p of ring(placed.cx + dx, placed.cy + dy, placed.r, z, count)) {
        points.push(project(camera, pivot, p[0], p[1], p[2]));
      }
    } else {
      for (const [x, y] of corners({ x: placed.x + dx, y: placed.y + dy, w: placed.w, d: placed.d })) {
        points.push(project(camera, pivot, x, y, z));
      }
    }
  };
  pushFootprint(0, 0, 0);
  pushFootprint(6, 6, 0);
  pushFootprint(0, 0, placed.z0);
  pushFootprint(0, 0, placed.z0 + placed.h);
  return convexHull(points);
}

/**
 * The nearest piece whose projected solid-and-footprint silhouette contains `point` (in picture-plane coordinates), or
 * `null` when no piece occupies it. Checks pieces nearest-first so foreground pieces win over background ones.
 */
export function hitPieceFootprint(camera: Camera, pivot: Pivot, pieces: readonly Placed[], point: Point2): string | null {
  const nearestFirst = drawOrder(camera, pivot, [...pieces]).reverse();
  for (const placed of nearestFirst) {
    if (pointInPolygon(pieceFootprintSilhouette(camera, pivot, placed), point)) {
      return placed.name;
    }
  }
  return null;
}

/**
 * Where a piece's label stands, on the picture plane: over the piece's middle,
 * at the top of its outline. The label is drawn above this point, so however
 * wide its words are and however the camera turns, it never crosses its own
 * piece. Before 2026-11-12 labels stood on the middle of the lid, and a piece's
 * own edges struck through its words.
 */
export function labelAnchor(camera: Camera, pivot: Pivot, placed: Placed): Point2 {
  const top = Math.min(...silhouette(camera, pivot, placed).map((p) => p[1]));
  return [project(camera, pivot, placed.cx, placed.cy, 0)[0], top];
}

/**
 * A move a label may make from where it rests: pixels up or down, a fraction of its own width sideways, and whether it
 * stands below its piece instead of above it.
 */
export interface LabelMove {
  rise: number;
  shift: number;
  below?: boolean;
}

/**
 * The moves a label may make, every rise with every shift, fewest steps first, where a line of text up or down and a
 * quarter of the label's width aside each count as one step; moves as far as each other keep the order they were given.
 */
export function labelMoves(rises: number[], shifts: number[], line = 14): LabelMove[] {
  const steps = (move: LabelMove): number => (move.rise / line) ** 2 + (move.shift / 0.25) ** 2;
  return rises.flatMap((rise) => shifts.map((shift) => ({ rise, shift }))).sort((a, b) => steps(a) - steps(b));
}

/** A box on the screen, in pixels. */
export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * The built-on label rests under its station. Try the usual rows on either side, then the actual gaps
 * between settled names. A long package can span several pieces, with the last clear spot just above a
 * crossing tag. Bound the extra travel to two more lines and keep the label on the board.
 */
export function* tokenLabelSteps(rest: ScreenBox, placed: readonly ScreenBox[], top: number, bottom: number): Iterable<number> {
  // Keep the fixed rows stable while turning the board. Only look up extra slots if all of these fail.
  const rows = [0, -52, 18, -70, 36, -88, 54, -106, 72];
  const inside = (step: number): boolean => rest.top + step >= top && rest.bottom + step <= bottom;
  for (const step of rows) if (inside(step)) yield step;
  const line = rest.bottom - rest.top + 4;
  const reach = (rest.right - rest.left) / 2;
  const gaps = new Set<number>();
  for (const other of placed) {
    if (other.right < rest.left - reach || other.left > rest.right + reach) continue;
    for (const step of [other.top - 4 - rest.bottom, other.bottom + 4 - rest.top]) {
      if (!inside(step) || rows.includes(step)) continue;
      if ((step >= 0 && step <= 72 + 2 * line) || (step <= -52 && step >= -106 - 2 * line)) gaps.add(step);
    }
  }
  yield* [...gaps].sort((a, b) => Math.abs(a) - Math.abs(b));
}

/** A door and its owner, projected into the same screen coordinates as the text. */
interface Port {
  x: number;
  y: number;
  piece: string;
}

/** Require one line of separation from a different system's doors. A label near the wrong end reverses the roles. */
export function doorLabelGap(box: ScreenBox, door: Port, ports: Port[]): number {
  const distance = (p: Port): number => Math.hypot(
    Math.max(box.left - p.x, 0, p.x - box.right),
    Math.max(box.top - p.y, 0, p.y - box.bottom)
  );
  const gap = distance(door);
  const line = box.bottom - box.top;
  return ports.some(p => p.piece !== door.piece && distance(p) < gap + line) ? Infinity : gap;
}

/**
 * The pinned inspector stays in the lower left. If it covers something in the selected connection, find the
 * shortest pan up or right that uncovers it without losing another end beyond the view. If that is impossible
 * at this zoom, leave the camera alone. Moving the dock or changing scale would also move unrelated targets.
 */
export function clearDock(subjects: ScreenBox[], dock: ScreenBox, room: ScreenBox): Point2 {
  const covered = subjects.filter((box) => overlap(box, dock) > 0);
  if (!covered.length) return [0, 0];
  const maxRight = Math.max(0, Math.min(...subjects.map((box) => room.right - box.right)));
  const maxUp = Math.max(0, Math.min(...subjects.map((box) => box.top - room.top)));
  let best: Point2 = [0, 0];
  let distance = Infinity;
  // For each possible top clearance, only move right far enough to clear the remaining obstacles.
  for (const up of [0, ...covered.map((box) => box.bottom - dock.top)]) {
    if (up > maxUp) continue;
    const right = Math.max(0, ...covered.map((box) => box.bottom - dock.top > up ? dock.right - box.left : 0));
    const length = Math.hypot(right, up);
    if (right <= maxRight && length < distance) {
      best = [right, -up];
      distance = length;
    }
  }
  return best;
}

/** Keep a previously complete board in view if the pan would clip its far side. Anchor the scale change at the dock. */
export function dockScale(pieces: ScreenBox[], dock: ScreenBox, room: ScreenBox, [dx, dy]: Point2): number {
  if (pieces.some((p) => p.left < room.left || p.right > room.right || p.top < room.top || p.bottom > room.bottom)) return 1;
  const right = Math.max(...pieces.map((p) => p.right)) + dx;
  const top = Math.min(...pieces.map((p) => p.top)) + dy;
  return Math.min(
    right > room.right && room.right > dock.right ? (room.right - dock.right) / (right - dock.right) : 1,
    top < room.top && room.top < dock.top ? (dock.top - room.top) / (dock.top - top) : 1
  );
}

/** Bounds and padding options for {@link framePinSubjects}. */
export interface FramePinOptions {
  /** Minimum relative zoom-out factor allowed when framing 1-hop neighbours (`0.45` on desktop, `0.80` on phones). */
  minScale?: number;
  /** Maximum relative zoom-in factor allowed when enlarging a small pinned neighbourhood (`1` disables enlargement). */
  maxScale?: number;
  /** Minimum enlargement ratio required before zooming in on an already-visible neighbourhood (avoids hop jitter). */
  enlargeDeadzone?: number;
  /** Inset padding in pixels inside `room` / around `dock` when reframing neighbours. */
  pad?: number;
}

/** Pure screen-space pan/zoom adjustment bringing a pinned subject and its 1-hop neighbours into clear view. */
export interface PinFrameAdjustment {
  scale: number;
  dx: number;
  dy: number;
  anchor: Point2;
}

/**
 * True when clicking a piece directly on the World Map canvas while already zoomed in close enough that
 * auto-framing 1-hop neighbours would jar the reader by shrinking their building back out. Panel-pill
 * and overview clicks keep full 1-hop framing.
 */
export function shouldPanOnlyOnCanvasPin(
  currentK: number,
  fitK: number,
  lodBand: WorldZoomLodBand,
  subjectBox: ScreenBox,
  room: ScreenBox
): boolean {
  const zoomedIn = (Number.isFinite(fitK) && fitK > 0 && currentK > fitK * 1.6) || lodBand === "L3";
  if (!zoomedIn) return false;
  if (lodBand === "L3") return true;
  const roomW = Math.max(1, room.right - room.left);
  const roomH = Math.max(1, room.bottom - room.top);
  const subW = Math.max(0, subjectBox.right - subjectBox.left);
  const subH = Math.max(0, subjectBox.bottom - subjectBox.top);
  return subW >= roomW * 0.18 || subH >= roomH * 0.18;
}

/**
 * Frames a pinned World Map subject and its 1-hop neighbours (plus touching roads) at the current bearing without
 * covering them with the lower-left pinned inspector dock:
 * - Already inside `room`, clear of `dock`, and close to target fill (or `maxScale <= 1`): no camera move (`null`).
 * - Inside `room` and overlapped by `dock` without needing enlargement: prefers minimal {@link clearDock} + {@link dockScale}.
 * - Otherwise smoothly pans and zooms (within `[minScale, maxScale]`) so the union of 1-hop subjects fits cleanly in
 *   the largest dock-free region of `room`, centering when enlarging a small neighbourhood.
 */
export function framePinSubjects(
  subjects: ScreenBox[],
  allPieces: ScreenBox[],
  dock: ScreenBox,
  room: ScreenBox,
  options: FramePinOptions = {}
): PinFrameAdjustment | null {
  if (!subjects.length) return null;
  const minScale = clamp(options.minScale ?? 0.45, 0.25, 1);
  const maxScale = Math.max(1, options.maxScale ?? 1);
  const deadzone = Math.max(1, options.enlargeDeadzone ?? 1.15);
  const pad = Math.max(0, options.pad ?? 20);
  const insideRoom = (box: ScreenBox): boolean =>
    box.left >= room.left && box.right <= room.right && box.top >= room.top && box.bottom <= room.bottom;
  const allInsideRoom = subjects.every(insideRoom);
  const anyCoveredByDock = subjects.some((box) => overlap(box, dock) > 0);

  const union: ScreenBox = {
    left: Math.min(...subjects.map((box) => box.left)),
    top: Math.min(...subjects.map((box) => box.top)),
    right: Math.max(...subjects.map((box) => box.right)),
    bottom: Math.max(...subjects.map((box) => box.bottom))
  };
  const uw = Math.max(1, union.right - union.left);
  const uh = Math.max(1, union.bottom - union.top);
  const anchor: Point2 = [(union.left + union.right) / 2, (union.top + union.bottom) / 2];

  const candidates: ScreenBox[] = [
    { left: Math.max(room.left + pad, dock.right + pad), top: room.top + pad, right: room.right - pad, bottom: room.bottom - pad },
    { left: room.left + pad, top: room.top + pad, right: room.right - pad, bottom: Math.min(room.bottom - pad, dock.top - pad) }
  ].filter((rect) => rect.right - rect.left >= 120 && rect.bottom - rect.top >= 120);

  const fallback: ScreenBox = {
    left: room.left + pad,
    top: room.top + pad,
    right: room.right - pad,
    bottom: room.bottom - pad
  };
  const pool = candidates.length ? candidates : [fallback];

  let chosen = pool[0];
  let bestRawScale = -1;
  for (const target of pool) {
    const tw = Math.max(1, target.right - target.left);
    const th = Math.max(1, target.bottom - target.top);
    const rawScale = Math.min(maxScale, tw / uw, th / uh);
    if (rawScale > bestRawScale + 1e-4) {
      bestRawScale = rawScale;
      chosen = target;
    }
  }

  const wantsEnlarge = maxScale > 1 && bestRawScale > deadzone;
  if (allInsideRoom && !anyCoveredByDock && !wantsEnlarge) {
    return null;
  }

  // When every 1-hop subject already fits comfortably and only needs to clear the bottom-left dock, keep the minimal pan.
  if (allInsideRoom && anyCoveredByDock && !wantsEnlarge) {
    const [cdx, cdy] = clearDock(subjects, dock, room);
    if (cdx !== 0 || cdy !== 0) {
      const scale = clamp(dockScale(allPieces, dock, room, [cdx, cdy]), minScale, 1);
      return { scale, dx: cdx * scale, dy: cdy * scale, anchor: [dock.right, dock.top] };
    }
  }

  const scale = clamp(bestRawScale, minScale, maxScale);
  const hw = (uw * scale) / 2;
  const hh = (uh * scale) / 2;
  const tw = chosen.right - chosen.left;
  const th = chosen.bottom - chosen.top;
  const centreInChosen = scale > 1.05;
  const targetCx = !centreInChosen && 2 * hw <= tw
    ? clamp(anchor[0], chosen.left + hw, chosen.right - hw)
    : (chosen.left + chosen.right) / 2;
  const targetCy = !centreInChosen && 2 * hh <= th
    ? clamp(anchor[1], chosen.top + hh, chosen.bottom - hh)
    : (chosen.top + chosen.bottom) / 2;
  const dx = targetCx - anchor[0];
  const dy = targetCy - anchor[1];
  if (Math.abs(scale - 1) < 1e-4 && Math.hypot(dx, dy) < 1) {
    return null;
  }
  return { scale, dx, dy, anchor };
}

/** The part of a convex polygon inside a box (Sutherland and Hodgman's clipping), empty when they do not meet. */
export function clipToBox(polygon: Point2[], box: ScreenBox): Point2[] {
  const sides: Array<[(p: Point2) => boolean, (a: Point2, b: Point2) => Point2]> = [
    [(p) => p[0] >= box.left, (a, b) => along(a, b, (box.left - a[0]) / (b[0] - a[0]))],
    [(p) => p[0] <= box.right, (a, b) => along(a, b, (box.right - a[0]) / (b[0] - a[0]))],
    [(p) => p[1] >= box.top, (a, b) => along(a, b, (box.top - a[1]) / (b[1] - a[1]))],
    [(p) => p[1] <= box.bottom, (a, b) => along(a, b, (box.bottom - a[1]) / (b[1] - a[1]))]
  ];
  let clipped = polygon;
  for (const [inside, cut] of sides) {
    const next: Point2[] = [];
    clipped.forEach((p, i) => {
      const q = clipped[(i + 1) % clipped.length];
      if (inside(p)) {
        next.push(p);
        if (!inside(q)) {
          next.push(cut(p, q));
        }
      } else if (inside(q)) {
        next.push(cut(p, q));
      }
    });
    clipped = next;
    if (clipped.length < 3) {
      return [];
    }
  }
  return clipped;
}

/** How much of a box a convex polygon covers, in square pixels. */
export function coveredArea(box: ScreenBox, polygon: Point2[]): number {
  if (box.right <= box.left || box.bottom <= box.top || polygon.length < 3) {
    return 0;
  }
  const clipped = clipToBox(polygon, box);
  return Math.abs(clipped.reduce((sum, p, i) => {
    const q = clipped[(i + 1) % clipped.length];
    return sum + p[0] * q[1] - q[0] * p[1];
  }, 0)) / 2;
}

/**
 * How far a convex polygon reaches left and right within a band of the screen, or nothing when it does not reach the
 * band: where a label beside it must start to stand clear of it.
 */
export function spanWithin(polygon: Point2[], top: number, bottom: number): [number, number] | undefined {
  const clipped = clipToBox(polygon, { left: Number.NEGATIVE_INFINITY, right: Number.POSITIVE_INFINITY, top, bottom });
  return clipped.length ? [Math.min(...clipped.map((p) => p[0])), Math.max(...clipped.map((p) => p[0]))] : undefined;
}

/** Something a panel had better not cover, and what covering it costs. */
export interface Avoid {
  box: ScreenBox;
  weight: number;
  /** Keep this clear after the subject but before comparing the area covered elsewhere. */
  priority?: boolean;
}

/**
 * Where a panel about something stands, on the screen: beside it rather than on
 * it. It tries the right of the subject, then the left, below and above, level
 * with the subject's top or left edge, then the same four sides level with its
 * bottom or right edge, each held inside the room it has, and takes the first
 * that covers the subject least, then priority areas, then other obstacles. Before
 * 2026-11-12 the pinned panel stood at the pointer, on the piece it explained.
 */
export function panelBeside(subject: ScreenBox, size: { width: number; height: number }, room: ScreenBox, avoid: Avoid[] = [], gap = 14): { left: number; top: number } {
  const hold = (left: number, top: number): { left: number; top: number } => ({
    left: Math.max(room.left, Math.min(room.right - size.width, left)),
    top: Math.max(room.top, Math.min(room.bottom - size.height, top))
  });
  const candidates = [
    hold(subject.right + gap, subject.top),
    hold(subject.left - gap - size.width, subject.top),
    hold(subject.left, subject.bottom + gap),
    hold(subject.left, subject.top - gap - size.height),
    hold(subject.right + gap, subject.bottom - size.height),
    hold(subject.left - gap - size.width, subject.bottom - size.height),
    hold(subject.right - size.width, subject.bottom + gap),
    hold(subject.right - size.width, subject.top - gap - size.height),
    // Diagonal and room-edge fallbacks tried only when every tight edge-aligned spot covers an obstacle (2026-11-24).
    hold(subject.left - gap - size.width, subject.bottom + gap),
    hold(subject.right + gap, subject.bottom + gap),
    hold(subject.left - gap - size.width, subject.top - gap - size.height),
    hold(subject.right + gap, subject.top - gap - size.height),
    hold(room.left, subject.bottom + gap),
    hold(room.right - size.width, subject.bottom + gap),
    hold(room.left, subject.top - gap - size.height),
    hold(room.right - size.width, subject.top - gap - size.height),
    hold(room.left, room.bottom - size.height),
    hold(room.right - size.width, room.bottom - size.height),
    hold(room.left, room.top),
    hold(room.right - size.width, room.top)
  ];
  let best = { at: candidates[0], own: Infinity, priority: Infinity, others: Infinity };
  for (const at of candidates) {
    const box = { left: at.left, top: at.top, right: at.left + size.width, bottom: at.top + size.height };
    const own = overlap(box, subject);
    let priority = 0, others = 0;
    for (const item of avoid) {
      const cost = item.weight * overlap(box, item.box);
      if (item.priority) priority += cost;
      else others += cost;
    }
    const difference = own - best.own || priority - best.priority || others - best.others;
    if (difference < 0) {
      best = { at, own, priority, others };
    }
  }
  return best.at;
}

/**
 * Quiet corner-first placement for hover peek panels (2026-12-01): prefers the
 * bottom-left corner of `room` when it clears both `subject` and every box in
 * `avoid` (wired neighbours, pieces, and visible labels), so hovering a piece
 * or wire never drops a card onto the graph beneath the pointer and stays
 * spatially consistent with the bottom-left pinned inspector. Falls back to
 * other clear corners and then `panelBeside` when the graph occupies the dock.
 */
export function panelDocked(subject: ScreenBox, size: { width: number; height: number }, room: ScreenBox, avoid: Avoid[] = [], gap = 14): { left: number; top: number } {
  const hold = (left: number, top: number): { left: number; top: number } => ({
    left: Math.max(room.left, Math.min(room.right - size.width, left)),
    top: Math.max(room.top, Math.min(room.bottom - size.height, top))
  });
  const candidates = [
    hold(room.left, room.bottom - size.height),
    hold(room.left, room.top),
    hold(room.right - size.width, room.top),
    hold(room.right - size.width, room.bottom - size.height)
  ];
  for (const at of candidates) {
    const box: ScreenBox = { left: at.left, top: at.top, right: at.left + size.width, bottom: at.top + size.height };
    if (overlap(box, subject) === 0 && avoid.every((item) => overlap(box, item.box) === 0)) {
      return at;
    }
  }
  return panelBeside(subject, size, room, avoid, gap);
}

/** The area two boxes share (0 when disjoint or touching). */
export function boxOverlapArea(a: ScreenBox, b: ScreenBox): number {
  if (a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom) {
    return 0;
  }
  return (Math.min(a.right, b.right) - Math.max(a.left, b.left)) * (Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
}

function overlap(a: ScreenBox, b: ScreenBox): number {
  return boxOverlapArea(a, b);
}

/** Axis-aligned bounding box of a 2D polygon (inverted bounds when empty). */
export function polygonBounds(polygon: readonly Point2[]): ScreenBox {
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;
  for (const [x, y] of polygon) {
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  return { left, top, right, bottom };
}

/** A 2D point stored in a {@link SpatialPointGrid}, optionally tagged with a key to exclude on lookup. */
export interface IndexedPoint {
  x: number;
  y: number;
  key: string;
}

/** Uniform 2D spatial-hash grid for counting tagged points inside axis-aligned screen boxes. */
export interface SpatialPointGrid {
  readonly cellSize: number;
  readonly cells: Map<number, IndexedPoint[]>;
}

/** Uniform 2D spatial-hash grid storing items with axis-aligned boxes for deduplicated overlap queries. */
export interface SpatialBoxGrid<T extends { box: ScreenBox; stamp: number }> {
  readonly cellSize: number;
  readonly cells: Map<number, T[]>;
}

const SPATIAL_KEY_LIMIT = 500_000;
const SPATIAL_KEY_BIAS = 524_288;
const SPATIAL_KEY_STRIDE = 1_048_576;

function spatialCellIndex(coord: number, cellSize: number): number {
  return clamp(Math.floor(coord / cellSize), -SPATIAL_KEY_LIMIT, SPATIAL_KEY_LIMIT);
}

function spatialCellKey(cx: number, cy: number): number {
  return (cx + SPATIAL_KEY_BIAS) * SPATIAL_KEY_STRIDE + (cy + SPATIAL_KEY_BIAS);
}

/** Indexes 2D points into uniform `cellSize × cellSize` buckets without string allocations. */
export function createSpatialPointGrid(points: readonly IndexedPoint[], cellSize = 64): SpatialPointGrid {
  const cells = new Map<number, IndexedPoint[]>();
  for (const point of points) {
    const key = spatialCellKey(spatialCellIndex(point.x, cellSize), spatialCellIndex(point.y, cellSize));
    let bucket = cells.get(key);
    if (!bucket) {
      bucket = [];
      cells.set(key, bucket);
    }
    bucket.push(point);
  }
  return { cellSize, cells };
}

/** Counts indexed points inside `box` (inclusive), optionally skipping entries whose `key` equals `ignoreKey`. */
export function countPointsInBox(grid: SpatialPointGrid, box: ScreenBox, ignoreKey?: string): number {
  if (grid.cells.size === 0 || box.right < box.left || box.bottom < box.top) {
    return 0;
  }
  const minCx = spatialCellIndex(box.left, grid.cellSize);
  const maxCx = spatialCellIndex(box.right, grid.cellSize);
  const minCy = spatialCellIndex(box.top, grid.cellSize);
  const maxCy = spatialCellIndex(box.bottom, grid.cellSize);
  let hits = 0;
  for (let cx = minCx; cx <= maxCx; cx += 1) {
    for (let cy = minCy; cy <= maxCy; cy += 1) {
      const bucket = grid.cells.get(spatialCellKey(cx, cy));
      if (!bucket) {
        continue;
      }
      for (const point of bucket) {
        if (ignoreKey && point.key === ignoreKey) {
          continue;
        }
        if (point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom) {
          hits += 1;
        }
      }
    }
  }
  return hits;
}

/** Creates an empty uniform 2D spatial-hash grid for axis-aligned boxes. */
export function createSpatialBoxGrid<T extends { box: ScreenBox; stamp: number }>(cellSize = 128): SpatialBoxGrid<T> {
  return { cellSize, cells: new Map() };
}

/** Inserts an item into every grid cell overlapped by its `box`. */
export function insertSpatialBox<T extends { box: ScreenBox; stamp: number }>(grid: SpatialBoxGrid<T>, item: T): void {
  if (item.box.right < item.box.left || item.box.bottom < item.box.top) {
    return;
  }
  const minCx = spatialCellIndex(item.box.left, grid.cellSize);
  const maxCx = spatialCellIndex(item.box.right, grid.cellSize);
  const minCy = spatialCellIndex(item.box.top, grid.cellSize);
  const maxCy = spatialCellIndex(item.box.bottom, grid.cellSize);
  for (let cx = minCx; cx <= maxCx; cx += 1) {
    for (let cy = minCy; cy <= maxCy; cy += 1) {
      const key = spatialCellKey(cx, cy);
      let bucket = grid.cells.get(key);
      if (!bucket) {
        bucket = [];
        grid.cells.set(key, bucket);
      }
      bucket.push(item);
    }
  }
}

/**
 * Visits each indexed item whose `box` strictly overlaps `query` once, using a caller-incremented `stamp`
 * for deduplication without allocating a per-query `Set`.
 */
export function forEachSpatialBox<T extends { box: ScreenBox; stamp: number }>(
  grid: SpatialBoxGrid<T>,
  query: ScreenBox,
  stamp: number,
  visit: (item: T) => void
): void {
  if (grid.cells.size === 0 || query.right <= query.left || query.bottom <= query.top) {
    return;
  }
  const minCx = spatialCellIndex(query.left, grid.cellSize);
  const maxCx = spatialCellIndex(query.right, grid.cellSize);
  const minCy = spatialCellIndex(query.top, grid.cellSize);
  const maxCy = spatialCellIndex(query.bottom, grid.cellSize);
  for (let cx = minCx; cx <= maxCx; cx += 1) {
    for (let cy = minCy; cy <= maxCy; cy += 1) {
      const bucket = grid.cells.get(spatialCellKey(cx, cy));
      if (!bucket) {
        continue;
      }
      for (const item of bucket) {
        if (item.stamp === stamp) {
          continue;
        }
        item.stamp = stamp;
        if (query.right > item.box.left && query.left < item.box.right && query.bottom > item.box.top && query.top < item.box.bottom) {
          visit(item);
        }
      }
    }
  }
}

/** The point a fraction of the way from one point to another. */
function along(a: Point2, b: Point2, t: number): Point2 {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** The convex hull of some points (Andrew's monotone chain). */
function convexHull(points: Point2[]): Point2[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) {
    return sorted;
  }
  const cross = (o: Point2, a: Point2, b: Point2): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: Point2[]): Point2[] => {
    const chain: Point2[] = [];
    for (const p of list) {
      while (chain.length >= 2 && cross(chain[chain.length - 2], chain[chain.length - 1], p) <= 0) {
        chain.pop();
      }
      chain.push(p);
    }
    chain.pop();
    return chain;
  };
  return [...half(sorted), ...half([...sorted].reverse())];
}

/** The value held within the bounds. */
export function clamp(value: number, low: number, high: number): number {
  return Math.max(low, Math.min(high, value));
}

/**
 * Whether cached piece-label slots should be cleared before re-settling.
 * Constant-scale orbiting preserves prior slots to prevent jitter, while switching LOD band or changing
 * zoom scale by more than 8% from the cached baseline invalidates stale screen-pixel offsets so labels
 * always return cleanly to their pieces on zoom-out.
 */
export function shouldResetLabelSlots(
  prevK: number,
  nextK: number,
  prevLod: string,
  nextLod: string
): boolean {
  if (prevLod !== nextLod) return true;
  if (!Number.isFinite(prevK) || prevK <= 0 || !Number.isFinite(nextK) || nextK <= 0) return true;
  return Math.abs(nextK - prevK) / prevK > 0.08;
}

/**
 * Whether a settled label move is safe to cache across frames.
 * Nearby resting slots and moderate beside-piece moves stay cached for calm orbiting; extreme zoomed or
 * off-screen side shifts are never cached so they cannot strand a label away from its piece later.
 */
export function isCacheableLabelMove(move: LabelMove): boolean {
  return Math.abs(move.shift) <= 2.5 && Math.abs(move.rise) <= 120;
}

/**
 * Adjusts a fitted screen transform when any visible piece's fixed-size label above its 3D silhouette would
 * clip above `minTopPx` (for example on a small 2-piece slice). Shifts downward cleanly when room exists below
 * `maxBottomPx`, or scales down around the horizontal center so both top label headroom and bottom clearance hold.
 */
export function ensureTopLabelClearance(
  camera: Camera,
  pivot: Pivot,
  screen: Screen,
  pieces: readonly Placed[],
  minTopPx: number,
  maxBottomPx: number,
  viewportWidth: number,
  labelHeadroomPx = 44,
  bottomPadPx = 12
): Screen {
  if (pieces.length === 0) {
    return screen;
  }
  let minPy = Number.POSITIVE_INFINITY;
  let maxPy = Number.NEGATIVE_INFINITY;
  for (const placed of pieces) {
    const sil = silhouette(camera, pivot, placed);
    for (const point of sil) {
      if (point[1] < minPy) minPy = point[1];
      if (point[1] > maxPy) maxPy = point[1];
    }
  }
  const topLabelY = minPy * screen.k + screen.y - labelHeadroomPx;
  if (topLabelY >= minTopPx) {
    return screen;
  }
  const deficit = minTopPx - topLabelY;
  const bottomY = maxPy * screen.k + screen.y + bottomPadPx;
  if (bottomY + deficit <= maxBottomPx) {
    return { ...screen, y: screen.y + deficit };
  }
  const safeTop = minTopPx + labelHeadroomPx;
  const safeBottom = maxBottomPx - bottomPadPx;
  const availSpan = Math.max(40, safeBottom - safeTop);
  const boardSpan = Math.max(1, maxPy - minPy);
  const nextK = Math.min(screen.k, availSpan / boardSpan);
  const ratio = nextK / Math.max(1e-6, screen.k);
  const nextX = viewportWidth / 2 - (viewportWidth / 2 - screen.x) * ratio;
  const centeredY = (safeTop + safeBottom) / 2 - nextK * (minPy + maxPy) / 2;
  const nextY = Math.max(centeredY, safeTop - minPy * nextK);
  return { k: nextK, x: nextX, y: nextY };
}

/** Clamps an unprojected orbit anchor onto the board's padded bounds so sky drags never orbit around infinity. */
export function clampOrbitGroundPoint(point: Point2, bench: Rect, pad = 120): Point2 {
  return [
    clamp(point[0], bench.x - pad, bench.x + bench.w + pad),
    clamp(point[1], bench.y - pad, bench.y + bench.d + pad)
  ];
}

/**
 * Intersects a picture-plane pointer position `(px, py)` against the nearest visible 3D roof or wall surface
 * of `pieces`, returning the exact 3D board point `[x, y, z]` and owning piece name (or `null` when over empty ground).
 */
export function hitPieceSurface3D(
  camera: Camera,
  pivot: Pivot,
  pieces: readonly Placed[],
  px: number,
  py: number
): { piece: string; point: Point3 } | null {
  const nearestFirst = drawOrder(camera, pivot, [...pieces]).reverse();
  const c = Math.cos(camera.theta);
  const s = Math.sin(camera.theta);
  const cosPhi = Math.cos(camera.phi);
  const k = Math.SQRT1_2;

  for (const placed of nearestFirst) {
    if (placed.form === "tank") {
      const topZ = placed.z0 + placed.h;
      const topPoly = ring(placed.cx, placed.cy, placed.r, topZ, 24).map((p) => project(camera, pivot, p[0], p[1], p[2]));
      if (pointInPolygon(topPoly, [px, py])) {
        return { piece: placed.name, point: unprojectAtHeight(camera, pivot, px, py, topZ) };
      }
      if (cosPhi > 1e-4 && pointInPolygon(silhouette(camera, pivot, placed), [px, py])) {
        const [centerPx] = project(camera, pivot, placed.cx, placed.cy, 0);
        const u = clamp(px - centerPx, -placed.r, placed.r);
        const depthOut = Math.sqrt(Math.max(0, placed.r * placed.r - u * u));
        const [cxr, cyr] = rotate(camera, pivot, placed.cx, placed.cy);
        const dRight = u / k;
        const dOut = depthOut / k;
        const [x, y] = unrotate(camera, pivot, cxr + (dRight + dOut) / 2, cyr + (dOut - dRight) / 2);
        const [, py0] = project(camera, pivot, x, y, 0);
        const z = clamp((py0 - py) / cosPhi, placed.z0, topZ);
        return { piece: placed.name, point: [x, y, z] };
      }
      continue;
    }

    const faces = cuboidFaces(camera, pivot, placed).reverse();
    for (const face of faces) {
      const [nx, ny, nz] = face.normal;
      if (nz < 0) continue;
      if (nz === 0 && (cosPhi <= 1e-4 || facing(camera, [nx, ny]) <= 1e-6)) continue;
      const poly = face.points.map((p) => project(camera, pivot, p[0], p[1], p[2]));
      if (!pointInPolygon(poly, [px, py])) continue;
      if (nz > 0) {
        return { piece: placed.name, point: unprojectAtHeight(camera, pivot, px, py, placed.z0 + placed.h) };
      }
      const delta = px / k - (pivot.x - pivot.y);
      if (Math.abs(nx) > 0.5) {
        const xConst = face.points[0][0];
        const dx = xConst - pivot.x;
        const denom = c + s;
        if (Math.abs(denom) <= 1e-6) continue;
        const y = clamp(pivot.y + (dx * (c - s) - delta) / denom, placed.y, placed.y + placed.d);
        const [, py0] = project(camera, pivot, xConst, y, 0);
        const z = clamp((py0 - py) / cosPhi, placed.z0, placed.z0 + placed.h);
        return { piece: placed.name, point: [xConst, y, z] };
      }
      const yConst = face.points[0][1];
      const dy = yConst - pivot.y;
      const denom = c - s;
      if (Math.abs(denom) <= 1e-6) continue;
      const x = clamp(pivot.x + (delta + dy * (c + s)) / denom, placed.x, placed.x + placed.w);
      const [, py0] = project(camera, pivot, x, yConst, 0);
      const z = clamp((py0 - py) / cosPhi, placed.z0, placed.z0 + placed.h);
      return { piece: placed.name, point: [x, yConst, z] };
    }
  }
  return null;
}

/** Relationship family preserved separately when aggregating macro inter-zone road bundles. */
export type RoadBundleKind = "call" | "declared" | "stands";

/** Minimum parallel roads between an ordered `(fromZone, toZone, kind)` before replacing them with a macro bundle. */
export const MIN_BUNDLE_ROAD_COUNT = 2;
/** Maximum visible pieces inside the viewport at which a spacious `L1` board expands inter-zone bundles. */
export const BUNDLE_EXPAND_MAX_VISIBLE_PIECES = 24;
/** Minimum effective projected piece span at which a spacious `L1` board may expand inter-zone bundles. */
export const BUNDLE_EXPAND_L1_PIECE_PX = 34;

/** One directed macro bundle of actual inter-zone roads sharing `(fromZone, toZone, kind)`. */
export interface ZoneRoadBundle {
  id: string;
  fromZone: string;
  toZone: string;
  kind: RoadBundleKind;
  roadIds: string[];
  count: number;
  fromPieces: string[];
  toPieces: string[];
}

/** Classifies a road into its macro bundle relationship family without merging observed, declared, or stand edges. */
export function roadBundleKindOf(road: { kind: "call" | "stands"; basis: string }): RoadBundleKind {
  if (road.basis === "declared") {
    return "declared";
  }
  return road.kind;
}

/**
 * Aggregates actual inter-zone roads by ordered `(fromZone, toZone)` pair and relationship family.
 * Opposite directions and incompatible kinds are never merged; counts are never invented; only groups with
 * at least `minCount` (default {@link MIN_BUNDLE_ROAD_COUNT}) roads become bundles (lone edges stay direct).
 */
export function buildZoneRoadBundles(
  roads: ReadonlyArray<{ id: string; from: string; to: string; kind: "call" | "stands"; basis: string }>,
  zoneOfPiece: ReadonlyMap<string, string | undefined>,
  minCount = MIN_BUNDLE_ROAD_COUNT
): ZoneRoadBundle[] {
  const buckets = new Map<string, { fromZone: string; toZone: string; kind: RoadBundleKind; roadIds: string[]; fromSet: Set<string>; toSet: Set<string> }>();
  for (const road of roads) {
    const fromZone = zoneOfPiece.get(road.from);
    const toZone = zoneOfPiece.get(road.to);
    if (!fromZone || !toZone || fromZone === toZone) {
      continue;
    }
    const kind = roadBundleKindOf(road);
    const id = `${fromZone}>${toZone}:${kind}`;
    let bucket = buckets.get(id);
    if (!bucket) {
      bucket = { fromZone, toZone, kind, roadIds: [], fromSet: new Set(), toSet: new Set() };
      buckets.set(id, bucket);
    }
    bucket.roadIds.push(road.id);
    bucket.fromSet.add(road.from);
    bucket.toSet.add(road.to);
  }
  const result: ZoneRoadBundle[] = [];
  for (const [id, bucket] of buckets) {
    if (bucket.roadIds.length < minCount) {
      continue;
    }
    result.push({
      id,
      fromZone: bucket.fromZone,
      toZone: bucket.toZone,
      kind: bucket.kind,
      roadIds: bucket.roadIds,
      count: bucket.roadIds.length,
      fromPieces: [...bucket.fromSet],
      toPieces: [...bucket.toSet]
    });
  }
  return result.sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
}

/** Sublinear stroke width (in CSS pixels) for a macro inter-zone bundle, capped so heavy corridors never blot pieces. */
export function bundleStrokeWidth(count: number): number {
  return Math.min(7.5, 1.8 + 1.15 * Math.log2(Math.max(1, count)));
}

/**
 * Decides whether dense-board (`pieceCount > 20`) inter-zone roads render as macro zone-to-zone bundles.
 * Small boards and `L2`/`L3` always stay expanded; `L0` always bundles; `L1` stays bundled while projected density
 * remains high (`visiblePieces > 24` or `piecePx < 34`) rather than dumping every wire at the `L0 -> L1` boundary.
 */
export function shouldBundleZoneRoads(
  pieceCount: number,
  lodBand: WorldZoomLodBand,
  visiblePieces: number,
  piecePx: number
): boolean {
  if (pieceCount <= 20 || lodBand === "L2" || lodBand === "L3") {
    return false;
  }
  if (lodBand === "L0") {
    return true;
  }
  return visiblePieces > BUNDLE_EXPAND_MAX_VISIBLE_PIECES || piecePx < BUNDLE_EXPAND_L1_PIECE_PX;
}

/** Perimeter-spaced board endpoints (`from`, `to`) for one macro inter-zone bundle. */
export interface ZoneBundleEndpoints {
  from: Point2;
  to: Point2;
}

/**
 * Distributes every bundle's departure and arrival endpoints along the facing perimeter edge of each zone mat
 * (rather than converging on one interior center point), sorted monotonically by slope toward the partner zone
 * with reciprocal-pair and sibling tie-breaks aligned to {@link zoneBundleCurve}'s right-hand bow.
 */
export function zoneBundleEndpoints(
  bundles: readonly ZoneRoadBundle[],
  regionRects: ReadonlyMap<string, Rect>
): Map<string, ZoneBundleEndpoints> {
  type Side = "N" | "S" | "W" | "E";
  interface Slot {
    bundleId: string;
    role: "from" | "to";
    side: Side;
    slope: number;
    tie: number;
  }
  const pairSet = new Set(bundles.map((b) => `${b.fromZone}>${b.toZone}`));
  const siblingCounts = new Map<string, number>();
  const buckets = new Map<string, Slot[]>();
  const centerOf = (r: Rect): Point2 => [r.x + r.w / 2, r.y + r.d / 2];
  const facingSide = (own: Rect, target: Point2): Side => {
    const [cx, cy] = centerOf(own);
    const dx = target[0] - cx;
    const dy = target[1] - cy;
    const nx = Math.abs(dx) / Math.max(1, own.w * 0.5);
    const ny = Math.abs(dy) / Math.max(1, own.d * 0.5);
    if (nx >= ny) {
      return dx >= 0 ? "E" : "W";
    }
    return dy >= 0 ? "S" : "N";
  };
  const pushSlot = (zone: string, side: Side, slot: Slot): void => {
    const key = `${zone}:${side}`;
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
    }
    list.push(slot);
  };

  for (const bundle of bundles) {
    const fromRect = regionRects.get(bundle.fromZone);
    const toRect = regionRects.get(bundle.toZone);
    if (!fromRect || !toRect) {
      continue;
    }
    const pairKey = `${bundle.fromZone}>${bundle.toZone}`;
    const siblingIndex = siblingCounts.get(pairKey) ?? 0;
    siblingCounts.set(pairKey, siblingIndex + 1);
    const hasReverse = pairSet.has(`${bundle.toZone}>${bundle.fromZone}`);
    const fromC = centerOf(fromRect);
    const toC = centerOf(toRect);
    const dx = toC[0] - fromC[0];
    const dy = toC[1] - fromC[1];
    const dist = Math.hypot(dx, dy) || 1;
    // Right-hand perpendicular to from -> to; projecting onto the side axis keeps reciprocal/sibling curves uncrossed.
    const rnx = -dy / dist;
    const rny = dx / dist;
    const bowWeight = (hasReverse ? 1 : 0.3) + siblingIndex * 0.5;

    const fromSide = facingSide(fromRect, toC);
    const toSide = facingSide(toRect, fromC);
    const slopeFor = (side: Side, ownC: Point2, otherC: Point2): number =>
      side === "E" || side === "W"
        ? (otherC[1] - ownC[1]) / Math.max(1, Math.abs(otherC[0] - ownC[0]))
        : (otherC[0] - ownC[0]) / Math.max(1, Math.abs(otherC[1] - ownC[1]));
    const tieFor = (side: Side): number => (side === "E" || side === "W" ? rny : rnx) * bowWeight;

    pushSlot(bundle.fromZone, fromSide, {
      bundleId: bundle.id,
      role: "from",
      side: fromSide,
      slope: slopeFor(fromSide, fromC, toC),
      tie: tieFor(fromSide)
    });
    pushSlot(bundle.toZone, toSide, {
      bundleId: bundle.id,
      role: "to",
      side: toSide,
      slope: slopeFor(toSide, toC, fromC),
      tie: tieFor(toSide)
    });
  }

  const partial = new Map<string, Partial<ZoneBundleEndpoints>>();
  for (const [key, list] of buckets) {
    const zone = key.slice(0, key.lastIndexOf(":"));
    const rect = regionRects.get(zone);
    if (!rect) {
      continue;
    }
    list.sort((a, b) => a.slope - b.slope || a.tie - b.tie || a.bundleId.localeCompare(b.bundleId));
    const inset = list.length <= 1 ? 0.5 : Math.max(0.08, 0.24 - (list.length - 2) * 0.015);
    list.forEach((slot, index) => {
      const t = list.length <= 1 ? 0.5 : inset + ((1 - 2 * inset) * index) / (list.length - 1);
      const pt: Point2 = slot.side === "N"
        ? [rect.x + rect.w * t, rect.y]
        : slot.side === "S"
          ? [rect.x + rect.w * t, rect.y + rect.d]
          : slot.side === "W"
            ? [rect.x, rect.y + rect.d * t]
            : [rect.x + rect.w, rect.y + rect.d * t];
      let entry = partial.get(slot.bundleId);
      if (!entry) {
        entry = {};
        partial.set(slot.bundleId, entry);
      }
      entry[slot.role] = pt;
    });
  }

  const result = new Map<string, ZoneBundleEndpoints>();
  for (const [id, entry] of partial) {
    if (entry.from && entry.to) {
      result.set(id, { from: entry.from, to: entry.to });
    }
  }
  return result;
}

/**
 * Picks a resting board-plane anchor for a dense top-level region header on an unobstructed outer perimeter edge
 * (facing open canvas rather than tucked inside interior zone junctions), falling back to the region center when
 * every side is surrounded.
 */
export function zoneHeaderAnchor(
  rect: Rect,
  boardCenter: Point2,
  allTopRects: readonly Rect[],
  outset = 44
): Point2 {
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.d / 2;
  const others = allTopRects.filter((r) => r !== rect);
  const overlapX = (r: Rect): boolean => r.x < rect.x + rect.w - 1 && r.x + r.w > rect.x + 1;
  const overlapY = (r: Rect): boolean => r.y < rect.y + rect.d - 1 && r.y + r.d > rect.y + 1;
  const candidates: Array<{ pt: Point2; axisRank: number; dist2: number }> = [];
  const openN = !others.some((r) => overlapX(r) && r.y + r.d <= rect.y + 1);
  const openS = !others.some((r) => overlapX(r) && r.y >= rect.y + rect.d - 1);
  const openW = !others.some((r) => overlapY(r) && r.x + r.w <= rect.x + 1);
  const openE = !others.some((r) => overlapY(r) && r.x >= rect.x + rect.w - 1);
  const add = (pt: Point2, axisRank: number): void => {
    const dx = pt[0] - boardCenter[0];
    const dy = pt[1] - boardCenter[1];
    candidates.push({ pt, axisRank, dist2: dx * dx + dy * dy });
  };
  // Prefer N/S (NE/SW isometric rims) when open so row headers align cleanly along the board's long outer edges.
  if (openN) add([cx, rect.y - outset], 0);
  if (openS) add([cx, rect.y + rect.d + outset], 0);
  if (openW) add([rect.x - outset, cy], 1);
  if (openE) add([rect.x + rect.w + outset, cy], 1);
  if (candidates.length === 0) {
    return [cx, cy];
  }
  candidates.sort((a, b) => a.axisRank - b.axisRank || b.dist2 - a.dist2);
  return candidates[0].pt;
}

/**
 * True when a piece's projected screen center lies outside `viewport` and less than `minVisiblePx` of its width or
 * height peeks inside — used to stop barely-visible edge pieces from stamping labels over neighboring visible pieces.
 */
export function isBarelyPeekingPiece(box: ScreenBox, viewport: ScreenBox, minVisiblePx = 24): boolean {
  const cx = (box.left + box.right) * 0.5;
  const cy = (box.top + box.bottom) * 0.5;
  const centerOutside = cx < viewport.left || cx > viewport.right || cy < viewport.top || cy > viewport.bottom;
  if (!centerOutside) {
    return false;
  }
  const visW = Math.max(0, Math.min(box.right, viewport.right) - Math.max(box.left, viewport.left));
  const visH = Math.max(0, Math.min(box.bottom, viewport.bottom) - Math.max(box.top, viewport.top));
  return visW < minVisiblePx || visH < minVisiblePx;
}

/**
 * Returns every opaque piece drawn strictly after (nearer than) `ownerName` in `orderedNames` whose projected
 * silhouette bounding box overlaps `ownerName`'s box padded by `pad` board units (covering ports, capsules, and
 * ghost arms). Never includes `ownerName` itself or hollow/imagined pieces.
 */
export function nearerOccludingPieces(
  ownerName: string,
  orderedNames: readonly string[],
  boundsByName: ReadonlyMap<string, ScreenBox>,
  isOpaque: (name: string) => boolean,
  pad = 40,
  orderIndex?: ReadonlyMap<string, number>
): string[] {
  const ownerOrder = orderIndex?.get(ownerName) ?? orderedNames.indexOf(ownerName);
  const ownerBounds = boundsByName.get(ownerName);
  if (ownerOrder < 0 || !ownerBounds) {
    return [];
  }
  const expanded: ScreenBox = {
    left: ownerBounds.left - pad,
    top: ownerBounds.top - pad,
    right: ownerBounds.right + pad,
    bottom: ownerBounds.bottom + pad
  };
  const result: string[] = [];
  for (let i = ownerOrder + 1; i < orderedNames.length; i += 1) {
    const other = orderedNames[i];
    if (!isOpaque(other)) {
      continue;
    }
    const otherBounds = boundsByName.get(other);
    if (otherBounds && boxOverlapArea(expanded, otherBounds) > 0) {
      result.push(other);
    }
  }
  return result;
}

/**
 * Builds a bowed 3D cubic curve between two board endpoints from `fromPoint` toward `toPoint`, offset laterally so
 * opposite directions (`A -> B` vs `B -> A`) and distinct relationship families stay clearly separated.
 */
export function zoneBundleCurve(
  fromPoint: Point2,
  toPoint: Point2,
  hasReverse: boolean,
  siblingIndex = 0
): RoadCurve {
  const dx = toPoint[0] - fromPoint[0];
  const dy = toPoint[1] - fromPoint[1];
  const dist = Math.hypot(dx, dy) || 1;
  // Right-hand perpendicular to (dx, dy) so A -> B and B -> A bow onto opposite sides of the chord.
  const nx = -dy / dist;
  const ny = dx / dist;
  const bow = (hasReverse ? 1 : 0.35) * Math.min(140, dist * 0.16) + siblingIndex * 36;
  const z = FLOAT * 0.45;
  const c1: Point3 = [fromPoint[0] + dx * 0.32 + nx * bow, fromPoint[1] + dy * 0.32 + ny * bow, z];
  const c2: Point3 = [fromPoint[0] + dx * 0.68 + nx * bow, fromPoint[1] + dy * 0.68 + ny * bow, z];
  return [[fromPoint[0], fromPoint[1], z], c1, c2, [toPoint[0], toPoint[1], z]];
}
