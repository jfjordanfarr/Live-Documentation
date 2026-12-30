/**
 * Off-screen directional exit portals ("Halo pips") for the 2D Local Map (2026-11-25).
 *
 * While a wire neighborhood is actively focused (an explicit FROM/TO path, a hovered or
 * keyboard-focused symbol row, a hovered/focused returning connection, a peeked/pinned wire
 * answer, or a hovered/focused Flow card), any partner card lying outside the viewport frame
 * projects a small clickable pill onto the frame border along the ray from the on-screen
 * endpoint toward the off-screen partner. Clicking a portal pans smoothly to bring the
 * partner into view.
 *
 * Pure geometry functions (`layoutToFrame`, `boundsToFrame`, `rayBoxIntersect`,
 * `computeExitPortals`) touch no DOM and are unit-tested independently of the browser layer
 * (`createExitPortals`). At rest (no active path and no active focus), zero portals render.
 *
 * @module exit-portals
 */

import { VIEW_EDGES, type ViewEdge } from "./camera-intent";
import type { FramePlace } from "./edge-signs";
import type { Bounds } from "./layout-measure";
import type { MapTransform } from "./types";

/** A 2D point in CSS pixels (either layout coordinates or frame-local screen coordinates). */
export interface PortalPoint {
  x: number;
  y: number;
}

/** An axis-aligned rectangle in frame-local pixel coordinates. */
export interface PortalRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The usable viewport frame inside `#view-map`, and how far the map is drawn on below it, under what floats there. */
export interface PortalFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  under?: number;
}

/**
 * The semantic role of the off-screen partner relative to the on-screen card:
 * - `"offers"`: the off-screen partner offers/provides symbols used by the on-screen card (`--role-offers`).
 * - `"uses"`: the off-screen partner uses/consumes symbols offered by the on-screen card (`--role-uses`).
 */
export type PortalRole = "offers" | "uses";

/**
 * One focused wire candidate whose endpoints are given in unscaled layout coordinates
 * (before the camera transform and optional mirroring).
 */
export interface FocusedWireEndpoint {
  /** Anchor point on the potentially on-screen origin card (unscaled layout coordinates). */
  from: PortalPoint;
  /** Center or anchor point of the partner card (unscaled layout coordinates). */
  to: PortalPoint;
  /** Semantic role of the off-screen partner relative to the on-screen card. */
  role: PortalRole;
  /** File ID of the partner card. */
  partnerId: string;
  /** Short display name of the partner file (e.g., `"PaymentService.cs"`). */
  partnerName: string;
  /** Bounding box of the partner card in unscaled layout coordinates. */
  partnerBounds: Bounds;
  /** Optional bounding box of the origin card in unscaled layout coordinates. */
  originBounds?: Bounds;
}

/** Input parameters for pure exit-portal projection and clustering. */
export interface ExitPortalInput {
  frame: PortalFrame;
  transform: MapTransform;
  /** Whether the 2D layout is mirrored (`data-reads="usesFirst"`). */
  mirrored?: boolean;
  /** Upright reflection axis in unscaled layout X coordinates when `mirrored` is true. */
  reflectionAxis?: number;
  /** Actively focused wires whose off-screen ends should cast border portals. */
  wires: readonly FocusedWireEndpoint[];
  /** Occupied frame-local rectangles along the viewport border (e.g., visible `.map-cut-sign` pills). */
  obstacles?: readonly PortalRect[];
  /** What floats on the map below the frame, frame-local. A partner there that none of these covers is in plain sight. */
  covers?: readonly PortalRect[];
  /** Current pointer position in frame-local pixels: no portal may spawn over the active pointer. */
  pointer?: PortalPoint | null;
  /** Distance (px) beyond the frame before a partner is treated as off-screen. Default: 12. */
  offScreenMargin?: number;
  /** Inset (px) inside the frame border where portal centers lie. Default: 10. */
  edgeInset?: number;
  /** Clustering radius (px) along the same edge. Default: 28. */
  clusterRadius?: number;
  /** Maximum number of portals rendered per edge. Default: 4. */
  maxPerEdge?: number;
  /** Clearance (px) maintained around each obstacle along the same edge. Default: 44. */
  obstacleClearance?: number;
  /** Minimum corner inset (px) along each edge so portals stay clear of corners. Default: 24. */
  cornerPadding?: number;
}

