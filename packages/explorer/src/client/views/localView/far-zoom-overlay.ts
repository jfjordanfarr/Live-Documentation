/**
 * Pure-GPU far-zoom screen-space HUD and monotonic directory-handle layout for the 2D Local Map.
 *
 * Replaces CSS zoom-look breakpoints and DOM-reflowing `Files only` layouts with pure arithmetic driven from
 * cached unscaled map coordinates:
 * - Directory handles scale monotonically to match 11 px file captions while the strip allows, without clipping parent
 *   prefixes mid-word or colliding with neighbouring handles; once their screen font size drops below `8.4 px`,
 *   up to {@link DIR_PILL_MAX_COUNT} quiet screen-space directory pills (`[data-dir-pill]`) take over with hysteresis
 *   (returning to in-DOM handles at `>= 9.2 px`).
 * - Pinned cards gain crisp screen-space pills (`[data-pin-pill]`) below `PIN_PILL_THRESHOLD` (`k < 0.65`), matching
 *   3D's immediate pin salience across every zoom scale and palette.
 * - Schematic files and closed folders keep a readable name inside their own silhouette wherever it fits.
 *   Hover can show the full filename even on the smallest cards.
 * - Pure hysteresis helpers (`nextSchematicLod`, `nextDirectoryHudMode`) coordinate paint-only quiet schematic cards
 *   and HUD directory-pill handoff with zero mid-zoom reflow or threshold flicker.
 *
 * Pure layout math functions (`computeDirectoryHandleLayout`, `computeDirectoryPillPositions`,
 * `computePinPillPositions`, `nextSchematicLod`, `nextDirectoryHudMode`) are exported for unit testing with zero DOM
 * dependency.
 *
 * @module far-zoom-overlay
 */

import { chevronMarkup, HANDLE_BASE_FONT_PX, HANDLE_INDENT, HANDLE_LINE, HANDLE_STRIP, handleParts } from "./directory-handle";
import { withTransformReset, type Bounds, type Frame } from "./layout-measure";
import type { MapTransform } from "./types";
import { seamsOf } from "./word-seams";

/** One handover for all file names. A 17 px heading still reads at 11.05 px when the camera reaches 0.65. */
export const PIN_PILL_THRESHOLD = 0.65;

/** Target minimum screen font size (px) for visible directory handles across zoom levels. */
export const DIR_HANDLE_MIN_FONT_PX = 11;

/** Absolute minimum rendered screen font size (px) below which an extremely zoomed-out handle is culled. */
export const DIR_HANDLE_CULL_FONT_PX = 8.4;

/**
 * Maximum CSS scale factor applied to a directory handle row at far zoom (`20 * 3 = 60 px <= 60 px` strip height),
 * keeping every handle strictly inside its header strip with clean air above the first card below it.
 */
export const DIR_HANDLE_EXTREME_MAX_SCALE = 3;

/** Scale threshold above which secondary handle chrome (ancestry button, under-handle cell field) yields for room. */
export const DIR_HANDLE_FAR_CHROME_SCALE = 1.35;

/** Zoom scale above which 2D cards leave paint-only quiet schematic mode (hysteresis band prevents threshold flicker). */
export const SCHEMATIC_LOD_EXIT_SCALE = 0.67;

/** Maximum number of quiet screen-space directory pills rendered in `#map-hud` (ceiling, not quota). */
export const DIR_PILL_MAX_COUNT = 8;

/** Unquantized in-DOM handle screen font size (px) at or above which directory labels return from `#map-hud`. */
export const DIR_HANDLE_HUD_EXIT_FONT_PX = 9.2;

/** Default horizontal / vertical inset when clamping HUD pills inside the safe viewport. */
const PILL_SAFE_INSET = 8;

/** Estimated height (px) of a screen-space pin pill for overlap avoidance and clamping. */
const PIN_PILL_HEIGHT = 24;

/** Estimated height (px) of a quiet screen-space directory pill for overlap avoidance and clamping. */
const DIR_PILL_HEIGHT = 20;

/** Horizontal width bounds (px) for a quiet screen-space directory pill. */
const DIR_PILL_MIN_WIDTH = 44;
const DIR_PILL_MAX_WIDTH = 180;

/** Minimum projected membrane span (px) on either axis to qualify for a screen-space directory pill. */
const DIR_PILL_MIN_BAND_PX = 20;

/** Margin (px) kept between screen-space directory pills and existing HUD obstacles. */
const DIR_PILL_COLLISION_PAD = 4;

/** Horizontal screen-space margin (px) around cards and closed folders so pills clear protruding live sockets and hip pins. */
export const DIR_PILL_SOCKET_MARGIN_X = 6;

/** Padding (px) around a directory pill when counting sampled wire-point crossings. */
const DIR_PILL_WIRE_PAD = 2;

/** Gap bounds (px) for drawing a quiet hairline tether from an outside-band directory pill to its contour edge. */
const DIR_PILL_TETHER_MIN_GAP = 1;
const DIR_PILL_TETHER_SNUG_GAP = 18;
const DIR_PILL_TETHER_MAX_GAP = 48;

/** Map-unit fallback arc-length step and total cached segment cap for visible wire/conduit paths in `syncFromDom()`. */
const WIRE_SAMPLE_STEP_MAP = 120;
const WIRE_SAMPLE_MAX_SEGMENTS = 8000;
const WIRE_SAMPLE_SELECTOR = "path.connection-path:not(.self-loop):not(.returning), path.directory-conduit";
const SVG_NS = "http://www.w3.org/2000/svg";

/** Vertical clearance (px) placing a pin pill cleanly above its card's top border instead of overlapping its header row. */
const PIN_PILL_OFFSET = 4;

/** Vertical gap (px) between nudged overlapping pin pills. */
const PIN_PILL_GAP = 4;

/** Margin (px) kept between visible directory handle text boxes during collision culling. */
const HANDLE_COLLISION_PAD = 3;

/** Pre-measured whole-segment parent-path candidate for a directory handle. */
export interface ParentPathCandidate {
  text: string;
  width: number;
}

/** Cached unscaled map-space metrics for one `.local-directory-label`. */
export interface DirectoryHandleMetric {
  directory: string;
  left: number;
  top: number;
  width: number;
  depth: number;
  hasPinnedDescendant: boolean;
  /** Unscaled width of chevron + gap + leaf name (in CSS px at `dirScale = 1`). */
  leafWidth: number;
  /** Unscaled width of non-parent chrome (controls + inline cells/joined reserve) at reading scale. */
  controlsNear: number;
  /** Unscaled width of non-parent chrome at far scale (after ancestry/under-field yield). */
  controlsFar: number;
  /** Unscaled width of inline hub-folding Show/Fold pill at far scale (`--dir-joined`), when present. */
  joinedWidth?: number;
  /** Whole-segment parent candidates ordered longest-first (`"packages/explorer/src/"`, `"…/src/"`). */
  parentCandidates: readonly ParentPathCandidate[];
  /** Full unscaled left edge of the enclosing `.local-directory-band` membrane (defaults to `left` when absent). */
  bandLeft?: number;
  /** Full unscaled top edge of the enclosing `.local-directory-band` membrane (defaults to `top` when absent). */
  bandTop?: number;
  /** Full unscaled width of the enclosing `.local-directory-band` membrane (defaults to `width` when absent). */
  bandWidth?: number;
  /** Full unscaled height of the enclosing `.local-directory-band` membrane (used to rank largest bands for HUD pills). */
  bandHeight?: number;
  /** Whether this handle is the deepest rendered directory enclosing at least one pinned card. */
  isDeepestPinned?: boolean;
  /** Pre-measured width (px) for this directory's quiet screen-space HUD pill. */
  estimatedPillWidth?: number;
  /** Cached closed polygon vertices (unscaled map-space) of the rendered `.local-membrane-shape` contour. */
  contourPoints?: readonly ScreenPoint[];
}

/** Short hairline attachment from an outside-band directory pill edge `(x1, y1)` to its owning contour edge `(x2, y2)`. */
export interface DirectoryPillTether {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Positioned screen-space pill for one zoomed-out directory membrane inside `#map-hud`. */
export interface DirectoryPillPlacement {
  directory: string;
  label: string;
  left: number;
  top: number;
  width: number;
  tether?: DirectoryPillTether;
}

/** Computed per-frame visual state for one directory handle. */
export interface DirectoryHandlePlacement {
  directory: string;
  scale: number;
  farChrome: boolean;
  parentText: string;
  visible: boolean;
  joinedHidden: boolean;
  screenFontPx: number;
}

/** Cached unscaled map-space metrics for one pinned (or active schematic subject) card. */
export interface PinnedCardMetric {
  id: string;
  label: string;
  bounds: Bounds;
  isPrimary: boolean;
  /** True when this entry represents an unpinned active subject surfaced only while schematic LOD hides card titles. */
  isSubjectOnly?: boolean;
  estimatedPillWidth: number;
  /** Measured or estimated width of the compact icon-free internal schematic variant (`data-internal="true"`). */
  estimatedInternalPillWidth?: number;
  /** Cached unscaled map-space bounds of visible `.symbol-anchor` sockets on this card (guarded during internal placement). */
  socketBounds?: readonly Bounds[];
}

/** Screen-space viewport safe-area rectangle inside `#view-map` (coordinates relative to `#view-map`). */
export interface SafeRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Positioned screen-space pill for one pinned card. */
export interface PinPillPlacement {
  id: string;
  label: string;
  isPrimary: boolean;
  /** Left edge in `#view-map` CSS pixels. */
  left: number;
  /** Top edge in `#view-map` CSS pixels. */
  top: number;
  /** Estimated or measured width in CSS pixels (used for obstacle avoidance by directory handles). */
  width: number;
  /** True when placed inside its own schematic card using the compact internal pill variant (`data-internal="true"`). */
  internal?: boolean;
  /** Optional short hairline attachment emitted when displaced far from its pinned card (`> 10 px`). */
  tether?: DirectoryPillTether;
}

/** Axis-aligned rectangle in `#view-map` CSS pixels. */
export interface ScreenBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Point in `#view-map` CSS pixels (used for sampled wire-bundle soft avoidance). */
export interface ScreenPoint {
  x: number;
  y: number;
}

/** Line segment in `#view-map` CSS pixels (used for continuous wire-crossing soft avoidance). */
export interface ScreenSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const roundTenth = (value: number): number => Math.round(value * 10) / 10;

const CONTOUR_TOKEN_RE = /[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi;

const isSvgCommand = (token: string): boolean => /^[A-Za-z]$/.test(token);

/**
 * Flatten an SVG wire path `d` string (absolute `M`, `L`, `H`, `V`, `Q`, `C`, `Z` commands) into consecutive
 * polyline segments without arc-length chord shortcutting across sharp bends or tunneling past narrow pills.
 * Returns `null` if an unsupported SVG command appears so callers can fall back to `getPointAtLength()`.
 */
export function parseWireSegments(d: string): ScreenSegment[] | null {
  const tokens = d.match(CONTOUR_TOKEN_RE);
  if (!tokens?.length) return [];
  const segments: ScreenSegment[] = [];
  const pushSeg = (x1: number, y1: number, x2: number, y2: number): void => {
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2)) return;
    if (Math.abs(x2 - x1) <= 0.01 && Math.abs(y2 - y1) <= 0.01) return;
    segments.push({ x1, y1, x2, y2 });
  };
  let i = 0;
  let cmd = "";
  let hasCur = false;
  let curX = 0;
  let curY = 0;
  let startX = 0;
  let startY = 0;
  while (i < tokens.length) {
    const token = tokens[i];
    if (isSvgCommand(token)) {
      cmd = token;
      i += 1;
      if (cmd === "Z" || cmd === "z") {
        if (hasCur) {
          pushSeg(curX, curY, startX, startY);
          curX = startX;
          curY = startY;
        }
        cmd = "";
        continue;
      }
      if (cmd !== "M" && cmd !== "L" && cmd !== "H" && cmd !== "V" && cmd !== "Q" && cmd !== "C") return null;
      continue;
    }
    if (cmd === "M") {
      if (i + 1 >= tokens.length) break;
      curX = Number(tokens[i]);
      curY = Number(tokens[i + 1]);
      startX = curX;
      startY = curY;
      hasCur = Number.isFinite(curX) && Number.isFinite(curY);
      i += 2;
      cmd = "L";
    } else if (cmd === "L") {
      if (i + 1 >= tokens.length || !hasCur) break;
      const nx = Number(tokens[i]);
      const ny = Number(tokens[i + 1]);
      i += 2;
      pushSeg(curX, curY, nx, ny);
      curX = nx;
      curY = ny;
    } else if (cmd === "H") {
      if (!hasCur) break;
      const nx = Number(tokens[i]);
      i += 1;
      pushSeg(curX, curY, nx, curY);
      curX = nx;
    } else if (cmd === "V") {
      if (!hasCur) break;
      const ny = Number(tokens[i]);
      i += 1;
      pushSeg(curX, curY, curX, ny);
      curY = ny;
    } else if (cmd === "Q") {
      if (i + 3 >= tokens.length || !hasCur) break;
      const cx = Number(tokens[i]);
      const cy = Number(tokens[i + 1]);
      const ex = Number(tokens[i + 2]);
      const ey = Number(tokens[i + 3]);
      i += 4;
      let px = curX;
      let py = curY;
      const steps = Math.abs(ex - curX) + Math.abs(ey - curY) > 600 ? 4 : 2;
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        const mt = 1 - t;
        const nx = mt * mt * curX + 2 * mt * t * cx + t * t * ex;
        const ny = mt * mt * curY + 2 * mt * t * cy + t * t * ey;
        pushSeg(px, py, nx, ny);
        px = nx;
        py = ny;
      }
      curX = ex;
      curY = ey;
    } else if (cmd === "C") {
      if (i + 5 >= tokens.length || !hasCur) break;
      const c1x = Number(tokens[i]);
      const c1y = Number(tokens[i + 1]);
      const c2x = Number(tokens[i + 2]);
      const c2y = Number(tokens[i + 3]);
      const ex = Number(tokens[i + 4]);
      const ey = Number(tokens[i + 5]);
      i += 6;
      let px = curX;
      let py = curY;
      const steps = Math.abs(ex - curX) + Math.abs(ey - curY) > 600 ? 6 : 4;
      for (let s = 1; s <= steps; s += 1) {
        const t = s / steps;
        const mt = 1 - t;
        const nx = mt * mt * mt * curX + 3 * mt * mt * t * c1x + 3 * mt * t * t * c2x + t * t * t * ex;
        const ny = mt * mt * mt * curY + 3 * mt * mt * t * c1y + 3 * mt * t * t * c2y + t * t * t * ey;
        pushSeg(px, py, nx, ny);
        px = nx;
        py = ny;
      }
      curX = ex;
      curY = ey;
    } else {
      return null;
    }
  }
  return segments;
}

/**
 * Parse a closed `membranePath()` SVG `d` string (absolute `M`, `L`, `Q`, `Z` commands) into ordered polygon
 * vertices, inserting each quadratic corner's exact `t = 0.5` midpoint so rounded corners stay true to the stroke.
 */
