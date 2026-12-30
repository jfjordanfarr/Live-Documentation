/**
 * Pure screen-space label placement, hover-attention priority, label drag-to-orbit
 * gesture classification, and fallback nearest-sphere hit testing for the 3D Local Map.
 *
 * Places higher-priority names first while keeping labels apart, inside the
 * viewport, and clear of visible sphere bodies; crowded names wait for a closer
 * view rather than shrinking below readable type.
 */

/** Screen-space placement for readable names beside the 3D Local Map's spheres. */
export interface LabelBox { x: number; y: number; width: number; height: number }

/** Minimum CSS-pixel gap kept between placed 3D labels and surrounding UI obstacles. */
export const SPATIAL_LABEL_GAP = 10;

/**
 * Minimum projected radius (CSS px) at which a giant or edge-clipped body may anchor its label inside the visible
 * portion of its own silhouette when every perimeter candidate is off-screen or blocked (matches the giant-shell
 * clearance threshold in `forceGraphView.ts`).
 */
export const LARGE_BODY_INTERIOR_LABEL_RADIUS_PX = 88;

/**
 * Side-index layout for `placeSpatialLabels` (preserved in `previous` / `LayoutPoseMemory`):
 * - `0..7`: ring 0 compass sides (`r + 7`).
 * - `8..9`: ring 0 half-gap edge-slide nudges for `priority <= 1`.
 * - `10..17`: ring 1 compass (`+22 px`).
 * - `18..25`: ring 2 compass (`+44 px`).
 * - `26..33`: ring 0 interstitial `22.5°` sides (`r + 7`).
 * - `34..41`: ring 1 interstitial `22.5°` sides (`+22 px`).
 * - `42..49`: ring 2 interstitial `22.5°` sides (`+44 px`).
 * - `50..57`: ring 3 compass (`+68 px`).
 * - `58..65`: ring 3 interstitial `22.5°` sides (`+68 px`).
 * - `66..89`: cardinal tangential slides (`±28 px` X on top/bottom, `±18 px` Y on left/right) on rings 0, 1, 2.
 * - `100`: interior-silhouette fallback for giant/clipped shells.
 */
const OUTER_RING_START = 10;
const RING0_INTERSTITIAL_START = 26;
const RING3_COMPASS_START = 50;
const CARDINAL_SLIDE_START = 66;
const INTERIOR_LABEL_SIDE = 100;

const DEG_TO_RAD = Math.PI / 180;
/** Eight `22.5°` interstitial directions `[cos, sin, nearestCompassSide]` ordered below, above, right, left. */
const INTERSTITIAL_SPECS: ReadonlyArray<readonly [number, number, number]> = [
  [Math.cos(67.5 * DEG_TO_RAD), Math.sin(67.5 * DEG_TO_RAD), 4],
  [Math.cos(112.5 * DEG_TO_RAD), Math.sin(112.5 * DEG_TO_RAD), 5],
  [Math.cos(-67.5 * DEG_TO_RAD), Math.sin(-67.5 * DEG_TO_RAD), 6],
  [Math.cos(-112.5 * DEG_TO_RAD), Math.sin(-112.5 * DEG_TO_RAD), 7],
  [Math.cos(22.5 * DEG_TO_RAD), Math.sin(22.5 * DEG_TO_RAD), 4],
  [Math.cos(-22.5 * DEG_TO_RAD), Math.sin(-22.5 * DEG_TO_RAD), 6],
  [Math.cos(157.5 * DEG_TO_RAD), Math.sin(157.5 * DEG_TO_RAD), 5],
  [Math.cos(-157.5 * DEG_TO_RAD), Math.sin(-157.5 * DEG_TO_RAD), 7]
];

function compassSideOf(side: number): number {
  if (side < 8) return side;
  if (side < OUTER_RING_START) return side - 8;
  if (side < RING0_INTERSTITIAL_START) return (side - OUTER_RING_START) % 8;
  if (side < RING3_COMPASS_START) return INTERSTITIAL_SPECS[(side - RING0_INTERSTITIAL_START) % 8][2];
  if (side < RING3_COMPASS_START + 8) return side - RING3_COMPASS_START;
  if (side < CARDINAL_SLIDE_START) return INTERSTITIAL_SPECS[(side - RING3_COMPASS_START - 8) % 8][2];
  if (side < INTERIOR_LABEL_SIDE) return Math.floor(((side - CARDINAL_SLIDE_START) % 8) / 2);
  return INTERIOR_LABEL_SIDE;
}

/** Compact square action button (such as a peek-file Pin button) docked beside a placed 3D label. */
export interface SpatialDockedAccessory {
  /** Square button size in CSS pixels (`26` desktop, `44` coarse touch). */
  size: number;
  /** Horizontal gap between the label pill and the button in CSS pixels. */
  gap: number;
  /** Right-most CSS x the docked button may reach (for example, settled Reader left edge minus clearance). */
  rightEdge: number;
}

/** Resolve a docked accessory's origin and combined bounding box beside a placed label on `side`. */
export function dockSpatialAccessory(
  box: LabelBox,
  side: number,
  accessory: SpatialDockedAccessory,
  viewportHeight: number,
  margin = 8
): { x: number; y: number; combined: LabelBox } {
  const rightX = box.x + box.width + accessory.gap;
  const leftX = box.x - accessory.size - accessory.gap;
  // Keep the button on the outer left edge on left-facing sides (`3`, `5`, `7`), or whenever placing
  // it on the right would cross `rightEdge` (such as the settled Evidence Reader boundary).
  const compass = compassSideOf(side);
  const preferLeft = compass === 3 || compass === 5 || compass === 7 || rightX + accessory.size > accessory.rightEdge;
  const x = preferLeft
    ? (leftX >= margin ? leftX : Math.max(margin, Math.min(accessory.rightEdge - accessory.size, rightX)))
    : rightX;
  const y = Math.max(margin, Math.min(viewportHeight - accessory.size - margin, box.y + (box.height - accessory.size) / 2));
  const left = Math.min(box.x, x);
  const top = Math.min(box.y, y);
  const right = Math.max(box.x + box.width, x + accessory.size);
  const bottom = Math.max(box.y + box.height, y + accessory.size);
  return { x, y, combined: { x: left, y: top, width: right - left, height: bottom - top } };
}

/** A projected body's visible extent, including any ring, whether or not its name is eligible. */
export interface SpatialLabelBody {
  id: string;
  x: number;
  y: number;
  /** How far from its point the name stands: its visible radius, or the radius a popped directory's skin had. */
  radius: number;
  /**
   * How far from its point equal or less important names keep clear, the radius unless said: a popped directory's name stands
   * beside all it released, whose own names stand among it (2026-11-07, third round).
   */
  clear?: number;
  priority: number;
  /** True for multi-file wrapped clusters so they stay protected in the `"clusters"` pass even when projected small. */
  cluster?: boolean;
}

/** A measured name beside its projected body; lower priorities are placed first. */
export interface SpatialLabel extends SpatialLabelBody {
  width: number;
  height: number;
  /** Optional ordered preference of placement sides (`0..7`, e.g. `[3, 7, 5]` = left, upper-left, lower-left). */
  preferredSides?: readonly number[];
  /** Optional docked button whose combined footprint must also clear viewport edges, obstacles, and `reservedRightEdge`. */
  docked?: SpatialDockedAccessory;
  /**
   * Optional settled left edge of a right-hand side panel (such as the closed Evidence Reader on desktop).
   * Placement tries every side keeping `footprint.right + SPATIAL_LABEL_GAP <= reservedRightEdge` before falling back,
   * so opening the panel does not push the label or its docked button across the sphere mid-slide.
   */
  reservedRightEdge?: number;
  /** Allow `22.5°` interstitial angles and up to 3 outer tethered rings (`+22/+44/+68 px`) before relaxing over bodies. */
  allowOuterRings?: boolean;
  /** Keep `previous.get(id)` on its exact ring and side before scanning inner rings (hovered / action-anchor pill). */
  pinRemembered?: boolean;
}

/**
 * The rank of a name that was asked for: a pin, the inspected file, either end of a path. It comes before the folders
 * round it, which stand at 1: with one rank for both the alphabet chose, and on a narrow screen a folder took the only
 * place there was for the file the reader had asked about.
 */
export const ASKED_NAME = 0.5;

/** Inputs that decide whether a 3D node participates in label placement and at what priority. */
export interface LabelAttentionInput {
  id: string;
  basePriority: number;
  focusedId: string | null;
  hoveredId: string | null;
  inspectedActionId: string | null;
  /** Node whose floating action bar is currently active; never faded or dropped so an action bar is never anonymous. */
  actionTargetId?: string | null;
  attentionNodes: ReadonlySet<string> | null;
}

/** Resolved hover-attention label state; `priority: null` excludes faded non-partners from label placement. */
export interface LabelAttentionState {
  isHovered: boolean;
  isPartner: boolean;
  isFadedByHover: boolean;
  priority: number | null;
}

/**
 * Resolve a node's label attention state and placement priority.
 * While a sphere or hub is hovered with an active attention set, faded non-partners are excluded (`priority: null`)
 * from both label candidates and blocking bodies so lit partners reliably claim label slots.
 */
export function spatialLabelAttention(input: LabelAttentionInput): LabelAttentionState {
  const { id, basePriority, focusedId, hoveredId, inspectedActionId, actionTargetId, attentionNodes } = input;
  const isActionTarget = !!actionTargetId && id === actionTargetId;
  const isFadedByHover = !isActionTarget && !!hoveredId && !!attentionNodes && !attentionNodes.has(id);
  if (isFadedByHover) {
    return { isHovered: false, isPartner: false, isFadedByHover: true, priority: null };
  }
  const isHovered = id === hoveredId || id === inspectedActionId || isActionTarget;
  const isPartner = !isHovered && !!hoveredId && !!attentionNodes?.has(id);
  const priority = id === focusedId ? 0 : isHovered ? Math.min(basePriority, 1) : isPartner ? Math.min(basePriority, 2) : basePriority;
  return { isHovered, isPartner, isFadedByHover: false, priority };
}

