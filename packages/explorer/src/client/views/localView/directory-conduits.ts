/**
 * Aggregated closed-directory conduits for the 2D Local Map (2026-11-25).
 *
 * Aggregates cross-folder dependency links touching currently rendered closed directory
 * boxes into macro-architectural conduits (`Offers` provider → `Uses` consumer), letting a
 * reader see how collapsed folders connect to sibling folders and open file cards without
 * opening dozens of files.
 *
 * Pure-function module: no DOM. Conduits are rendered separately from file-to-file wires
 * (`.directory-conduit`, never `.connection-path`) so macro-conduits never impersonate direct
 * file wires and never pollute file-wire assertions.
 *
 * @module directory-conduits
 */

import type { ExplorerLinkPayload } from "../../../shared/types";
import { filePathOf } from "../../graph-helpers";
import type { BezierTuning } from "../../types";
import { curveTo, threadedRoute, type Clearance, type Passage, type RoutePoint } from "./branch-routing";
import { under } from "./directory-state";

/** Whether one end of a macro conduit is a closed directory box or an open file card. */
export type ConduitEndpointKind = "dir" | "file";

/** One aggregated Offers → Uses macro conduit with at least one closed directory endpoint. */
export interface DirectoryConduit {
  /** Provider (`Offers`) endpoint kind. */
  fromKind: ConduitEndpointKind;
  /** Provider (`Offers`) directory path or file ID. */
  fromId: string;
  /** Consumer (`Uses`) endpoint kind. */
  toKind: ConduitEndpointKind;
  /** Consumer (`Uses`) directory path or file ID. */
  toId: string;
  /** Sum of documented references flowing from provider to consumer across all links. */
  count: number;
  /** Number of distinct `(providerFileId, consumerFileId)` pairs contributing to this conduit. */
  filePairs: number;
}

/** Optional node visibility filter so conduits honor display filters (e.g. hidden tests/assets). */
export interface DirectoryConduitOptions {
  includeNode?: (id: string) => boolean;
}

/** Axis-aligned rectangle of a rendered box or card in the overlay's layout coordinates. */
export interface ConduitRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

function endpointId(endpoint: ExplorerLinkPayload["source"]): string {
  return typeof endpoint === "string" ? endpoint : endpoint.id;
}

/** Stable key identifying one directed macro conduit. */
export function conduitKey(conduit: Pick<DirectoryConduit, "fromKind" | "fromId" | "toKind" | "toId">): string {
  return JSON.stringify(["conduit", conduit.fromKind, conduit.fromId, conduit.toKind, conduit.toId]);
}

/**
 * Aggregates graph links into `Offers` → `Uses` macro conduits touching rendered closed
 * directory boxes.
 *
 * Graph link convention: `link.target` is the offering (provider) file and `link.source` is
 * the using (consumer) file. Internal links within the same closed directory box are excluded.
 * Results are deterministically sorted by `count` descending, then `filePairs` descending,
 * then `fromId` and `toId` ascending.
 */