/** One off-screen partner represented inside an exit portal (or cluster). */
export interface ExitPortalMember {
  partnerId: string;
  partnerName: string;
  partnerBounds: Bounds;
  role: PortalRole;
  roles: readonly PortalRole[];
  distance: number;
}

/** A clustered, obstacle-cleared exit portal ready for rendering on one frame edge. */
export interface ExitPortal {
  edge: ViewEdge;
  /** Frame-local X coordinate (px) for anchoring the portal pill. */
  x: number;
  /** Frame-local Y coordinate (px) for anchoring the portal pill. */
  y: number;
  /** Primary (nearest) partner's semantic role. */
  role: PortalRole;
  /** Distinct roles represented across all partners in this portal (`["offers"]`, `["uses"]`, or `["offers", "uses"]`). */
  roles: readonly PortalRole[];
  /** Nearest partner's file ID. */
  partnerId: string;
  /** Nearest partner's short filename. */
  partnerName: string;
  /** Nearest partner's layout bounds. */
  partnerBounds: Bounds;
  /** All partners represented by this portal, sorted nearest-first. */
  partners: readonly ExitPortalMember[];
  /** Number of off-screen partners represented by this portal (`partners.length`). */
  count: number;
  /** Room before a card, another control or the screen edge. Below the label floor, show only direction, roles and total. */
  labelWidth: number;
  /** Text for the full button (e.g., `"PaymentService.cs"` or `"PaymentService.cs +2"`). */
  label: string;
  /** Accessible name (WCAG SC 2.5.3 Label in Name: always begins with `label` verbatim). */
  ariaLabel: string;
}

/** Default pixel margin past the viewport edge before a partner counts as off-screen. */
export const DEFAULT_OFF_SCREEN_MARGIN = 12;
/** Default inset (px) inside the viewport frame where exit portal pills sit. */
export const DEFAULT_EDGE_INSET = 10;
/** Default clustering distance (px) along an edge for merging nearby exit portals. */
export const DEFAULT_CLUSTER_RADIUS = 28;
/** Default maximum number of exit portal pills allowed on a single viewport edge. */
export const DEFAULT_MAX_PER_EDGE = 4;
/** Default clearance (px) maintained around visible border obstacles such as `.map-cut-sign`. */
export const DEFAULT_OBSTACLE_CLEARANCE = 44;
/** Default corner padding (px) keeping exit portal pills clear of viewport corners. */
export const DEFAULT_CORNER_PADDING = 24;

/** Grace window (ms) holding hover-triggered portals clickable as the pointer travels to the viewport edge. */
export const PORTAL_HOVER_GRACE_MS = 450;

/** Short settle grace (ms) when the pointer leaves a portal after the map hover has already ended. */
const PORTAL_LEAVE_GRACE_MS = 160;

