/**
 * Pure-GPU far-zoom screen-space HUD and monotonic directory-handle layout for the 2D Local Map.
 *
 * Replaces CSS zoom-look breakpoints and DOM-reflowing `Files only` layouts with pure arithmetic driven from
 * cached unscaled map coordinates:
 * - Directory handles scale monotonically up to stay legible (`>= 9.2 px` on screen) without ever clipping parent
 *   prefixes mid-word or colliding with neighbouring handles; once their screen font size drops below `8.4 px`,
 *   up to {@link DIR_PILL_MAX_COUNT} quiet screen-space directory pills (`[data-dir-pill]`) take over with hysteresis
 *   (returning to in-DOM handles at `>= 9.2 px`).
 * - Pinned cards gain crisp screen-space pills (`[data-pin-pill]`) below `PIN_PILL_THRESHOLD` (`k < 0.65`), matching
 *   3D's immediate pin salience across every zoom scale and palette.
 * - Hovered unpinned cards below `HOVER_PILL_THRESHOLD` (`k < 0.65`) show a quiet screen-space filename pill.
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

/** Zoom scale below which pinned cards show screen-space pills (`13 * 0.65 ≈ 8.45 px` card text, so pills appear only once card titles get small). */
export const PIN_PILL_THRESHOLD = 0.65;

/** Zoom scale below which hovering an unpinned card shows a quiet screen-space filename pill. */
export const HOVER_PILL_THRESHOLD = 0.65;

/** Target minimum screen font size (px) for visible directory handles across zoom levels. */
export const DIR_HANDLE_MIN_FONT_PX = 9.2;

/** Absolute minimum rendered screen font size (px) below which an extremely zoomed-out handle is culled. */
export const DIR_HANDLE_CULL_FONT_PX = 8.4;

/**
 * Maximum CSS scale factor applied to a directory handle row at far zoom (`15 * 3.8 = 57 px <= 60 px` strip height),
 * keeping every handle strictly inside its header strip with clean air above the first card below it.
 */
export const DIR_HANDLE_EXTREME_MAX_SCALE = 3.8;

/** Scale threshold above which secondary handle chrome (ancestry button, under-handle cell field) yields for room. */
export const DIR_HANDLE_FAR_CHROME_SCALE = 1.35;

/** Zoom scale below which 2D cards enter paint-only quiet schematic mode (`13 * 0.38 ≈ 4.9 px` titles). */
export const SCHEMATIC_LOD_ENTER_SCALE = 0.38;

/** Zoom scale above which 2D cards leave paint-only quiet schematic mode (hysteresis band prevents threshold flicker). */
export const SCHEMATIC_LOD_EXIT_SCALE = 0.42;

/** Maximum number of quiet screen-space directory pills rendered in `#map-hud` (ceiling, not quota). */
export const DIR_PILL_MAX_COUNT = 8;

/** Unquantized in-DOM handle screen font size (px) at or above which directory labels return from `#map-hud`. */
export const DIR_HANDLE_HUD_EXIT_FONT_PX = DIR_HANDLE_MIN_FONT_PX;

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
const DIR_PILL_TETHER_MAX_GAP = 48;

/** Map-unit arc-length step and total sample cap when caching visible wire/conduit paths in `syncFromDom()`. */
const WIRE_SAMPLE_STEP_MAP = 120;
const WIRE_SAMPLE_MAX_POINTS = 2400;
const WIRE_SAMPLE_SELECTOR = "path.connection-path:not(.bundle-run):not(.self-loop):not(.returning), path.directory-conduit";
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