export function computeDirectoryConduits(
  links: readonly ExplorerLinkPayload[],
  closedDirectories: readonly string[],
  openFileIds: ReadonlySet<string>,
  options: DirectoryConduitOptions = {}
): DirectoryConduit[] {
  if (!closedDirectories.length || !links.length) return [];

  const { includeNode } = options;
  // Longest directory paths first so nested paths (if ever supplied) resolve to the deepest closed box.
  const sortedClosed = [...new Set(closedDirectories)].sort((a, b) => b.length - a.length || a.localeCompare(b));
  const entityCache = new Map<string, { kind: ConduitEndpointKind; id: string } | null>();

  const entityOf = (fileId: string): { kind: ConduitEndpointKind; id: string } | null => {
    if (entityCache.has(fileId)) return entityCache.get(fileId)!;
    if (includeNode && !includeNode(fileId)) {
      entityCache.set(fileId, null);
      return null;
    }
    if (openFileIds.has(fileId)) {
      const entity = { kind: "file" as const, id: fileId };
      entityCache.set(fileId, entity);
      return entity;
    }
    const filePath = filePathOf(fileId);
    for (const dir of sortedClosed) {
      if (under(filePath, dir)) {
        const entity = { kind: "dir" as const, id: dir };
        entityCache.set(fileId, entity);
        return entity;
      }
    }
    entityCache.set(fileId, null);
    return null;
  };

  const buckets = new Map<string, {
    fromKind: ConduitEndpointKind;
    fromId: string;
    toKind: ConduitEndpointKind;
    toId: string;
    count: number;
    pairs: Set<string>;
  }>();

  for (const link of links) {
    const providerFile = endpointId(link.target);
    const consumerFile = endpointId(link.source);
    if (providerFile === consumerFile) continue;

    const from = entityOf(providerFile);
    const to = entityOf(consumerFile);
    if (!from || !to) continue;
    // At least one end must be a closed directory box.
    if (from.kind !== "dir" && to.kind !== "dir") continue;
    // Exclude internal references inside the same closed directory box.
    if (from.kind === "dir" && to.kind === "dir" && from.id === to.id) continue;

    const key = conduitKey({ fromKind: from.kind, fromId: from.id, toKind: to.kind, toId: to.id });
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        fromKind: from.kind,
        fromId: from.id,
        toKind: to.kind,
        toId: to.id,
        count: 0,
        pairs: new Set()
      };
      buckets.set(key, bucket);
    }
    bucket.count += Math.max(1, link.referenceCount ?? 1);
    bucket.pairs.add(`${providerFile}\0${consumerFile}`);
  }

  const conduits: DirectoryConduit[] = [];
  for (const bucket of buckets.values()) {
    conduits.push({
      fromKind: bucket.fromKind,
      fromId: bucket.fromId,
      toKind: bucket.toKind,
      toId: bucket.toId,
      count: bucket.count,
      filePairs: bucket.pairs.size
    });
  }

  conduits.sort((a, b) =>
    b.count - a.count
    || b.filePairs - a.filePairs
    || a.fromId.localeCompare(b.fromId)
    || a.toId.localeCompare(b.toId)
    || a.fromKind.localeCompare(b.fromKind)
    || a.toKind.localeCompare(b.toKind)
  );

  return conduits;
}

/** Options controlling which conduits stand at rest in Flow mode. */
export interface VisibleConduitOptions {
  /**
   * When true in Flow mode, also show `dir ↔ file` conduits touching visible open file cards
   * at rest so every visible closed-folder connection docks cleanly onto real hip and hub pins.
   */
  includeOpenFileConduits?: boolean;
}

/**
 * Chooses which conduits are rendered and which are actively lit for the current layout mode:
 * - **Folder Grid (`"grid"`)**: 100% calm at rest (`0` conduits shown); hovering/focusing a
 *   closed directory box reveals and lights all conduits touching that box (both sibling boxes
 *   and visible open cards).
 * - **Flow (`"flow"`)**: quietly shows `dir ↔ dir` macro conduits between closed sibling boxes
 *   at rest (and `dir ↔ file` conduits when `includeOpenFileConduits` is set); hovering/focusing
 *   a closed box lights all conduits touching that box.
 */