/** Directional chevrons in a 16x16 viewBox pointing toward the off-screen partner. */
const PORTAL_ARROWS: Record<ViewEdge, string> = {
  left: "M10 3 5 8l5 5",
  right: "M6 3l5 5-5 5",
  top: "M3 10l5-5 5 5",
  bottom: "M3 6l5 5 5-5"
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Projects a point in unscaled layout coordinates into frame-local pixel coordinates. */
export function layoutToFrame(
  point: PortalPoint,
  transform: MapTransform,
  mirrored = false,
  reflectionAxis = 0
): PortalPoint {
  const lx = mirrored ? 2 * reflectionAxis - point.x : point.x;
  return {
    x: transform.x + lx * transform.k,
    y: transform.y + point.y * transform.k
  };
}

/** Projects a layout bounding box into frame-local pixel coordinates. */
export function boundsToFrame(
  bounds: Bounds,
  transform: MapTransform,
  mirrored = false,
  reflectionAxis = 0
): PortalRect {
  const x1 = mirrored ? 2 * reflectionAxis - bounds.right : bounds.left;
  const x2 = mirrored ? 2 * reflectionAxis - bounds.left : bounds.right;
  return {
    left: transform.x + x1 * transform.k,
    right: transform.x + x2 * transform.k,
    top: transform.y + bounds.top * transform.k,
    bottom: transform.y + bounds.bottom * transform.k
  };
}

function isPointInFrame(point: PortalPoint, frame: PortalFrame): boolean {
  return point.x >= 0 && point.x <= frame.width && point.y >= 0 && point.y <= frame.height;
}

function isRectVisibleInFrame(rect: PortalRect, frame: PortalFrame): boolean {
  return rect.right > 0 && rect.left < frame.width && rect.bottom > 0 && rect.top < frame.height;
}

/**
 * Whether a partner lies off-screen beyond `margin`: its target point stands past the
 * frame plus `margin`, and its card box does not intrude more than `margin` into the frame.
 */
/** Whether a point stands below the frame where the map is drawn on and nothing lies over it: beside a story's card, not under it. */
function isSeenBelow(target: PortalPoint, frame: PortalFrame, covers: readonly PortalRect[], margin: number): boolean {
  return target.y > frame.height && target.y < frame.height + (frame.under ?? 0) - margin && target.x > margin && target.x < frame.width - margin
    && !covers.some(({ left, top, right, bottom }) => target.x > left - margin && target.x < right + margin && target.y > top - margin && target.y < bottom + margin);
}

function isPartnerOffScreen(target: PortalPoint, partnerRect: PortalRect, frame: PortalFrame, margin: number): boolean {
  const centerOutside = target.x < -margin || target.x > frame.width + margin
    || target.y < -margin || target.y > frame.height + margin;
  if (!centerOutside) return false;
  return partnerRect.right <= margin
    || partnerRect.left >= frame.width - margin
    || partnerRect.bottom <= margin
    || partnerRect.top >= frame.height - margin;
}

/**
 * Intersects the ray from `origin` toward `target` with the inset frame box
 * `[inset, width - inset] × [inset, height - inset]`.
 *
 * Returns the first boundary edge hit and its exact frame-local `(x, y)` coordinates,
 * or `null` if the frame is too small or the ray is degenerate.
 */
export function rayBoxIntersect(
  origin: PortalPoint,
  target: PortalPoint,
  frame: PortalFrame,
  inset = DEFAULT_EDGE_INSET
): { edge: ViewEdge; x: number; y: number } | null {
  const minX = inset;
  const maxX = frame.width - inset;
  const minY = inset;
  const maxY = frame.height - inset;
  if (maxX <= minX || maxY <= minY) return null;

  const x1 = clamp(origin.x, minX, maxX);
  const y1 = clamp(origin.y, minY, maxY);
  const dx = target.x - x1;
  const dy = target.y - y1;
  if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) return null;

  const eps = 1e-3;
  let best: { edge: ViewEdge; x: number; y: number; t: number } | null = null;
  const consider = (edge: ViewEdge, t: number, x: number, y: number): void => {
    if (t < 0) return;
    if (x < minX - eps || x > maxX + eps || y < minY - eps || y > maxY + eps) return;
    if (!best || t < best.t) {
      best = { edge, t, x: clamp(x, minX, maxX), y: clamp(y, minY, maxY) };
    }
  };

  if (dx < -1e-6) {
    const t = (minX - x1) / dx;
    consider("left", t, minX, y1 + t * dy);
  } else if (dx > 1e-6) {
    const t = (maxX - x1) / dx;
    consider("right", t, maxX, y1 + t * dy);
  }
  if (dy < -1e-6) {
    const t = (minY - y1) / dy;
    consider("top", t, x1 + t * dx, minY);
  } else if (dy > 1e-6) {
    const t = (maxY - y1) / dy;
    consider("bottom", t, x1 + t * dx, maxY);
  }

  return best ? { edge: (best as { edge: ViewEdge; x: number; y: number }).edge, x: (best as { edge: ViewEdge; x: number; y: number }).x, y: (best as { edge: ViewEdge; x: number; y: number }).y } : null;
}

interface EdgeHit {
  edge: ViewEdge;
  pos: number;
  member: ExitPortalMember;
}

interface EdgeCluster {
  hits: EdgeHit[];
  pos: number;
}

interface Interval {
  lo: number;
  hi: number;
}

function mergeIntervals(intervals: readonly Interval[]): Interval[] {
  if (!intervals.length) return [];
  const sorted = [...intervals].sort((a, b) => a.lo - b.lo);
  const merged: Interval[] = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    if (sorted[i].lo <= prev.hi) prev.hi = Math.max(prev.hi, sorted[i].hi);
    else merged.push({ ...sorted[i] });
  }
  return merged;
}

/** Estimated rendered size in frame-local pixels for pointer and card clearance. */
const pillWidth = 196;
const pillHeight = 30;