/** Cached unscaled map-space metrics for one pinned card. */
export interface PinnedCardMetric {
  id: string;
  label: string;
  bounds: Bounds;
  isPrimary: boolean;
  estimatedPillWidth: number;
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
  /** Estimated width in CSS pixels (used for obstacle avoidance by directory handles). */
  width: number;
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

const roundTenth = (value: number): number => Math.round(value * 10) / 10;

function computeDirectoryPillTether(pill: ScreenBox, contour: ScreenBox): DirectoryPillTether | undefined {
  const gapLeft = pill.right < contour.left ? contour.left - pill.right : 0;
  const gapRight = pill.left > contour.right ? pill.left - contour.right : 0;
  const gapTop = pill.bottom < contour.top ? contour.top - pill.bottom : 0;
  const gapBottom = pill.top > contour.bottom ? pill.top - contour.bottom : 0;
  const dx = gapLeft || gapRight;
  const dy = gapTop || gapBottom;
  const gap = Math.hypot(dx, dy);
  if (gap <= DIR_PILL_TETHER_MIN_GAP || gap > DIR_PILL_TETHER_MAX_GAP) return undefined;
  const x1 = gapLeft ? pill.right : gapRight ? pill.left : (Math.max(pill.left, contour.left) + Math.min(pill.right, contour.right)) / 2;
  const x2 = gapLeft ? contour.left : gapRight ? contour.right : x1;
  const y1 = gapTop ? pill.bottom : gapBottom ? pill.top : (Math.max(pill.top, contour.top) + Math.min(pill.bottom, contour.bottom)) / 2;
  const y2 = gapTop ? contour.top : gapBottom ? contour.bottom : y1;
  return { x1: roundTenth(x1), y1: roundTenth(y1), x2: roundTenth(x2), y2: roundTenth(y2) };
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

/** Return whether 2D cards should render in paint-only quiet schematic mode with hysteresis across `0.38..0.42`. */
export function nextSchematicLod(scale: number, currentlySchematic: boolean): boolean {
  return currentlySchematic ? scale <= SCHEMATIC_LOD_EXIT_SCALE : scale < SCHEMATIC_LOD_ENTER_SCALE;
}

/**
 * Return whether zoomed-out directory labels should hand off from in-DOM handles to `#map-hud` directory pills.
 *
 * Uses unquantized handle font size with hysteresis (`< 8.4 px` enters HUD, `>= 9.2 px` returns to in-DOM) so labels
 * never flicker across the `k ≈ 0.17..0.19` cliff or oscillate on `0.02` CSS `--dir-scale` rounding steps.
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
 * 3. Sampled wire-bundle hits (`wirePoints`: projected points along visible wires and conduits).
 * 4. Foreign sibling-band overlap (for outside-band probes only, keeping names attached to their own contour).
 *
 * When every in-band probe touches a primary/secondary soft-avoid box or a wire point, probes just outside the band's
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
  wirePoints: readonly ScreenPoint[] = []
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
  if (avoidLists.length || wirePoints.length) {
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
    if (wirePoints.length) {
      const reachX = width + DIR_PILL_COLLISION_PAD + DIR_PILL_SOCKET_MARGIN_X + DIR_PILL_WIRE_PAD + 4;
      const reachY = DIR_PILL_HEIGHT + DIR_PILL_COLLISION_PAD + DIR_PILL_WIRE_PAD + 4;
      const wMinX = Math.min(bandLeft, bxMin) - reachX;
      const wMaxX = Math.max(bandRight, bxMax + width) + reachX;
      const wMinY = Math.min(bandTop, topY) - reachY;
      const wMaxY = Math.max(bandBottom, bottomY + DIR_PILL_HEIGHT) + reachY;
      const filtered: ScreenPoint[] = [];
      for (const wp of wirePoints) {
        if (wp.x >= wMinX && wp.x <= wMaxX && wp.y >= wMinY && wp.y <= wMaxY) filtered.push(wp);
      }
      localWirePoints = filtered;
    }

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
      const fractions = localWirePoints.length ? [0.25, 0.5, 0.75, 1, 0.125, 0.375, 0.625, 0.875] : [0.25, 0.5, 0.75, 1];
      for (const fraction of fractions) target.push([rowMinX + span * fraction, rowY]);
      if (localWirePoints.length) {
        // Step just past thin wire crossings or narrow bundles encountered at the start or midpoint of the row.
        const wTop = rowY - DIR_PILL_WIRE_PAD;
        const wBottom = rowY + DIR_PILL_HEIGHT + DIR_PILL_WIRE_PAD;
        for (const seed of [rowMinX, rowMinX + span * 0.5]) {
          let x = seed;
          for (let step = 0; step < 3; step += 1) {
            let maxWireX = -1;
            for (const wp of localWirePoints) {
              if (wp.y >= wTop && wp.y <= wBottom && wp.x >= x - DIR_PILL_WIRE_PAD && wp.x <= x + width + DIR_PILL_WIRE_PAD) {
                if (wp.x > maxWireX) maxWireX = wp.x;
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

    const seen = new Set<string>();
    const best = {
      box: null as ScreenBox | null,
      primary: Number.POSITIVE_INFINITY,
      secondary: Number.POSITIVE_INFINITY,
      wireHits: Number.POSITIVE_INFINITY,
      foreign: Number.POSITIVE_INFINITY
    };
    const evaluate = (px: number, py: number, foreignBands?: readonly ScreenBox[]): boolean => {
      if (px < minLeft - 1e-6 || px + width > maxRight + 1e-6 || py < minTop - 1e-6 || py + DIR_PILL_HEIGHT > maxBottom + 1e-6) {
        return false;
      }
      const key = `${Math.round(px * 10)},${Math.round(py * 10)}`;
      if (seen.has(key)) return false;
      seen.add(key);
      const box = makeBox(px, py, width);
      if (placed.some(existing => boxesOverlap(existing, box, DIR_PILL_COLLISION_PAD))) return false;
      let primary = 0;
      for (const avoid of softAvoid) primary += boxOverlapArea(avoid, box, DIR_PILL_COLLISION_PAD);
      let secondary = 0;
      for (const avoid of secondarySoftAvoid) secondary += boxOverlapArea(avoid, box, DIR_PILL_COLLISION_PAD);
      let wireHits = 0;
      if (localWirePoints.length) {
        const wLeft = box.left - DIR_PILL_WIRE_PAD;
        const wRight = box.right + DIR_PILL_WIRE_PAD;
        const wTop = box.top - DIR_PILL_WIRE_PAD;
        const wBottom = box.bottom + DIR_PILL_WIRE_PAD;
        for (const wp of localWirePoints) {
          if (wp.x >= wLeft && wp.x <= wRight && wp.y >= wTop && wp.y <= wBottom) wireHits += 1;
        }
      }
      let foreign = 0;
      if (foreignBands) {
        for (const band of foreignBands) foreign += boxOverlapArea(band, box, 0);
      }
      const better =
        primary < best.primary
        || (primary === best.primary && secondary < best.secondary)
        || (primary === best.primary && secondary === best.secondary && wireHits < best.wireHits)
        || (primary === best.primary && secondary === best.secondary && wireHits === best.wireHits && foreign < best.foreign);
      if (better) {
        best.box = box;
        best.primary = primary;
        best.secondary = secondary;
        best.wireHits = wireHits;
        best.foreign = foreign;
      }
      return primary === 0 && secondary === 0 && wireHits === 0 && foreign === 0;
    };

    for (const [px, py] of probes) {
      if (evaluate(px, py)) break;
    }
    // Before accepting a pill that penetrates a pinned card, unpinned schematic card, collapsed folder, or dense wire
    // bundle, try just outside the band's four edges within safe viewport bounds (leaving zero-overlap, wire-free
    // in-band placements unchanged and preferring empty space outside sibling directory contours).
    if (best.box && (best.primary > 0 || best.secondary > 0 || best.wireHits > 0)) {
      const outside: Array<[number, number]> = [];
      const outsideLeft = bandLeft - width - DIR_PILL_COLLISION_PAD;
      const outsideRight = bandRight + DIR_PILL_COLLISION_PAD;
      const preferredAbove = (isStepped ? rawTop : Math.min(rawTop, bandTop)) - DIR_PILL_HEIGHT - DIR_PILL_COLLISION_PAD;
      const fallbackAbove = rawTop - DIR_PILL_HEIGHT - DIR_PILL_COLLISION_PAD;
      const aboveY = preferredAbove >= minTop ? preferredAbove : fallbackAbove >= minTop ? fallbackAbove : null;
      const belowY = bandBottom + DIR_PILL_COLLISION_PAD;

      const pushSideAt = (baseX: number, rowY: number, edge: "left" | "right"): void => {
        outside.push([baseX, rowY]);
        const probeBox = makeBox(baseX, rowY, width);
        if (edge === "left") {
          let minEdge = bandLeft;
          for (const list of avoidLists) {
            for (const blocker of list) {
              if (blocker.left < minEdge && blocker.left >= bandLeft - DIR_PILL_SOCKET_MARGIN_X
                && boxesOverlap(blocker, probeBox, DIR_PILL_COLLISION_PAD)) {
                minEdge = blocker.left;
              }
            }
          }
          if (minEdge < bandLeft) {
            const nudgedX = minEdge - width - DIR_PILL_COLLISION_PAD;
            if (nudgedX >= minLeft) outside.push([nudgedX, rowY]);
          }
        } else {
          let maxEdge = bandRight;
          for (const list of avoidLists) {
            for (const blocker of list) {
              if (blocker.right > maxEdge && blocker.right <= bandRight + DIR_PILL_SOCKET_MARGIN_X
                && boxesOverlap(blocker, probeBox, DIR_PILL_COLLISION_PAD)) {
                maxEdge = blocker.right;
              }
            }
          }
          if (maxEdge > bandRight) {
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
        if (localWirePoints.length && bottomY - topY > DIR_PILL_HEIGHT) {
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
      if (belowY + DIR_PILL_HEIGHT <= maxBottom) pushHorizontalOutside(belowY);
      if (outsideLeft >= minLeft) pushLowerSide(outsideLeft, "left");
      if (outsideRight <= safeMaxLeft) pushLowerSide(outsideRight, "right");
      if (isStepped && spanX > 2) {
        const bandAboveY = bandTop - DIR_PILL_HEIGHT - DIR_PILL_COLLISION_PAD;
        if (bandAboveY >= minTop && (aboveY === null || Math.abs(bandAboveY - aboveY) > 1)) {
          pushRowProbes(outside, bandAboveY, bxMin + spanX * 0.5, bxMax);
        }
      }

      if (outside.length) {
        const foreignBands = bandBoxes
          .filter(entry =>
            entry.directory !== metric.directory
            && !isDescendantDirectory(metric.directory, entry.directory)
            && !isDescendantDirectory(entry.directory, metric.directory)
          )
          .map(entry => entry.box);
        for (const [px, py] of outside) {
          if (evaluate(px, py, foreignBands)) break;
        }
      }
    }
    const chosen = best.box;
    if (!chosen) continue;
    placed.push(chosen);
    const outLeft = roundTenth(chosen.left);
    const outTop = roundTenth(chosen.top);
    const pillBox: ScreenBox = { left: outLeft, top: outTop, right: outLeft + width, bottom: outTop + DIR_PILL_HEIGHT };
    // On stepped contours where column 0 starts lower than `bandTop`, anchor left-half pills to column 0's `rawTop`
    // rather than treating the empty cutout above column 0 as interior contour area.
    const contourTop = isStepped && pillBox.right <= bandLeft + bandW * 0.5 + 1 ? rawTop : bandTop;
    const tether = computeDirectoryPillTether(pillBox, { left: bandLeft, top: contourTop, right: bandRight, bottom: bandBottom });
    result.push({
      directory: metric.directory,
      label,
      left: outLeft,
      top: outTop,
      width,
      ...(tether ? { tether } : null)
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
  // Quantize to 0.02 steps (exact 1.0 at reading zoom) so smooth wheel zoom stays monotonic while halving handle updates.
  const scale = clampedScale <= 1.01 ? 1 : Math.round(clampedScale * 50) / 50;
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
 * Project pinned card bounds into clamped, non-overlapping screen-space HUD pill coordinates when zoomed below
 * `PIN_PILL_THRESHOLD`. Returns an empty array at reading zoom (`camera.k >= PIN_PILL_THRESHOLD`).
 */
export function computePinPillPositions(
  pins: readonly PinnedCardMetric[],
  camera: MapTransform,
  frame: Frame,
  safe: SafeRect
): PinPillPlacement[] {
  if (!pins.length || camera.k >= PIN_PILL_THRESHOLD || frame.width <= 0 || frame.height <= 0) return [];
  const k = camera.k;
  const minLeft = safe.left + PILL_SAFE_INSET;
  const maxRight = Math.max(minLeft + 40, safe.right - PILL_SAFE_INSET);
  const minTop = safe.top + PILL_SAFE_INSET;
  const maxBottom = Math.max(minTop + PIN_PILL_HEIGHT, safe.bottom - PILL_SAFE_INSET);

  interface Candidate {
    pin: PinnedCardMetric;
    width: number;
    left: number;
    top: number;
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
    const centerX = (cardLeft + cardRight) / 2;
    const rawLeft = centerX - width / 2;
    const left = Math.max(minLeft, Math.min(rawLeft, maxRight - width));
    // Sit cleanly above the card's top rim so the pill never overlaps its own card header row.
    const rawTop = cardTop - PIN_PILL_HEIGHT - PIN_PILL_OFFSET;
    const top = Math.max(minTop, Math.min(rawTop, maxBottom - PIN_PILL_HEIGHT));
    candidates.push({ pin, width, left, top });
  }

  // Primary subject first, then top-to-bottom, left-to-right for deterministic de-overlapping.
  candidates.sort((a, b) => {
    if (a.pin.isPrimary !== b.pin.isPrimary) return a.pin.isPrimary ? -1 : 1;
    if (Math.abs(a.top - b.top) > 1) return a.top - b.top;
    return a.left - b.left;
  });

  const placed: ScreenBox[] = [];
  const result: PinPillPlacement[] = [];

  for (const item of candidates) {
    let top = item.top;
    const makeBox = (t: number): ScreenBox => ({ left: item.left, top: t, right: item.left + item.width, bottom: t + PIN_PILL_HEIGHT });
    let box = makeBox(top);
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
      box = makeBox(top);
      attempts += 1;
    }
    placed.push(box);
    result.push({
      id: item.pin.id,
      label: item.pin.label,
      isPrimary: item.pin.isPrimary,
      left: Math.round(item.left * 10) / 10,
      top: Math.round(top * 10) / 10,
      width: item.width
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

interface CachedCardHoverMetric {
  id: string;
  label: string;
  bounds: Bounds;
  pinned: boolean;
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
  private wireSampleCoords: Float32Array = new Float32Array(0);
  private cardsById = new Map<string, CachedCardHoverMetric>();
  private pinPillElements = new Map<string, HTMLButtonElement>();
  private dirPillElements = new Map<string, HTMLButtonElement>();
  private tetherSvg: SVGSVGElement | null = null;
  private tetherPool: Array<{ line: SVGLineElement; dot: SVGCircleElement }> = [];
  private dirHudActive = false;
  private hoverPill: HTMLDivElement | null = null;
  private hoveredCardId: string | null = null;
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
    this.wireSampleCoords = new Float32Array(0);
    this.cardsById.clear();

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
        this.cardsById.set(id, { id, label, bounds, pinned });
        if (pinned) {
          const slash = id.lastIndexOf("/");
          let dir = slash > 0 ? id.slice(0, slash) : "";
          while (dir) {
            pinnedDirs.add(dir);
            const next = dir.lastIndexOf("/");
            dir = next > 0 ? dir.slice(0, next) : "";
          }
          const estimatedPillWidth = Math.max(54, Math.min(220, Math.ceil(this.measureText(label, '600 11px "Segoe UI", system-ui, sans-serif')) + 30));
          this.pinnedCards.push({
            id,
            label,
            bounds,
            isPrimary: id === primaryId,
            estimatedPillWidth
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
        this.secondaryAvoidBounds.push({
          left,
          top,
          right: left + rect.width,
          bottom: top + rect.height,
          width: rect.width,
          height: rect.height
        });
      }

      // Sample visible map-space points along connection wires & conduits once (zero per-frame DOM reads).
      // Uses `getScreenCTM()` so SVG viewBox offsets and mirrored layouts (`scale: -1 1`) project accurately.
      const overlay = this.container.parentElement?.querySelector<HTMLElement>("#map-connections, .connections-layer");
      if (overlay && !overlay.hidden && overlay.style.display !== "none") {
        const quietIsolate = overlay.classList.contains("quiet-isolate");
        const activePaths: Array<{ path: SVGGeometryElement; length: number }> = [];
        let totalLength = 0;
        for (const el of overlay.querySelectorAll<SVGGeometryElement>(WIRE_SAMPLE_SELECTOR)) {
          if (typeof el.getTotalLength !== "function" || typeof el.getPointAtLength !== "function") continue;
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
          const length = el.getTotalLength();
          if (length > 0 && Number.isFinite(length)) {
            activePaths.push({ path: el, length });
            totalLength += length;
          }
        }
        if (activePaths.length > 0) {
          const step = Math.max(
            WIRE_SAMPLE_STEP_MAP,
            totalLength / Math.max(1, WIRE_SAMPLE_MAX_POINTS - activePaths.length)
          );
          const coords: number[] = [];
          const ctmBySvg = new Map<SVGSVGElement, DOMMatrix | null>();
          for (const { path, length } of activePaths) {
            if (coords.length >= WIRE_SAMPLE_MAX_POINTS * 2) break;
            const ownerSvg = path.ownerSVGElement;
            let ctm: DOMMatrix | null = null;
            if (ownerSvg) {
              if (ctmBySvg.has(ownerSvg)) ctm = ctmBySvg.get(ownerSvg)!;
              else {
                ctm = typeof ownerSvg.getScreenCTM === "function" ? ownerSvg.getScreenCTM() : null;
                ctmBySvg.set(ownerSvg, ctm);
              }
            } else if (typeof path.getScreenCTM === "function") {
              ctm = path.getScreenCTM();
            }
            if (!ctm) continue;
            const remaining = WIRE_SAMPLE_MAX_POINTS - coords.length / 2;
            const count = Math.min(remaining, Math.max(2, Math.min(64, Math.ceil(length / step) + 1)));
            const denom = Math.max(1, count - 1);
            for (let i = 0; i < count; i += 1) {
              const pt = path.getPointAtLength((length * i) / denom);
              const mx = ctm.a * pt.x + ctm.c * pt.y + ctm.e - origin.left;
              const my = ctm.b * pt.x + ctm.d * pt.y + ctm.f - origin.top;
              if (Number.isFinite(mx) && Number.isFinite(my)) coords.push(mx, my);
            }
          }
          this.wireSampleCoords = Float32Array.from(coords);
        }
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
        const leafFont = `${leafStyle.fontStyle || "normal"} ${leafStyle.fontWeight || "600"} ${leafStyle.fontSize || "13px"} ${leafStyle.fontFamily || "sans-serif"}`;
        const leafSpacing = leafStyle.letterSpacing === "normal" ? "0px" : leafStyle.letterSpacing;
        const parentStyle = parentSpan ? getComputedStyle(parentSpan) : getComputedStyle(label);
        const parentFont = `${parentStyle.fontStyle || "normal"} ${parentStyle.fontWeight || "400"} ${parentStyle.fontSize || "13px"} ${parentStyle.fontFamily || "sans-serif"}`;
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
        const bandRect = label.closest<HTMLElement>(".local-directory-band")?.getBoundingClientRect();
        const bandLeft = bandRect && bandRect.width > 0 ? bandRect.left - origin.left : left;
        const bandTop = bandRect && bandRect.height > 0 ? bandRect.top - origin.top : top;
        const bandWidth = bandRect && bandRect.width > 0 ? bandRect.width : width;
        const bandHeight = bandRect && bandRect.height > 0 ? bandRect.height : undefined;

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
          ...(bandHeight !== undefined ? { bandHeight } : null)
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
    for (const pin of this.pinnedCards) {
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
      button.classList.toggle("local-pin-pill--primary", pin.isPrimary);
      button.title = `Pinned: ${pin.id}`;
      button.setAttribute("aria-label", `Focus pinned file ${pin.label}`);
      button.innerHTML = `${PIN_ICON_SVG}<span class="local-pin-pill__name"></span>`;
      const nameSpan = button.querySelector<HTMLElement>(".local-pin-pill__name");
      if (nameSpan) nameSpan.textContent = pin.label;
      button.hidden = true;
    }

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
    for (const entry of this.handles) {
      const dir = entry.metric.directory;
      const labelText = dirLabels.get(dir) ?? dir;
      entry.metric.estimatedPillWidth = Math.max(
        DIR_PILL_MIN_WIDTH,
        Math.min(DIR_PILL_MAX_WIDTH, Math.ceil(this.measureText(labelText, '600 10.5px "Segoe UI", system-ui, sans-serif')) + 26)
      );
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
      button.hidden = true;
    }
    this.renderDirectoryTethers([]);
  }

  /** Track hovered card ID for far-zoom unpinned hover pill (`k < 0.65`). */
  public setHoveredCard(cardId: string | null): void {
    if (this.hoveredCardId === cardId) return;
    this.hoveredCardId = cardId;
    this.renderHoverPill();
  }

  /** Clear all HUD elements when the map is emptied. */
  public clear(): void {
    this.handles = [];
    this.pinnedCards = [];
    this.secondaryAvoidBounds = [];
    this.wireSampleCoords = new Float32Array(0);
    this.cardsById.clear();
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
    this.hoveredCardId = null;
  }

  /**
   * Project cached geometry for the current camera transform. Pure arithmetic — performs ZERO DOM layout reads.
   */
  public update(camera: MapTransform, frame: Frame, safe: SafeRect): void {
    this.lastCamera = camera;
    this.lastFrame = frame;
    this.lastSafe = safe;

    // 1. Update screen-space pin pills below PIN_PILL_THRESHOLD first so directory handles can yield cleanly around them.
    const pillPositions = computePinPillPositions(this.pinnedCards, camera, frame, safe);
    const pillObstacles: ScreenBox[] = [];
    const shownIds = new Set<string>();
    for (const pos of pillPositions) {
      const button = this.pinPillElements.get(pos.id);
      if (!button) continue;
      shownIds.add(pos.id);
      if (button.hidden) button.hidden = false;
      button.style.transform = `translate3d(${pos.left}px, ${pos.top}px, 0)`;
      pillObstacles.push({
        left: pos.left,
        top: pos.top,
        right: pos.left + pos.width,
        bottom: pos.top + PIN_PILL_HEIGHT
      });
    }
    for (const [id, button] of this.pinPillElements) {
      if (!shownIds.has(id) && !button.hidden) button.hidden = true;
    }

    // 2. Update directory handles and, below the 8.4/9.2 px hysteresis cliff, swap to quiet `#map-hud` directory pills.
    // Attributes are written directly onto each contained `.local-directory-label` (never `#map-container`) so
    // crossing the far-chrome threshold never invalidates style across card/symbol subtrees.
    this.dirHudActive = nextDirectoryHudMode(camera.k, this.dirHudActive);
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
        const cullRight = Math.max(safe.right, safe.left + PILL_SAFE_INSET + DIR_PILL_MIN_WIDTH);
        const cullBottom = Math.max(safe.bottom, safe.top + PILL_SAFE_INSET + DIR_PILL_HEIGHT);
        const inAvoidRange = (box: ScreenBox): boolean =>
          box.right + DIR_PILL_COLLISION_PAD > safe.left
          && box.left - DIR_PILL_COLLISION_PAD < cullRight
          && box.bottom + DIR_PILL_COLLISION_PAD > safe.top
          && box.top - DIR_PILL_COLLISION_PAD < cullBottom;
        const pinnedCardBoxes: ScreenBox[] = [];
        for (const pin of this.pinnedCards) {
          const box = projectAvoidBox(pin.bounds, camera, DIR_PILL_SOCKET_MARGIN_X);
          if (inAvoidRange(box)) pinnedCardBoxes.push(box);
        }
        const secondaryAvoidBoxes: ScreenBox[] = [];
        for (const bounds of this.secondaryAvoidBounds) {
          const box = projectAvoidBox(bounds, camera, DIR_PILL_SOCKET_MARGIN_X);
          if (inAvoidRange(box)) secondaryAvoidBoxes.push(box);
        }
        const k = Math.max(camera.k, 1e-4);
        const wirePoints: ScreenPoint[] = [];
        const wireCoords = this.wireSampleCoords;
        for (let i = 0; i < wireCoords.length; i += 2) {
          const sx = camera.x + wireCoords[i] * k;
          const sy = camera.y + wireCoords[i + 1] * k;
          if (sx + DIR_PILL_WIRE_PAD > safe.left && sx - DIR_PILL_WIRE_PAD < cullRight
            && sy + DIR_PILL_WIRE_PAD > safe.top && sy - DIR_PILL_WIRE_PAD < cullBottom) {
            wirePoints.push({ x: sx, y: sy });
          }
        }
        const dirPositions = computeDirectoryPillPositions(
          metrics,
          camera,
          frame,
          safe,
          pillObstacles,
          DIR_PILL_MAX_COUNT,
          pinnedCardBoxes,
          secondaryAvoidBoxes,
          wirePoints
        );
        const shownDirs = new Set<string>();
        for (const pos of dirPositions) {
          const button = this.dirPillElements.get(pos.directory);
          if (!button) continue;
          shownDirs.add(pos.directory);
          if (button.hidden) button.hidden = false;
          button.style.transform = `translate3d(${pos.left}px, ${pos.top}px, 0)`;
        }
        for (const [dir, button] of this.dirPillElements) {
          if (!shownDirs.has(dir) && !button.hidden) button.hidden = true;
        }
        this.renderDirectoryTethers(dirPositions);
      } else {
        for (const button of this.dirPillElements.values()) {
          if (!button.hidden) button.hidden = true;
        }
        this.renderDirectoryTethers([]);
      }
    } else {
      this.renderDirectoryTethers([]);
    }

    // 3. Update far-zoom unpinned hover pill if active.
    this.renderHoverPill();
  }

  /** Reconcile pooled hairline connectors inside `#map-hud` linking outside-band directory pills to their contours. */
  private renderDirectoryTethers(positions: readonly DirectoryPillPlacement[]): void {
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
      entry.line.setAttribute("x1", String(tether.x1));
      entry.line.setAttribute("y1", String(tether.y1));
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
    const id = this.hoveredCardId;
    const card = id ? this.cardsById.get(id) : undefined;
    const shouldShow = Boolean(card && !card.pinned && this.lastCamera.k < HOVER_PILL_THRESHOLD && this.lastFrame.width > 0);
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
    if (this.hoverPill.textContent !== card.label) this.hoverPill.textContent = card.label;
    const k = this.lastCamera.k;
    const cardLeft = this.lastCamera.x + card.bounds.left * k;
    const cardRight = this.lastCamera.x + card.bounds.right * k;
    const cardTop = this.lastCamera.y + card.bounds.top * k;
    const estimatedW = Math.min(220, Math.max(48, card.label.length * 7 + 18));
    const minLeft = this.lastSafe.left + PILL_SAFE_INSET;
    const maxRight = Math.max(minLeft + 40, this.lastSafe.right - PILL_SAFE_INSET);
    const minTop = this.lastSafe.top + PILL_SAFE_INSET;
    const maxBottom = Math.max(minTop + PIN_PILL_HEIGHT, this.lastSafe.bottom - PILL_SAFE_INSET);
    const left = Math.max(minLeft, Math.min((cardLeft + cardRight) / 2 - estimatedW / 2, maxRight - estimatedW));
    const top = Math.max(minTop, Math.min(cardTop - PIN_PILL_HEIGHT - 4, maxBottom - PIN_PILL_HEIGHT));
    this.hoverPill.style.transform = `translate3d(${Math.round(left * 10) / 10}px, ${Math.round(top * 10) / 10}px, 0)`;
    if (this.hoverPill.hidden) this.hoverPill.hidden = false;
  }
}