export function parseContourPath(d: string): ScreenPoint[] {
  const tokens = d.match(CONTOUR_TOKEN_RE);
  if (!tokens?.length) return [];
  const points: ScreenPoint[] = [];
  const pushPoint = (x: number, y: number): void => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const last = points[points.length - 1];
    if (last && Math.abs(last.x - x) <= 0.01 && Math.abs(last.y - y) <= 0.01) return;
    points.push({ x, y });
  };
  const isCommand = isSvgCommand;
  let i = 0;
  let cmd = "";
  while (i < tokens.length) {
    const token = tokens[i];
    if (isCommand(token)) {
      cmd = token;
      i += 1;
      if (cmd === "Z" || cmd === "z") break;
      continue;
    }
    if (cmd === "M" || cmd === "L") {
      if (i + 1 >= tokens.length) break;
      pushPoint(Number(tokens[i]), Number(tokens[i + 1]));
      i += 2;
      if (cmd === "M") cmd = "L";
    } else if (cmd === "Q") {
      if (i + 3 >= tokens.length) break;
      const cx = Number(tokens[i]);
      const cy = Number(tokens[i + 1]);
      const ex = Number(tokens[i + 2]);
      const ey = Number(tokens[i + 3]);
      i += 4;
      const prev = points[points.length - 1];
      if (prev) pushPoint(0.25 * prev.x + 0.5 * cx + 0.25 * ex, 0.25 * prev.y + 0.5 * cy + 0.25 * ey);
      pushPoint(ex, ey);
    } else {
      i += 1;
    }
  }
  if (points.length > 1) {
    const first = points[0];
    const last = points[points.length - 1];
    if (Math.abs(first.x - last.x) <= 0.01 && Math.abs(first.y - last.y) <= 0.01) points.pop();
  }
  return points;
}

function pointInPolygon(x: number, y: number, poly: readonly ScreenPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Liang-Barsky clip returning the maximum x coordinate of the portion of `(x1, y1) -> (x2, y2)` inside `box`,
 * or `Number.NaN` when disjoint.
 */
function clipSegmentMaxX(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  box: ScreenBox,
  tMinInit = 0.01,
  tMaxInit = 0.99,
  strict = true
): number {
  // Most sampled wire segments miss a label by a wide margin. Keep exact edge contact for clipping.
  if (x1 < box.left && x2 < box.left || x1 > box.right && x2 > box.right
    || y1 < box.top && y2 < box.top || y1 > box.bottom && y2 > box.bottom) return Number.NaN;
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = tMinInit;
  let t1 = tMaxInit;
  const eps = strict ? 1e-4 : 0;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return strict ? q > eps : q >= 0;
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };
  if (
    clip(-dx, x1 - box.left)
    && clip(dx, box.right - x1)
    && clip(-dy, y1 - box.top)
    && clip(dy, box.bottom - y1)
    && (strict ? t1 > t0 + 1e-6 : t1 >= t0)
  ) {
    return Math.max(x1 + dx * t0, x1 + dx * t1);
  }
  return Number.NaN;
}

function segmentIntersectsBox(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  box: ScreenBox,
  tMinInit = 0.01,
  tMaxInit = 0.99,
  strict = true
): boolean {
  return !Number.isNaN(clipSegmentMaxX(x1, y1, x2, y2, box, tMinInit, tMaxInit, strict));
}

interface SegmentLink {
  dist: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  orthogonal: boolean;
}

function clampCoord(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function closestPillToSegment(pill: ScreenBox, a: ScreenPoint, b: ScreenPoint): SegmentLink {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-8) {
    const x1 = clampCoord(a.x, pill.left, pill.right);
    const y1 = clampCoord(a.y, pill.top, pill.bottom);
    return { dist: Math.hypot(a.x - x1, a.y - y1), x1, y1, x2: a.x, y2: a.y, orthogonal: false };
  }
  if (Math.abs(dy) <= 0.05) {
    const sy = (a.y + b.y) * 0.5;
    const sMin = Math.min(a.x, b.x);
    const sMax = Math.max(a.x, b.x);
    const ovMin = Math.max(pill.left, sMin);
    const ovMax = Math.min(pill.right, sMax);
    const y1 = clampCoord(sy, pill.top, pill.bottom);
    if (ovMin <= ovMax) {
      const x = (ovMin + ovMax) * 0.5;
      return { dist: Math.abs(sy - y1), x1: x, y1, x2: x, y2: sy, orthogonal: true };
    }
    const x2 = pill.right < sMin ? sMin : sMax;
    const x1 = clampCoord(x2, pill.left, pill.right);
    return { dist: Math.hypot(x2 - x1, sy - y1), x1, y1, x2, y2: sy, orthogonal: false };
  }
  if (Math.abs(dx) <= 0.05) {
    const sx = (a.x + b.x) * 0.5;
    const sMin = Math.min(a.y, b.y);
    const sMax = Math.max(a.y, b.y);
    const ovMin = Math.max(pill.top, sMin);
    const ovMax = Math.min(pill.bottom, sMax);
    const x1 = clampCoord(sx, pill.left, pill.right);
    if (ovMin <= ovMax) {
      const y = (ovMin + ovMax) * 0.5;
      return { dist: Math.abs(sx - x1), x1, y1: y, x2: sx, y2: y, orthogonal: true };
    }
    const y2 = pill.bottom < sMin ? sMin : sMax;
    const y1 = clampCoord(y2, pill.top, pill.bottom);
    return { dist: Math.hypot(sx - x1, y2 - y1), x1, y1, x2: sx, y2, orthogonal: false };
  }
  if (segmentIntersectsBox(a.x, a.y, b.x, b.y, pill, 0, 1, false)) {
    return { dist: 0, x1: a.x, y1: a.y, x2: a.x, y2: a.y, orthogonal: false };
  }
  let best: SegmentLink | null = null;
  const consider = (x1: number, y1: number, x2: number, y2: number): void => {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    if (!best || dist < best.dist) best = { dist, x1, y1, x2, y2, orthogonal: false };
  };
  consider(clampCoord(a.x, pill.left, pill.right), clampCoord(a.y, pill.top, pill.bottom), a.x, a.y);
  consider(clampCoord(b.x, pill.left, pill.right), clampCoord(b.y, pill.top, pill.bottom), b.x, b.y);
  for (const cx of [pill.left, pill.right]) {
    for (const cy of [pill.top, pill.bottom]) {
      const t = clampCoord(((cx - a.x) * dx + (cy - a.y) * dy) / lenSq, 0, 1);
      consider(cx, cy, a.x + dx * t, a.y + dy * t);
    }
  }
  return best!;
}

type ResolvedTether =
  | { status: "inside" }
  | { status: "tethered"; gap: number; tether: DirectoryPillTether }
  | { status: "unreachable" };

function resolvePillTether(
  pill: ScreenBox,
  contourPoly: readonly ScreenPoint[] | null,
  fallbackBox: ScreenBox
): ResolvedTether {
  if (contourPoly && contourPoly.length >= 3) {
    let best: SegmentLink | null = null;
    for (let i = 0; i < contourPoly.length; i += 1) {
      const cand = closestPillToSegment(pill, contourPoly[i], contourPoly[(i + 1) % contourPoly.length]);
      if (cand.dist <= DIR_PILL_TETHER_MIN_GAP) return { status: "inside" };
      if (
        !best
        || cand.dist < best.dist - 0.05
        || (Math.abs(cand.dist - best.dist) <= 0.05 && cand.orthogonal && !best.orthogonal)
      ) {
        best = cand;
      }
    }
    const midX = (pill.left + pill.right) * 0.5;
    const midY = (pill.top + pill.bottom) * 0.5;
    if (pointInPolygon(midX, midY, contourPoly)) return { status: "inside" };
    const v0 = contourPoly[0];
    if (v0.x >= pill.left && v0.x <= pill.right && v0.y >= pill.top && v0.y <= pill.bottom) return { status: "inside" };
    if (!best || best.dist > DIR_PILL_TETHER_MAX_GAP) return { status: "unreachable" };
    return {
      status: "tethered",
      gap: best.dist,
      tether: { x1: roundTenth(best.x1), y1: roundTenth(best.y1), x2: roundTenth(best.x2), y2: roundTenth(best.y2) }
    };
  }
  const gapLeft = pill.right < fallbackBox.left ? fallbackBox.left - pill.right : 0;
  const gapRight = pill.left > fallbackBox.right ? pill.left - fallbackBox.right : 0;
  const gapTop = pill.bottom < fallbackBox.top ? fallbackBox.top - pill.bottom : 0;
  const gapBottom = pill.top > fallbackBox.bottom ? pill.top - fallbackBox.bottom : 0;
  const gap = Math.hypot(gapLeft || gapRight, gapTop || gapBottom);
  if (gap <= DIR_PILL_TETHER_MIN_GAP) return { status: "inside" };
  if (gap > DIR_PILL_TETHER_MAX_GAP) return { status: "unreachable" };
  const x1 = gapLeft ? pill.right : gapRight ? pill.left : (Math.max(pill.left, fallbackBox.left) + Math.min(pill.right, fallbackBox.right)) / 2;
  const x2 = gapLeft ? fallbackBox.left : gapRight ? fallbackBox.right : x1;
  const y1 = gapTop ? pill.bottom : gapBottom ? pill.top : (Math.max(pill.top, fallbackBox.top) + Math.min(pill.bottom, fallbackBox.bottom)) / 2;
  const y2 = gapTop ? fallbackBox.top : gapBottom ? fallbackBox.bottom : y1;
  return {
    status: "tethered",
    gap,
    tether: { x1: roundTenth(x1), y1: roundTenth(y1), x2: roundTenth(x2), y2: roundTenth(y2) }
  };
}

/** Project unscaled map-space bounds into `#view-map` screen-space avoidance coordinates with an optional horizontal socket margin. */
export function projectAvoidBox(bounds: Bounds, camera: MapTransform, marginX = 0): ScreenBox {
  const k = Math.max(camera.k, 1e-4);
  return {
    left: camera.x + bounds.left * k - marginX,
    top: camera.y + bounds.top * k,
    right: camera.x + bounds.right * k + marginX,
    bottom: camera.y + bounds.bottom * k
  };
}

function boxesOverlap(a: ScreenBox, b: ScreenBox, pad: number): boolean {
  return a.left < b.right + pad && a.right + pad > b.left && a.top < b.bottom + pad && a.bottom + pad > b.top;
}

function boxOverlapArea(a: ScreenBox, b: ScreenBox, pad: number): number {
  const w = Math.min(a.right, b.right) + pad - Math.max(a.left, b.left);
  if (w <= 0) return 0;
  const h = Math.min(a.bottom, b.bottom) + pad - Math.max(a.top, b.top);
  return h > 0 ? w * h : 0;
}

/** Return whether 2D cards should render in paint-only quiet schematic mode with hysteresis across `0.65..0.67`. */
export function nextSchematicLod(scale: number, currentlySchematic: boolean): boolean {
  return currentlySchematic ? scale <= SCHEMATIC_LOD_EXIT_SCALE : scale < PIN_PILL_THRESHOLD;
}

/**
 * Return whether zoomed-out directory labels should hand off from in-DOM handles to `#map-hud` directory pills.
 *
 * Uses unquantized handle font size with hysteresis (`< 8.4 px` enters HUD, `>= 9.2 px` returns to in-DOM) so labels
 * never flicker across the `k ≈ 0.187..0.204` cliff or oscillate on `0.02` CSS `--dir-scale` rounding steps.
 */
export function nextDirectoryHudMode(cameraK: number, currentlyHud: boolean): boolean {
  const k = Math.max(cameraK, 1e-4);
  const rawScale = Math.min(DIR_HANDLE_EXTREME_MAX_SCALE, Math.max(1, DIR_HANDLE_MIN_FONT_PX / (HANDLE_BASE_FONT_PX * k)));
  const rawScreenFontPx = HANDLE_BASE_FONT_PX * rawScale * k;
  return currentlyHud
    ? rawScreenFontPx < DIR_HANDLE_HUD_EXIT_FONT_PX - 1e-4
    : rawScreenFontPx < DIR_HANDLE_CULL_FONT_PX;
}

/** Disambiguate directory pill labels by prepending one parent segment only when two directories share a leaf name. */
export function directoryPillLabels(directories: readonly string[]): Map<string, string> {
  const partsByDir = new Map<string, string[]>();
  const depthByDir = new Map<string, number>();
  for (const dir of directories) {
    if (partsByDir.has(dir)) continue;
    const parts = dir.split("/").filter(Boolean);
    partsByDir.set(dir, parts);
    depthByDir.set(dir, 1);
  }
  const labelFor = (dir: string): string => {
    const parts = partsByDir.get(dir) ?? [];
    if (!parts.length) return handleParts(dir).leaf || dir;
    const take = Math.min(parts.length, depthByDir.get(dir) ?? 1);
    return parts.slice(parts.length - take).join("/");
  };
  let changed = true;
  while (changed) {
    changed = false;
    const groups = new Map<string, string[]>();
    for (const dir of partsByDir.keys()) {
      const label = labelFor(dir);
      (groups.get(label) ?? groups.set(label, []).get(label)!).push(dir);
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      for (const dir of group) {
        const parts = partsByDir.get(dir)!;
        const current = depthByDir.get(dir)!;
        if (current < parts.length) {
          depthByDir.set(dir, current + 1);
          changed = true;
        }
      }
    }
  }
  return new Map([...partsByDir.keys()].map(dir => [dir, labelFor(dir)]));
}

function isDescendantDirectory(child: string, ancestor: string): boolean {
  return child.length > ancestor.length && child.startsWith(`${ancestor}/`);
}

function parentDirectoryOf(directory: string): string {
  const slash = directory.lastIndexOf("/");
  return slash > 0 ? directory.slice(0, slash) : "";
}

/**
 * Project up to `maxCount` (ceiling, not quota) quiet, non-overlapping screen-space directory pills anchored to their
 * membranes. Suppresses redundant single-child ancestor handles, prioritizes the deepest distinguishable directory
 * enclosing each pin, fills remaining slots with substantial sibling bands by area (then broad multi-child ancestors),
 * anchors the primary probe to the handle's own top (`metric.top`, avoiding stepped-membrane cutouts above the first
 * column), hard-rejects collisions with `obstacles` (pin pills and already-placed sibling pills) or outside `safe`,
 * and scores remaining probes lexicographically:
 * 1. Primary soft-avoid overlap (`softAvoid`: projected pinned cards).
 * 2. Secondary soft-avoid overlap (`secondarySoftAvoid`: projected unpinned schematic cards and collapsed folders).
 * 3. Sampled wire-bundle hits (`wirePoints` / continuous `wireSegments` along visible wires and conduits).
 * 4. Foreign sibling-band overlap (for outside-band probes only, keeping names attached to their own contour).
 *
 * When every in-band probe touches a primary/secondary soft-avoid box or a wire, probes just outside the band's
 * four edges (nudging slightly outward for protruding socket margins, always within `safe`) and emits a short `tether`
 * back to the owning contour edge when placed outside-band.
 */