export function visibleDirectoryConduits(
  conduits: readonly DirectoryConduit[],
  mode: "flow" | "grid",
  hoveredClosedDir: string | null,
  restingFiles: ReadonlySet<string> = new Set(),
  options: VisibleConduitOptions = {}
): { shown: DirectoryConduit[]; litKeys: Set<string> } {
  const touches = (conduit: DirectoryConduit, dir: string): boolean =>
    (conduit.fromKind === "dir" && conduit.fromId === dir)
    || (conduit.toKind === "dir" && conduit.toId === dir);
  // Under the hub trial (2026-12-03), a pinned file's own conduits to the closed folders that hold what joins it stand
  // at rest, in either layout: a pinned card among numbered boxes with no line says less than the question it answers.
  const rests = (conduit: DirectoryConduit): boolean =>
    (conduit.fromKind === "file" && restingFiles.has(conduit.fromId)) || (conduit.toKind === "file" && restingFiles.has(conduit.toId));

  const litKeys = new Set<string>();
  if (mode === "grid") {
    const shown = conduits.filter(c => rests(c) || (hoveredClosedDir !== null && touches(c, hoveredClosedDir)));
    for (const c of shown) if (hoveredClosedDir !== null && touches(c, hoveredClosedDir)) litKeys.add(conduitKey(c));
    return { shown, litKeys };
  }

  const includeOpen = options.includeOpenFileConduits === true;
  const shown: DirectoryConduit[] = [];
  for (const c of conduits) {
    const isDirToDir = c.fromKind === "dir" && c.toKind === "dir";
    const isHovered = hoveredClosedDir !== null && touches(c, hoveredClosedDir);
    if (isDirToDir || includeOpen || isHovered || rests(c)) {
      shown.push(c);
      if (isHovered) litKeys.add(conduitKey(c));
    }
  }
  return { shown, litKeys };
}

/** Scales conduit stroke width logarithmically between `1.8 px` and `4.5 px`. */
export function conduitStrokeWidth(count: number): number {
  const clamped = Math.max(1, count);
  return Math.min(4.5, Number((1.8 + 0.65 * Math.log2(clamped)).toFixed(2)));
}

/** Human-readable tooltip / accessible description for one macro conduit. */
export function conduitDescription(
  conduit: DirectoryConduit,
  labelOf: (kind: ConduitEndpointKind, id: string) => string
): string {
  const fromLabel = labelOf(conduit.fromKind, conduit.fromId);
  const toLabel = labelOf(conduit.toKind, conduit.toId);
  const refs = conduit.count === 1 ? "1 reference" : `${conduit.count} references`;
  const pairs = conduit.filePairs === 1 ? "1 file pair" : `${conduit.filePairs} file pairs`;
  return `${fromLabel} offers ${toLabel} — ${refs} across ${pairs}`;
}

/** Options for {@link conduitRoute}. */
export interface ConduitRouteOptions {
  bidirectional?: boolean;
  stackOffset?: number;
  obstacles?: readonly ConduitRect[];
  /** Exact centre of the provider's Offers pin in overlay layout coordinates. */
  fromPin?: RoutePoint;
  /** Exact centre of the consumer's Uses pin in overlay layout coordinates. */
  toPin?: RoutePoint;
  /** Pin radius subtracted/added to meet the pin rim rather than its centre. Defaults to `6`. */
  pinRadius?: number;
  /** Reserved pass-through lane passages across skipped columns, from `branch-order.ts`. */
  passages?: readonly Passage[];
  /** Column clearance margins for threaded routes. */
  clearance?: Clearance;
}

/** Result of {@link conduitRoute}. */
export interface RoutedConduit {
  d: string;
  from: RoutePoint;
  to: RoutePoint;
  arched?: boolean;
  reversed?: boolean;
  sameColumn?: boolean;
  departureSide: "offers";
  arrivalSide: "uses";
}

