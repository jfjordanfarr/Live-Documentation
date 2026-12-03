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
import type { BezierTuning } from "../../types";
import { curveTo, type RoutePoint } from "./branch-routing";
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
    for (const dir of sortedClosed) {
      if (under(fileId, dir)) {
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

/**
 * Chooses which conduits are rendered and which are actively lit for the current layout mode:
 * - **Folder Grid (`"grid"`)**: 100% calm at rest (`0` conduits shown); hovering/focusing a
 *   closed directory box reveals and lights all conduits touching that box (both sibling boxes
 *   and visible open cards).
 * - **Flow (`"flow"`)**: quietly shows `dir ↔ dir` macro conduits between closed sibling boxes
 *   at rest; hovering/focusing a closed box lights all conduits touching that box (including
 *   conduits to visible open cards).
 */
export function visibleDirectoryConduits(
  conduits: readonly DirectoryConduit[],
  mode: "flow" | "grid",
  hoveredClosedDir: string | null,
  restingFiles: ReadonlySet<string> = new Set()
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

  const shown: DirectoryConduit[] = [];
  for (const c of conduits) {
    const isDirToDir = c.fromKind === "dir" && c.toKind === "dir";
    const isHovered = hoveredClosedDir !== null && touches(c, hoveredClosedDir);
    if (isDirToDir || isHovered || rests(c)) {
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

/**
 * Computes a clean non-intrusive SVG path (`Offers` → `Uses`) between two rendered rectangles
 * in the overlay's layout frame without cutting across either box's face:
 * - Left-to-right across columns: horizontal cubic Bézier from provider right edge to consumer left edge.
 * - Right-to-left (reverse): arches cleanly above the higher box from provider right edge to consumer left edge.
 * - Vertically stacked / horizontally overlapping: bows cleanly out into the gutter beside the column.
 */
export function conduitRoute(
  fromRect: ConduitRect,
  toRect: ConduitRect,
  tuning: BezierTuning,
  options: { bidirectional?: boolean; stackOffset?: number; obstacles?: readonly ConduitRect[] } = {}
): { d: string; from: RoutePoint; to: RoutePoint; arched?: boolean } {
  const { bidirectional = false, stackOffset = 0, obstacles = [] } = options;
  const fromMidY = (fromRect.top + fromRect.bottom) / 2;
  const toMidY = (toRect.top + toRect.bottom) / 2;
  const pad = 4;

  // Normal left-to-right flow across columns
  if (fromRect.right + 8 <= toRect.left) {
    const from: RoutePoint = { x: fromRect.right + pad, y: fromMidY };
    const to: RoutePoint = { x: toRect.left - pad, y: toMidY };
    const minY = Math.min(fromMidY, toMidY) - 8;
    const maxY = Math.max(fromMidY, toMidY) + 8;
    const blocking = obstacles.filter(
      obs => obs.right > from.x - 4 && obs.left < to.x + 4 && obs.bottom > minY && obs.top < maxY
    );
    if (!blocking.length) {
      return { d: `M ${from.x} ${from.y} ${curveTo(from, to, tuning)}`, from, to };
    }
    // Route smoothly above or below intervening boxes so no conduit slices across a folder name or cells.
    const topClear = Math.min(fromRect.top, toRect.top, ...blocking.map(b => b.top)) - 16 - stackOffset * 8;
    const bottomClear = Math.max(fromRect.bottom, toRect.bottom, ...blocking.map(b => b.bottom)) + 16 + stackOffset * 8;
    const avgY = (fromMidY + toMidY) / 2;
    const archY = Math.abs(avgY - topClear) <= Math.abs(bottomClear - avgY) ? topClear : bottomClear;
    const turn = 20;
    const x1 = from.x + turn;
    const x2 = to.x - turn;
    const d = x1 < x2
      ? `M ${from.x} ${from.y} C ${x1} ${from.y} ${from.x} ${archY} ${x1} ${archY} L ${x2} ${archY} C ${to.x} ${archY} ${x2} ${to.y} ${to.x} ${to.y}`
      : `M ${from.x} ${from.y} Q ${(from.x + to.x) / 2} ${archY} ${to.x} ${to.y}`;
    return { d, from, to, arched: true };
  }

  // Reverse right-to-left flow: arch cleanly above both boxes and any intervening obstacles
  if (toRect.right + 8 <= fromRect.left) {
    const from: RoutePoint = { x: fromRect.right + pad, y: fromMidY };
    const to: RoutePoint = { x: toRect.left - pad, y: toMidY };
    const corridorMinX = toRect.left - 28;
    const corridorMaxX = fromRect.right + 28;
    const baseTop = Math.min(fromRect.top, toRect.top);
    const blocking = obstacles.filter(
      obs => obs.right > corridorMinX && obs.left < corridorMaxX && obs.top < Math.max(fromRect.bottom, toRect.bottom)
    );
    const archY = Math.min(baseTop, ...blocking.map(b => b.top)) - 20 - stackOffset * 10;
    const turn = 22;
    const d = `M ${from.x} ${from.y} C ${from.x + turn} ${from.y} ${from.x + turn} ${archY} ${from.x} ${archY} L ${to.x} ${archY} C ${to.x - turn} ${archY} ${to.x - turn} ${to.y} ${to.x} ${to.y}`;
    return { d, from, to, arched: true };
  }

  // Horizontally overlapping (same column): bow cleanly into the side gutter so text stays clear.
  // When bidirectional, send upward returns down the left gutter and downward flows down the right gutter.
  const useLeftGutter = bidirectional && fromMidY > toMidY;
  const bow = 30 + stackOffset * 10;
  if (useLeftGutter) {
    const from: RoutePoint = { x: fromRect.left - pad, y: fromMidY };
    const to: RoutePoint = { x: toRect.left - pad, y: toMidY };
    const gutterX = Math.min(fromRect.left, toRect.left) - bow;
    return {
      d: `M ${from.x} ${from.y} C ${gutterX} ${from.y} ${gutterX} ${to.y} ${to.x} ${to.y}`,
      from,
      to
    };
  }
  const from: RoutePoint = { x: fromRect.right + pad, y: fromMidY };
  const to: RoutePoint = { x: toRect.right + pad, y: toMidY };
  const gutterX = Math.max(fromRect.right, toRect.right) + bow;
  return {
    d: `M ${from.x} ${from.y} C ${gutterX} ${from.y} ${gutterX} ${to.y} ${to.x} ${to.y}`,
    from,
    to
  };
}