export function computeDirectoryPillPositions(
  handles: readonly DirectoryHandleMetric[],
  camera: MapTransform,
  frame: Frame,
  safe: SafeRect,
  obstacles: readonly ScreenBox[] = [],
  maxCount: number = DIR_PILL_MAX_COUNT,
  softAvoid: readonly ScreenBox[] = [],
  secondarySoftAvoid: readonly ScreenBox[] = [],
  wirePoints: readonly ScreenPoint[] = [],
  wireSegments: readonly ScreenSegment[] = []
): DirectoryPillPlacement[] {
  if (!handles.length || maxCount <= 0 || frame.width <= 0 || frame.height <= 0) return [];
  const k = Math.max(camera.k, 1e-4);
  const minLeft = safe.left + PILL_SAFE_INSET;
  const maxRight = Math.max(minLeft + DIR_PILL_MIN_WIDTH, safe.right - PILL_SAFE_INSET);
  const minTop = safe.top + PILL_SAFE_INSET;
  const maxBottom = Math.max(minTop + DIR_PILL_HEIGHT, safe.bottom - PILL_SAFE_INSET);
  // Compute disambiguated labels across all handles (including suppressed single-child ancestors like `engine/src`) so
  // surviving generic leaves such as `packages/stored-form/src` retain informative `stored-form/src` context.
  const labels = directoryPillLabels(handles.map(h => h.directory));

  const handleDirs = new Set(handles.map(h => h.directory));
  const directChildCount = new Map<string, number>();
  for (const dir of handleDirs) {
    let ancestor = parentDirectoryOf(dir);
    while (ancestor) {
      if (handleDirs.has(ancestor)) {
        directChildCount.set(ancestor, (directChildCount.get(ancestor) ?? 0) + 1);
        break;
      }
      ancestor = parentDirectoryOf(ancestor);
    }
  }

  const deepestPinned = new Set<string>();
  const hasExplicitDeepest = handles.some(h => h.isDeepestPinned === true);
  if (hasExplicitDeepest) {
    for (const h of handles) if (h.isDeepestPinned) deepestPinned.add(h.directory);
  } else {
    for (const h of handles) {
      if (!h.hasPinnedDescendant) continue;
      if (!handles.some(other => other.hasPinnedDescendant && isDescendantDirectory(other.directory, h.directory))) {
        deepestPinned.add(h.directory);
      }
    }
  }

  const pinnedAncestors = new Set<string>();
  for (const dir of deepestPinned) {
    let ancestor = parentDirectoryOf(dir);
    while (ancestor) {
      if (handleDirs.has(ancestor)) pinnedAncestors.add(ancestor);
      ancestor = parentDirectoryOf(ancestor);
    }
  }

  const tierOf = (dir: string): number => (deepestPinned.has(dir) ? 0 : pinnedAncestors.has(dir) ? 2 : 1);
  const areaOf = (h: DirectoryHandleMetric): number => (h.bandWidth ?? h.width) * (h.bandHeight ?? h.width * 0.5);

  const candidates = handles.filter(h => !((directChildCount.get(h.directory) ?? 0) === 1 && !deepestPinned.has(h.directory)));
  const ranked = candidates.sort((a, b) => {
    const tierDiff = tierOf(a.directory) - tierOf(b.directory);
    if (tierDiff !== 0) return tierDiff;
    if (tierOf(a.directory) === 2 && a.depth !== b.depth) return a.depth - b.depth;
    const areaDiff = areaOf(b) - areaOf(a);
    if (Math.abs(areaDiff) > 1) return areaDiff;
    if (Math.abs(a.top - b.top) > 1) return a.top - b.top;
    if (Math.abs(a.left - b.left) > 1) return a.left - b.left;
    return a.directory < b.directory ? -1 : a.directory > b.directory ? 1 : 0;
  });

  const placed: ScreenBox[] = [...obstacles];
  const avoidLists: ReadonlyArray<readonly ScreenBox[]> = softAvoid.length && secondarySoftAvoid.length
    ? [softAvoid, secondarySoftAvoid]
    : softAvoid.length
      ? [softAvoid]
      : secondarySoftAvoid.length
        ? [secondarySoftAvoid]
        : [];
  const allLists: ReadonlyArray<readonly ScreenBox[]> = [placed, ...avoidLists];
  const bandBoxes: Array<{ directory: string; box: ScreenBox }> = [];
  if (avoidLists.length || wirePoints.length || wireSegments.length || handles.some(h => (h.contourPoints?.length ?? 0) >= 3)) {
    for (const h of handles) {
      const bw = (h.bandWidth ?? h.width) * k;
      const bh = (h.bandHeight ?? HANDLE_LINE * 4) * k;
      const bl = camera.x + (h.bandLeft ?? h.left) * k;
      const bt = camera.y + (h.bandTop ?? h.top) * k;
      if (bw > 0 && bh > 0) bandBoxes.push({ directory: h.directory, box: { left: bl, top: bt, right: bl + bw, bottom: bt + bh } });
    }
  }
  const result: DirectoryPillPlacement[] = [];
  const makeBox = (left: number, top: number, width: number): ScreenBox => ({
    left,
    top,
    right: left + width,
    bottom: top + DIR_PILL_HEIGHT
  });

  for (const metric of ranked) {
    if (result.length >= maxCount) break;
    const bandW = (metric.bandWidth ?? metric.width) * k;
    const bandH = (metric.bandHeight ?? HANDLE_LINE * 4) * k;
    const bandLeft = camera.x + (metric.bandLeft ?? metric.left) * k;
    const bandTop = camera.y + (metric.bandTop ?? metric.top) * k;
    const bandRight = bandLeft + bandW;
    const bandBottom = bandTop + bandH;
    if (bandRight < 0 || bandLeft > frame.width || bandBottom < 0 || bandTop > frame.height) continue;
    if (bandW < DIR_PILL_MIN_BAND_PX && bandH < DIR_PILL_MIN_BAND_PX) continue;

    const label = labels.get(metric.directory) ?? metric.directory;
    const rawWidth = metric.estimatedPillWidth ?? Math.max(DIR_PILL_MIN_WIDTH, Math.min(DIR_PILL_MAX_WIDTH, Math.ceil(label.length * 6.4 + 26)));
    const width = Math.min(rawWidth, maxRight - minLeft);
    // Clamp inside the band's screen width whenever it fits so the pill never overhangs past its folder's right edge.
    const fitsBandWidth = bandW >= width;
    const safeMaxLeft = maxRight - width;
    const rawMinX = fitsBandWidth ? Math.max(minLeft, bandLeft) : Math.max(minLeft, Math.min(bandLeft, safeMaxLeft));
    const rawMaxX = fitsBandWidth ? Math.min(safeMaxLeft, bandRight - width) : rawMinX;
    const bxMin = rawMinX <= rawMaxX ? rawMinX : Math.max(minLeft, Math.min(bandLeft, safeMaxLeft));
    const bxMax = rawMinX <= rawMaxX ? rawMaxX : bxMin;
    const clampY = (y: number): number => Math.max(minTop, Math.min(y, maxBottom - DIR_PILL_HEIGHT));
    // Anchor on the label's own column top (`metric.top`) rather than `bandTop` (`min` across stepped columns), so
    // an L-shaped/stepped membrane never plants its pill in an empty cutout above its leftmost column.
    const rawTop = camera.y + metric.top * k;
    const topY = clampY(rawTop);
    const isStepped = metric.bandTop !== undefined && metric.top - metric.bandTop > HANDLE_STRIP * 0.5;
    const steppedBandTop = isStepped ? clampY(bandTop) : topY;
    const bottomY = clampY(bandBottom - DIR_PILL_HEIGHT);
    const spanX = bxMax - bxMin;
    let localWirePoints: readonly ScreenPoint[] = wirePoints;
    let localWireSegments: readonly ScreenSegment[] = wireSegments;
    if (wirePoints.length || wireSegments.length) {
      const reachX = width + DIR_PILL_COLLISION_PAD + DIR_PILL_SOCKET_MARGIN_X + DIR_PILL_WIRE_PAD + 4;
      const reachY = DIR_PILL_HEIGHT + DIR_PILL_COLLISION_PAD + DIR_PILL_WIRE_PAD + 4;
      const wMinX = Math.min(bandLeft, bxMin) - reachX;
      const wMaxX = Math.max(bandRight, bxMax + width) + reachX;
      const wMinY = Math.min(bandTop, topY) - reachY;
      const wMaxY = Math.max(bandBottom, bottomY + DIR_PILL_HEIGHT) + reachY;
      if (wirePoints.length) {
        const filtered: ScreenPoint[] = [];
        for (const wp of wirePoints) {
          if (wp.x >= wMinX && wp.x <= wMaxX && wp.y >= wMinY && wp.y <= wMaxY) filtered.push(wp);
        }
        localWirePoints = filtered;
      }
      if (wireSegments.length) {
        const filtered: ScreenSegment[] = [];
        for (const seg of wireSegments) {
          if (Math.max(seg.x1, seg.x2) >= wMinX && Math.min(seg.x1, seg.x2) <= wMaxX
            && Math.max(seg.y1, seg.y2) >= wMinY && Math.min(seg.y1, seg.y2) <= wMaxY) {
            filtered.push(seg);
          }
        }
        localWireSegments = filtered;
      }
    }
    const hasLocalWires = localWirePoints.length > 0 || localWireSegments.length > 0;

    const pushNudgeRight = (
      lists: ReadonlyArray<readonly ScreenBox[]>,
      rowY: number,
      startX: number,
      maxX: number,
      target: Array<[number, number]>
    ): void => {
      let x = startX;
      for (let step = 0; step < 6; step += 1) {
        const box = makeBox(x, rowY, width);
        let next = -1;
        for (const list of lists) {
          for (const blocker of list) {
            if (boxesOverlap(blocker, box, DIR_PILL_COLLISION_PAD)) {
              const candidate = blocker.right + DIR_PILL_COLLISION_PAD;
              if (candidate > next) next = candidate;
            }
          }
        }
        if (next <= x + 0.1 || next > maxX) break;
        target.push([next, rowY]);
        x = next;
      }
    };

    const pushRowProbes = (target: Array<[number, number]>, rowY: number, rowMinX: number, rowMaxX: number): void => {
      target.push([rowMinX, rowY]);
      const span = rowMaxX - rowMinX;
      if (span <= 2) return;
      pushNudgeRight([placed], rowY, rowMinX, rowMaxX, target);
      if (softAvoid.length) pushNudgeRight([placed, softAvoid], rowY, rowMinX, rowMaxX, target);
      if (secondarySoftAvoid.length) pushNudgeRight(allLists, rowY, rowMinX, rowMaxX, target);
      const fractions = hasLocalWires ? [0.25, 0.5, 0.75, 1, 0.125, 0.375, 0.625, 0.875] : [0.25, 0.5, 0.75, 1];
      for (const fraction of fractions) target.push([rowMinX + span * fraction, rowY]);
      if (hasLocalWires) {
        // Step just past thin wire crossings or narrow bundles encountered at the start or midpoint of the row.
        const wTop = rowY - DIR_PILL_WIRE_PAD;
        const wBottom = rowY + DIR_PILL_HEIGHT + DIR_PILL_WIRE_PAD;
        for (const seed of [rowMinX, rowMinX + span * 0.5]) {
          let x = seed;
          for (let step = 0; step < 3; step += 1) {
            let maxWireX = -1;
            const wLeft = x - DIR_PILL_WIRE_PAD;
            const wRight = x + width + DIR_PILL_WIRE_PAD;
            for (const wp of localWirePoints) {
              if (wp.y >= wTop && wp.y <= wBottom && wp.x >= wLeft && wp.x <= wRight && wp.x > maxWireX) {
                maxWireX = wp.x;
              }
            }
            if (localWireSegments.length) {
              const probePad: ScreenBox = { left: wLeft, top: wTop, right: wRight, bottom: wBottom };
              for (const seg of localWireSegments) {
                const hitX = clipSegmentMaxX(seg.x1, seg.y1, seg.x2, seg.y2, probePad, 0, 1, false);
                if (!Number.isNaN(hitX) && hitX > maxWireX) maxWireX = hitX;
              }
            }
            const next = maxWireX + DIR_PILL_WIRE_PAD + 0.5;
            if (maxWireX < 0 || next <= x + 0.1 || next > rowMaxX) break;
            target.push([next, rowY]);
            x = next;
          }
        }
      }
    };

    const probes: Array<[number, number]> = [];
    pushRowProbes(probes, topY, bxMin, bxMax);
    if (steppedBandTop !== topY && spanX > 2) {
      const rightStart = bxMin + spanX * 0.5;
      for (const fraction of [0.5, 0.75, 1]) probes.push([bxMin + spanX * fraction, steppedBandTop]);
      if (avoidLists.length) pushNudgeRight(allLists, steppedBandTop, rightStart, bxMax, probes);
    }
    if (bandH >= DIR_PILL_HEIGHT + 8 && bottomY !== topY) {
      pushRowProbes(probes, bottomY, bxMin, bxMax);
    }

    const contourScreen: ScreenPoint[] | null = metric.contourPoints && metric.contourPoints.length >= 3
      ? metric.contourPoints.map(pt => ({ x: camera.x + pt.x * k, y: camera.y + pt.y * k }))
      : null;
    // On stepped contours without cached polygon vertices, anchor left-half pills to column 0's `rawTop`
    // rather than treating the empty cutout above column 0 as interior contour area.
    const fallbackContourBox = (pillBox: ScreenBox): ScreenBox => ({
      left: bandLeft,
      top: isStepped && pillBox.right <= bandLeft + bandW * 0.5 + 1 ? rawTop : bandTop,
      right: bandRight,
      bottom: bandBottom
    });
    let cachedForeignBands: readonly ScreenBox[] | null = null;
    const getForeignBands = (): readonly ScreenBox[] => {
      if (!cachedForeignBands) {
        cachedForeignBands = bandBoxes
          .filter(entry =>
            entry.directory !== metric.directory
            && !isDescendantDirectory(metric.directory, entry.directory)
            && !isDescendantDirectory(entry.directory, metric.directory)
          )
          .map(entry => entry.box);
      }
      return cachedForeignBands;
    };
    const isTetherBlocked = (tether: DirectoryPillTether): boolean => {
      for (const blocker of placed) {
        if (segmentIntersectsBox(tether.x1, tether.y1, tether.x2, tether.y2, blocker)) return true;
      }
      for (const list of avoidLists) {
        for (const blocker of list) {
          // Strip horizontal socket-margin inflation so a card's protruding socket margin does not block a tether
          // ending cleanly on its own membrane stroke.
          const shrink = Math.min(DIR_PILL_SOCKET_MARGIN_X, (blocker.right - blocker.left) * 0.4);
          const body: ScreenBox = shrink > 0
            ? { left: blocker.left + shrink, top: blocker.top, right: blocker.right - shrink, bottom: blocker.bottom }
            : blocker;
          if (segmentIntersectsBox(tether.x1, tether.y1, tether.x2, tether.y2, body)) return true;
        }
      }
      return false;
    };

    const seen = new Set<string>();
    const deferredSeen = new Set<string>();
    const deferredCutout: Array<[number, number]> = [];
    let sawHardValidInBand = false;
    const best = {
      box: null as ScreenBox | null,
      tether: undefined as DirectoryPillTether | undefined,
      primary: Number.POSITIVE_INFINITY,
      secondary: Number.POSITIVE_INFINITY,
      wireHits: Number.POSITIVE_INFINITY,
      foreign: Number.POSITIVE_INFINITY
    };
    const evaluate = (
      px: number,
      py: number,
      foreignBands?: readonly ScreenBox[],
      options?: { fromInBand?: boolean; maxSnugGap?: number; deferTo?: Array<[number, number]> }
    ): boolean => {
      if (px < minLeft - 1e-6 || px + width > maxRight + 1e-6 || py < minTop - 1e-6 || py + DIR_PILL_HEIGHT > maxBottom + 1e-6) {
        return false;
      }
      const key = `${Math.round(px * 10)},${Math.round(py * 10)}`;
      if (seen.has(key)) return false;
      const box = makeBox(px, py, width);
      if (placed.some(existing => boxesOverlap(existing, box, DIR_PILL_COLLISION_PAD))) {
        seen.add(key);
        return false;
      }
      if (options?.fromInBand) sawHardValidInBand = true;
      const roundedBox = makeBox(roundTenth(px), roundTenth(py), width);
      const resolved = resolvePillTether(roundedBox, contourScreen, fallbackContourBox(roundedBox));
      if (resolved.status === "unreachable" || (resolved.status === "tethered" && isTetherBlocked(resolved.tether))) {
        seen.add(key);
        return false;
      }
      if (
        options?.deferTo
        && resolved.status === "tethered"
        && (options.fromInBand || (options.maxSnugGap !== undefined && resolved.gap > options.maxSnugGap))
      ) {
        if (!deferredSeen.has(key)) {
          deferredSeen.add(key);
          options.deferTo.push([px, py]);
        }
        return false;
      }
      seen.add(key);
      let primary = 0;
      for (const avoid of softAvoid) primary += boxOverlapArea(avoid, box, DIR_PILL_COLLISION_PAD);
      let secondary = 0;
      for (const avoid of secondarySoftAvoid) secondary += boxOverlapArea(avoid, box, DIR_PILL_COLLISION_PAD);
      // A worse card overlap loses even if every wire misses this candidate.
      if (primary > best.primary || primary === best.primary && secondary > best.secondary) return false;
      let wireHits = 0;
      if (hasLocalWires) {
        const wLeft = box.left - DIR_PILL_WIRE_PAD;
        const wRight = box.right + DIR_PILL_WIRE_PAD;
        const wTop = box.top - DIR_PILL_WIRE_PAD;
        const wBottom = box.bottom + DIR_PILL_WIRE_PAD;
        for (const wp of localWirePoints) {
          if (wp.x >= wLeft && wp.x <= wRight && wp.y >= wTop && wp.y <= wBottom) wireHits += 1;
        }
        if (localWireSegments.length) {
          const paddedWireBox: ScreenBox = { left: wLeft, top: wTop, right: wRight, bottom: wBottom };
          for (const seg of localWireSegments) {
            if (segmentIntersectsBox(seg.x1, seg.y1, seg.x2, seg.y2, paddedWireBox, 0, 1, false)) wireHits += 1;
          }
        }
      }
      let foreign = 0;
      const effectiveForeign = foreignBands ?? (resolved.status === "tethered" ? getForeignBands() : undefined);
      if (effectiveForeign) {
        for (const band of effectiveForeign) foreign += boxOverlapArea(band, box, 0);
      }
      const better =
        primary < best.primary
        || (primary === best.primary && secondary < best.secondary)
        || (primary === best.primary && secondary === best.secondary && wireHits < best.wireHits)
        || (primary === best.primary && secondary === best.secondary && wireHits === best.wireHits && foreign < best.foreign);
      if (better) {
        best.box = box;
        best.tether = resolved.status === "tethered" ? resolved.tether : undefined;
        best.primary = primary;
        best.secondary = secondary;
        best.wireHits = wireHits;
        best.foreign = foreign;
      }
      return primary === 0 && secondary === 0 && wireHits === 0 && foreign === 0;
    };

    const inBandOptions = contourScreen ? { fromInBand: true, deferTo: deferredCutout } : { fromInBand: true };
    for (const [px, py] of probes) {
      if (evaluate(px, py, undefined, inBandOptions)) break;
    }
    // Before accepting a pill that penetrates a pinned card, unpinned schematic card, collapsed folder, or dense wire
    // bundle, try just outside the band's four edges within safe viewport bounds (leaving zero-overlap, wire-free
    // in-band placements unchanged and preferring empty space outside sibling directory contours).
    if ((best.box && (best.primary > 0 || best.secondary > 0 || best.wireHits > 0)) || (!best.box && sawHardValidInBand)) {
      const outside: Array<[number, number]> = [];
      const outsideLeft = bandLeft - width - DIR_PILL_COLLISION_PAD;
      const outsideRight = bandRight + DIR_PILL_COLLISION_PAD;
      const preferredAbove = (isStepped ? rawTop : Math.min(rawTop, bandTop)) - DIR_PILL_HEIGHT - DIR_PILL_COLLISION_PAD;
      const fallbackAbove = rawTop - DIR_PILL_HEIGHT - DIR_PILL_COLLISION_PAD;
      const aboveY = preferredAbove >= minTop ? preferredAbove : fallbackAbove >= minTop ? fallbackAbove : null;
      const belowY = bandBottom + DIR_PILL_COLLISION_PAD;

      const pushSideAt = (baseX: number, rowY: number, edge: "left" | "right", anchorX = edge === "left" ? bandLeft : bandRight): void => {
        outside.push([baseX, rowY]);
        const probeBox = makeBox(baseX, rowY, width);
        if (edge === "left") {
          let minEdge = anchorX;
          for (const list of avoidLists) {
            for (const blocker of list) {
              if (blocker.left < minEdge && blocker.left >= anchorX - DIR_PILL_SOCKET_MARGIN_X
                && boxesOverlap(blocker, probeBox, DIR_PILL_COLLISION_PAD)) {
                minEdge = blocker.left;
              }
            }
          }
          if (minEdge < anchorX) {
            const nudgedX = minEdge - width - DIR_PILL_COLLISION_PAD;
            if (nudgedX >= minLeft) outside.push([nudgedX, rowY]);
          }
        } else {
          let maxEdge = anchorX;
          for (const list of avoidLists) {
            for (const blocker of list) {
              if (blocker.right > maxEdge && blocker.right <= anchorX + DIR_PILL_SOCKET_MARGIN_X
                && boxesOverlap(blocker, probeBox, DIR_PILL_COLLISION_PAD)) {
                maxEdge = blocker.right;
              }
            }
          }
          if (maxEdge > anchorX) {
            const nudgedX = maxEdge + DIR_PILL_COLLISION_PAD;
            if (nudgedX <= safeMaxLeft) outside.push([nudgedX, rowY]);
          }
        }
      };

      const pushHorizontalOutside = (rowY: number): void => {
        pushRowProbes(outside, rowY, bxMin, bxMax);
        if (!fitsBandWidth) {
          const rightAligned = Math.max(minLeft, Math.min(bandRight - width, safeMaxLeft));
          if (Math.abs(rightAligned - bxMin) > 0.5) outside.push([rightAligned, rowY]);
        }
      };

      const pushLowerSide = (baseX: number, edge: "left" | "right"): void => {
        const maxY = Math.min(maxBottom - DIR_PILL_HEIGHT, Math.max(topY, bandBottom - DIR_PILL_HEIGHT));
        const checkX = edge === "left"
          ? Math.max(minLeft, baseX - DIR_PILL_SOCKET_MARGIN_X)
          : Math.min(safeMaxLeft, baseX + DIR_PILL_SOCKET_MARGIN_X);
        const pushNudgeDown = (lists: ReadonlyArray<readonly ScreenBox[]>): void => {
          let y = topY;
          for (let step = 0; step < 6; step += 1) {
            const box = makeBox(checkX, y, width);
            let next = -1;
            for (const list of lists) {
              for (const blocker of list) {
                if (boxesOverlap(blocker, box, DIR_PILL_COLLISION_PAD)) {
                  const candidate = blocker.bottom + DIR_PILL_COLLISION_PAD;
                  if (candidate > next) next = candidate;
                }
              }
            }
            if (next <= y + 0.1 || next > maxY) break;
            pushSideAt(baseX, next, edge);
            y = next;
          }
        };
        if (softAvoid.length) pushNudgeDown([placed, softAvoid]);
        pushNudgeDown(allLists);
        if (bandH >= DIR_PILL_HEIGHT + 8 && bottomY !== topY) pushSideAt(baseX, bottomY, edge);
        if (hasLocalWires && bottomY - topY > DIR_PILL_HEIGHT) {
          pushSideAt(baseX, clampY((topY + bottomY) / 2), edge);
          if (bottomY - topY > 120) {
            pushSideAt(baseX, clampY(topY + (bottomY - topY) * 0.25), edge);
            pushSideAt(baseX, clampY(topY + (bottomY - topY) * 0.75), edge);
          }
        }
        if (edge === "right" && steppedBandTop !== topY) pushSideAt(baseX, steppedBandTop, edge);
      };

      if (outsideLeft >= minLeft) pushSideAt(outsideLeft, topY, "left");
      if (aboveY !== null) pushHorizontalOutside(aboveY);
      if (outsideRight <= safeMaxLeft) pushSideAt(outsideRight, topY, "right");
      if (contourScreen) {
        // On stepped/concave contours (e.g. shorter right columns in 2D Structure), offer snug probes directly outside
        // interior straight contour edges before falling down to the outer AABB's `belowY` across an empty cutout.
        for (let i = 0; i < contourScreen.length; i += 1) {
          const a = contourScreen[i];
          const b = contourScreen[(i + 1) % contourScreen.length];
          if (Math.abs(a.y - b.y) <= 0.05) {
            const y = (a.y + b.y) * 0.5;
            const xMin = Math.min(a.x, b.x);
            const xMax = Math.max(a.x, b.x);
            if (xMax - xMin < 16 || y <= bandTop + 4 || y >= bandBottom - 4) continue;
            const midX = (xMin + xMax) * 0.5;
            const outAbove = !pointInPolygon(midX, y - 2, contourScreen);
            const outBelow = !pointInPolygon(midX, y + 2, contourScreen);
            const rowY = outAbove && !outBelow
              ? y - DIR_PILL_HEIGHT - DIR_PILL_COLLISION_PAD
              : outBelow && !outAbove
                ? y + DIR_PILL_COLLISION_PAD
                : null;
            if (rowY === null || rowY < minTop || rowY + DIR_PILL_HEIGHT > maxBottom) continue;
            const segMinX = Math.max(minLeft, Math.min(xMin, safeMaxLeft));
            const segMaxX = Math.max(segMinX, Math.min(safeMaxLeft, xMax - width));
            pushRowProbes(outside, rowY, segMinX, segMaxX);
            if (xMax - xMin < width) {
              const rightAligned = Math.max(minLeft, Math.min(xMax - width, safeMaxLeft));
              if (Math.abs(rightAligned - segMinX) > 0.5) outside.push([rightAligned, rowY]);
            }
          } else if (Math.abs(a.x - b.x) <= 0.05) {
            const x = (a.x + b.x) * 0.5;
            const yMin = Math.min(a.y, b.y);
            const yMax = Math.max(a.y, b.y);
            if (yMax - yMin < DIR_PILL_HEIGHT || x <= bandLeft + 4 || x >= bandRight - 4) continue;
            const midY = (yMin + yMax) * 0.5;
            const outLeft = !pointInPolygon(x - 2, midY, contourScreen);
            const outRight = !pointInPolygon(x + 2, midY, contourScreen);
            const startY = clampY(yMin);
            const endY = clampY(yMax - DIR_PILL_HEIGHT);
            if (outLeft && !outRight) {
              const px = x - width - DIR_PILL_COLLISION_PAD;
              if (px >= minLeft) {
                pushSideAt(px, startY, "left", x);
                if (endY > startY + 2) pushSideAt(px, endY, "left", x);
              }
            } else if (outRight && !outLeft) {
              const px = x + DIR_PILL_COLLISION_PAD;
              if (px <= safeMaxLeft) {
                pushSideAt(px, startY, "right", x);
                if (endY > startY + 2) pushSideAt(px, endY, "right", x);
              }
            }
          }
        }
      }
      if (belowY + DIR_PILL_HEIGHT <= maxBottom) pushHorizontalOutside(belowY);
      if (outsideLeft >= minLeft) pushLowerSide(outsideLeft, "left");
      if (outsideRight <= safeMaxLeft) pushLowerSide(outsideRight, "right");
      if (isStepped && spanX > 2) {
        const bandAboveY = bandTop - DIR_PILL_HEIGHT - DIR_PILL_COLLISION_PAD;
        if (bandAboveY >= minTop && (aboveY === null || Math.abs(bandAboveY - aboveY) > 1)) {
          pushRowProbes(outside, bandAboveY, bxMin + spanX * 0.5, bxMax);
        }
      }

      if (outside.length || deferredCutout.length) {
        const foreignBands = getForeignBands();
        const deferredLong: Array<[number, number]> = [];
        const snugOptions = contourScreen ? { maxSnugGap: DIR_PILL_TETHER_SNUG_GAP, deferTo: deferredLong } : undefined;
        let solved = false;
        for (const [px, py] of outside) {
          if (evaluate(px, py, foreignBands, snugOptions)) {
            solved = true;
            break;
          }
        }
        if (!solved) {
          for (const [px, py] of deferredLong) {
            if (evaluate(px, py, foreignBands)) {
              solved = true;
              break;
            }
          }
        }
        if (!solved) {
          for (const [px, py] of deferredCutout) {
            if (evaluate(px, py, foreignBands)) break;
          }
        }
      }
    }
    const chosen = best.box;
    if (!chosen) continue;
    placed.push(chosen);
    const outLeft = roundTenth(chosen.left);
    const outTop = roundTenth(chosen.top);
    result.push({
      directory: metric.directory,
      label,
      left: outLeft,
      top: outTop,
      width,
      ...(best.tether ? { tether: best.tether } : null)
    });
  }
  return result;
}