/** Finds all unobstructed horizontal corridors across `[spanLeft, spanRight]` clear of `obstacles`. */
function findHorizontalCorridors(
  spanLeft: number,
  spanRight: number,
  obstacles: readonly ConduitRect[],
  margin = 8
): Array<{ y: number; low: number; high: number }> {
  const occupied = obstacles
    .filter(obs => obs.right > spanLeft - 4 && obs.left < spanRight + 4)
    .map(obs => ({ top: obs.top - margin, bottom: obs.bottom + margin }))
    .sort((a, b) => a.top - b.top);
  const merged: Array<{ top: number; bottom: number }> = [];
  for (const seg of occupied) {
    const prev = merged.at(-1);
    if (prev && seg.top <= prev.bottom) prev.bottom = Math.max(prev.bottom, seg.bottom);
    else merged.push({ ...seg });
  }
  if (!merged.length) return [];
  const corridors: Array<{ y: number; low: number; high: number }> = [];
  const above = merged[0].top - 12;
  corridors.push({ y: above, low: above - 40, high: merged[0].top - 2 });
  for (let i = 0; i < merged.length - 1; i++) {
    const low = merged[i].bottom + 2;
    const high = merged[i + 1].top - 2;
    if (high - low >= 6) corridors.push({ y: (low + high) / 2, low, high });
  }
  const below = merged[merged.length - 1].bottom + 12;
  corridors.push({ y: below, low: merged[merged.length - 1].bottom + 2, high: below + 40 });
  return corridors;
}

/**
 * Smoothly departs `from` rightward (`+x`), rounds into `rightGutter`, glides horizontally along
 * `corridorY` to `leftGutter`, and rounds smoothly to enter `to` rightward (`+x`).
 * Enforces strict Offers → Uses side discipline for reverse cycle and same-column routes so no wire
 * ever leaves the Uses hip or enters the Offers hip and no wire slices across a box face or header.
 */
function routeViaAlley(
  from: RoutePoint,
  to: RoutePoint,
  corridorY: number,
  rightGutter: number,
  leftGutter: number
): string {
  const n = (v: number): number => Math.round(v * 100) / 100;
  const dy1 = corridorY - from.y;
  const dy2 = to.y - corridorY;
  const s1 = dy1 >= 0 ? 1 : -1;
  const s2 = dy2 >= 0 ? 1 : -1;
  const outSpan = Math.max(4, rightGutter - from.x);
  const inSpan = Math.max(4, to.x - leftGutter);
  const r1 = Math.max(2, Math.min(12, Math.abs(dy1) / 2, outSpan / 2));
  const r2 = Math.max(2, Math.min(12, Math.abs(dy2) / 2, inSpan / 2));
  return [
    `M ${n(from.x)} ${n(from.y)}`,
    `L ${n(rightGutter - r1)} ${n(from.y)}`,
    `Q ${n(rightGutter)} ${n(from.y)} ${n(rightGutter)} ${n(from.y + s1 * r1)}`,
    `L ${n(rightGutter)} ${n(corridorY - s1 * r1)}`,
    `Q ${n(rightGutter)} ${n(corridorY)} ${n(rightGutter - r1)} ${n(corridorY)}`,
    `L ${n(leftGutter + r2)} ${n(corridorY)}`,
    `Q ${n(leftGutter)} ${n(corridorY)} ${n(leftGutter)} ${n(corridorY + s2 * r2)}`,
    `L ${n(leftGutter)} ${n(to.y - s2 * r2)}`,
    `Q ${n(leftGutter)} ${n(to.y)} ${n(leftGutter + r2)} ${n(to.y)}`,
    `L ${n(to.x)} ${n(to.y)}`
  ].join(" ");
}

/**
 * Computes a clean non-intrusive SVG path (`Offers` → `Uses`) between two rendered rectangles
 * in the overlay's layout frame without cutting across either box's face.
 *
 * Strictly enforces Offers → Uses left-right discipline (2026-12-06): every route departs the
 * provider's Offers hip/hub pin heading `+x` and enters the consumer's Uses hip/hub pin heading `+x`,
 * threading reserved pass-through lanes across skipped columns and using clear horizontal alleys for
 * any reverse cycle or same-column fallback.
 */