function estimatedPillRect(edge: ViewEdge, x: number, y: number): PortalRect {
  if (edge === "left") return { left: x, right: x + pillWidth, top: y - pillHeight / 2, bottom: y + pillHeight / 2 };
  if (edge === "right") return { left: x - pillWidth, right: x, top: y - pillHeight / 2, bottom: y + pillHeight / 2 };
  if (edge === "top") return { left: x - pillWidth / 2, right: x + pillWidth / 2, top: y, bottom: y + pillHeight };
  return { left: x - pillWidth / 2, right: x + pillWidth / 2, top: y - pillHeight, bottom: y };
}

function pointInsideRect(point: PortalPoint, rect: PortalRect, pad: number): boolean {
  return point.x >= rect.left - pad && point.x <= rect.right + pad
    && point.y >= rect.top - pad && point.y <= rect.bottom + pad;
}

function forbiddenForEdge(
  edge: ViewEdge,
  frame: PortalFrame,
  obstacles: readonly PortalRect[],
  clearance: number,
  edgeInset: number,
  pointer?: PortalPoint | null
): Interval[] {
  const raw: Interval[] = [];
  for (const obs of obstacles) {
    if (edge === "left" && obs.left < pillWidth + edgeInset) raw.push({ lo: obs.top - clearance, hi: obs.bottom + clearance });
    else if (edge === "right" && obs.right > frame.width - pillWidth - edgeInset) raw.push({ lo: obs.top - clearance, hi: obs.bottom + clearance });
    else if (edge === "top" && obs.top < 60) raw.push({ lo: obs.left - clearance, hi: obs.right + clearance });
    else if (edge === "bottom" && obs.bottom > frame.height - 60) raw.push({ lo: obs.left - clearance, hi: obs.right + clearance });
  }
  if (pointer) {
    // Keep newly spawned border pills off the active pointer so hovering a control near an edge never steals its click.
    if (edge === "left" && pointer.x < 220) raw.push({ lo: pointer.y - 36, hi: pointer.y + 36 });
    else if (edge === "right" && pointer.x > frame.width - 220) raw.push({ lo: pointer.y - 36, hi: pointer.y + 36 });
    else if (edge === "top" && pointer.y < 60) raw.push({ lo: pointer.x - 116, hi: pointer.x + 116 });
    else if (edge === "bottom" && pointer.y > frame.height - 60) raw.push({ lo: pointer.x - 116, hi: pointer.x + 116 });
  }
  return mergeIntervals(raw);
}

function clearObstacles(pos: number, forbidden: readonly Interval[], minPos: number, maxPos: number): number {
  let resolved = clamp(pos, minPos, maxPos);
  for (const { lo, hi } of forbidden) {
    if (resolved > lo && resolved < hi) {
      const canLow = lo >= minPos;
      const canHigh = hi <= maxPos;
      if (canLow && canHigh) {
        resolved = Math.abs(resolved - lo) <= Math.abs(hi - resolved) ? lo : hi;
      } else if (canLow) {
        resolved = lo;
      } else if (canHigh) {
        resolved = hi;
      } else {
        resolved = Math.abs(resolved - minPos) <= Math.abs(maxPos - resolved) ? minPos : maxPos;
      }
    }
  }
  return clamp(resolved, minPos, maxPos);
}

/** Reserve space for later buttons first, then choose the nearest available position for each. */
function separatePositions(
  positions: readonly number[], spacing: number, min: number, max: number, forbidden: readonly Interval[]
): number[] | null {
  const latest: number[] = [];
  for (let i = positions.length - 1; i >= 0; i--) {
    const limit = i + 1 < positions.length ? latest[i + 1] - spacing : max;
    const hit = forbidden.find(({ lo, hi }) => limit > lo && limit < hi);
    latest[i] = hit?.lo ?? limit;
    if (latest[i] < min) return null;
  }
  return positions.map((pos, i) => {
    const hit = forbidden.find(({ lo, hi }) => min > lo && min < hi);
    const placed = clearObstacles(pos, forbidden, hit?.hi ?? min, latest[i]);
    min = placed + spacing;
    return placed;
  });
}

/** Enough room for an ellipsis and a distinguishing few letters beside the arrow and role marks. */
const minimumLabelWidth = 80;