/**
 * Compute monotonic scale, whole-segment parent prefix, and collision-free visibility for every opened directory
 * handle in pure arithmetic from cached unscaled map boxes.
 *
 * Guarantees:
 * - Screen font size `HANDLE_BASE_FONT_PX * k * scale` is monotonically non-decreasing as `k` increases.
 * - No visible handle ever renders below `DIR_HANDLE_CULL_FONT_PX` (`8.4 px`).
 * - Parent prefix is chosen from pre-measured whole-segment candidates so mid-word clipping (`pacsrc`) cannot occur.
 * - Overcrowded or colliding handles yield cleanly in priority order (pinned ancestors → shallower → wider → reading order).
 */
export function computeDirectoryHandleLayout(
  handles: readonly DirectoryHandleMetric[],
  camera: MapTransform,
  obstacles: readonly ScreenBox[] = [],
  suppressInDom = false
): DirectoryHandlePlacement[] {
  const k = Math.max(camera.k, 1e-4);
  const rawScale = Math.max(1, DIR_HANDLE_MIN_FONT_PX / (HANDLE_BASE_FONT_PX * k));
  const clampedScale = Math.min(DIR_HANDLE_EXTREME_MAX_SCALE, rawScale);
  // Round up in 0.02 steps (exact 1.0 at reading zoom) to honour the target while the strip has room.
  const scale = Math.ceil(clampedScale * 50) / 50;
  const screenFontPx = HANDLE_BASE_FONT_PX * scale * k;
  const farChrome = scale > DIR_HANDLE_FAR_CHROME_SCALE;

  const indexed = handles.map((metric, index) => ({ metric, index }));
  // Priority: pinned descendants first, then shallower directories, then wider membranes, then top-to-bottom.
  indexed.sort((a, b) => {
    if (a.metric.hasPinnedDescendant !== b.metric.hasPinnedDescendant) {
      return a.metric.hasPinnedDescendant ? -1 : 1;
    }
    if (a.metric.depth !== b.metric.depth) return a.metric.depth - b.metric.depth;
    if (Math.abs(b.metric.width - a.metric.width) > 1) return b.metric.width - a.metric.width;
    if (Math.abs(a.metric.top - b.metric.top) > 1) return a.metric.top - b.metric.top;
    return a.metric.left - b.metric.left;
  });

  const placed: ScreenBox[] = [...obstacles];
  const results = new Array<DirectoryHandlePlacement>(handles.length);

  for (const { metric, index } of indexed) {
    const baseControls = farChrome ? metric.controlsFar : metric.controlsNear;
    const rowRoom = metric.width / scale;
    // Mirror local.css `--joined-fits`: at far zoom (`data-far-handles="true"`), the hub-folding Show/Fold pill moves
    // inline when room permits, consuming `joinedWidth + 4` px of the row.
    const joinedWidth = metric.joinedWidth ?? 0;
    const joinedInline = farChrome && joinedWidth > 0 && rowRoom - baseControls - metric.leafWidth - joinedWidth - 2 > 0
      ? joinedWidth + 4
      : 0;
    const joinedHidden = farChrome && joinedWidth > 0 && joinedInline === 0;
    const controls = baseControls + joinedInline;
    // Leave a 6 px cushion so canvas measureText vs HarfBuzz DOM shaping rounding never clips the leaf span.
    const parentRoom = rowRoom - metric.leafWidth - controls - 6;
    let parentText = "";
    let parentWidth = 0;
    if (parentRoom > 0) {
      for (const candidate of metric.parentCandidates) {
        if (candidate.width <= parentRoom) {
          parentText = candidate.text;
          parentWidth = candidate.width;
          break;
        }
      }
    }

    // At reading zoom (`scale === 1`), keep every handle visible so all directories remain directly interactive.
    // When zoomed out (`scale > 1.05`), cull handles that are too narrow to hold a legible name or would render < 8.4 px.
    let visible = true;
    if (suppressInDom || screenFontPx < DIR_HANDLE_CULL_FONT_PX) {
      visible = false;
    } else if (scale > 1.05) {
      const minUsableRoom = Math.min(metric.leafWidth, 64) + controls;
      if (rowRoom < minUsableRoom) visible = false;
    }

    if (visible && scale > 1.05) {
      const textUnscaledW = Math.min(Math.max(0, rowRoom - controls), metric.leafWidth + parentWidth);
      const sx = camera.x + metric.left * k;
      const sy = camera.y + metric.top * k;
      const sw = Math.max(0, textUnscaledW * scale * k);
      const sh = HANDLE_LINE * scale * k;
      const screenBox: ScreenBox = { left: sx, top: sy, right: sx + sw, bottom: sy + sh };
      if (placed.some(existing => boxesOverlap(existing, screenBox, HANDLE_COLLISION_PAD))) {
        visible = false;
      } else {
        placed.push(screenBox);
      }
    }

    results[index] = {
      directory: metric.directory,
      scale,
      farChrome,
      parentText,
      visible,
      joinedHidden,
      screenFontPx
    };
  }

  return results;
}