/** Candidate label positions around a projected body, in preference order (below, above, right, left, diagonals). */
function labelCandidatesOf(label: SpatialLabel, extra = 0): Array<{ x: number; y: number }> {
  const { x, y, width, height } = label;
  const gap = label.radius + 7 + extra;
  return [
    { x: x - width / 2, y: y + gap },
    { x: x - width / 2, y: y - gap - height },
    { x: x + gap, y: y - height / 2 },
    { x: x - gap - width, y: y - height / 2 },
    { x: x + gap * .7, y: y + gap * .7 },
    { x: x - gap * .7 - width, y: y + gap * .7 },
    { x: x + gap * .7, y: y - gap * .7 - height },
    { x: x - gap * .7 - width, y: y - gap * .7 - height }
  ];
}

/** Eight `22.5°` interstitial positions whose nearest corner sits strictly at `label.radius + 7 + extra` from center. */
function labelInterstitialsOf(label: SpatialLabel, extra = 0): Array<{ x: number; y: number }> {
  const { x, y, width, height } = label;
  const gap = label.radius + 7 + extra;
  return INTERSTITIAL_SPECS.map(([ux, uy]) => ({
    x: ux >= 0 ? x + ux * gap : x + ux * gap - width,
    y: uy >= 0 ? y + uy * gap : y + uy * gap - height
  }));
}

/** Eight cardinal tangential slides keeping exact `>= label.radius + 7 + extra` clearance while dodging nearby satellites. */
function labelCardinalSlidesOf(label: SpatialLabel, extra = 0): Array<{ x: number; y: number }> {
  const { x, y, width, height } = label;
  const gap = label.radius + 7 + extra;
  const sx = 28;
  const sy = 18;
  return [
    { x: x - width / 2 + sx, y: y + gap },
    { x: x - width / 2 - sx, y: y + gap },
    { x: x - width / 2 + sx, y: y - gap - height },
    { x: x - width / 2 - sx, y: y - gap - height },
    { x: x + gap, y: y - height / 2 + sy },
    { x: x + gap, y: y - height / 2 - sy },
    { x: x - gap - width, y: y - height / 2 + sy },
    { x: x - gap - width, y: y - height / 2 - sy }
  ];
}

/**
 * Deterministic candidate label origins lying inside the visible portion of a giant or edge-clipped body's own
 * projected disc, used only when every ordinary perimeter candidate fails. Every returned candidate keeps its
 * box center strictly inside the disc so the label stays visually attached to its own silhouette.
 */