export function conduitRoute(
  fromRect: ConduitRect,
  toRect: ConduitRect,
  tuning: BezierTuning,
  options: ConduitRouteOptions = {}
): RoutedConduit {
  const { stackOffset = 0, obstacles = [] } = options;
  const fromMidY = (fromRect.top + fromRect.bottom) / 2;
  const toMidY = (toRect.top + toRect.bottom) / 2;
  const pad = 4;
  const pinRadius = options.pinRadius ?? 6;
  const from: RoutePoint = options.fromPin
    ? { x: options.fromPin.x + pinRadius, y: options.fromPin.y }
    : { x: fromRect.right + pad, y: fromMidY };
  const to: RoutePoint = options.toPin
    ? { x: options.toPin.x - pinRadius, y: options.toPin.y }
    : { x: toRect.left - pad, y: toMidY };

  // 1. Forward left-to-right across columns
  if (fromRect.right + 8 <= toRect.left && from.x < to.x) {
    if (options.passages && options.passages.length > 0) {
      const threaded = threadedRoute(from, to, options.passages, tuning, options.clearance);
      return { d: threaded.d, from, to, departureSide: "offers", arrivalSide: "uses" };
    }
    const minY = Math.min(from.y, to.y) - 8;
    const maxY = Math.max(from.y, to.y) + 8;
    const blocking = obstacles.filter(
      obs => obs.right > from.x - 4 && obs.left < to.x + 4 && obs.bottom > minY && obs.top < maxY
    );
    if (!blocking.length) {
      return {
        d: `M ${from.x} ${from.y} ${curveTo(from, to, tuning)}`,
        from,
        to,
        departureSide: "offers",
        arrivalSide: "uses"
      };
    }
    const corridors = findHorizontalCorridors(from.x, to.x, obstacles);
    const avgY = (from.y + to.y) / 2;
    let archY: number;
    if (corridors.length) {
      const best = corridors.reduce((chosen, candidate) => {
        const score = Math.abs(candidate.y - from.y) + Math.abs(candidate.y - to.y);
        const bestScore = Math.abs(chosen.y - from.y) + Math.abs(chosen.y - to.y);
        return score < bestScore ? candidate : chosen;
      });
      const nudge = ((stackOffset % 5) - 2) * 5;
      archY = Math.max(best.low, Math.min(best.high, best.y + nudge));
    } else {
      const topClear = Math.min(fromRect.top, toRect.top, ...blocking.map(b => b.top)) - 16 - stackOffset * 8;
      const bottomClear = Math.max(fromRect.bottom, toRect.bottom, ...blocking.map(b => b.bottom)) + 16 + stackOffset * 8;
      archY = Math.abs(avgY - topClear) <= Math.abs(bottomClear - avgY) ? topClear : bottomClear;
    }
    const turn = Math.min(22, Math.max(10, (to.x - from.x) / 3));
    const x1 = from.x + turn;
    const x2 = to.x - turn;
    const d = x1 < x2
      ? `M ${from.x} ${from.y} C ${x1} ${from.y} ${from.x} ${archY} ${x1} ${archY} L ${x2} ${archY} C ${to.x} ${archY} ${x2} ${to.y} ${to.x} ${to.y}`
      : `M ${from.x} ${from.y} Q ${(from.x + to.x) / 2} ${archY} ${to.x} ${to.y}`;
    return { d, from, to, arched: true, departureSide: "offers", arrivalSide: "uses" };
  }

  // 2. Reverse right-to-left (cycle back-edge) OR 3. Same-column fallback:
  // ALWAYS depart provider's Offers pin (+x) and enter consumer's Uses pin (+x) via a clear horizontal alley.
  const isReverse = toRect.right + 8 <= fromRect.left;
  const turn = 18 + (stackOffset % 4) * 6;
  const rightGutter = Math.max(from.x, fromRect.right) + turn;
  const leftGutter = Math.min(to.x, toRect.left) - turn;
  const allObstacles: ConduitRect[] = [...obstacles, fromRect, toRect];

  let corridorY: number;
  if (!isReverse) {
    // Same-column: prefer the open horizontal alley directly between the two stacked boxes when unobstructed.
    const upper = fromRect.bottom <= toRect.top ? fromRect : toRect;
    const lower = fromRect.bottom <= toRect.top ? toRect : fromRect;
    const gap = lower.top - upper.bottom;
    const gapBlocked = gap < 10 || obstacles.some(
      obs => obs.right > leftGutter - 2 && obs.left < rightGutter + 2 && obs.bottom > upper.bottom + 2 && obs.top < lower.top - 2
    );
    if (!gapBlocked) {
      const midGap = (upper.bottom + lower.top) / 2;
      const maxShift = Math.max(0, gap / 2 - 5);
      const shift = ((stackOffset % 3) - 1) * Math.min(6, maxShift);
      corridorY = midGap + shift;
    } else {
      const topClear = Math.min(...allObstacles.filter(o => o.right > leftGutter - 4 && o.left < rightGutter + 4).map(o => o.top)) - 18 - stackOffset * 10;
      corridorY = topClear;
    }
  } else {
    // Reverse across columns: pick the closest clear corridor above, between, or below all boxes in the span.
    const spanObstacles = allObstacles.filter(obs => obs.right > leftGutter - 4 && obs.left < rightGutter + 4);
    const topClear = Math.min(fromRect.top, toRect.top, ...spanObstacles.map(o => o.top)) - 18 - stackOffset * 10;
    const bottomClear = Math.max(fromRect.bottom, toRect.bottom, ...spanObstacles.map(o => o.bottom)) + 18 + stackOffset * 10;
    const corridors = findHorizontalCorridors(leftGutter, rightGutter, spanObstacles, 8);
    const candidates = [
      ...corridors.filter(c => Math.abs(c.y - from.y) >= 14 && Math.abs(c.y - to.y) >= 14).map(c => c.y),
      topClear,
      bottomClear
    ];
    corridorY = candidates.reduce((best, y) => {
      const cost = Math.abs(y - from.y) + Math.abs(y - to.y);
      const bestCost = Math.abs(best - from.y) + Math.abs(best - to.y);
      return cost < bestCost ? y : best;
    }, topClear);
    // Separate stacked reverse arches on the same top/bottom ceiling.
    if (corridorY <= topClear + 4) corridorY = topClear;
    else if (corridorY >= bottomClear - 4) corridorY = bottomClear;
  }

  return {
    d: routeViaAlley(from, to, corridorY, rightGutter, leftGutter),
    from,
    to,
    arched: true,
    ...(isReverse ? { reversed: true } : { sameColumn: true }),
    departureSide: "offers",
    arrivalSide: "uses"
  };
}