function roleList(roles: ReadonlySet<PortalRole>): PortalRole[] {
  const ordered: PortalRole[] = [];
  if (roles.has("offers")) ordered.push("offers");
  if (roles.has("uses")) ordered.push("uses");
  return ordered;
}

/** Builds WCAG SC 2.5.3-compliant visible label and accessible name for one portal. */
export function portalLabels(primary: ExitPortalMember, count: number): { label: string; ariaLabel: string } {
  if (count <= 1) {
    const label = primary.partnerName;
    const relation = primary.role === "offers" ? "offering" : "using";
    return {
      label,
      ariaLabel: `${label} — scroll to off-screen ${relation} file`
    };
  }
  const label = `${primary.partnerName} +${count - 1}`;
  return {
    label,
    ariaLabel: `${label} — scroll to nearest of ${count} off-screen connected files`
  };
}

/**
 * Pure geometry pipeline: projects focused wires whose one end is visible and whose partner
 * lies off-screen onto the inset viewport edges, clusters nearby hits along each edge, caps
 * each edge to `maxPerEdge` pips, and routes clear of visible border obstacles.
 */
export function computeExitPortals(input: ExitPortalInput): ExitPortal[] {
  const {
    frame,
    transform,
    mirrored = false,
    reflectionAxis = 0,
    wires,
    obstacles = [],
    covers = [],
    pointer = null,
    offScreenMargin = DEFAULT_OFF_SCREEN_MARGIN,
    edgeInset = DEFAULT_EDGE_INSET,
    clusterRadius = DEFAULT_CLUSTER_RADIUS,
    maxPerEdge = DEFAULT_MAX_PER_EDGE,
    obstacleClearance = DEFAULT_OBSTACLE_CLEARANCE,
    cornerPadding = DEFAULT_CORNER_PADDING
  } = input;

  if (!wires.length || frame.width <= 2 * edgeInset || frame.height <= 2 * edgeInset) return [];

  // Deduplicate off-screen partners by partnerId, keeping the closest visible-origin ray and unioning roles.
  const byPartner = new Map<string, {
    origin: PortalPoint;
    target: PortalPoint;
    distance: number;
    role: PortalRole;
    roles: Set<PortalRole>;
    partnerId: string;
    partnerName: string;
    partnerBounds: Bounds;
  }>();

  // A return button can cover the very address the preceding click brought into view.
  // Reuse the cached card boxes so the camera needs no extra DOM measurements.
  const cards: PortalRect[] = [];
  for (const wire of wires) {
    const fromFrame = layoutToFrame(wire.from, transform, mirrored, reflectionAxis);
    const card = wire.originBounds && boundsToFrame(wire.originBounds, transform, mirrored, reflectionAxis);
    if (card ? !isRectVisibleInFrame(card, frame) : !isPointInFrame(fromFrame, frame)) continue;

    const toFrame = layoutToFrame(wire.to, transform, mirrored, reflectionAxis);
    const partnerRect = boundsToFrame(wire.partnerBounds, transform, mirrored, reflectionAxis);
    if (!isPartnerOffScreen(toFrame, partnerRect, frame, offScreenMargin) || isSeenBelow(toFrame, frame, covers, offScreenMargin)) continue;

    if (card) cards.push(card);
    const distance = Math.hypot(toFrame.x - fromFrame.x, toFrame.y - fromFrame.y);
    const existing = byPartner.get(wire.partnerId);
    if (!existing) {
      byPartner.set(wire.partnerId, {
        origin: fromFrame,
        target: toFrame,
        distance,
        role: wire.role,
        roles: new Set([wire.role]),
        partnerId: wire.partnerId,
        partnerName: wire.partnerName,
        partnerBounds: wire.partnerBounds
      });
    } else {
      existing.roles.add(wire.role);
      if (distance < existing.distance) {
        existing.origin = fromFrame;
        existing.target = toFrame;
        existing.distance = distance;
        existing.role = wire.role;
      }
    }
  }

  if (!byPartner.size) return [];

  // Ray-box intersect each off-screen partner onto one of the 4 inset edges.
  const hitsByEdge = new Map<ViewEdge, EdgeHit[]>();
  for (const edge of VIEW_EDGES) hitsByEdge.set(edge, []);

  for (const entry of byPartner.values()) {
    const hit = rayBoxIntersect(entry.origin, entry.target, frame, edgeInset);
    if (!hit) continue;
    const horizontal = hit.edge === "top" || hit.edge === "bottom";
    const edgeLength = horizontal ? frame.width : frame.height;
    const minPos = Math.min(cornerPadding, edgeLength / 2);
    const maxPos = Math.max(edgeLength - cornerPadding, edgeLength / 2);
    const rawPos = horizontal ? hit.x : hit.y;
    const member: ExitPortalMember = {
      partnerId: entry.partnerId,
      partnerName: entry.partnerName,
      partnerBounds: entry.partnerBounds,
      role: entry.role,
      roles: roleList(entry.roles),
      distance: entry.distance
    };
    hitsByEdge.get(hit.edge)!.push({
      edge: hit.edge,
      pos: clamp(rawPos, minPos, maxPos),
      member
    });
  }

  const portals: ExitPortal[] = [];

  for (const edge of VIEW_EDGES) {
    const hits = hitsByEdge.get(edge)!;
    if (!hits.length) continue;

    const horizontal = edge === "top" || edge === "bottom";
    const edgeLength = horizontal ? frame.width : frame.height;
    // Side buttons near a corner must leave room for a top or bottom button.
    const corner = (side: ViewEdge): number => !horizontal && hitsByEdge.get(side)!.length
      ? Math.max(cornerPadding, edgeInset + 1.5 * pillHeight) : cornerPadding;
    const minPos = Math.min(corner("top"), edgeLength / 2);
    const maxPos = Math.max(edgeLength - corner("bottom"), edgeLength / 2);

    // Sort along edge and cluster hits within `clusterRadius` of the previous hit.
    hits.sort((a, b) => a.pos - b.pos || a.member.partnerId.localeCompare(b.member.partnerId));
    const clusters: EdgeCluster[] = [];
    for (const hit of hits) {
      const prev = clusters[clusters.length - 1];
      if (prev && hit.pos - prev.hits[prev.hits.length - 1].pos <= clusterRadius) {
        prev.hits.push(hit);
      } else {
        clusters.push({ hits: [hit], pos: hit.pos });
      }
    }

    const recomputeCentroid = (cluster: EdgeCluster): number => {
      const sum = cluster.hits.reduce((acc, h) => acc + h.pos, 0);
      return clamp(sum / cluster.hits.length, minPos, maxPos);
    };
    for (const cluster of clusters) cluster.pos = recomputeCentroid(cluster);

    // Cap per edge to `maxPerEdge` by merging the closest adjacent pair, preserving every partner.
    const mergeClosest = (): void => {
      let bestIndex = 0;
      let bestGap = Infinity;
      for (let i = 0; i < clusters.length - 1; i++) {
        const gap = clusters[i + 1].pos - clusters[i].pos;
        if (gap < bestGap) {
          bestGap = gap;
          bestIndex = i;
        }
      }
      const merged: EdgeCluster = {
        hits: [...clusters[bestIndex].hits, ...clusters[bestIndex + 1].hits],
        pos: 0
      };
      merged.pos = recomputeCentroid(merged);
      clusters.splice(bestIndex, 2, merged);
    };
    while (clusters.length > Math.max(1, maxPerEdge)) mergeClosest();

    // Keep every destination reachable. When the card fills the edge, let compact
    // buttons stand beside it. Merge neighbours only when even those would collide.
    const fixed = forbiddenForEdge(edge, frame, obstacles, obstacleClearance, edgeInset, pointer);
    const gap = (horizontal ? pillWidth : pillHeight) / 2 + 8;
    const clear = cards.length ? mergeIntervals([...fixed, ...forbiddenForEdge(edge, frame, cards, gap, edgeInset)]) : fixed;
    const place = (zones: readonly Interval[]): number[] | null =>
      separatePositions(clusters.map(c => c.pos), Math.max(clusterRadius, horizontal ? 52 : 28), minPos, maxPos, zones);
    let finalPositions = place(clear) ?? place(fixed);
    while (!finalPositions && clusters.length > 1) {
      mergeClosest();
      finalPositions = place(fixed);
    }
    if (!finalPositions) continue;
    for (let i = 0; i < clusters.length; i++) {
      const cluster = clusters[i];
      const pos = finalPositions[i];
      const members = cluster.hits
        .map(h => h.member)
        .sort((a, b) => a.distance - b.distance || a.partnerId.localeCompare(b.partnerId));
      const primary = members[0];
      const allRoles = new Set<PortalRole>();
      for (const member of members) for (const r of member.roles) allRoles.add(r);
      const { label, ariaLabel } = portalLabels(primary, members.length);

      const x = edge === "left" ? edgeInset : edge === "right" ? frame.width - edgeInset : pos;
      const y = edge === "top" ? edgeInset : edge === "bottom" ? frame.height - edgeInset : pos;

      const box = estimatedPillRect(edge, x, y);
      if (pointer && pointInsideRect(pointer, box, 12)) continue;

      // Bound the label without measuring DOM text. Two side buttons can face each
      // other, and adjacent buttons on a horizontal edge each get half the gap.
      let room = horizontal
        ? Math.min(2 * x, 2 * (frame.width - x), x - (finalPositions[i - 1] ?? -Infinity), (finalPositions[i + 1] ?? Infinity) - x)
        : (hitsByEdge.get(edge === "left" ? "right" : "left")!.length ? frame.width / 2 : frame.width) - edgeInset;
      for (const rect of [...cards, ...obstacles]) {
        if (rect.bottom <= box.top || rect.top >= box.bottom) continue;
        if (horizontal) room = Math.min(room, 2 * Math.max(rect.left - x, x - rect.right));
        else if (edge === "left" && rect.right > x) room = Math.min(room, rect.left - x);
        else if (edge === "right" && rect.left < x) room = Math.min(room, x - rect.right);
      }
      portals.push({
        labelWidth: clamp(Math.floor(room) - 4, 0, pillWidth),
        edge,
        x,
        y,
        role: primary.role,
        roles: roleList(allRoles),
        partnerId: primary.partnerId,
        partnerName: primary.partnerName,
        partnerBounds: primary.partnerBounds,
        partners: members,
        count: members.length,
        label,
        ariaLabel
      });
    }
  }

  return portals;
}