/**
 * Project pinned card (and, while `schematicActive` is true, active unpinned subject) bounds into clamped,
 * non-overlapping screen-space HUD pill coordinates when zoomed below `PIN_PILL_THRESHOLD` or while schematic LOD is active.
 */
export function computePinPillPositions(
  pins: readonly PinnedCardMetric[],
  camera: MapTransform,
  frame: Frame,
  safe: SafeRect,
  pinnedCardAvoid: readonly ScreenBox[] = [],
  secondaryAvoid: readonly ScreenBox[] = [],
  wireSegments: readonly ScreenSegment[] = [],
  schematicActive = false
): PinPillPlacement[] {
  if (!pins.length || (camera.k >= PIN_PILL_THRESHOLD && !schematicActive) || frame.width <= 0 || frame.height <= 0) return [];
  const k = camera.k;
  const minLeft = safe.left + PILL_SAFE_INSET;
  const maxRight = Math.max(minLeft + 40, safe.right - PILL_SAFE_INSET);
  const minTop = safe.top + PILL_SAFE_INSET;
  const maxBottom = Math.max(minTop + PIN_PILL_HEIGHT, safe.bottom - PILL_SAFE_INSET);
  const useAvoidance = pinnedCardAvoid.length > 0 || secondaryAvoid.length > 0 || wireSegments.length > 0 || schematicActive;

  interface Candidate {
    pin: PinnedCardMetric;
    width: number;
    internalWidth: number;
    left: number;
    top: number;
    cardLeft: number;
    cardRight: number;
    cardTop: number;
    cardBottom: number;
    centerX: number;
  }

  const candidates: Candidate[] = [];
  for (const pin of pins) {
    const cardLeft = camera.x + pin.bounds.left * k;
    const cardRight = camera.x + pin.bounds.right * k;
    const cardTop = camera.y + pin.bounds.top * k;
    const cardBottom = camera.y + pin.bounds.bottom * k;
    // Skip cards completely outside the viewport frame.
    if (cardRight < 0 || cardLeft > frame.width || cardBottom < 0 || cardTop > frame.height) continue;
    const width = Math.min(pin.estimatedPillWidth, maxRight - minLeft);
    const internalWidth = Math.min(pin.estimatedInternalPillWidth ?? width, maxRight - minLeft);
    const centerX = (cardLeft + cardRight) / 2;
    const rawLeft = centerX - width / 2;
    const left = Math.max(minLeft, Math.min(rawLeft, maxRight - width));
    // Sit cleanly above the card's top rim so the pill never overlaps its own card header row.
    const rawTop = cardTop - PIN_PILL_HEIGHT - PIN_PILL_OFFSET;
    const top = Math.max(minTop, Math.min(rawTop, maxBottom - PIN_PILL_HEIGHT));
    candidates.push({ pin, width, internalWidth, left, top, cardLeft, cardRight, cardTop, cardBottom, centerX });
  }

  // Primary subject first, then top-to-bottom, left-to-right for deterministic de-overlapping.
  candidates.sort((a, b) => {
    if (a.pin.isPrimary !== b.pin.isPrimary) return a.pin.isPrimary ? -1 : 1;
    if (Math.abs(a.top - b.top) > 1) return a.top - b.top;
    return a.left - b.left;
  });

  const placed: ScreenBox[] = [];
  const result: PinPillPlacement[] = [];
  const allAvoid: readonly ScreenBox[] = useAvoidance ? [...pinnedCardAvoid, ...secondaryAvoid] : [];
  const boxGap = (a: ScreenBox, b: ScreenBox): number => {
    const dx = a.right < b.left ? b.left - a.right : a.left > b.right ? a.left - b.right : 0;
    const dy = a.bottom < b.top ? b.top - a.bottom : a.top > b.bottom ? a.top - b.bottom : 0;
    return Math.hypot(dx, dy);
  };

  for (const item of candidates) {
    const makeBox = (l: number, t: number, w = item.width): ScreenBox => ({ left: l, top: t, right: l + w, bottom: t + PIN_PILL_HEIGHT });
    let chosenLeft = item.left;
    let chosenTop: number;
    let chosenWidth = item.width;
    let chosenInternal = false;
    let chosenTether: DirectoryPillTether | undefined;

    if (useAvoidance) {
      const ownBox: ScreenBox = { left: item.cardLeft, top: item.cardTop, right: item.cardRight, bottom: item.cardBottom };
      const safeMaxLeft = Math.max(minLeft, maxRight - item.width);
      const safeMaxTop = Math.max(minTop, maxBottom - PIN_PILL_HEIGHT);
      const clampX = (x: number): number => Math.max(minLeft, Math.min(x, safeMaxLeft));
      const clampY = (y: number): number => Math.max(minTop, Math.min(y, safeMaxTop));
      const aboveY = item.cardTop - PIN_PILL_HEIGHT - PIN_PILL_OFFSET;
      const belowY = item.cardBottom + PIN_PILL_OFFSET;
      const leftOut = item.cardLeft - DIR_PILL_SOCKET_MARGIN_X - item.width - PIN_PILL_OFFSET;
      const leftSnug = item.cardLeft - item.width - PIN_PILL_OFFSET;
      const rightOut = item.cardRight + DIR_PILL_SOCKET_MARGIN_X + PIN_PILL_OFFSET;
      const rightSnug = item.cardRight + PIN_PILL_OFFSET;
      const cardW = item.cardRight - item.cardLeft;
      const cardH = item.cardBottom - item.cardTop;
      const isOwnAvoid = (avoid: ScreenBox): boolean =>
        avoid.left <= ownBox.left + 0.5
        && avoid.right >= ownBox.right - 0.5
        && Math.abs(avoid.top - ownBox.top) < 1
        && Math.abs(avoid.bottom - ownBox.bottom) < 1;

      const reach = DIR_PILL_TETHER_MAX_GAP + Math.max(item.width, PIN_PILL_HEIGHT) + 16;
      const localWires: ScreenSegment[] = [];
      for (const seg of wireSegments) {
        if (
          Math.max(seg.x1, seg.x2) + DIR_PILL_WIRE_PAD >= ownBox.left - reach
          && Math.min(seg.x1, seg.x2) - DIR_PILL_WIRE_PAD <= ownBox.right + reach
          && Math.max(seg.y1, seg.y2) + DIR_PILL_WIRE_PAD >= ownBox.top - reach
          && Math.min(seg.y1, seg.y2) - DIR_PILL_WIRE_PAD <= ownBox.bottom + reach
        ) {
          localWires.push(seg);
        }
      }

      const probes: Array<[number, number]> = [];
      const pushRow = (y: number): void => {
        if (y < minTop - 0.1 || y > safeMaxTop + 0.1) return;
        const xs = [clampX(item.centerX - item.width / 2), clampX(item.cardLeft), clampX(item.cardRight - item.width), clampX(leftOut), clampX(rightOut)];
        for (const x of xs) probes.push([x, y]);
      };
      const pushFlankYs = (x: number): void => {
        if (x < minLeft - 0.1 || x > safeMaxLeft + 0.1) return;
        const ys = [clampY(item.cardTop), clampY((item.cardTop + item.cardBottom - PIN_PILL_HEIGHT) / 2), clampY(item.cardBottom - PIN_PILL_HEIGHT)];
        if (cardH > 64) {
          ys.push(clampY(item.cardTop + (cardH - PIN_PILL_HEIGHT) * 0.25), clampY(item.cardTop + (cardH - PIN_PILL_HEIGHT) * 0.75));
        }
        for (const y of ys) probes.push([x, y]);
      };

      pushRow(clampY(aboveY));
      pushRow(clampY(belowY));
      pushFlankYs(leftOut);
      pushFlankYs(rightOut);
      pushFlankYs(leftSnug);
      pushFlankYs(rightSnug);

      // Step just past immediate vertical blockers above or below the pinned card (e.g. a thin sibling card above `export.ts`).
      for (const blocker of allAvoid) {
        if (blocker.right <= ownBox.left - item.width || blocker.left >= ownBox.right + item.width) continue;
        const stepAbove = blocker.top - PIN_PILL_HEIGHT - PIN_PILL_GAP;
        if (stepAbove >= minTop && ownBox.top - (stepAbove + PIN_PILL_HEIGHT) <= DIR_PILL_TETHER_MAX_GAP) pushRow(stepAbove);
        const stepBelow = blocker.bottom + PIN_PILL_GAP;
        if (stepBelow <= safeMaxTop && stepBelow - ownBox.bottom <= DIR_PILL_TETHER_MAX_GAP) pushRow(stepBelow);
      }

      // Step horizontally just past side blockers on any probed row while remaining within tether range.
      const extraHorizontal: Array<[number, number]> = [];
      for (const [px, py] of probes) {
        const b = makeBox(px, py);
        for (const blocker of allAvoid) {
          if (!boxesOverlap(blocker, b, 2)) continue;
          const nudgeLeft = blocker.left - item.width - PIN_PILL_GAP;
          if (nudgeLeft >= minLeft && ownBox.left - (nudgeLeft + item.width) <= DIR_PILL_TETHER_MAX_GAP) extraHorizontal.push([nudgeLeft, py]);
          const nudgeRight = blocker.right + PIN_PILL_GAP;
          if (nudgeRight <= safeMaxLeft && nudgeRight - ownBox.right <= DIR_PILL_TETHER_MAX_GAP) extraHorizontal.push([nudgeRight, py]);
        }
        if (localWires.length) {
          const padBox: ScreenBox = { left: b.left - DIR_PILL_WIRE_PAD, top: b.top - DIR_PILL_WIRE_PAD, right: b.right + DIR_PILL_WIRE_PAD, bottom: b.bottom + DIR_PILL_WIRE_PAD };
          for (const seg of localWires) {
            const hitX = clipSegmentMaxX(seg.x1, seg.y1, seg.x2, seg.y2, padBox, 0, 1, false);
            if (!Number.isNaN(hitX)) {
              const nudgeRight = hitX + DIR_PILL_WIRE_PAD + 1;
              if (nudgeRight <= safeMaxLeft && nudgeRight - ownBox.right <= DIR_PILL_TETHER_MAX_GAP) extraHorizontal.push([nudgeRight, py]);
            }
          }
        }
      }
      for (const pt of extraHorizontal) probes.push(pt);

      const seen = new Set<string>();
      const tetherThreshold = PIN_PILL_OFFSET + DIR_PILL_SOCKET_MARGIN_X + 0.5;
      const INTERNAL_SOCKET_PAD = 2;
      const leftSockets: ScreenBox[] = [];
      const rightSockets: ScreenBox[] = [];
      const socketIntervals: Array<[number, number]> = [];
      if (schematicActive && item.pin.socketBounds?.length) {
        for (const sb of item.pin.socketBounds) {
          const sBox: ScreenBox = {
            left: camera.x + sb.left * k,
            top: camera.y + sb.top * k,
            right: camera.x + sb.right * k,
            bottom: camera.y + sb.bottom * k
          };
          if ((sBox.left + sBox.right) / 2 < item.centerX) leftSockets.push(sBox);
          else rightSockets.push(sBox);
          socketIntervals.push([sBox.top, sBox.bottom]);
        }
        socketIntervals.sort((a, b) => a[0] - b[0]);
      }
      const hitsSocketRail = (box: ScreenBox): boolean => {
        for (const s of leftSockets) {
          if (box.bottom > s.top - INTERNAL_SOCKET_PAD && box.top < s.bottom + INTERNAL_SOCKET_PAD && box.left < s.right + INTERNAL_SOCKET_PAD) {
            return true;
          }
        }
        for (const s of rightSockets) {
          if (box.bottom > s.top - INTERNAL_SOCKET_PAD && box.top < s.bottom + INTERNAL_SOCKET_PAD && box.right > s.left - INTERNAL_SOCKET_PAD) {
            return true;
          }
        }
        return false;
      };
      const probeList: Array<{ x: number; y: number; internal: boolean }> = [];
      const innerW = item.internalWidth;
      if (schematicActive && cardH >= PIN_PILL_HEIGHT + 4 && cardW >= innerW - 0.1) {
        const safeMaxInnerLeft = Math.max(minLeft, maxRight - innerW);
        const clampInnerX = (x: number): number => Math.max(minLeft, Math.min(x, safeMaxInnerLeft));
        const maxLeftRail = leftSockets.reduce((m, s) => Math.max(m, s.right + INTERNAL_SOCKET_PAD), item.cardLeft);
        const minRightRail = rightSockets.reduce((m, s) => Math.min(m, s.left - INTERNAL_SOCKET_PAD), item.cardRight);
        const centerInnerX = clampInnerX(item.centerX - innerW / 2);
        const innerXs: number[] = [];
        if (cardW >= innerW + 12) innerXs.push(clampInnerX(item.cardLeft + 6));
        innerXs.push(centerInnerX);
        if (minRightRail - maxLeftRail >= innerW) {
          innerXs.push(clampInnerX((maxLeftRail + minRightRail - innerW) / 2));
        }
        const innerYs: number[] = [
          clampY(item.cardTop + Math.min(6, Math.max(2, (cardH - PIN_PILL_HEIGHT) / 2))),
          clampY(item.cardTop + 2)
        ];
        if (socketIntervals.length > 0) {
          const merged: Array<[number, number]> = [];
          for (const [st, sb] of socketIntervals) {
            const prev = merged[merged.length - 1];
            if (prev && st <= prev[1] + INTERNAL_SOCKET_PAD * 2) prev[1] = Math.max(prev[1], sb);
            else merged.push([st, sb]);
          }
          const aboveFirst = merged[0][0] - PIN_PILL_HEIGHT - INTERNAL_SOCKET_PAD;
          if (aboveFirst >= item.cardTop + 1) innerYs.push(clampY(aboveFirst));
          for (let i = 0; i + 1 < merged.length; i += 1) {
            const gapTop = merged[i][1] + INTERNAL_SOCKET_PAD;
            const gapBottom = merged[i + 1][0] - INTERNAL_SOCKET_PAD;
            if (gapBottom - gapTop >= PIN_PILL_HEIGHT) {
              innerYs.push(clampY(gapTop + (gapBottom - gapTop - PIN_PILL_HEIGHT) / 2));
            }
          }
          const belowLast = merged[merged.length - 1][1] + INTERNAL_SOCKET_PAD;
          if (belowLast + PIN_PILL_HEIGHT <= item.cardBottom - 1) innerYs.push(clampY(belowLast));
        }
        if (cardH >= PIN_PILL_HEIGHT + 28) {
          innerYs.push(
            clampY(item.cardTop + (cardH - PIN_PILL_HEIGHT) * 0.25),
            clampY(item.cardTop + (cardH - PIN_PILL_HEIGHT) * 0.5),
            clampY(item.cardTop + (cardH - PIN_PILL_HEIGHT) * 0.75),
            clampY(item.cardBottom - PIN_PILL_HEIGHT - 4)
          );
          if (minRightRail - maxLeftRail >= innerW && localWires.length > 0) {
            for (let y = item.cardTop + 6; y <= item.cardBottom - PIN_PILL_HEIGHT - 4; y += 16) {
              innerYs.push(clampY(y));
            }
          }
        }
        for (const iy of innerYs) {
          for (const ix of innerXs) probeList.push({ x: ix, y: iy, internal: true });
        }
      }
      for (const [px, py] of probes) probeList.push({ x: px, y: py, internal: false });

      let best: { left: number; top: number; width: number; internal: boolean; gap: number; primary: number; secondary: number; wires: number; tetherHits: number; penalty: number } | null = null;
      for (const { x: px, y: py, internal } of probeList) {
        const key = `${internal ? "i" : "e"}:${Math.round(px * 10)},${Math.round(py * 10)}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const w = internal ? item.internalWidth : item.width;
        const box = makeBox(px, py, w);
        if (box.left < minLeft - 1e-6 || box.right > maxRight + 1e-6 || box.top < minTop - 1e-6 || box.bottom > maxBottom + 1e-6) continue;
        if (internal) {
          if (box.left < item.cardLeft - 0.1 || box.right > item.cardRight + 0.1 || box.top < item.cardTop - 0.1 || box.bottom > item.cardBottom + 0.1) continue;
          if (hitsSocketRail(box)) continue;
        }
        if (placed.some(other => boxesOverlap(other, box, PIN_PILL_GAP))) continue;
        const gap = internal ? 0 : boxGap(box, ownBox);
        if (gap > DIR_PILL_TETHER_MAX_GAP) continue;
        let primary = internal ? 0 : boxOverlapArea(box, ownBox, 2);
        for (const avoid of pinnedCardAvoid) {
          if (internal && isOwnAvoid(avoid)) continue;
          primary += boxOverlapArea(box, avoid, 2);
        }
        let secondary = 0;
        for (const avoid of secondaryAvoid) secondary += boxOverlapArea(box, avoid, 2);
        if (best && (primary > best.primary || primary === best.primary && secondary > best.secondary)) continue;
        let wires = 0;
        if (localWires.length) {
          const pad = internal ? 0 : DIR_PILL_WIRE_PAD;
          const padBox: ScreenBox = { left: box.left - pad, top: box.top - pad, right: box.right + pad, bottom: box.bottom + pad };
          for (const seg of localWires) {
            if (segmentIntersectsBox(seg.x1, seg.y1, seg.x2, seg.y2, padBox, 0, 1, false)) wires += 1;
          }
        }
        let tetherHits = 0;
        if (!internal && gap > tetherThreshold && primary === 0 && secondary === 0) {
          const probeTether = resolvePillTether(box, null, ownBox);
          if (probeTether.status === "tethered") {
            const { x1, y1, x2, y2 } = probeTether.tether;
            for (const avoid of allAvoid) {
              if (isOwnAvoid(avoid)) continue;
              const inner: ScreenBox = { left: avoid.left + DIR_PILL_SOCKET_MARGIN_X + 1, top: avoid.top + 1, right: avoid.right - DIR_PILL_SOCKET_MARGIN_X - 1, bottom: avoid.bottom - 1 };
              if (inner.right > inner.left && inner.bottom > inner.top && segmentIntersectsBox(x1, y1, x2, y2, inner, 0, 1, false)) tetherHits += 1;
            }
          }
        }
        const isBelow = !internal && box.top >= ownBox.bottom - 1;
        const isSide = !internal && (box.right <= ownBox.left + 1 || box.left >= ownBox.right - 1);
        // The compact name drops its icon. Judge the room for that name between the two socket rails,
        // so even a long, narrow card can keep its identity at its head instead of beside its foot.
        const penalty = internal
          ? ((item.pin.isSubjectOnly || cardW >= innerW + 2 * DIR_PILL_SOCKET_MARGIN_X) ? 2 : 18) + (py > item.cardTop + 10 ? 3 + (py - item.cardTop) * 0.01 : 0)
          : gap * 2 + (isBelow ? 4 : isSide ? 8 : 0) + Math.abs((box.left + box.right) / 2 - item.centerX) * 0.08;
        if (
          !best
          || primary < best.primary
          || (primary === best.primary && secondary < best.secondary)
          || (primary === best.primary && secondary === best.secondary && wires < best.wires)
          || (primary === best.primary && secondary === best.secondary && wires === best.wires && tetherHits < best.tetherHits)
          || (primary === best.primary && secondary === best.secondary && wires === best.wires && tetherHits === best.tetherHits && penalty < best.penalty)
        ) {
          best = { left: px, top: py, width: w, internal, gap, primary, secondary, wires, tetherHits, penalty };
        }
        if (primary === 0 && secondary === 0 && wires === 0 && tetherHits === 0 && penalty <= 2.5) {
          break;
        }
      }
      if (best) {
        chosenLeft = best.left;
        chosenTop = best.top;
        chosenWidth = best.width;
        chosenInternal = best.internal;
        if (best.gap > tetherThreshold) {
          const resolved = resolvePillTether(makeBox(roundTenth(chosenLeft), roundTenth(chosenTop), chosenWidth), null, ownBox);
          if (resolved.status === "tethered") chosenTether = resolved.tether;
        }
      } else {
        // Fallback: preserve default vertical de-overlap so a pinned card never drops its pill.
        let top = item.top;
        let box = makeBox(item.left, top);
        let attempts = 0;
        while (attempts < 8 && placed.some(other => boxesOverlap(other, box, PIN_PILL_GAP))) {
          const blocking = placed.find(other => boxesOverlap(other, box, PIN_PILL_GAP))!;
          const below = blocking.bottom + PIN_PILL_GAP;
          const above = blocking.top - PIN_PILL_GAP - PIN_PILL_HEIGHT;
          if (below + PIN_PILL_HEIGHT <= maxBottom) top = below;
          else if (above >= minTop) top = above;
          else break;
          box = makeBox(item.left, top);
          attempts += 1;
        }
        chosenTop = top;
      }
    } else {
      let top = item.top;
      let box = makeBox(item.left, top);
      let attempts = 0;
      while (attempts < 8 && placed.some(other => boxesOverlap(other, box, PIN_PILL_GAP))) {
        const blocking = placed.find(other => boxesOverlap(other, box, PIN_PILL_GAP))!;
        const below = blocking.bottom + PIN_PILL_GAP;
        const above = blocking.top - PIN_PILL_GAP - PIN_PILL_HEIGHT;
        if (below + PIN_PILL_HEIGHT <= maxBottom) {
          top = below;
        } else if (above >= minTop) {
          top = above;
        } else {
          break;
        }
        box = makeBox(item.left, top);
        attempts += 1;
      }
      chosenTop = top;
    }

    const finalLeft = roundTenth(chosenLeft);
    const finalTop = roundTenth(chosenTop);
    placed.push(makeBox(finalLeft, finalTop, chosenWidth));
    result.push({
      id: item.pin.id,
      label: item.pin.label,
      isPrimary: item.pin.isPrimary,
      left: finalLeft,
      top: finalTop,
      width: chosenWidth,
      ...(chosenInternal ? { internal: true } : null),
      ...(chosenTether ? { tether: chosenTether } : null)
    });
  }

  return result;
}

const PIN_ICON_SVG = '<svg class="local-pin-pill__icon" viewBox="0 0 16 16" width="11" height="11" fill="currentColor" aria-hidden="true"><path d="M9.8 1.4a.75.75 0 0 1 1.06 0l3.74 3.74a.75.75 0 0 1-.53 1.28h-1.82l-2.1 2.1.48 2.4a.75.75 0 0 1-1.26.68L6.8 9.03l-3.67 3.67a.75.75 0 1 1-1.06-1.06L5.74 7.97 3.17 5.4a.75.75 0 0 1 .68-1.26l2.4.48 2.1-2.1V1.93c0-.2.08-.39.22-.53Z"/></svg>';

interface CachedHandleDom {
  metric: DirectoryHandleMetric;
  label: HTMLElement;
  parentSpan: HTMLElement | null;
  lastScale: number;
  lastFarChrome: boolean;
  lastParentText: string;
  lastVisible: boolean;
  lastJoinedHidden: boolean;
}

interface CachedTile {
  id: string;
  label: string;
  bounds: Bounds;
  pinned: boolean;
  element: HTMLElement;
  folder?: boolean;
  caption: HTMLElement | null;
  scale?: number;
  nameWidth?: number;
}

/**
 * DOM controller for the 2D Local Map's `#map-hud` screen-space overlay and zero-reflow directory handle updates.
 * Reads DOM geometry ONLY inside `syncFromDom()` (after layout/render/move) and projects purely arithmetically on
 * every `update()` camera frame.
 */
export class FarZoomOverlay {
  private readonly hud: HTMLElement;
  private readonly viewport: HTMLElement;
  private readonly container: HTMLElement;
  private readonly onActivatePin: (nodeId: string) => void;
  private readonly onActivateDirectory?: (directory: string) => void;

  private handles: CachedHandleDom[] = [];
  private pinnedCards: PinnedCardMetric[] = [];
  private secondaryAvoidBounds: Bounds[] = [];
  private wireSegmentCoords: Float32Array = new Float32Array(0);
  private tilesById = new Map<string, CachedTile>();
  private pinPillElements = new Map<string, HTMLButtonElement>();
  private dirPillElements = new Map<string, HTMLButtonElement>();
  private tetherSvg: SVGSVGElement | null = null;
  private tetherPool: Array<{ line: SVGLineElement; dot: SVGCircleElement }> = [];
  private dirHudActive = false;
  private hoverPill: HTMLDivElement | null = null;
  private hoveredTileId: string | null = null;
  private focusedCommand: string | null = null;
  private schematicActive = false;
  private lastCamera: MapTransform = { x: 0, y: 0, k: 1 };
  private lastFrame: Frame = { width: 0, height: 0 };
  private lastSafe: SafeRect = { left: 0, top: 0, right: 0, bottom: 0 };
  private measureCanvas: CanvasRenderingContext2D | null = null;

  constructor(options: {
    hud: HTMLElement;
    viewport: HTMLElement;
    container: HTMLElement;
    onActivatePin: (nodeId: string) => void;
    onActivateDirectory?: (directory: string) => void;
  }) {
    this.hud = options.hud;
    this.viewport = options.viewport;
    this.container = options.container;
    this.onActivatePin = options.onActivatePin;
    this.onActivateDirectory = options.onActivateDirectory;
  }

  /** Measure text width at the directory handle's reading font without touching DOM layout. */
  private measureText(text: string, font: string, letterSpacing = "0px"): number {
    if (!this.measureCanvas) {
      const canvas = document.createElement("canvas");
      this.measureCanvas = canvas.getContext("2d");
    }
    const ctx = this.measureCanvas;
    if (!ctx) return text.length * 7.2;
    ctx.font = font;
    ctx.letterSpacing = letterSpacing;
    return ctx.measureText(text).width;
  }

  /**
   * Snapshot unscaled map-space boxes for all directory handles, cards, and collapsed folder tiles once after layout
   * or DOM mutation. Must NOT be called on pan/zoom frames.
   */
  public syncFromDom(primaryId: string | null, pinnedIds: ReadonlySet<string>): void {
    this.handles = [];
    this.pinnedCards = [];
    this.secondaryAvoidBounds = [];
    this.wireSegmentCoords = new Float32Array(0);
    this.tilesById.clear();

    const pinnedDirs = new Set<string>();
    withTransformReset(this.container, origin => {
      for (const card of this.container.querySelectorAll<HTMLElement>(".node-card")) {
        const id = card.dataset.id ?? "";
        if (!id) continue;
        const rect = card.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        const left = rect.left - origin.left;
        const top = rect.top - origin.top;
        const bounds: Bounds = { left, top, right: left + rect.width, bottom: top + rect.height, width: rect.width, height: rect.height };
        const nameEl = card.querySelector<HTMLElement>(".node-name, .local-file-name-text");
        const label = (nameEl?.textContent ?? id.split("/").pop() ?? id).trim();
        const pinned = card.classList.contains("file-pinned") || pinnedIds.has(id);
        const isSubjectOnly = !pinned && primaryId !== null && id === primaryId;
        this.tilesById.set(id, { id, label, bounds, pinned, element: card, caption: card.querySelector(".local-schematic-name") });
        if (pinned || isSubjectOnly) {
          const slash = id.lastIndexOf("/");
          let dir = slash > 0 ? id.slice(0, slash) : "";
          while (dir) {
            pinnedDirs.add(dir);
            const next = dir.lastIndexOf("/");
            dir = next > 0 ? dir.slice(0, next) : "";
          }
          const textWidth = Math.ceil(this.measureText(label, '600 11px "Segoe UI", system-ui, sans-serif'));
          const iconPad = isSubjectOnly ? 16 : 26;
          const estimatedPillWidth = Math.max(48, Math.min(220, textWidth + iconPad));
          const estimatedInternalPillWidth = isSubjectOnly ? estimatedPillWidth : Math.max(32, Math.min(220, textWidth + 8));
          const socketBounds: Bounds[] = [];
          for (const anchor of card.querySelectorAll<HTMLElement>(".symbol-anchor.dot, .symbol-anchor.hub.hub-ends-wire, .symbol-anchor.hub.conduit-ends-pin")) {
            if (anchor.hidden || anchor.style.visibility === "hidden" || anchor.style.display === "none") continue;
            const ar = anchor.getBoundingClientRect();
            if (ar.width <= 0 || ar.height <= 0) continue;
            const al = ar.left - origin.left;
            const at = ar.top - origin.top;
            socketBounds.push({ left: al, top: at, right: al + ar.width, bottom: at + ar.height, width: ar.width, height: ar.height });
          }
          this.pinnedCards.push({
            id,
            label,
            bounds,
            isPrimary: id === primaryId,
            ...(isSubjectOnly ? { isSubjectOnly: true } : null),
            estimatedPillWidth,
            estimatedInternalPillWidth,
            ...(socketBounds.length > 0 ? { socketBounds } : null)
          });
        } else {
          this.secondaryAvoidBounds.push(bounds);
        }
      }

      // Snapshot visible collapsed folder tiles once in unscaled map units for secondary far-zoom pill avoidance.
      for (const closed of this.container.querySelectorAll<HTMLElement>(".local-directory-closed")) {
        const rect = closed.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) continue;
        const left = rect.left - origin.left;
        const top = rect.top - origin.top;
        const bounds = { left, top, right: left + rect.width, bottom: top + rect.height, width: rect.width, height: rect.height };
        this.secondaryAvoidBounds.push(bounds);
        const id = closed.dataset.directory;
        if (id) {
          const label = closed.querySelector(".local-directory-closed__text")?.textContent ?? handleParts(id).leaf;
          this.tilesById.set(id, {
            id, label, bounds, element: closed, folder: true, pinned: false, caption: closed.querySelector(".local-schematic-name")
          });
        }
      }

      // Cache continuous map-space polyline segments along visible connection wires & conduits once (zero per-frame
      // DOM reads). Flattens `d` (`M/L/H/V/Q/C/Z`) directly so straight spans never tunnel past a 20 px pill between
      // sparse arc-length samples and sharp elbows never chord-shortcut; falls back to `getPointAtLength()` only for
      // unsupported commands. Uses `getScreenCTM()` so viewBox offsets and mirrored layouts (`scale: -1 1`) match.
      const overlay = this.container.parentElement?.querySelector<HTMLElement>("#map-connections, .connections-layer");
      if (overlay && !overlay.hidden && overlay.style.display !== "none") {
        const quietIsolate = overlay.classList.contains("quiet-isolate");
        const coords: number[] = [];
        const ctmBySvg = new Map<SVGSVGElement, DOMMatrix | null>();
        const resolveCtm = (el: SVGGeometryElement): DOMMatrix | null => {
          const ownerSvg = el.ownerSVGElement;
          if (ownerSvg) {
            if (ctmBySvg.has(ownerSvg)) return ctmBySvg.get(ownerSvg)!;
            const ctm = typeof ownerSvg.getScreenCTM === "function" ? ownerSvg.getScreenCTM() : null;
            ctmBySvg.set(ownerSvg, ctm);
            return ctm;
          }
          return typeof el.getScreenCTM === "function" ? el.getScreenCTM() : null;
        };
        const maxFloats = WIRE_SAMPLE_MAX_SEGMENTS * 4;
        const fallbackPaths: Array<{ path: SVGGeometryElement; length: number }> = [];
        let fallbackLength = 0;
        for (const el of overlay.querySelectorAll<SVGGeometryElement>(WIRE_SAMPLE_SELECTOR)) {
          if (coords.length >= maxFloats) break;
          if (el.hasAttribute("hidden") || el.style.display === "none" || el.style.visibility === "hidden" || el.style.strokeOpacity === "0") continue;
          const cls = el.classList;
          if (cls.contains("back-route") && !cls.contains("connection-highlighted")) continue;
          if (cls.contains("structure-hover-wire") && !cls.contains("structure-resting-wire")) continue;
          if (quietIsolate) {
            const lit = cls.contains("directory-conduit")
              ? cls.contains("conduit-lit")
              : el.dataset.pathWire === "true" || cls.contains("quiet-revealed") || cls.contains("hop-trail") || cls.contains("connection-highlighted");
            if (!lit) continue;
          }
          const d = el.getAttribute("d") ?? "";
          const parsed = d ? parseWireSegments(d) : null;
          if (parsed !== null) {
            if (!parsed.length) continue;
            const ctm = resolveCtm(el);
            if (!ctm) continue;
            for (const seg of parsed) {
              if (coords.length >= maxFloats) break;
              const mx1 = ctm.a * seg.x1 + ctm.c * seg.y1 + ctm.e - origin.left;
              const my1 = ctm.b * seg.x1 + ctm.d * seg.y1 + ctm.f - origin.top;
              const mx2 = ctm.a * seg.x2 + ctm.c * seg.y2 + ctm.e - origin.left;
              const my2 = ctm.b * seg.x2 + ctm.d * seg.y2 + ctm.f - origin.top;
              if (Number.isFinite(mx1) && Number.isFinite(my1) && Number.isFinite(mx2) && Number.isFinite(my2)) {
                coords.push(mx1, my1, mx2, my2);
              }
            }
          } else if (typeof el.getTotalLength === "function" && typeof el.getPointAtLength === "function") {
            const length = el.getTotalLength();
            if (length > 0 && Number.isFinite(length)) {
              fallbackPaths.push({ path: el, length });
              fallbackLength += length;
            }
          }
        }
        if (fallbackPaths.length > 0 && coords.length < maxFloats) {
          const remainingSegs = (maxFloats - coords.length) / 4;
          const step = Math.max(WIRE_SAMPLE_STEP_MAP, fallbackLength / Math.max(1, remainingSegs - fallbackPaths.length));
          for (const { path, length } of fallbackPaths) {
            if (coords.length >= maxFloats) break;
            const ctm = resolveCtm(path);
            if (!ctm) continue;
            const leftSegs = (maxFloats - coords.length) / 4;
            const segCount = Math.min(leftSegs, Math.max(1, Math.min(64, Math.ceil(length / step))));
            let prevX = Number.NaN;
            let prevY = Number.NaN;
            for (let i = 0; i <= segCount; i += 1) {
              const pt = path.getPointAtLength((length * i) / segCount);
              const mx = ctm.a * pt.x + ctm.c * pt.y + ctm.e - origin.left;
              const my = ctm.b * pt.x + ctm.d * pt.y + ctm.f - origin.top;
              if (Number.isFinite(mx) && Number.isFinite(my)) {
                if (Number.isFinite(prevX) && Number.isFinite(prevY)) coords.push(prevX, prevY, mx, my);
                prevX = mx;
                prevY = my;
              }
            }
          }
        }
        if (coords.length > 0) this.wireSegmentCoords = Float32Array.from(coords);
      }

      // Snapshot every opened directory handle once in unscaled map units.
      for (const label of this.container.querySelectorAll<HTMLElement>(".local-directory-label")) {
        const directory = label.dataset.directory ?? "";
        if (!directory) continue;
        const rect = label.getBoundingClientRect();
        const width = parseFloat(label.style.width) || rect.width;
        if (width <= 0) continue;
        const left = rect.left - origin.left;
        const top = rect.top - origin.top;

        const parentSpan = label.querySelector<HTMLElement>(".local-directory-parent");
        const leafSpan = label.querySelector<HTMLElement>(".local-directory-leaf");
        const leafStyle = leafSpan ? getComputedStyle(leafSpan) : getComputedStyle(label);
        const leafFont = `${leafStyle.fontStyle || "normal"} ${leafStyle.fontWeight || "650"} ${leafStyle.fontSize || "15px"} ${leafStyle.fontFamily || "sans-serif"}`;
        const leafSpacing = leafStyle.letterSpacing === "normal" ? "0px" : leafStyle.letterSpacing;
        const parentStyle = parentSpan ? getComputedStyle(parentSpan) : getComputedStyle(label);
        const parentFont = `${parentStyle.fontStyle || "normal"} ${parentStyle.fontWeight || "400"} ${parentStyle.fontSize || "15px"} ${parentStyle.fontFamily || "sans-serif"}`;
        const parentSpacing = parentStyle.letterSpacing === "normal" ? "0px" : parentStyle.letterSpacing;

        const leafText = leafSpan?.textContent ?? "";
        const domDirName = parseFloat(label.style.getPropertyValue("--dir-name")) || 0;
        const leafWidth = Math.max(domDirName, HANDLE_INDENT + Math.ceil(this.measureText(leafText, leafFont, leafSpacing)));

        const fullParent = parentSpan?.dataset.fullParent ?? "";
        const parentCandidates: ParentPathCandidate[] = [];
        if (fullParent) {
          parentCandidates.push({ text: fullParent, width: Math.ceil(this.measureText(fullParent, parentFont, parentSpacing)) });
          const parts = fullParent.split("/").filter(Boolean);
          for (let start = 1; start < parts.length; start += 1) {
            const text = `\u2026/${parts.slice(start).join("/")}/`;
            parentCandidates.push({ text, width: Math.ceil(this.measureText(text, parentFont, parentSpacing)) });
          }
        }

        const row = label.querySelector<HTMLElement>(".local-directory-row");
        const hasRowCells = Boolean(row?.classList.contains("local-directory-row--cells"));
        const rawCellsWords = hasRowCells ? Math.min(parseFloat(label.style.getPropertyValue("--cells-words")) || 0, 56) : 0;
        const cellsNear = label.dataset.hiddenLook !== "under" && rawCellsWords > 0 ? rawCellsWords + 6 : 0;
        // At far zoom (`data-far-handles="true"`), hidden-file cells move inline even when `hiddenLook="under"`.
        const cellsFar = rawCellsWords > 0 ? rawCellsWords + 8 : 0;
        const hasAncestry = Boolean(label.querySelector(".local-directory-controls > .local-directory-ancestors"));
        const controlsNear = (hasAncestry ? 54 : 28) + cellsNear;
        const controlsFar = 28 + cellsFar;
        const joinedWidth = parseFloat(label.style.getPropertyValue("--dir-joined")) || 0;
        const bandEl = label.closest<HTMLElement>(".local-directory-band");
        const bandRect = bandEl?.getBoundingClientRect();
        const bandLeft = bandRect && bandRect.width > 0 ? bandRect.left - origin.left : left;
        const bandTop = bandRect && bandRect.height > 0 ? bandRect.top - origin.top : top;
        const bandWidth = bandRect && bandRect.width > 0 ? bandRect.width : width;
        const bandHeight = bandRect && bandRect.height > 0 ? bandRect.height : undefined;
        let contourPoints: ScreenPoint[] | undefined;
        const shape = bandEl?.querySelector<SVGPathElement>(":scope > svg.local-membrane > path.local-membrane-shape");
        const shapeD = shape?.getAttribute("d") ?? "";
        if (shape && shapeD) {
          const parsed = parseContourPath(shapeD);
          const ownerSvg = shape.ownerSVGElement;
          const ctm = ownerSvg && typeof ownerSvg.getScreenCTM === "function"
            ? ownerSvg.getScreenCTM()
            : typeof shape.getScreenCTM === "function"
              ? shape.getScreenCTM()
              : null;
          if (parsed.length >= 3 && ctm) {
            const mapped: ScreenPoint[] = [];
            for (const pt of parsed) {
              const mx = ctm.a * pt.x + ctm.c * pt.y + ctm.e - origin.left;
              const my = ctm.b * pt.x + ctm.d * pt.y + ctm.f - origin.top;
              if (Number.isFinite(mx) && Number.isFinite(my)) mapped.push({ x: mx, y: my });
            }
            if (mapped.length >= 3) contourPoints = mapped;
          }
        }

        const depth = directory.split("/").filter(Boolean).length;
        const metric: DirectoryHandleMetric = {
          directory,
          left,
          top,
          width,
          depth,
          hasPinnedDescendant: pinnedDirs.has(directory),
          leafWidth,
          controlsNear,
          controlsFar,
          ...(joinedWidth > 0 ? { joinedWidth } : null),
          parentCandidates,
          bandLeft,
          bandTop,
          bandWidth,
          ...(bandHeight !== undefined ? { bandHeight } : null),
          ...(contourPoints ? { contourPoints } : null)
        };
        this.handles.push({
          metric,
          label,
          parentSpan,
          lastScale: Number.NaN,
          lastFarChrome: false,
          lastParentText: parentSpan?.textContent ?? "",
          lastVisible: label.getAttribute("data-handle-culled") !== "true",
          lastJoinedHidden: label.getAttribute("data-joined-hidden") === "true"
        });
      }
    });

    // Mark the deepest rendered directory handle enclosing each pinned card so HUD directory pills prefer them over
    // broad ancestors (even when one pin sits directly inside a parent directory that also has a child directory).
    if (this.handles.length && this.pinnedCards.length) {
      const deepestDirs = new Set<string>();
      for (const pin of this.pinnedCards) {
        let deepest = "";
        for (const entry of this.handles) {
          const dir = entry.metric.directory;
          if (isDescendantDirectory(pin.id, dir) && dir.length > deepest.length) deepest = dir;
        }
        if (deepest) deepestDirs.add(deepest);
      }
      for (const entry of this.handles) {
        if (deepestDirs.has(entry.metric.directory)) entry.metric.isDeepestPinned = true;
      }
    }

    // Reconcile pin pill button pool in `#map-hud` so `update()` only flips `transform` & `hidden`.
    const activeIds = new Set(this.pinnedCards.map(p => p.id));
    for (const [id, button] of this.pinPillElements) {
      if (!activeIds.has(id)) {
        button.remove();
        this.pinPillElements.delete(id);
      }
    }
    const pinButtons = this.pinnedCards.map(pin => {
      let button = this.pinPillElements.get(pin.id);
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "local-pin-pill";
        button.dataset.pinPill = "true";
        button.dataset.pinned = "true";
        button.dataset.nodeId = pin.id;
        button.dataset.copyFile = pin.id;
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          this.onActivatePin(pin.id);
        });
        this.hud.appendChild(button);
        this.pinPillElements.set(pin.id, button);
      }
      const subjectOnly = Boolean(pin.isSubjectOnly);
      button.dataset.pinned = subjectOnly ? "false" : "true";
      button.classList.toggle("local-pin-pill--primary", pin.isPrimary);
      button.classList.toggle("local-pin-pill--subject", subjectOnly);
      button.title = subjectOnly ? pin.id : `Pinned: ${pin.id}`;
      button.setAttribute("aria-label", subjectOnly ? `Focus ${pin.label}` : `Focus pinned file ${pin.label}`);
      button.innerHTML = subjectOnly
        ? '<span class="local-pin-pill__name"></span>'
        : `${PIN_ICON_SVG}<span class="local-pin-pill__name"></span>`;
      const nameSpan = button.querySelector<HTMLElement>(".local-pin-pill__name");
      if (nameSpan) nameSpan.textContent = pin.label;
      delete button.dataset.internal;
      button.style.visibility = "hidden";
      button.hidden = false;
      return { pin, button };
    });

    // Reconcile pooled directory pill buttons in `#map-hud` for the `< 8.4 px` / `>= 9.2 px` handoff.
    const dirLabels = directoryPillLabels(this.handles.map(h => h.metric.directory));
    const activeDirs = new Set(dirLabels.keys());
    for (const [dir, button] of this.dirPillElements) {
      if (!activeDirs.has(dir)) {
        button.remove();
        this.dirPillElements.delete(dir);
      }
    }
    const dirChevron = chevronMarkup(true, 10);
    const pillButtons = this.handles.map(entry => {
      const dir = entry.metric.directory;
      const labelText = dirLabels.get(dir) ?? dir;
      let button = this.dirPillElements.get(dir);
      if (!button) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "local-dir-pill";
        button.dataset.dirPill = "true";
        button.dataset.directory = dir;
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          this.onActivateDirectory?.(dir);
        });
        this.hud.appendChild(button);
        this.dirPillElements.set(dir, button);
      }
      button.title = dir;
      button.setAttribute("aria-label", `Focus folder ${dir}`);
      button.innerHTML = `${dirChevron}<span class="local-dir-pill__name"></span>`;
      const nameSpan = button.querySelector<HTMLElement>(".local-dir-pill__name");
      if (nameSpan) nameSpan.textContent = labelText;
      button.style.visibility = "hidden";
      button.hidden = false;
      return { entry, button, labelText };
    });
    // Single batched layout read of true rendered `.local-pin-pill` and `.local-dir-pill` widths (zero per-frame DOM reads in `update()`),
    // eliminating font-fallback drift between canvas `measureText` (`system-ui`) and DOM CSS (`sans-serif`).
    for (const { pin, button } of pinButtons) {
      const measured = button.getBoundingClientRect().width;
      if (measured > 0) pin.estimatedPillWidth = Math.min(240, roundTenth(measured));
    }
    const compactPinButtons = pinButtons.filter(({ pin }) => !pin.isSubjectOnly);
    for (const { button } of compactPinButtons) button.dataset.internal = "true";
    for (const { pin, button } of compactPinButtons) {
      const measured = button.getBoundingClientRect().width;
      if (measured > 0) pin.estimatedInternalPillWidth = Math.min(240, roundTenth(measured));
    }
    for (const { button } of compactPinButtons) delete button.dataset.internal;
    for (const { pin } of pinButtons) {
      if (pin.isSubjectOnly) pin.estimatedInternalPillWidth = pin.estimatedPillWidth;
    }
    for (const { entry, button, labelText } of pillButtons) {
      const measured = button.getBoundingClientRect().width;
      entry.metric.estimatedPillWidth = measured > 0
        ? Math.min(DIR_PILL_MAX_WIDTH, roundTenth(measured))
        : Math.max(
            DIR_PILL_MIN_WIDTH,
            Math.min(DIR_PILL_MAX_WIDTH, Math.ceil(this.measureText(labelText, '600 11px "Segoe UI", sans-serif')) + 28)
          );
    }
    for (const { button } of pinButtons) {
      button.hidden = true;
      button.style.visibility = "";
    }
    for (const { button } of pillButtons) {
      button.hidden = true;
      button.style.visibility = "";
    }
    this.renderDirectoryTethers([]);
  }

  /** Keep a single far-zoom hover label as attention passes between files and folders. */
  public setHoveredTile(id: string | null, command: string | null = null): void {
    if (this.hoveredTileId === id && this.focusedCommand === command) return;
    this.hoveredTileId = id;
    this.focusedCommand = command;
    this.renderHoverPill();
  }

  /** Clear all HUD elements when the map is emptied. */
  public clear(): void {
    this.handles = [];
    this.pinnedCards = [];
    this.secondaryAvoidBounds = [];
    this.wireSegmentCoords = new Float32Array(0);
    for (const tile of this.tilesById.values()) tile.caption?.remove();
    this.tilesById.clear();
    for (const button of this.pinPillElements.values()) button.remove();
    this.pinPillElements.clear();
    for (const button of this.dirPillElements.values()) button.remove();
    this.dirPillElements.clear();
    if (this.tetherSvg) {
      this.tetherSvg.remove();
      this.tetherSvg = null;
    }
    this.tetherPool = [];
    this.dirHudActive = false;
    if (this.hoverPill) {
      this.hoverPill.remove();
      this.hoverPill = null;
    }
    this.hoveredTileId = null;
    this.focusedCommand = null;
  }

  /**
   * Project cached geometry for the current camera transform. Pure arithmetic — performs ZERO DOM layout reads.
   */
  public update(camera: MapTransform, frame: Frame, safe: SafeRect, schematicActive = false): void {
    this.schematicActive = schematicActive;
    this.lastCamera = camera;
    this.lastFrame = frame;
    this.lastSafe = safe;

    // Project card/folder avoidance boxes and visible wire segments once per frame whenever pin pills or directory pills run.
    this.dirHudActive = nextDirectoryHudMode(camera.k, this.dirHudActive);
    const activePins = schematicActive ? this.pinnedCards : this.pinnedCards.filter(pin => !pin.isSubjectOnly);
    const hasPinPills = activePins.length > 0 && (camera.k < PIN_PILL_THRESHOLD || schematicActive) && frame.width > 0 && frame.height > 0;
    const pinnedCardBoxes: ScreenBox[] = [];
    const secondaryAvoidBoxes: ScreenBox[] = [];
    const wireSegments: ScreenSegment[] = [];
    if (hasPinPills || (this.dirHudActive && this.handles.length > 0)) {
      const cullRight = Math.max(safe.right, safe.left + PILL_SAFE_INSET + DIR_PILL_MIN_WIDTH);
      const cullBottom = Math.max(safe.bottom, safe.top + PILL_SAFE_INSET + Math.max(DIR_PILL_HEIGHT, PIN_PILL_HEIGHT));
      const inAvoidRange = (box: ScreenBox): boolean =>
        box.right + DIR_PILL_COLLISION_PAD > safe.left
        && box.left - DIR_PILL_COLLISION_PAD < cullRight
        && box.bottom + DIR_PILL_COLLISION_PAD > safe.top
        && box.top - DIR_PILL_COLLISION_PAD < cullBottom;
      for (const pin of this.pinnedCards) {
        const box = projectAvoidBox(pin.bounds, camera, DIR_PILL_SOCKET_MARGIN_X);
        if (inAvoidRange(box)) pinnedCardBoxes.push(box);
      }
      for (const bounds of this.secondaryAvoidBounds) {
        const box = projectAvoidBox(bounds, camera, DIR_PILL_SOCKET_MARGIN_X);
        if (inAvoidRange(box)) secondaryAvoidBoxes.push(box);
      }
      const k = Math.max(camera.k, 1e-4);
      const wireCoords = this.wireSegmentCoords;
      for (let i = 0; i < wireCoords.length; i += 4) {
        const sx1 = camera.x + wireCoords[i] * k;
        const sy1 = camera.y + wireCoords[i + 1] * k;
        const sx2 = camera.x + wireCoords[i + 2] * k;
        const sy2 = camera.y + wireCoords[i + 3] * k;
        if (Math.max(sx1, sx2) + DIR_PILL_WIRE_PAD > safe.left
          && Math.min(sx1, sx2) - DIR_PILL_WIRE_PAD < cullRight
          && Math.max(sy1, sy2) + DIR_PILL_WIRE_PAD > safe.top
          && Math.min(sy1, sy2) - DIR_PILL_WIRE_PAD < cullBottom) {
          wireSegments.push({ x1: sx1, y1: sy1, x2: sx2, y2: sy2 });
        }
      }
    }

    // 1. Update screen-space pin pills below PIN_PILL_THRESHOLD (and across schematic LOD) first so directory handles and pills yield cleanly around them.
    const pillPositions = hasPinPills
      ? computePinPillPositions(activePins, camera, frame, safe, pinnedCardBoxes, secondaryAvoidBoxes, wireSegments, schematicActive)
      : [];
    const pillObstacles: ScreenBox[] = [];
    const shownIds = new Set<string>();
    const tethered: Array<{ left: number; top: number; width: number; height: number; tether?: DirectoryPillTether }> = [];
    for (const pos of pillPositions) {
      const button = this.pinPillElements.get(pos.id);
      if (!button) continue;
      shownIds.add(pos.id);
      if (button.hidden) button.hidden = false;
      const isInternal = Boolean(pos.internal);
      if ((button.dataset.internal === "true") !== isInternal) {
        if (isInternal) button.dataset.internal = "true";
        else delete button.dataset.internal;
      }
      button.style.transform = `translate3d(${pos.left}px, ${pos.top}px, 0)`;
      pillObstacles.push({
        left: pos.left,
        top: pos.top,
        right: pos.left + pos.width,
        bottom: pos.top + PIN_PILL_HEIGHT
      });
      if (pos.tether) tethered.push({ left: pos.left, top: pos.top, width: pos.width, height: PIN_PILL_HEIGHT, tether: pos.tether });
    }
    for (const [id, button] of this.pinPillElements) {
      if (!shownIds.has(id) && !button.hidden) button.hidden = true;
    }

    // 2. Update directory handles and, below the 8.4/9.2 px hysteresis cliff, swap to quiet `#map-hud` directory pills.
    // Attributes are written directly onto each contained `.local-directory-label` (never `#map-container`) so
    // crossing the far-chrome threshold never invalidates style across card/symbol subtrees.
    if (this.handles.length) {
      const metrics = this.handles.map(h => h.metric);
      const placements = computeDirectoryHandleLayout(metrics, camera, pillObstacles, this.dirHudActive);
      for (let i = 0; i < this.handles.length; i += 1) {
        const entry = this.handles[i];
        const next = placements[i];
        if (entry.lastScale !== next.scale) {
          entry.label.style.setProperty("--dir-scale", String(next.scale));
          entry.lastScale = next.scale;
        }
        if (entry.lastVisible !== next.visible) {
          if (next.visible) entry.label.removeAttribute("data-handle-culled");
          else entry.label.setAttribute("data-handle-culled", "true");
          entry.lastVisible = next.visible;
        }
        if (entry.lastJoinedHidden !== next.joinedHidden) {
          if (next.joinedHidden) entry.label.setAttribute("data-joined-hidden", "true");
          else entry.label.removeAttribute("data-joined-hidden");
          entry.lastJoinedHidden = next.joinedHidden;
        }
        if (entry.lastFarChrome !== next.farChrome) {
          if (next.farChrome) entry.label.setAttribute("data-far-handles", "true");
          else entry.label.removeAttribute("data-far-handles");
          entry.lastFarChrome = next.farChrome;
        }
        if (entry.parentSpan && entry.lastParentText !== next.parentText) {
          entry.parentSpan.textContent = next.parentText;
          entry.lastParentText = next.parentText;
        }
      }
      if (this.dirHudActive) {
        const dirPositions = computeDirectoryPillPositions(
          metrics,
          camera,
          frame,
          safe,
          pillObstacles,
          DIR_PILL_MAX_COUNT,
          pinnedCardBoxes,
          secondaryAvoidBoxes,
          [],
          wireSegments
        );
        const shownDirs = new Set<string>();
        for (const pos of dirPositions) {
          const button = this.dirPillElements.get(pos.directory);
          if (!button) continue;
          shownDirs.add(pos.directory);
          if (button.hidden) button.hidden = false;
          button.style.transform = `translate3d(${pos.left}px, ${pos.top}px, 0)`;
          if (pos.tether) tethered.push({ left: pos.left, top: pos.top, width: pos.width, height: DIR_PILL_HEIGHT, tether: pos.tether });
        }
        for (const [dir, button] of this.dirPillElements) {
          if (!shownDirs.has(dir) && !button.hidden) button.hidden = true;
        }
      } else {
        for (const button of this.dirPillElements.values()) {
          if (!button.hidden) button.hidden = true;
        }
      }
    }
    this.renderDirectoryTethers(tethered);

    // 3. The names follow the surfaces themselves, including dimming, mirroring and motion.
    if (schematicActive) this.renderTileNames(camera, frame, shownIds);
    this.renderHoverPill();
  }

  /** Work only with cached bounds. A pan writes nothing to already visible names. */
  private renderTileNames(camera: MapTransform, frame: Frame, namedByPill: ReadonlySet<string>): void {
    const { k, x, y } = camera;
    for (const tile of this.tilesById.values()) {
      const { bounds } = tile;
      // Keep a useful prefix beside an ellipsis and a clear line under a closed folder's tab.
      const height = bounds.height * k;
      if (bounds.width * k < 36 || height < (tile.folder ? 18 : 19) || namedByPill.has(tile.id)) {
        if (tile.caption && !tile.caption.hidden) tile.caption.hidden = true;
        continue;
      }
      if (x + bounds.right * k < 0 || x + bounds.left * k > frame.width
        || y + bounds.bottom * k < 0 || y + bounds.top * k > frame.height) continue;
      if (!tile.caption) {
        tile.caption = document.createElement("span");
        tile.caption.className = "local-schematic-name";
        tile.caption.setAttribute("aria-hidden", "true");
        tile.caption.dataset.name = seamsOf(tile.label).join("\u200b");
        tile.element.append(tile.caption);
      }
      if (tile.caption.hidden) tile.caption.hidden = false;
      if (tile.scale !== k) {
        tile.caption.style.width = `${k * 100}%`;
        tile.caption.style.transform = `scale(${1 / k})`;
        tile.caption.classList.toggle(tile.folder ? "local-schematic-name--compact" : "local-schematic-name--wrap",
          tile.folder ? height < 26 : height >= 36);
        tile.scale = k;
      }
    }
  }

  /** Reconcile pooled hairline connectors inside `#map-hud` linking displaced pin and directory pills to their anchors. */
  private renderDirectoryTethers(positions: ReadonlyArray<{ left: number; top: number; width: number; height?: number; tether?: DirectoryPillTether }>): void {
    let count = 0;
    for (const pos of positions) if (pos.tether) count += 1;
    if (count === 0) {
      if (this.tetherSvg && !this.tetherSvg.hasAttribute("hidden")) this.tetherSvg.setAttribute("hidden", "");
      return;
    }
    if (!this.tetherSvg) {
      const svg = document.createElementNS(SVG_NS, "svg");
      svg.setAttribute("class", "far-dir-tethers");
      svg.setAttribute("aria-hidden", "true");
      this.hud.prepend(svg);
      this.tetherSvg = svg;
    } else if (this.tetherSvg.hasAttribute("hidden")) {
      this.tetherSvg.removeAttribute("hidden");
    }
    let index = 0;
    for (const pos of positions) {
      const tether = pos.tether;
      if (!tether) continue;
      let entry = this.tetherPool[index];
      if (!entry) {
        const line = document.createElementNS(SVG_NS, "line");
        line.setAttribute("class", "far-dir-tethers__line");
        const dot = document.createElementNS(SVG_NS, "circle");
        dot.setAttribute("class", "far-dir-tethers__dot");
        dot.setAttribute("r", "2");
        this.tetherSvg.append(line, dot);
        entry = { line, dot };
        this.tetherPool.push(entry);
      }
      const dx = tether.x2 - tether.x1;
      const dy = tether.y2 - tether.y1;
      const len = Math.hypot(dx, dy);
      // Tuck the rendered start behind the opaque `z-index: 1` pill rim (4 px near its 4 px rounded corners, 1 px on
      // straight edges) so sub-pixel rounding never leaves a hairline gap; `(x2, y2)` stays strictly on the contour.
      const pillHeight = pos.height ?? DIR_PILL_HEIGHT;
      const nearCorner =
        Math.min(Math.abs(tether.x1 - pos.left), Math.abs(tether.x1 - (pos.left + pos.width))) < 4
        && Math.min(Math.abs(tether.y1 - pos.top), Math.abs(tether.y1 - (pos.top + pillHeight))) < 4;
      const inset = nearCorner ? 4 : 1;
      const startX = len > 1e-4 ? roundTenth(tether.x1 - (dx / len) * inset) : tether.x1;
      const startY = len > 1e-4 ? roundTenth(tether.y1 - (dy / len) * inset) : tether.y1;
      entry.line.setAttribute("x1", String(startX));
      entry.line.setAttribute("y1", String(startY));
      entry.line.setAttribute("x2", String(tether.x2));
      entry.line.setAttribute("y2", String(tether.y2));
      if (entry.line.hasAttribute("hidden")) entry.line.removeAttribute("hidden");
      entry.dot.setAttribute("cx", String(tether.x2));
      entry.dot.setAttribute("cy", String(tether.y2));
      if (entry.dot.hasAttribute("hidden")) entry.dot.removeAttribute("hidden");
      index += 1;
    }
    for (let i = index; i < this.tetherPool.length; i += 1) {
      const entry = this.tetherPool[i];
      if (!entry.line.hasAttribute("hidden")) entry.line.setAttribute("hidden", "");
      if (!entry.dot.hasAttribute("hidden")) entry.dot.setAttribute("hidden", "");
    }
  }

  private renderHoverPill(): void {
    const id = this.hoveredTileId;
    const card = id ? this.tilesById.get(id) : undefined;
    const k = this.lastCamera.k;
    if (card) card.nameWidth ??= Math.ceil(this.measureText(card.label, '600 11px "Segoe UI", sans-serif'));
    const fullCaption = card && this.schematicActive && card.caption && !card.caption.hidden
      && card.bounds.width * k >= (card.nameWidth ?? 0) + 10;
    const command = this.schematicActive ? this.focusedCommand : null;
    const shouldShow = Boolean(
      card
      && (command || !card.pinned && !fullCaption && this.pinPillElements.get(card.id)?.hidden !== false)
      && this.schematicActive
      && this.lastFrame.width > 0
    );
    if (!shouldShow || !card) {
      if (this.hoverPill && !this.hoverPill.hidden) this.hoverPill.hidden = true;
      return;
    }
    if (!this.hoverPill) {
      this.hoverPill = document.createElement("div");
      this.hoverPill.className = "local-hover-pill";
      this.hoverPill.dataset.hoverPill = "true";
      this.hoverPill.setAttribute("aria-hidden", "true");
      this.hud.appendChild(this.hoverPill);
    }
    const label = command || card.label;
    if (this.hoverPill.textContent !== label) this.hoverPill.textContent = label;
    const cardLeft = this.lastCamera.x + card.bounds.left * k;
    const cardRight = this.lastCamera.x + card.bounds.right * k;
    const cardTop = this.lastCamera.y + card.bounds.top * k;
    const width = command ? this.measureText(command, '600 11px "Segoe UI", sans-serif') : card.nameWidth ?? 0;
    const estimatedW = Math.min(220, Math.max(48, width + 18));
    const minLeft = this.lastSafe.left + PILL_SAFE_INSET;
    const maxRight = Math.max(minLeft + 40, this.lastSafe.right - PILL_SAFE_INSET);
    const minTop = this.lastSafe.top + PILL_SAFE_INSET;
    const maxBottom = Math.max(minTop + PIN_PILL_HEIGHT, this.lastSafe.bottom - PILL_SAFE_INSET);
    const left = Math.max(minLeft, Math.min((cardLeft + cardRight) / 2 - estimatedW / 2, maxRight - estimatedW));
    const above = cardTop - PIN_PILL_HEIGHT - 4;
    const below = this.lastCamera.y + card.bounds.bottom * k + 4;
    const top = above < minTop && below + PIN_PILL_HEIGHT <= maxBottom
      ? below : Math.max(minTop, Math.min(above, maxBottom - PIN_PILL_HEIGHT));
    this.hoverPill.style.transform = `translate3d(${Math.round(left * 10) / 10}px, ${Math.round(top * 10) / 10}px, 0)`;
    if (this.hoverPill.hidden) this.hoverPill.hidden = false;
  }
}