// ─── Pure Routing & Crossing Audit Metrics ───────────────────────────────────

/**
 * Returns true if a routed conduit violates strict Offers → Uses left-right discipline in layout space:
 * either departing from the provider's Uses (left) edge or arriving at the consumer's Offers (right) edge.
 */
export function isSameSideViolation(
  route: Pick<RoutedConduit, "from" | "to">,
  fromRect: ConduitRect,
  toRect: ConduitRect
): boolean {
  const fromMidX = (fromRect.left + fromRect.right) / 2;
  const toMidX = (toRect.left + toRect.right) / 2;
  // Valid Offers departure lies on the right half (`from.x >= fromMidX`); valid Uses arrival lies on the left half (`to.x <= toMidX`).
  return route.from.x < fromMidX || route.to.x > toMidX;
}

/** Samples an SVG path string (`M`, `L`, `C`, `Q`) into a polyline for geometric crossing measurement. */
export function sampleSvgPath(d: string, curveSteps = 10): RoutePoint[] {
  const tokens = d.match(/[MLCQ]|-?\d+(?:\.\d+)?/gi);
  if (!tokens) return [];
  const points: RoutePoint[] = [];
  let i = 0;
  let cx = 0;
  let cy = 0;
  let cmd = "";
  const num = (): number => Number(tokens[i++]);
  while (i < tokens.length) {
    if (/^[MLCQ]$/i.test(tokens[i])) {
      cmd = tokens[i++].toUpperCase();
    }
    if (cmd === "M" || cmd === "L") {
      cx = num();
      cy = num();
      points.push({ x: cx, y: cy });
      if (cmd === "M") cmd = "L";
    } else if (cmd === "Q") {
      const qx = num(), qy = num(), ex = num(), ey = num();
      const sx = cx, sy = cy;
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps, u = 1 - t;
        points.push({
          x: u * u * sx + 2 * u * t * qx + t * t * ex,
          y: u * u * sy + 2 * u * t * qy + t * t * ey
        });
      }
      cx = ex;
      cy = ey;
    } else if (cmd === "C") {
      const x1 = num(), y1 = num(), x2 = num(), y2 = num(), ex = num(), ey = num();
      const sx = cx, sy = cy;
      for (let s = 1; s <= curveSteps; s++) {
        const t = s / curveSteps, u = 1 - t;
        points.push({
          x: u * u * u * sx + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * ex,
          y: u * u * u * sy + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * ey
        });
      }
      cx = ex;
      cy = ey;
    } else {
      i++;
    }
  }
  return points;
}