/** DOM controller for the 2D Local Map's off-screen directional exit portals. */
export interface ExitPortals {
  readonly element: HTMLElement;
  /**
   * Renders the current off-screen portals inside `frame`. When `portals` is empty and
   * `options.sticky` is true, holds previously shown portals clickable for
   * {@link PORTAL_HOVER_GRACE_MS} so the pointer can travel from a hovered card/row to the border.
   */
  update(portals: readonly ExitPortal[], frame: FramePlace, options?: { sticky?: boolean }): void;
  /** Immediately hides all portals and cancels any pending grace timer. */
  clear(): void;
  /** Removes the container and cancels all timers. */
  dispose(): void;
}

/** Mounts the exit-portal overlay inside `#view-map` at `z-index: 31` and wires click/grace behavior. */
export function createExitPortals(
  view: HTMLElement,
  onNavigate: (portal: ExitPortal) => void
): ExitPortals {
  const element = document.createElement("div");
  element.className = "map-exit-portals";
  element.setAttribute("role", "region");
  element.setAttribute("aria-label", "Off-screen connected files");
  element.hidden = true;

  let currentPortals: ExitPortal[] = [];
  let graceTimer = 0;
  let pointerInside = false;
  let focusInside = false;
  let pendingHide = false;

  const cancelGrace = (): void => {
    if (graceTimer) {
      window.clearTimeout(graceTimer);
      graceTimer = 0;
    }
  };

  const clearNow = (): void => {
    cancelGrace();
    pendingHide = false;
    if (!currentPortals.length && element.hidden) return;
    const hadFocus = element.contains(document.activeElement);
    currentPortals = [];
    element.replaceChildren();
    element.hidden = true;
    if (hadFocus) {
      (view.querySelector<HTMLElement>("#map-container") ?? view).focus?.({ preventScroll: true });
    }
  };

  const scheduleHide = (delayMs: number): void => {
    cancelGrace();
    pendingHide = true;
    if (pointerInside || focusInside) return;
    graceTimer = window.setTimeout(() => {
      graceTimer = 0;
      if (!pointerInside && !focusInside && pendingHide) clearNow();
    }, delayMs);
  };

  const onPointerEnter = (): void => {
    pointerInside = true;
    cancelGrace();
  };
  const onPointerLeave = (): void => {
    pointerInside = false;
    if (pendingHide && !focusInside) scheduleHide(PORTAL_LEAVE_GRACE_MS);
  };
  const onFocusIn = (): void => {
    focusInside = true;
    cancelGrace();
  };
  const onFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget;
    if (next instanceof Node && element.contains(next)) return;
    focusInside = false;
    if (pendingHide && !pointerInside) clearNow();
  };

  element.addEventListener("pointerenter", onPointerEnter);
  element.addEventListener("pointerleave", onPointerLeave);
  element.addEventListener("focusin", onFocusIn);
  element.addEventListener("focusout", onFocusOut);
  view.append(element);

  const renderPortals = (portals: readonly ExitPortal[], frame: FramePlace): void => {
    Object.assign(element.style, {
      left: `${frame.left}px`,
      top: `${frame.top}px`,
      width: `${frame.width}px`,
      height: `${frame.height}px`
    });
    currentPortals = [...portals];
    element.hidden = false;

    const existing = new Map<string, HTMLButtonElement>();
    for (const child of element.querySelectorAll<HTMLButtonElement>(":scope > .map-exit-portal")) {
      const key = child.dataset.portalKey;
      if (key) existing.set(key, child);
    }

    const fragment = document.createDocumentFragment();
    const kept = new Set<string>();

    for (const portal of portals) {
      const key = `${portal.edge}\0${portal.partnerId}`;
      kept.add(key);
      let button = existing.get(key);
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "map-exit-portal";
        button.dataset.portalKey = key;
        button.addEventListener("click", event => {
          event.stopPropagation();
          const active = currentPortals.find(p => `${p.edge}\0${p.partnerId}` === key);
          if (!active) return;
          clearNow();
          onNavigate(active);
        });
      }
      const compact = portal.labelWidth < minimumLabelWidth;
      button.toggleAttribute("data-compact", compact);
      button.style.maxWidth = compact ? "" : `${portal.labelWidth}px`;
      button.dataset.edge = portal.edge;
      button.dataset.role = portal.roles.length > 1 ? "both" : portal.role;
      button.dataset.partnerId = portal.partnerId;
      button.style.left = `${portal.x.toFixed(1)}px`;
      button.style.top = `${portal.y.toFixed(1)}px`;
      if (button.getAttribute("aria-label") !== portal.ariaLabel) {
        button.setAttribute("aria-label", portal.ariaLabel);
        button.title = portal.ariaLabel;
      }

      // Rebuild inner content only when signature changes to preserve hover/focus stability across frames.
      const sig = `${portal.edge}|${portal.roles.join(",")}|${portal.label}|${compact}`;
      if (button.dataset.sig !== sig) {
        button.dataset.sig = sig;
        const dots = portal.roles
          .map(r => `<span class="map-exit-portal__dot map-exit-portal__dot--${r}" aria-hidden="true"></span>`)
          .join("");
        const chevron = `<svg class="map-exit-portal__chevron" viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PORTAL_ARROWS[portal.edge]}"/></svg>`;
        const nameSpan = document.createElement("span");
        nameSpan.className = "map-exit-portal__name";
        nameSpan.textContent = portal.partnerName;
        button.innerHTML = portal.edge === "right" ? `${dots}` : `${chevron}${dots}`;
        button.append(nameSpan);
        if (portal.count > 1) {
          const moreSpan = document.createElement("span");
          moreSpan.className = "map-exit-portal__more";
          moreSpan.textContent = compact ? String(portal.count) : ` +${portal.count - 1}`;
          button.append(moreSpan);
        }
        if (portal.edge === "right") {
          button.insertAdjacentHTML("beforeend", chevron);
        }
      }
      if (!button.isConnected) fragment.append(button);
    }

    for (const [key, button] of existing) {
      if (!kept.has(key)) button.remove();
    }
    if (fragment.childNodes.length) element.append(fragment);
  };

  return {
    element,
    update(portals, frame, options) {
      if (portals.length > 0) {
        cancelGrace();
        pendingHide = false;
        renderPortals(portals, frame);
        return;
      }
      if (options?.sticky && currentPortals.length > 0) {
        // Keep existing portal pills clickable during the 450 ms hover-exit grace window.
        scheduleHide(PORTAL_HOVER_GRACE_MS);
        return;
      }
      clearNow();
    },
    clear() {
      clearNow();
    },
    dispose() {
      clearNow();
      element.removeEventListener("pointerenter", onPointerEnter);
      element.removeEventListener("pointerleave", onPointerLeave);
      element.removeEventListener("focusin", onFocusIn);
      element.removeEventListener("focusout", onFocusOut);
      element.remove();
    }
  };
}