function interiorSilhouetteCandidates(
  label: SpatialLabel,
  viewport: { width: number; height: number },
  obstacles: readonly LabelBox[]
): Array<{ x: number; y: number }> {
  const { x, y, radius, width, height } = label;
  const margin = 8;
  const inset = 12;
  if (radius < LARGE_BODY_INTERIOR_LABEL_RADIUS_PX || !(width > 0 && height > 0)) return [];
  const maxX = viewport.width - width - margin;
  const maxY = viewport.height - height - margin;
  if (maxX < margin || maxY < margin) return [];
  const nearestX = Math.max(margin, Math.min(viewport.width - margin, x));
  const nearestY = Math.max(margin, Math.min(viewport.height - margin, y));
  // Ignore thin edge-grazing slivers that cannot clearly display an attached silhouette label.
  if (radius - Math.hypot(nearestX - x, nearestY - y) < Math.min(radius * 0.25, 48)) return [];
  const vxMin = Math.max(margin, x - radius);
  const vxMax = Math.min(viewport.width - margin, x + radius);
  const vyMin = Math.max(margin, y - radius);
  const vyMax = Math.min(viewport.height - margin, y + radius);
  if (vxMax - vxMin < width || vyMax - vyMin < height) return [];

  const innerR2 = Math.max(0, radius - 4) ** 2;
  const seen = new Set<string>();
  const out: Array<{ x: number; y: number }> = [];
  const add = (rawX: number, rawY: number): void => {
    const bx = Math.max(margin, Math.min(maxX, rawX));
    const by = Math.max(margin, Math.min(maxY, rawY));
    const dx = bx + width / 2 - x;
    const dy = by + height / 2 - y;
    if (dx * dx + dy * dy > innerR2) return;
    const key = `${Math.round(bx)},${Math.round(by)}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ x: bx, y: by });
  };

  const vcx = (vxMin + vxMax) / 2;
  const vcy = (vyMin + vyMax) / 2;
  const clippedTop = y - radius < margin;
  const clippedBottom = y + radius > viewport.height - margin;
  const clippedLeft = x - radius < margin;
  const clippedRight = x + radius > viewport.width - margin;

  // Prefer the visible leading rim facing into the viewport when clipped on one side (e.g. a top-clipped dome).
  if (clippedTop && !clippedBottom) {
    add(x - width / 2, vyMax - height - inset);
    add(vcx - width / 2, vyMax - height - inset);
  } else if (clippedBottom && !clippedTop) {
    add(x - width / 2, vyMin + inset);
    add(vcx - width / 2, vyMin + inset);
  }
  if (clippedLeft && !clippedRight) {
    add(vxMax - width - inset, y - height / 2);
    add(vxMax - width - inset, vcy - height / 2);
  } else if (clippedRight && !clippedLeft) {
    add(vxMin + inset, y - height / 2);
    add(vxMin + inset, vcy - height / 2);
  }

  // Try rows tucked just outside horizontal obstacles overlapping the visible silhouette (such as top/bottom bars).
  for (const obs of obstacles) {
    if (obs.x < vxMax && obs.x + obs.width > vxMin) {
      add(vcx - width / 2, obs.y + obs.height + SPATIAL_LABEL_GAP);
      add(vcx - width / 2, obs.y - height - SPATIAL_LABEL_GAP);
    }
  }

  add(vcx - width / 2, vyMin + inset);
  add(vcx - width / 2, vyMax - height - inset);
  add(vcx - width / 2, vcy - height / 2);
  add(x - width / 2, y - height / 2);

  const loX = Math.max(margin, vxMin + inset);
  const hiX = Math.max(loX, Math.min(maxX, vxMax - width - inset));
  const loY = Math.max(margin, vyMin + inset);
  const hiY = Math.max(loY, Math.min(maxY, vyMax - height - inset));
  for (const fy of [0.75, 0.25, 0.5, 0, 1]) {
    for (const fx of [0.5, 0.25, 0.75, 0, 1]) {
      add(loX + (hiX - loX) * fx, loY + (hiY - loY) * fy);
    }
  }
  return out;
}

/** The chosen side stays the destination while the subject's name travels round its sphere. */
type PlacedLabel = LabelBox & { side: number; travel?: number };

/**
 * Go the shorter way round the subject, never straight across it. The label centre follows a rectangle enlarged
 * by the sphere's clearance. Round its corners back onto the sphere where both edges of the text stand clear.
 * Measure progress as a fraction of the perimeter so that zooming preserves the side we're passing.
 */
function moveName(label: SpatialLabel, destination: PlacedLabel, from: number, travel: number | undefined, pixels: number): PlacedLabel {
  const gap = label.radius + 7, w = label.width / 2, h = label.height / 2;
  const a = w + gap, b = h + gap, quarter = a + b, perimeter = 4 * quarter;
  // Distances from bottom centre towards the right, in labelCandidatesOf order.
  const at = [0, 2 * quarter, quarter, 3 * quarter, a, perimeter - a, 2 * quarter - a, 2 * quarter + a];
  const start = travel === undefined ? at[from] : travel * perimeter;
  const delta = (at[destination.side] - start + 1.5 * perimeter) % perimeter - perimeter / 2;
  if (Math.abs(delta) <= pixels) return destination;
  const t = (start + Math.sign(delta) * pixels + perimeter) % perimeter;
  const x = Math.min(a, Math.max(-a, t < a ? t : t > perimeter - a ? t - perimeter : 2 * quarter - t));
  const y = Math.min(b, Math.max(-b, Math.abs(t - 2 * quarter) - quarter));
  const dx = Math.max(0, Math.abs(x) - w), dy = Math.max(0, Math.abs(y) - h);
  const excess = 1 - gap / Math.hypot(dx, dy);
  return { ...destination, travel: t / perimeter,
    x: label.x - w + x - Math.sign(x) * dx * excess,
    y: label.y - h + y - Math.sign(y) * dy * excess };
}

/** True when the closed 2D line segment `(x1, y1) -> (x2, y2)` intersects axis-aligned rectangle `box` (Liang-Barsky). */
export function segmentIntersectsBox(x1: number, y1: number, x2: number, y2: number, box: LabelBox): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q >= 0;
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
  return clip(-dx, x1 - box.x)
    && clip(dx, box.x + box.width - x1)
    && clip(-dy, y1 - box.y)
    && clip(dy, box.y + box.height - y1);
}

/** Projected 2D screen-space segment for a visible solid dependency wire avoided during 3D label placement. */
export interface ProjectedWireSegment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/** True when closed 2D segments `a->b` and `c->d` intersect or touch. */
function segmentsIntersect(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number
): boolean {
  const cross = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): number =>
    (qx - px) * (ry - py) - (qy - py) * (rx - px);
  const onSeg = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): boolean =>
    qx <= Math.max(px, rx) + 1e-6 && qx >= Math.min(px, rx) - 1e-6
    && qy <= Math.max(py, ry) + 1e-6 && qy >= Math.min(py, ry) - 1e-6;
  const o1 = cross(ax, ay, bx, by, cx, cy);
  const o2 = cross(ax, ay, bx, by, dx, dy);
  const o3 = cross(cx, cy, dx, dy, ax, ay);
  const o4 = cross(cx, cy, dx, dy, bx, by);
  if (((o1 > 0 && o2 < 0) || (o1 < 0 && o2 > 0)) && ((o3 > 0 && o4 < 0) || (o3 < 0 && o4 > 0))) return true;
  if (Math.abs(o1) <= 1e-6 && onSeg(ax, ay, cx, cy, bx, by)) return true;
  if (Math.abs(o2) <= 1e-6 && onSeg(ax, ay, dx, dy, bx, by)) return true;
  if (Math.abs(o3) <= 1e-6 && onSeg(cx, cy, ax, ay, dx, dy)) return true;
  return Math.abs(o4) <= 1e-6 && onSeg(cx, cy, bx, by, dx, dy);
}

/** Place names near their spheres, keeping text readable and leaving crowded names for a closer view. */
export function placeSpatialLabels(
  labels: readonly SpatialLabel[],
  viewport: { width: number; height: number },
  obstacles: readonly LabelBox[],
  previous: ReadonlyMap<string, number>,
  bodies: readonly SpatialLabelBody[] = labels,
  focus?: { hold: boolean; travel?: number; pixels: number },
  choices?: ReadonlySet<string>,
  wires?: readonly ProjectedWireSegment[]
): Map<string, PlacedLabel> {
  const placed = new Map<string, PlacedLabel>();
  const occupied = [...obstacles];
  const placedBoxes: LabelBox[] = [];
  const placedStems: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
  const STEM_PILL_PAD = 3;
  const gap = SPATIAL_LABEL_GAP;
  const overlaps = (a: LabelBox, b: LabelBox): boolean => a.x < b.x + b.width + gap && a.x + a.width + gap > b.x
    && a.y < b.y + b.height + gap && a.y + a.height + gap > b.y;
  for (const label of [...labels].sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id))) {
    const { width, height } = label;
    const candidates = labelCandidatesOf(label);
    const ring0Sides = candidates.map((_, i) => i);
    const ordinary = candidates.length;
    const remembered = previous.get(label.id);
    // When centring would clip an important name, slide it along the inset. After the usual
    // positions, try half a gap farther above and below, still clearing every other name.
    // Keep that choice available through a pan back into the middle to avoid a vertical jump.
    if (label.priority <= 1) {
      const x = Math.max(8, Math.min(viewport.width - width - 8, candidates[0].x));
      const clipped = x !== candidates[0].x;
      if (clipped) {
        candidates[0].x = candidates[1].x = x;
        ring0Sides.push(...ring0Sides.splice(0, 2));
      }
      if (clipped || remembered !== undefined && remembered >= ordinary && remembered < OUTER_RING_START) {
        candidates.push({ x, y: candidates[0].y + gap / 2 }, { x, y: candidates[1].y - gap / 2 });
        ring0Sides.push(ordinary, ordinary + 1);
      }
    }
    // Try explicit side preferences ahead of default order, while still keeping a valid remembered side first
    // so steady labels do not flip unless blocked by an obstacle or `reservedRightEdge`.
    if (label.preferredSides && label.preferredSides.length > 0) {
      for (let i = label.preferredSides.length - 1; i >= 0; i--) {
        const preferred = label.preferredSides[i];
        const idx = preferred >= 0 && preferred < ordinary ? ring0Sides.indexOf(preferred) : -1;
        if (idx >= 0) ring0Sides.unshift(...ring0Sides.splice(idx, 1));
      }
    }
    // If a farther position is blocked or no longer offered, try closer on the same compass side first.
    // Ignore the interior-silhouette sentinel so zooming back out restores ordinary side preference.
    const rememberedCompass = remembered !== undefined && remembered < INTERIOR_LABEL_SIDE ? compassSideOf(remembered) : undefined;
    if (remembered !== undefined && remembered < INTERIOR_LABEL_SIDE) {
      const near = rememberedCompass!;
      const nearIdx = ring0Sides.indexOf(near);
      if (nearIdx >= 0) ring0Sides.unshift(...ring0Sides.splice(nearIdx, 1));
      if (remembered >= ordinary && remembered < OUTER_RING_START && remembered < candidates.length) {
        const rememberedIdx = ring0Sides.indexOf(remembered);
        if (rememberedIdx >= 0) ring0Sides.unshift(...ring0Sides.splice(rememberedIdx, 1));
      }
    }
    const fitsViewport = (box: LabelBox): boolean =>
      box.x >= 8 && box.y >= 8 && box.x + box.width <= viewport.width - 8 && box.y + box.height <= viewport.height - 8;
    const choosing = choices?.has(label.id);
    const hitsBody = (box: LabelBox, pass: "all" | "inner" | "clusters" | "landmarks" | "priority" | "major", margin = 2): boolean => bodies.some(other => {
      if (other.id === label.id) return false;
      if (pass !== "all" && choosing && choices?.has(other.id)
        && Math.hypot(other.x - label.x, other.y - label.y) + label.radius < other.radius) return false;
      // `"landmarks"` protects every equal/higher-priority body and every labeled/major body (`priority < 5`)
      // regardless of rank stagger (`2.30..3.90`), relaxing only strictly lower-priority unlabeled bodies (`>= 5`).
      if (pass === "landmarks" && other.priority > label.priority && other.priority >= 5 && !choices?.has(other.id)) return false;
      if ((pass === "priority" || pass === "major") && other.priority > label.priority && !choices?.has(other.id)) return false;
      const radius = other.clear ?? other.radius;
      if (radius <= 0) return false;
      // The `"clusters"` pass relaxes only tiny non-cluster lower-priority spheres (`< 4 px`, since quiet overview stars
      // are already excluded from `bodies`) so small 2-sphere wrapped clusters stay protected before falling back to `"priority"`.
      if (pass === "clusters" && other.priority > label.priority && !choices?.has(other.id) && !other.cluster && radius < 4) return false;
      if (pass === "major" && other.priority >= label.priority && !choices?.has(other.id) && radius < label.radius * 0.35) return false;
      const dx = Math.max(box.x, Math.min(other.x, box.x + width)) - other.x;
      const dy = Math.max(box.y, Math.min(other.y, box.y + height)) - other.y;
      return dx * dx + dy * dy < (radius + margin) ** 2;
    });
    const padBox = (b: LabelBox, pad: number): LabelBox => ({
      x: b.x - pad,
      y: b.y - pad,
      width: b.width + pad * 2,
      height: b.height + pad * 2
    });
    const stemCrossesPlacedPill = (box: LabelBox): boolean => {
      if (placedBoxes.length > 0) {
        const x2 = Math.max(box.x, Math.min(label.x, box.x + box.width));
        const y2 = Math.max(box.y, Math.min(label.y, box.y + box.height));
        if ((x2 !== label.x || y2 !== label.y)
          && placedBoxes.some(other => segmentIntersectsBox(label.x, label.y, x2, y2, padBox(other, STEM_PILL_PAD)))) {
          return true;
        }
      }
      if (placedStems.length > 0) {
        const padded = padBox(box, STEM_PILL_PAD);
        if (placedStems.some(stem => segmentIntersectsBox(stem.x1, stem.y1, stem.x2, stem.y2, padded))) {
          return true;
        }
      }
      return false;
    };
    const wireCrossingsOf = (box: LabelBox): number => {
      if (!wires || wires.length === 0) return 0;
      const x2 = Math.max(box.x, Math.min(label.x, box.x + box.width));
      const y2 = Math.max(box.y, Math.min(label.y, box.y + box.height));
      const hasStem = x2 !== label.x || y2 !== label.y;
      let hits = 0;
      for (let i = 0; i < wires.length; i++) {
        const w = wires[i];
        if (segmentIntersectsBox(w.x1, w.y1, w.x2, w.y2, box)
          || (hasStem && segmentsIntersect(label.x, label.y, x2, y2, w.x1, w.y1, w.x2, w.y2))) {
          hits++;
        }
      }
      return hits;
    };
    const stemSegmentOf = (box: LabelBox): { x1: number; y1: number; x2: number; y2: number } | null => {
      const x2 = Math.max(box.x, Math.min(label.x, box.x + box.width));
      const y2 = Math.max(box.y, Math.min(label.y, box.y + box.height));
      const dx = x2 - label.x;
      const dy = y2 - label.y;
      const d = Math.hypot(dx, dy);
      if (d - label.radius < 4 || d <= 1e-4) return null;
      return {
        x1: label.x + (dx * label.radius) / d,
        y1: label.y + (dy * label.radius) / d,
        x2,
        y2
      };
    };
    const stemCrossingsOf = (box: LabelBox): number => {
      if (placedStems.length === 0) return 0;
      const stem = stemSegmentOf(box);
      if (!stem) return 0;
      let hits = 0;
      for (let i = 0; i < placedStems.length; i++) {
        const s = placedStems[i];
        if (segmentsIntersect(stem.x1, stem.y1, stem.x2, stem.y2, s.x1, s.y1, s.x2, s.y2)) hits++;
      }
      return hits;
    };
    const stemBodyHitsOf = (box: LabelBox): { labeled: number; cluster: number } => {
      const stem = stemSegmentOf(box);
      if (!stem) return { labeled: 0, cluster: 0 };
      const sx = stem.x2 - stem.x1;
      const sy = stem.y2 - stem.y1;
      const len2 = sx * sx + sy * sy;
      if (!(len2 > 1e-6)) return { labeled: 0, cluster: 0 };
      let labeled = 0;
      let cluster = 0;
      for (let i = 0; i < bodies.length; i++) {
        const other = bodies[i];
        if (other.id === label.id) continue;
        const r = other.clear ?? other.radius;
        if (r <= 0) continue;
        const isLabeled = other.priority < 5 || choices?.has(other.id) === true;
        if (!isLabeled && !other.cluster) continue;
        const ox = other.x - stem.x1;
        const oy = other.y - stem.y1;
        const r2 = r * r;
        const dot = ox * sx + oy * sy;
        // Skip an overlapping neighbor when the stem starts inside its circle and does not plunge deeper toward its
        // center, so overlapping/concentric shells never falsely penalize every side while shooting across still counts.
        if (ox * ox + oy * oy < r2 && dot <= 1e-6 * len2) continue;
        const t = Math.max(0, Math.min(1, dot / len2));
        const cx = ox - t * sx;
        const cy = oy - t * sy;
        if (cx * cx + cy * cy < r2) {
          if (isLabeled) labeled++;
          else cluster++;
        }
      }
      return { labeled, cluster };
    };
    const relaxedBodyPenalty = (box: LabelBox): number => {
      let penalty = 0;
      for (let i = 0; i < bodies.length; i++) {
        const other = bodies[i];
        if (other.id === label.id) continue;
        const r = other.clear ?? other.radius;
        if (r <= 0) continue;
        const dx = Math.max(box.x, Math.min(other.x, box.x + width)) - other.x;
        const dy = Math.max(box.y, Math.min(other.y, box.y + height)) - other.y;
        const limit = r + 4;
        const d2 = dx * dx + dy * dy;
        if (d2 < limit * limit) {
          const d = Math.sqrt(d2);
          const marginPen = limit - d;
          const overlapPen = d < r ? (r - d) * 4 : 0;
          const weight = other.priority < 5 ? 100 : other.cluster ? 10 : 1;
          penalty += (marginPen + overlapPen) * weight;
        }
      }
      return penalty;
    };
    const ringEntries: Array<{ sides: number[]; originOf: (side: number) => { x: number; y: number } }> = [
      { sides: ring0Sides, originOf: side => candidates[side] }
    ];
    if (label.allowOuterRings && !choosing && !label.docked) {
      const pushRing = (base: number, ringCandidates: Array<{ x: number; y: number }>, interstitial: boolean): void => {
        const ringSides = ringCandidates.map((_, i) => base + i);
        if (remembered !== undefined && remembered >= base && remembered < base + 8) {
          const idx = ringSides.indexOf(remembered);
          if (idx >= 0) ringSides.unshift(...ringSides.splice(idx, 1));
        } else if (!interstitial && rememberedCompass !== undefined && rememberedCompass < 8) {
          const idx = ringSides.indexOf(base + rememberedCompass);
          if (idx >= 0) ringSides.unshift(...ringSides.splice(idx, 1));
        }
        ringEntries.push({ sides: ringSides, originOf: side => ringCandidates[side - base] });
      };
      // Prefer cardinal tangential slides and `22.5°` interstitials right at `r + 7` before extending outward (`+22/+44/+68 px`).
      pushRing(CARDINAL_SLIDE_START, labelCardinalSlidesOf(label, 0), true);
      pushRing(RING0_INTERSTITIAL_START, labelInterstitialsOf(label, 0), true);
      pushRing(OUTER_RING_START, labelCandidatesOf(label, 22), false);
      pushRing(CARDINAL_SLIDE_START + 8, labelCardinalSlidesOf(label, 22), true);
      pushRing(RING0_INTERSTITIAL_START + 8, labelInterstitialsOf(label, 22), true);
      pushRing(OUTER_RING_START + 8, labelCandidatesOf(label, 44), false);
      pushRing(CARDINAL_SLIDE_START + 16, labelCardinalSlidesOf(label, 44), true);
      pushRing(RING0_INTERSTITIAL_START + 16, labelInterstitialsOf(label, 44), true);
      pushRing(RING3_COMPASS_START, labelCandidatesOf(label, 68), false);
      pushRing(RING3_COMPASS_START + 8, labelInterstitialsOf(label, 68), true);
    }
    // Before covering a neighbour, let an enclosed name sit inside the other candidate's skin.
    // Two shells that merely overlap keep their ordinary clearance.
    let chosen: PlacedLabel | null = null;
    // Keep an active hovered or action-anchor pill on its exact pre-hover ring and side when fading non-partners opens
    // an inner slot, so resting >= 350 ms or moving onto its action strip never shifts the pill out from under the cursor.
    if (label.pinRemembered && !choosing && remembered !== undefined && remembered < INTERIOR_LABEL_SIDE) {
      const rememberedRing = ringEntries.find(ring => ring.sides.includes(remembered));
      if (rememberedRing) {
        const box: PlacedLabel = { ...rememberedRing.originOf(remembered), width, height, side: remembered };
        const dock = label.docked ? dockSpatialAccessory(box, remembered, label.docked, viewport.height) : null;
        const footprint = dock ? dock.combined : box;
        const withinRight = label.reservedRightEdge === undefined || footprint.x + footprint.width + gap <= label.reservedRightEdge;
        if (fitsViewport(box) && (!dock || fitsViewport(footprint)) && withinRight
          && !occupied.some(other => overlaps(footprint, other))
          && !hitsBody(box, "all", 0)) {
          chosen = box;
        }
      }
    }
    const rightPasses = label.reservedRightEdge !== undefined ? [true, false] as const : [false] as const;
    const bodyPasses = choosing
      ? ["all", "inner", "clusters", "landmarks", "priority"] as const
      : ["all", "clusters", "landmarks", "priority"] as const;
    if (!chosen) for (const enforceRight of rightPasses) {
      let strictStemFallback: PlacedLabel | null = null;
      let bestStemFallbackScore = Infinity;
      for (const pass of bodyPasses) {
        const baseMargin = pass === "all" || pass === "clusters" ? 4 : 2;
        if (pass === "landmarks" || pass === "priority") {
          if (strictStemFallback) {
            chosen = strictStemFallback;
            break;
          }
          // On relaxed passes, evaluate every ring and pick the minimum weighted penetration rather than blindly
          // dropping onto ring-0 side 0 straight through a neighbouring community or 2-sphere satellite cluster.
          let bestRelaxed: PlacedLabel | null = null;
          let bestScore = Infinity;
          for (let ringIdx = 0; ringIdx < ringEntries.length; ringIdx++) {
            const ring = ringEntries[ringIdx];
            for (const side of ring.sides) {
              const box = { ...ring.originOf(side), width, height, side };
              const dock = label.docked ? dockSpatialAccessory(box, side, label.docked, viewport.height) : null;
              const footprint = dock ? dock.combined : box;
              if (!fitsViewport(box) || (dock && !fitsViewport(footprint))) continue;
              if (enforceRight && label.reservedRightEdge !== undefined && footprint.x + footprint.width + gap > label.reservedRightEdge) continue;
              if (occupied.some(other => overlaps(footprint, other))) continue;
              const isRemembered = side === remembered && remembered < INTERIOR_LABEL_SIDE;
              const hold = focus?.hold === true && label.priority === 0 && isRemembered;
              if (hitsBody(box, hold ? "priority" : pass, isRemembered ? 0 : baseMargin)) continue;
              if (hold) {
                chosen = box;
                break;
              }
              const hits = wireCrossingsOf(box) + stemCrossingsOf(box) * 2;
              const pillCross = stemCrossesPlacedPill(box) ? 600 : 0;
              const stemBody = stemBodyHitsOf(box);
              const stemBodyPen = stemBody.labeled * 400 + stemBody.cluster * 25;
              const score = relaxedBodyPenalty(box) + pillCross + stemBodyPen + hits * 3 + ringIdx * 1.5 - (isRemembered ? 6 : 0);
              if (score < bestScore - 1e-6) {
                bestScore = score;
                bestRelaxed = box;
              }
            }
            if (chosen) break;
          }
          if (!chosen && bestRelaxed) chosen = bestRelaxed;
          if (chosen) break;
          continue;
        }
        for (const ring of ringEntries) {
          let rememberedBox: PlacedLabel | null = null;
          let rememberedHits = Infinity;
          let wireFallback: PlacedLabel | null = null;
          let bestWireHits = Infinity;
          for (const side of ring.sides) {
            const box = { ...ring.originOf(side), width, height, side };
            const dock = label.docked ? dockSpatialAccessory(box, side, label.docked, viewport.height) : null;
            const footprint = dock ? dock.combined : box;
            if (!fitsViewport(box) || (dock && !fitsViewport(footprint))) continue;
            if (enforceRight && label.reservedRightEdge !== undefined && footprint.x + footprint.width + gap > label.reservedRightEdge) continue;
            if (occupied.some(other => overlaps(footprint, other))) continue;
            // A sphere crossing the subject in motion must not flip its name to the opposite side for a frame.
            // Background bodies may pass behind that one name. Resolve all clearances again when motion stops.
            // For any settled remembered side, drop only the extra outer margin (never allowing overlap with the
            // sphere's own radius) so sub-pixel settle drift at `radius + margin` does not kick a pill back and forth.
            const isRemembered = side === remembered && remembered < INTERIOR_LABEL_SIDE;
            const hold = focus?.hold === true && label.priority === 0 && isRemembered;
            if (hitsBody(box, hold ? "priority" : pass, isRemembered ? 0 : baseMargin)) continue;
            // Prefer a side whose leader stem does not run behind an already-placed pill or spear another labeled cluster.
            if (!hold) {
              const crossesPill = stemCrossesPlacedPill(box);
              const stemBody = stemBodyHitsOf(box);
              if (crossesPill || stemBody.labeled > 0) {
                const score = (crossesPill ? 600 : 0) + stemBody.labeled * 400 + stemBody.cluster * 25;
                if (score < bestStemFallbackScore) {
                  bestStemFallbackScore = score;
                  strictStemFallback = box;
                }
                continue;
              }
              // Prefer a side whose pill and stem stay clear of projected solid dependency wires and earlier label stems
              // (soft penalty, never drops). Hysteresis keeps a single grazing wire (0 -> 1) from thrashing a settled pill.
              const hits = wireCrossingsOf(box) + stemCrossingsOf(box) * 2;
              if (side === remembered && remembered < INTERIOR_LABEL_SIDE) {
                if (hits <= 1) {
                  chosen = box;
                  break;
                }
                rememberedBox = box;
                rememberedHits = hits;
                continue;
              }
              if (rememberedBox !== null) {
                if (hits < bestWireHits) {
                  bestWireHits = hits;
                  wireFallback = box;
                }
                // Only stop early on a zero-crossing side; otherwise scan the remaining sides so a `4 -> 0` jump
                // does not bounce through an intermediate `2`-crossing side across consecutive settle frames.
                if (hits === 0) {
                  chosen = box;
                  break;
                }
                continue;
              }
              if (hits > 0) {
                if (hits < bestWireHits) {
                  bestWireHits = hits;
                  wireFallback = box;
                }
                continue;
              }
            }
            chosen = box;
            break;
          }
          if (!chosen) {
            chosen = rememberedBox && !(bestWireHits <= rememberedHits - 2)
              ? rememberedBox
              : wireFallback;
          }
          if (chosen) break;
        }
        if (chosen) break;
      }
      if (!chosen && strictStemFallback) chosen = strictStemFallback;
      if (chosen) break;
    }
    if (!chosen && label.radius >= LARGE_BODY_INTERIOR_LABEL_RADIUS_PX) {
      const interior = interiorSilhouetteCandidates(label, viewport, obstacles);
      for (const enforceRight of rightPasses) {
        for (const pass of ["all", "priority", "major"] as const) {
          for (const spot of interior) {
            const box = { ...spot, width, height, side: INTERIOR_LABEL_SIDE };
            const dock = label.docked ? dockSpatialAccessory(box, INTERIOR_LABEL_SIDE, label.docked, viewport.height) : null;
            const footprint = dock ? dock.combined : box;
            if (!fitsViewport(box) || (dock && !fitsViewport(footprint))) continue;
            if (enforceRight && label.reservedRightEdge !== undefined && footprint.x + footprint.width + gap > label.reservedRightEdge) continue;
            if (occupied.some(other => overlaps(footprint, other))) continue;
            if (hitsBody(box, pass)) continue;
            chosen = box;
            break;
          }
          if (chosen) break;
        }
        if (chosen) break;
      }
    }
    if (chosen) {
      if (focus && label.priority === 0 && remembered !== undefined && remembered < ordinary && chosen.side < ordinary
        && (remembered !== chosen.side || focus.travel !== undefined) && candidates[0].x === label.x - width / 2) {
        const next = moveName(label, chosen, remembered, focus.travel, focus.pixels);
        if (fitsViewport(next) && !occupied.some(other => overlaps(next, other))) chosen = next;
      }
      placed.set(label.id, chosen);
      const footprint = label.docked ? dockSpatialAccessory(chosen, chosen.side, label.docked, viewport.height).combined : chosen;
      occupied.push(footprint);
      placedBoxes.push(footprint);
      if (chosen.side !== INTERIOR_LABEL_SIDE) {
        const stem = stemSegmentOf(chosen);
        if (stem) placedStems.push(stem);
      }
    }
  }
  return placed;
}

/**
 * Fallback placement for the active action-bar target when all ordinary positions were blocked by panels, bodies, or
 * viewport edges (2026-12-01): clamps each candidate inside the viewport and picks the spot with the least overlap
 * against `obstacles` (such as the action bar itself), ensuring an action strip never floats over an unnamed dot.
 */
export function fallbackSpatialLabelBox(
  label: SpatialLabel,
  viewport: { width: number; height: number },
  obstacles: readonly LabelBox[]
): (LabelBox & { side: number }) | null {
  const { width, height } = label;
  if (!(width > 0 && height > 0) || viewport.width < 16 || viewport.height < 16) return null;
  const clampX = (x: number): number => Math.max(8, Math.min(Math.max(8, viewport.width - width - 8), x));
  const clampY = (y: number): number => Math.max(8, Math.min(Math.max(8, viewport.height - height - 8), y));
  const overlapArea = (a: LabelBox, b: LabelBox): number =>
    Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
  const candidates = labelCandidatesOf(label);
  let best: { box: LabelBox & { side: number }; overlap: number; shift: number } | null = null;
  for (let side = 0; side < candidates.length; side++) {
    const raw = candidates[side];
    const box = { x: clampX(raw.x), y: clampY(raw.y), width, height, side };
    const overlap = obstacles.reduce((sum, obstacle) => sum + overlapArea(box, obstacle), 0);
    const shift = Math.hypot(box.x - raw.x, box.y - raw.y);
    if (!best || overlap < best.overlap - 1e-6 || (Math.abs(overlap - best.overlap) <= 1e-6 && shift < best.shift - 1e-6)) {
      best = { box, overlap, shift };
    }
  }
  return best?.box ?? null;
}

/** Minimum CSS-pixel screen-space hit radius (28 px diameter) for tiny distant 3D spheres and shells (2026-12-01). */
export const MIN_SPATIAL_HIT_RADIUS = 14;
/** Tighter CSS-pixel hit radius for quiet unselected overview stars so they stay pickable in empty space without stealing nearby shells. */
export const QUIET_SPATIAL_HIT_RADIUS = 6;

/** A projected visible 3D node considered by the screen-space hit fallback. */
export interface ProjectedHitCandidate {
  id: string;
  x: number;
  y: number;
  radius: number;
  /** NDC depth in [-1, 1]; smaller is closer to the camera (frontmost). */
  depth: number;
  isShell?: boolean;
  /** Unselected, unpinned quiet overview isolate below the interactive pixel threshold. */
  quiet?: boolean;
}

/**
 * Screen-space hit fallback when direct 3D mesh/wrapper raycast misses a tiny distant sphere or shell edge (2026-12-01):
 * ranks candidates by explicit containment tier before edge distance and frontmost depth:
 * 0 = direct hit on normal sphere, 1 = direct hit on shell, 2 = padded hit on normal sphere,
 * 3 = padded hit on shell, 4 = quiet overview star (within `QUIET_SPATIAL_HIT_RADIUS`).
 */
export function pickNearestProjectedNode(
  candidates: readonly ProjectedHitCandidate[],
  px: number,
  py: number,
  minRadius = MIN_SPATIAL_HIT_RADIUS
): string | undefined {
  let best: { id: string; tier: number; edgeDist: number; centerDist: number; depth: number } | null = null;
  for (const c of candidates) {
    if (c.depth < -1 || c.depth > 1) continue;
    const quiet = Boolean(c.quiet);
    const hitRadius = quiet ? Math.max(QUIET_SPATIAL_HIT_RADIUS, c.radius) : Math.max(minRadius, c.radius);
    const centerDist = Math.hypot(px - c.x, py - c.y);
    if (centerDist > hitRadius) continue;
    const edgeDist = Math.max(0, centerDist - c.radius);
    const direct = edgeDist <= 1e-6;
    const tier = quiet ? 4 : c.isShell ? (direct ? 1 : 3) : (direct ? 0 : 2);
    if (!best
      || tier < best.tier
      || (tier === best.tier && (
        edgeDist < best.edgeDist - 1e-6
        || (Math.abs(edgeDist - best.edgeDist) <= 1e-6 && (
          c.depth < best.depth - 1e-6
          || (Math.abs(c.depth - best.depth) <= 1e-6 && centerDist < best.centerDist)
        ))
      ))) {
      best = { id: c.id, tier, edgeDist, centerDist, depth: c.depth };
    }
  }
  return best?.id;
}

/**
 * CSS-pixel pointer travel past which a drag starting on a 3D `.force-graph-label`
 * or `.force-graph-focus` button hands off to the canvas `OrbitControls` instead of
 * activating the label as a click.
 */
export const SPATIAL_LABEL_DRAG_THRESHOLD = 5;

/** Minimal `PointerEvent` snapshot needed to start a label click-or-orbit gesture. */
export interface SpatialLabelPointerInput {
  readonly pointerId: number;
  readonly button: number;
  readonly clientX: number;
  readonly clientY: number;
  readonly pageX?: number;
  readonly pageY?: number;
  readonly pointerType: string;
  readonly isPrimary: boolean;
  readonly buttons: number;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly isTrusted: boolean;
}

/** Pointer move coordinates tested against the label drag threshold. */
export interface SpatialLabelMoveInput {
  readonly pointerId: number;
  readonly clientX: number;
  readonly clientY: number;
}

/** State of an in-flight pointer gesture that began on a 3D label or focus chip. */
export interface SpatialLabelGesture {
  readonly pointerId: number;
  readonly button: number;
  readonly startX: number;
  readonly startY: number;
  readonly pageX: number;
  readonly pageY: number;
  readonly pointerType: string;
  readonly isPrimary: boolean;
  readonly buttons: number;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly altKey: boolean;
  readonly isTrusted: boolean;
  /** True once movement passed the drag threshold (suppresses click and context menu). */
  readonly moved: boolean;
  /** True once the gesture has been handed off to canvas `OrbitControls`. */
  readonly forwarded: boolean;
}

/** Transition produced when a pointer moves during an active label gesture. */
export type SpatialLabelMoveAction = "ignore" | "pending" | "start-orbit" | "dragging";

/** Result of evaluating a label's `click` event against its pointer gesture state. */
export type SpatialLabelClickDecision = "activate" | "suppress";

/** Result of evaluating a right-button `pointerup` on a label against its pointer gesture state. */
export type SpatialLabelRightUpDecision = "ignore" | "open-menu" | "suppress";

/** Whether a mouse/pointer button on a 3D label participates in orbit, dolly, or pan handoff. */
export function isSpatialLabelOrbitButton(button: number): boolean {
  return button === 0 || button === 1 || button === 2;
}

/** Start tracking a pointer press on a 3D label for click vs camera orbit/pan handoff. */
export function beginSpatialLabelGesture(input: SpatialLabelPointerInput): SpatialLabelGesture | null {
  if (!isSpatialLabelOrbitButton(input.button)) return null;
  return {
    pointerId: input.pointerId,
    button: input.button,
    startX: input.clientX,
    startY: input.clientY,
    pageX: input.pageX ?? input.clientX,
    pageY: input.pageY ?? input.clientY,
    pointerType: input.pointerType,
    isPrimary: input.isPrimary,
    buttons: input.buttons,
    ctrlKey: input.ctrlKey,
    shiftKey: input.shiftKey,
    metaKey: input.metaKey,
    altKey: input.altKey,
    isTrusted: input.isTrusted,
    moved: false,
    forwarded: false
  };
}

/**
 * Advance a pending 3D label pointer gesture on `pointermove`.
 * Movement within `threshold` stays a candidate click (`"pending"`); the first move
 * past `threshold` returns `"start-orbit"` so the view hands the active pointer off to `OrbitControls`.
 */
export function advanceSpatialLabelGesture(
  gesture: SpatialLabelGesture | null,
  move: SpatialLabelMoveInput,
  threshold = SPATIAL_LABEL_DRAG_THRESHOLD
): { gesture: SpatialLabelGesture | null; action: SpatialLabelMoveAction } {
  if (!gesture || gesture.pointerId !== move.pointerId) return { gesture, action: "ignore" };
  if (gesture.forwarded) return { gesture, action: "dragging" };
  if (gesture.moved) return { gesture, action: "ignore" };
  if (Math.hypot(move.clientX - gesture.startX, move.clientY - gesture.startY) <= threshold) {
    return { gesture, action: "pending" };
  }
  return { gesture: { ...gesture, moved: true, forwarded: true }, action: "start-orbit" };
}

/**
 * Decide whether a `click` on a 3D label activates its target or must be suppressed.
 * Keyboard and programmatic activations (`detail === 0`) stay live even while building;
 * pointer clicks activate only when the primary press did not become a drag and the map is not building.
 */
export function resolveSpatialLabelClick(
  gesture: SpatialLabelGesture | null,
  input: { readonly detail: number; readonly building: boolean }
): SpatialLabelClickDecision {
  if (input.detail === 0) return "activate";
  if (input.building) return "suppress";
  if (!gesture || gesture.button !== 0 || gesture.moved) return "suppress";
  return "activate";
}

/**
 * Decide whether releasing a right-button press on a 3D label opens its context menu
 * or was consumed by a right-drag camera pan (or dropped while building).
 */
export function resolveSpatialLabelRightUp(
  gesture: SpatialLabelGesture | null,
  input: { readonly pointerId: number; readonly button: number; readonly building: boolean }
): SpatialLabelRightUpDecision {
  if (!gesture || gesture.pointerId !== input.pointerId || gesture.button !== 2 || input.button !== 2) return "ignore";
  if (gesture.moved || input.building) return "suppress";
  return "open-menu";
}

/** Projected screen radius (CSS px) at which a closed shell enters In-Place Interior Peek. */
export const INTERIOR_PEEK_ENTER_PX = 95;

/** Projected screen radius (CSS px) below which an In-Place Interior Peek shell exits back to overview mode. */
export const INTERIOR_PEEK_EXIT_PX = 75;

/** Selected interior file inspected in place inside a closed peeking shell (never extracted into pinned scope). */
export interface PeekedFileSelection {
  readonly seed: string;
  readonly id: string;
  /** True once the Evidence Reader (`state.inspection`) has opened for this in-place selection. */
  readonly openedInspection: boolean;
}

/**
 * Whether an active file discovery/inspection belongs to an interior file currently inspected in place inside a
 * closed peeking shell and must therefore stay packed inside its shell instead of entering top-level `asked` scope.
 * Returns `false` the instant the user explicitly pins or centres on the file.
 */
export function isPeekInspectionKeptInPlace(input: {
  readonly selectedUnit: PeekedFileSelection | null;
  readonly discoveredFileId: string | undefined;
  readonly pinnedIds: ReadonlySet<string>;
  readonly subjectId: string | null;
}): boolean {
  const { selectedUnit, discoveredFileId, pinnedIds, subjectId } = input;
  if (!selectedUnit || !discoveredFileId || discoveredFileId !== selectedUnit.id) return false;
  if (pinnedIds.has(discoveredFileId) || subjectId === discoveredFileId) return false;
  return true;
}

/** Result of clicking a packed interior file during In-Place Interior Peek (never calls `onToggleNode` or pops shells). */
export interface PeekedFilePressResult {
  readonly kind: "bundled-doc" | "inspected-in-place" | "actions-in-place" | "noop";
  readonly selection: PeekedFileSelection | null;
}

/**
 * Resolve a primary click on an interior file inside a closed peeking shell strictly in place:
 * opens bundled documents directly, or selects the file in place inside its closed shell and opens its Evidence
 * Reader (or action menu offering Inspect / Pin when no direct inspection callback is supplied) without ever
 * pinning it into scope or mutating the enclosing shell's membership.
 */
export function executePeekedFilePress<T>(input: {
  readonly fileId: string;
  readonly seedId: string;
  readonly hasBundledDoc: (docPath: string) => boolean;
  readonly resolveFileNode: (fileId: string) => T | undefined;
  readonly onShowBundledDoc: (docPath: string) => void;
  readonly onSelectInPlace: (selection: PeekedFileSelection) => void;
  readonly onInspectNode?: (node: T) => void;
  readonly onShowNodeActions: (node: T) => void;
}): PeekedFilePressResult {
  if (input.fileId.startsWith("related:")) {
    const docPath = input.fileId.slice(8);
    if (input.hasBundledDoc(docPath)) {
      input.onShowBundledDoc(docPath);
      return { kind: "bundled-doc", selection: null };
    }
    return { kind: "noop", selection: null };
  }
  const node = input.resolveFileNode(input.fileId);
  if (!node) return { kind: "noop", selection: null };
  const selection: PeekedFileSelection = {
    seed: input.seedId,
    id: input.fileId,
    openedInspection: Boolean(input.onInspectNode)
  };
  input.onSelectInPlace(selection);
  if (input.onInspectNode) {
    input.onInspectNode(node);
    return { kind: "inspected-in-place", selection };
  }
  input.onShowNodeActions(node);
  return { kind: "actions-in-place", selection };
}

/** Camera distance ratio relative to arrival framing at which In-Place Interior Peek unlocks on zoom-in. */
export const INTERIOR_PEEK_ZOOM_ENTER_RATIO = 0.85;

/** Camera distance ratio relative to arrival framing above which In-Place Interior Peek exits on zoom-out. */
export const INTERIOR_PEEK_ZOOM_EXIT_RATIO = 0.94;

/**
 * Hysteresis gate keeping In-Place Interior Peek calm at resting overview/arrival (even for large resting shells)
 * and unlocking interior labels & picking only once the viewer zooms closer than arrival framing.
 */
export function updatePeekZoomGate(
  engaged: boolean,
  liveDistance: number,
  arrivalDistance: number
): boolean {
  if (!Number.isFinite(arrivalDistance) || arrivalDistance <= 0) return true;
  if (!Number.isFinite(liveDistance) || liveDistance <= 0) return false;
  const ratio = liveDistance / arrivalDistance;
  return engaged ? ratio <= INTERIOR_PEEK_ZOOM_EXIT_RATIO : ratio <= INTERIOR_PEEK_ZOOM_ENTER_RATIO;
}

/** Hover rest delay (ms) before live wires appear for a hovered packed file inside a peeking closed folder. */
export const PEEK_WIRE_HOVER_REST_MS = 350;

/**
 * Pure dwell gate for live In-Place Interior Peek hover wires:
 * immediate on keyboard focus or touch tap; otherwise waits `restMs` (350 ms) after both entering the
 * packed interior file AND the last active wheel zoom tick so stationary-cursor zooming stays flicker-free.
 */
export function isPeekHoverDwellReady(input: {
  readonly now: number;
  readonly enteredAt: number;
  readonly lastWheelAt: number;
  readonly immediate?: boolean;
  readonly touching?: boolean;
  readonly restMs?: number;
}): boolean {
  if (input.immediate || input.touching) return true;
  const delay = input.restMs ?? PEEK_WIRE_HOVER_REST_MS;
  return (input.now - input.enteredAt) >= delay && (input.now - input.lastWheelAt) >= delay;
}

/**
 * Pick the packed interior file that currently owns the docked Pin button and active peek hover state.
 * When nothing is selected, preserve immediate feedback on first hover. Once a file is selected (for example,
 * while reading it in the Evidence Reader), keep ownership locked on that selection until a different hovered
 * file finishes the dwell rest (or receives keyboard focus or touch), so grazing a neighbour while returning
 * from the Reader to click Pin never steals Pin or pops a duplicate action strip that shifts the target.
 */
export function resolveActivePeekTarget<T extends { readonly id: string }>(input: {
  readonly hovered: (T & { readonly enteredAt: number; readonly immediate?: boolean }) | null;
  readonly selected: T | null;
  readonly now: number;
  readonly lastWheelAt: number;
  readonly touching?: boolean;
  readonly restMs?: number;
}): T | null {
  const { hovered, selected, now, lastWheelAt, touching, restMs } = input;
  if (hovered) {
    if (!selected || hovered.id === selected.id) return hovered;
    if (isPeekHoverDwellReady({ now, enteredAt: hovered.enteredAt, lastWheelAt, immediate: hovered.immediate, touching, restMs })) {
      return hovered;
    }
  }
  return selected;
}

/** Semantic role of a live wire drawn from an active interior file during In-Place Interior Peek. */
export type PeekWireRole = "offers" | "uses" | "both" | "related-doc" | "cited-by";

/** One resolved 3D wire connecting an active interior peek file to an internal sibling or external target. */
export interface PeekWireSegment {
  readonly fromId: string;
  readonly toId: string;
  readonly ax: number;
  readonly ay: number;
  readonly az: number;
  readonly ar: number;
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
  readonly br: number;
  readonly role: PeekWireRole;
  readonly internal: boolean;
  readonly count: number;
}

/** Input link shape consumed by {@link resolvePeekWires}. */
export interface PeekWireLinkInput {
  readonly source: string;
  readonly target: string;
  readonly kind: string;
  readonly count: number;
  readonly forward: number;
  readonly backward: number;
}

/** Live world-space body endpoint consumed by {@link resolvePeekWires}. */
export interface PeekWireEndpoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly seed?: string;
}

/**
 * Resolve live internal (sibling packed file) and external (free sphere, neighbor unveiled file, or fallback
 * closed shell) wires for an active interior file during In-Place Interior Peek, together with partner roles
 * (`"offers" | "uses" | "both"`) for consistent label dot accents.
 */
export function resolvePeekWires(input: {
  readonly source: { readonly seed: string; readonly id: string; readonly x: number; readonly y: number; readonly z: number; readonly radius: number };
  readonly links: readonly PeekWireLinkInput[];
  readonly unitFiles: ReadonlyMap<string, PeekWireEndpoint & { readonly seed: string }>;
  readonly freeNodes: ReadonlyMap<string, PeekWireEndpoint>;
  readonly shellOfFile: (fileId: string) => (PeekWireEndpoint & { readonly id: string }) | undefined;
  readonly maxWires?: number;
}): { readonly wires: PeekWireSegment[]; readonly partnerRoles: Map<string, "offers" | "uses" | "both"> } {
  const { source, links, unitFiles, freeNodes, shellOfFile } = input;
  const maxWires = input.maxWires ?? 64;
  const partnerRoles = new Map<string, "offers" | "uses" | "both">();
  if (!Number.isFinite(source.x) || !Number.isFinite(source.y) || !Number.isFinite(source.z)) {
    return { wires: [], partnerRoles };
  }

  const mergePartnerRole = (id: string, role: "offers" | "uses" | "both"): void => {
    const prev = partnerRoles.get(id);
    if (!prev || prev === role) { partnerRoles.set(id, role); return; }
    partnerRoles.set(id, "both");
  };

  const merged = new Map<string, {
    toId: string;
    bx: number; by: number; bz: number; br: number;
    internal: boolean;
    offers: boolean;
    uses: boolean;
    docKind: "related-doc" | "cited-by" | null;
    count: number;
  }>();

  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    if (link.kind === "containment") continue;
    if (link.source !== source.id && link.target !== source.id) continue;
    const otherId = link.source === source.id ? link.target : link.source;
    if (otherId === source.id) continue;

    let endpoint: PeekWireEndpoint | undefined;
    let targetKey = otherId;
    let internal = false;

    const unit = unitFiles.get(otherId);
    if (unit) {
      endpoint = unit;
      internal = unit.seed === source.seed;
    } else {
      const free = freeNodes.get(otherId);
      if (free) {
        endpoint = free;
      } else {
        const shell = shellOfFile(otherId);
        if (shell && shell.id !== source.seed) {
          endpoint = shell;
          targetKey = shell.id;
        }
      }
    }
    if (!endpoint || !Number.isFinite(endpoint.x) || !Number.isFinite(endpoint.y) || !Number.isFinite(endpoint.z)) continue;
    const dist = Math.hypot(endpoint.x - source.x, endpoint.y - source.y, endpoint.z - source.z);
    if (!(dist > source.radius + endpoint.radius + 0.5)) continue;

    const isDoc = link.kind === "related-doc" || link.kind === "cited-by";
    const partnerOffers = !isDoc && (link.source === source.id ? link.forward > 0 : link.backward > 0);
    const partnerUses = !isDoc && (link.source === source.id ? link.backward > 0 : link.forward > 0);
    const refRole: "offers" | "uses" | "both" | null = !isDoc
      ? (partnerOffers && partnerUses ? "both" : partnerOffers ? "offers" : partnerUses ? "uses" : "offers")
      : null;

    if (refRole) {
      mergePartnerRole(otherId, refRole);
      if (targetKey !== otherId) mergePartnerRole(targetKey, refRole);
    }

    const dedupeKey = isDoc ? `${targetKey}|${link.kind}` : `${targetKey}|ref`;
    const existing = merged.get(dedupeKey);
    if (existing) {
      existing.count += Math.max(1, link.count);
      if (partnerOffers) existing.offers = true;
      if (partnerUses) existing.uses = true;
    } else {
      merged.set(dedupeKey, {
        toId: targetKey,
        bx: endpoint.x,
        by: endpoint.y,
        bz: endpoint.z,
        br: endpoint.radius,
        internal,
        offers: partnerOffers || (!isDoc && !partnerUses),
        uses: partnerUses,
        docKind: link.kind === "related-doc" ? "related-doc" : link.kind === "cited-by" ? "cited-by" : null,
        count: Math.max(1, link.count)
      });
    }
  }

  const wires: PeekWireSegment[] = [];
  for (const item of merged.values()) {
    const role: PeekWireRole = item.docKind
      ?? (item.offers && item.uses ? "both" : item.offers ? "offers" : "uses");
    wires.push({
      fromId: source.id,
      toId: item.toId,
      ax: source.x,
      ay: source.y,
      az: source.z,
      ar: source.radius,
      bx: item.bx,
      by: item.by,
      bz: item.bz,
      br: item.br,
      role,
      internal: item.internal,
      count: item.count
    });
  }

  wires.sort((a, b) =>
    Number(b.internal) - Number(a.internal)
    || b.count - a.count
    || (a.toId < b.toId ? -1 : a.toId > b.toId ? 1 : 0)
  );
  if (wires.length > maxWires) wires.length = maxWires;
  return { wires, partnerRoles };
}

/**
 * Update the set of closed shells currently in In-Place Interior Peek using screen-radius hysteresis
 * (`>= 95 px` to enter, `< 75 px` to exit) gated on zooming closer than resting arrival so overview shells
 * remain calm closed folders until approached.
 */
export function updatePeekingShells(
  current: ReadonlySet<string>,
  screenRadii: ReadonlyMap<string, number>,
  eligible: ReadonlySet<string>,
  zoomEngaged = true
): Set<string> {
  const next = new Set<string>();
  if (!zoomEngaged) return next;
  for (const id of eligible) {
    const radius = screenRadii.get(id) ?? 0;
    if (!Number.isFinite(radius) || radius <= 0) continue;
    const threshold = current.has(id) ? INTERIOR_PEEK_EXIT_PX : INTERIOR_PEEK_ENTER_PX;
    if (radius >= threshold) next.add(id);
  }
  return next;
}

const GENERIC_CLUSTER_NAME_PATTERN = /^(?:cluster|community|group)[\s:#_-]*\d*$/iu;
const GENERIC_DIR_SEGMENTS = new Set(["src", "lib", "pkg", "packages", "internal", "source", "sources", "app", "modules", "module"]);
const GENERIC_SUB_SEGMENTS = new Set(["shared", "common", "utils", "helpers", "core", "types", "internal"]);
const GENERIC_FILE_STEMS = new Set(["index", "mod", "main", "init", "__init__", "types", "constants", "utils", "helpers", "program", "app"]);

/** Whether a candidate cluster label is empty or a synthetic placeholder such as `"Cluster 1"`. */
export function isGenericClusterName(name: string | undefined | null): boolean {
  if (!name) return true;
  const trimmed = name.trim();
  return trimmed.length === 0 || GENERIC_CLUSTER_NAME_PATTERN.test(trimmed);
}

/** Normalize a workspace path for landmark extraction (strips `related:` prefix and leading/trailing slashes). */
function normalizeLandmarkPath(raw: string): string {
  return raw.replace(/^related:/u, "").replace(/\\/gu, "/").replace(/^\/+|\/+$/gu, "");
}

/** Strip extension from a filename segment while preserving dotfiles cleanly. */
function fileStemOf(filename: string): string {
  const dot = filename.lastIndexOf(".");
  return dot > 0 ? filename.slice(0, dot) : filename;
}

/** Pick the last descriptive directory label from a segment chain, qualifying generic leaf folders with their parent. */
function folderLabelFromSegments(segments: readonly string[]): string | null {
  for (let i = segments.length - 1; i >= 0; i--) {
    const seg = segments[i];
    if (!seg || GENERIC_DIR_SEGMENTS.has(seg.toLowerCase())) continue;
    if (GENERIC_SUB_SEGMENTS.has(seg.toLowerCase()) && i > 0) {
      for (let j = i - 1; j >= 0; j--) {
        const parent = segments[j];
        if (parent && !GENERIC_DIR_SEGMENTS.has(parent.toLowerCase())) {
          return `${parent}/${seg}`;
        }
      }
    }
    return seg;
  }
  return null;
}

/** Pick the first non-generic top-level folder bucket for a file's directory segments (disjoint across siblings). */
function topBucketFromSegments(segments: readonly string[]): string | null {
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (seg && !GENERIC_DIR_SEGMENTS.has(seg.toLowerCase())) return seg;
  }
  return folderLabelFromSegments(segments);
}

const SHARE_SUFFIX_PATTERN = /^(.*?)(\s+\([\d,]+\/[\d,]+\))$/u;

interface FlowClusterFolderSummary {
  total: number;
  normalized: string[];
  exact: { label: string; prefix: string; count: number } | null;
  majority: { label: string; prefix: string; count: number } | null;
  buckets: Array<[string, number]>;
}

function analyzeFlowClusterFolders(files: readonly string[]): FlowClusterFolderSummary {
  const normalized = files
    .map(normalizeLandmarkPath)
    .filter(p => p.length > 0)
    .sort();
  const total = normalized.length;
  if (total < 2) {
    return { total, normalized, exact: null, majority: null, buckets: [] };
  }
  const prefixCounts = new Map<string, { prefix: string; depth: number; count: number; segments: string[] }>();
  const bucketCounts = new Map<string, number>();
  for (let i = 0; i < total; i++) {
    const dirs = normalized[i].split("/").filter(Boolean).slice(0, -1);
    let acc = "";
    for (let d = 0; d < dirs.length; d++) {
      acc = d === 0 ? dirs[0] : `${acc}/${dirs[d]}`;
      const existing = prefixCounts.get(acc);
      if (existing) existing.count++;
      else prefixCounts.set(acc, { prefix: acc, depth: d + 1, count: 1, segments: dirs.slice(0, d + 1) });
    }
    const bucket = topBucketFromSegments(dirs);
    if (bucket) bucketCounts.set(bucket, (bucketCounts.get(bucket) ?? 0) + 1);
  }
  const pickDeepestAt = (minCount: number): { label: string; prefix: string; count: number } | null => {
    let best: { label: string; prefix: string; depth: number; count: number } | null = null;
    for (const entry of prefixCounts.values()) {
      if (entry.count < minCount) continue;
      const label = folderLabelFromSegments(entry.segments);
      if (!label) continue;
      if (!best
        || entry.depth > best.depth
        || (entry.depth === best.depth && (entry.count > best.count || (entry.count === best.count && label < best.label)))) {
        best = { label, prefix: entry.prefix, depth: entry.depth, count: entry.count };
      }
    }
    return best ? { label: best.label, prefix: best.prefix, count: best.count } : null;
  };
  const exact = pickDeepestAt(total);
  const majority = exact ? null : pickDeepestAt(Math.ceil(total * 0.55));
  const buckets = [...bucketCounts.entries()]
    .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return { total, normalized, exact, majority, buckets };
}

/** True when a Flow community spans 2+ files that do not all live inside one descriptive folder. */
export function isMixedFlowCluster(files: readonly string[]): boolean {
  const { total, exact, buckets } = analyzeFlowClusterFolders(files);
  if (total < 2 || exact) return false;
  return !(buckets.length === 1 && buckets[0][1] === total);
}

/**
 * Derive a plain-English hover/accessible tooltip explaining a mixed Flow community label (`null` when a single
 * descriptive folder holds 100% of members or the cluster has fewer than 2 files).
 */
export function flowClusterLandmarkTooltip(files: readonly string[]): string | null {
  const { total, exact, majority, buckets } = analyzeFlowClusterFolders(files);
  if (total < 2 || exact) return null;
  const fmt = (count: number): string => count.toLocaleString("en-US");
  if (majority) {
    const other = total - majority.count;
    return `${fmt(majority.count)} of ${fmt(total)} files inside ${majority.prefix} (${fmt(other)} from other ${other === 1 ? "folder" : "folders"})`;
  }
  if (buckets.length === 1) {
    const [folder, count] = buckets[0];
    if (count === total) return null;
    const other = total - count;
    return `${fmt(count)} of ${fmt(total)} files inside ${folder} (${fmt(other)} from other ${other === 1 ? "folder" : "folders"})`;
  }
  if (buckets.length === 0) return null;
  const top = buckets.slice(0, 6);
  const listed = top.map(([name, count]) => `${name} (${fmt(count)})`);
  const tailCount = buckets.slice(6).reduce((sum, [, count]) => sum + count, 0);
  const bucketSum = buckets.reduce((sum, [, count]) => sum + count, 0);
  const rootCount = total - bucketSum;
  if (rootCount > 0) listed.push(`root (${fmt(rootCount)})`);
  if (tailCount > 0) listed.push(`other (${fmt(tailCount)})`);
  return `Mixed community (${fmt(total)} files): ${listed.join(", ")}`;
}

/**
 * Derive an honest, readable Flow cluster landmark name from its member files without presenting a partial majority
 * or single hub filename as a pure directory (2026-12-17):
 * - 100% shared descriptive folder prefix -> plain folder name (caller appends `· count`).
 * - `>= 55%` shared descriptive folder prefix -> qualified share `folder (matched/total)` (callers should omit a
 *   duplicate trailing `· total` when `name.endsWith(`/${total.toLocaleString("en-US")})`)`).
 * - `< 55%` cross-cutting set spanning multiple folders -> top two disjoint folder buckets (`a + b` or `a + b + …`).
 * - Never returns bare generic stems (`index`, `types`) or synthetic placeholders (`"Cluster 1"`).
 */
export function flowClusterLandmarkName(
  files: readonly string[],
  hubPath?: string,
  fallback?: string
): string {
  const { total, normalized, exact, majority, buckets } = analyzeFlowClusterFolders(files);

  if (total >= 2) {
    // 1. Exact 100% containment: deepest descriptive folder holding every member file.
    if (exact) return exact.label;

    // 2. Partial majority (>= 55%): qualify explicitly with `matched/total` so a majority never reads as a pure folder.
    const totalText = total.toLocaleString("en-US");
    if (majority) return `${majority.label} (${majority.count.toLocaleString("en-US")}/${totalText})`;

    // 3. Cross-cutting (< 55%): surface the top disjoint top-level folder buckets instead of a single folder or hub file.
    if (buckets.length >= 2) {
      const covered = buckets[0][1] + buckets[1][1];
      return covered === total ? `${buckets[0][0]} + ${buckets[1][0]}` : `${buckets[0][0]} + ${buckets[1][0]} + …`;
    }
    if (buckets.length === 1) {
      return buckets[0][1] === total
        ? buckets[0][0]
        : `${buckets[0][0]} (${buckets[0][1].toLocaleString("en-US")}/${totalText})`;
    }
  }

  // 4. Single-file, root-only, or empty fallback: hub file stem (qualifying generic stems like `index` with their folder).
  const sourcePath = hubPath ? normalizeLandmarkPath(hubPath) : (normalized[0] ?? "");
  if (sourcePath) {
    const parts = sourcePath.split("/").filter(Boolean);
    const filename = parts[parts.length - 1] ?? "";
    const dirs = parts.slice(0, -1);
    const stem = fileStemOf(filename);
    if (stem && !GENERIC_FILE_STEMS.has(stem.toLowerCase())) {
      return stem;
    }
    const dirLabel = folderLabelFromSegments(dirs);
    if (dirLabel) {
      return stem && stem.toLowerCase() !== "index" && stem.toLowerCase() !== "mod" && stem.toLowerCase() !== "__init__"
        ? `${dirLabel}/${stem}`
        : dirLabel;
    }
  }

  if (fallback && !isGenericClusterName(fallback)) return fallback.trim();
  return "workspace";
}

/** Extract descriptive ancestor folder segments above `baseHead`, ordered bottom-up (nearest ancestor first). */
function ancestorChainAbove(
  baseHead: string,
  files: readonly string[],
  hubPath?: string
): string[] {
  const lead = baseHead.split("/")[0]?.trim().toLowerCase() ?? "";
  const candidates: string[] = [];
  if (hubPath) {
    const n = normalizeLandmarkPath(hubPath);
    if (n) candidates.push(n);
  }
  for (let i = 0; i < files.length; i++) {
    const n = normalizeLandmarkPath(files[i]);
    if (n && n !== candidates[0]) candidates.push(n);
  }
  let chosenDirs: string[] | null = null;
  let anchorIdx = -1;
  for (let i = 0; i < candidates.length; i++) {
    const dirs = candidates[i].split("/").filter(Boolean).slice(0, -1);
    if (lead) {
      const idx = dirs.map(d => d.toLowerCase()).lastIndexOf(lead);
      if (idx >= 0) {
        chosenDirs = dirs;
        anchorIdx = idx;
        break;
      }
    }
  }
  if (!chosenDirs) {
    if (candidates.length === 0) return [];
    chosenDirs = candidates[0].split("/").filter(Boolean).slice(0, -1);
    anchorIdx = chosenDirs.length;
  }
  const chain: string[] = [];
  for (let i = anchorIdx - 1; i >= 0; i--) {
    const seg = chosenDirs[i];
    if (seg && !GENERIC_DIR_SEGMENTS.has(seg.toLowerCase())) chain.push(seg);
  }
  return chain;
}

/**
 * Derive distinct, readable Flow cluster landmark names across a set of sibling clusters:
 * prefers each cluster's honest folder/share name (`flowClusterLandmarkName`), disambiguates
 * colliding names with each cluster's hub file stem inserted before any `(matched/total)` share suffix
 * (e.g. `live-docs / address (4/6)`), and walks descriptive ancestor folders (skipping generic segments
 * such as `src` and segments shared across the colliding group) whenever a collision remains
 * (e.g. `eShopLegacyNTier / eShopWCFService` vs `eShopModernizedNTier / eShopWCFService`).
 */
export function disambiguateFlowClusterNames(
  clusters: readonly { readonly id: string; readonly files: readonly string[]; readonly hubPath?: string; readonly fallback?: string }[]
): Map<string, string> {
  const baseNames = new Map<string, string>();
  const counts = new Map<string, number>();
  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    const base = flowClusterLandmarkName(c.files, c.hubPath, c.fallback);
    baseNames.set(c.id, base);
    counts.set(base, (counts.get(base) ?? 0) + 1);
  }
  const result = new Map<string, string>();
  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    const base = baseNames.get(c.id)!;
    if ((counts.get(base) ?? 0) <= 1) {
      result.set(c.id, base);
      continue;
    }
    const match = SHARE_SUFFIX_PATTERN.exec(base);
    const head = match ? match[1] : base;
    const shareSuffix = match ? match[2] : "";
    const hub = c.hubPath ? normalizeLandmarkPath(c.hubPath) : "";
    const filename = hub.split("/").filter(Boolean).pop() ?? "";
    const stem = fileStemOf(filename);
    if (stem && !GENERIC_FILE_STEMS.has(stem.toLowerCase()) && stem.toLowerCase() !== head.toLowerCase()) {
      result.set(c.id, `${head} / ${stem}${shareSuffix}`);
    } else {
      result.set(c.id, base);
    }
  }

  // Pass 2: if distinct clusters still collide after hub-stem disambiguation (e.g. identical leaf folder & hub stem
  // across sibling projects), prepend only the nearest differentiating descriptive ancestor segment(s).
  const byLabel = new Map<string, number[]>();
  for (let i = 0; i < clusters.length; i++) {
    const label = result.get(clusters[i].id)!;
    const bucket = byLabel.get(label);
    if (bucket) bucket.push(i);
    else byLabel.set(label, [i]);
  }
  const allOccupied = new Set(result.values());
  for (const [label, group] of byLabel) {
    if (group.length <= 1) continue;
    const chains = group.map(idx => {
      const c = clusters[idx];
      const base = baseNames.get(c.id)!;
      const baseMatch = SHARE_SUFFIX_PATTERN.exec(base);
      const baseHead = baseMatch ? baseMatch[1] : base;
      return ancestorChainAbove(baseHead, c.files, c.hubPath);
    });
    const maxLen = chains.reduce((m, ch) => Math.max(m, ch.length), 0);
    if (maxLen === 0) continue;

    // Pick only ancestor depths that actually distinguish remaining colliding members inside this group.
    const picked: string[][] = group.map(() => []);
    for (let depth = 0; depth < maxLen; depth++) {
      const subCounts = new Map<string, number[]>();
      for (let g = 0; g < group.length; g++) {
        const key = `${baseNames.get(clusters[group[g]].id)!}\0${picked[g].join("/").toLowerCase()}`;
        const list = subCounts.get(key);
        if (list) list.push(g);
        else subCounts.set(key, [g]);
      }
      let anyCollision = false;
      for (const sub of subCounts.values()) {
        if (sub.length <= 1) continue;
        anyCollision = true;
        const distinct = new Set(sub.map(g => (chains[g][depth] ?? "").toLowerCase()));
        if (distinct.size <= 1) continue;
        for (const g of sub) {
          const seg = chains[g][depth];
          if (seg) picked[g].unshift(seg);
        }
      }
      if (!anyCollision) break;
    }

    const labelMatch = SHARE_SUFFIX_PATTERN.exec(label);
    const curHead = labelMatch ? labelMatch[1] : label;
    const shareSuffix = labelMatch ? labelMatch[2] : "";
    const firstBase = baseNames.get(clusters[group[0]].id)!;
    const allSameBase = group.every(idx => baseNames.get(clusters[idx].id) === firstBase);
    const stemWasUninformative = allSameBase && group.length === (counts.get(firstBase) ?? 0);
    const baseMatch = SHARE_SUFFIX_PATTERN.exec(firstBase);
    const baseHead = baseMatch ? baseMatch[1] : firstBase;

    const buildCandidates = (displayHead: string): string[] => group.map((idx, g) => {
      const prefix = picked[g].join("/");
      return prefix ? `${prefix} / ${displayHead}${shareSuffix}` : result.get(clusters[idx].id)!;
    });
    const isCollisionFree = (candidates: readonly string[]): boolean => {
      const seen = new Set<string>();
      for (const cand of candidates) {
        if (seen.has(cand)) return false;
        if (cand !== label && allOccupied.has(cand)) return false;
        seen.add(cand);
      }
      return true;
    };

    const compact = stemWasUninformative && baseHead !== curHead ? buildCandidates(baseHead) : null;
    const chosen = compact && isCollisionFree(compact) ? compact : buildCandidates(curHead);
    if (chosen.every(cand => cand === label)) continue;
    allOccupied.delete(label);
    for (let g = 0; g < group.length; g++) {
      const next = chosen[g];
      if (next !== label && allOccupied.has(next)) {
        allOccupied.add(label);
        continue;
      }
      result.set(clusters[group[g]].id, next);
      allOccupied.add(next);
    }
  }
  return result;
}