function segmentsProperlyIntersect(a1: RoutePoint, a2: RoutePoint, b1: RoutePoint, b2: RoutePoint): boolean {
  const cross = (o: RoutePoint, p: RoutePoint, q: RoutePoint): number => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const d1 = cross(a1, a2, b1);
  const d2 = cross(a1, a2, b2);
  const d3 = cross(b1, b2, a1);
  const d4 = cross(b1, b2, a2);
  const eps = 1e-4;
  return ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps))
    && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps));
}

/**
 * Counts geometric polyline crossings across a set of routed conduits (skipping intersections within
 * 10 px of a shared pin/endpoint so fan-out/fan-in bundles at one hip pin are never miscounted).
 */
export function countConduitCrossings(
  routes: ReadonlyArray<{ fromEntity: string; toEntity: string; d: string }>
): number {
  const polylines = routes.map(r => ({ ...r, pts: sampleSvgPath(r.d, 10) }));
  let crossings = 0;
  for (let i = 0; i < polylines.length; i++) {
    const a = polylines[i];
    if (a.pts.length < 2) continue;
    const aStart = a.pts[0], aEnd = a.pts[a.pts.length - 1];
    for (let j = i + 1; j < polylines.length; j++) {
      const b = polylines[j];
      if (b.pts.length < 2) continue;
      const bStart = b.pts[0], bEnd = b.pts[b.pts.length - 1];
      let hit = false;
      for (let p = 0; p < a.pts.length - 1 && !hit; p++) {
        for (let q = 0; q < b.pts.length - 1; q++) {
          if (!segmentsProperlyIntersect(a.pts[p], a.pts[p + 1], b.pts[q], b.pts[q + 1])) continue;
          const mx = (a.pts[p].x + a.pts[p + 1].x) / 2;
          const my = (a.pts[p].y + a.pts[p + 1].y) / 2;
          const nearSharedEnd = (a.fromEntity === b.fromEntity && Math.hypot(mx - aStart.x, my - aStart.y) < 12)
            || (a.toEntity === b.toEntity && Math.hypot(mx - aEnd.x, my - aEnd.y) < 12)
            || (a.fromEntity === b.toEntity && Math.hypot(mx - aStart.x, my - aStart.y) < 12)
            || (a.toEntity === b.fromEntity && Math.hypot(mx - bStart.x, my - bStart.y) < 12)
            || (Math.hypot(mx - bEnd.x, my - bEnd.y) < 10 && Math.hypot(mx - aEnd.x, my - aEnd.y) < 10);
          if (!nearSharedEnd) {
            crossings++;
            hit = true;
            break;
          }
        }
      }
    }
  }
  return crossings;
}
