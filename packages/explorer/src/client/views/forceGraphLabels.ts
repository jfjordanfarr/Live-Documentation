/**
 * Pure screen-space label placement, hover-attention priority, and fallback
 * nearest-sphere hit testing for the 3D Local Map.
 *
 * Places higher-priority names first while keeping labels apart, inside the
 * viewport, and clear of visible sphere bodies; crowded names wait for a closer
 * view rather than shrinking below readable type.
 */

/** Screen-space placement for readable names beside the 3D Local Map's spheres. */
export interface LabelBox { x: number; y: number; width: number; height: number }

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
}

/** A measured name beside its projected body; lower priorities are placed first. */
export interface SpatialLabel extends SpatialLabelBody {
  width: number;
  height: number;
}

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
  const priority = id === focusedId ? 0 : isHovered ? 1 : isPartner ? Math.min(basePriority, 2) : basePriority;
  return { isHovered, isPartner, isFadedByHover: false, priority };
}

/** Candidate label positions around a projected body, in preference order (below, above, right, left, diagonals). */
function labelCandidatesOf(label: SpatialLabel): Array<{ x: number; y: number }> {
  const { x, y, width, height } = label;
  const gap = label.radius + 7;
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

/** Place names near their spheres, keeping text readable and leaving crowded names for a closer view. */
export function placeSpatialLabels(
  labels: readonly SpatialLabel[],
  viewport: { width: number; height: number },
  obstacles: readonly LabelBox[],
  previous: ReadonlyMap<string, number>,
  bodies: readonly SpatialLabelBody[] = labels
): Map<string, LabelBox & { side: number }> {
  const placed = new Map<string, LabelBox & { side: number }>();
  const occupied = [...obstacles];
  const overlaps = (a: LabelBox, b: LabelBox): boolean => a.x < b.x + b.width + 10 && a.x + a.width + 10 > b.x
    && a.y < b.y + b.height + 10 && a.y + a.height + 10 > b.y;
  for (const label of [...labels].sort((a, b) => a.priority - b.priority || a.id.localeCompare(b.id))) {
    const { width, height } = label;
    const candidates = labelCandidatesOf(label);
    const remembered = previous.get(label.id);
    const sides = remembered === undefined ? candidates.map((_, i) => i)
      : [remembered, ...candidates.map((_, i) => i).filter(i => i !== remembered)];
    const fitsViewport = (box: LabelBox): boolean =>
      box.x >= 8 && box.y >= 8 && box.x + width <= viewport.width - 8 && box.y + height <= viewport.height - 8;
    const hitsBody = (box: LabelBox, ignoreLowerPriority: boolean): boolean => bodies.some(other => {
      if (other.id === label.id) return false;
      if (ignoreLowerPriority && other.priority > label.priority) return false;
      const radius = other.clear ?? other.radius;
      if (radius <= 0) return false;
      const dx = Math.max(box.x, Math.min(other.x, box.x + width)) - other.x;
      const dy = Math.max(box.y, Math.min(other.y, box.y + height)) - other.y;
      return dx * dx + dy * dy < (radius + 2) ** 2;
    });
    // Pass 1: seek a side that clears every visible body regardless of priority, so pinned/focused names never bury
    // clickable directory shells or neighbour spheres beneath them when open space exists (2026-12-01).
    // Pass 2: only when all 8 sides collide with a body, fall back to the priority rule so an important label can still
    // claim space over lower-priority bodies without covering an equal or more important body.
    let chosen: (LabelBox & { side: number }) | null = null;
    for (const ignoreLowerPriority of [false, true]) {
      for (const side of sides) {
        const box = { ...candidates[side], width, height, side };
        if (!fitsViewport(box)) continue;
        if (occupied.some(other => overlaps(box, other))) continue;
        if (hitsBody(box, ignoreLowerPriority)) continue;
        chosen = box;
        break;
      }
      if (chosen) break;
    }
    if (chosen) {
      placed.set(label.id, chosen);
      occupied.push(chosen);
    }
  }
  return placed;
}

/**
 * Fallback placement for the active action-bar target when all 8 un-clamped sides were blocked by panels, bodies, or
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

/** A projected visible 3D node considered by the screen-space hit fallback. */
export interface ProjectedHitCandidate {
  id: string;
  x: number;
  y: number;
  radius: number;
  /** NDC depth in [-1, 1]; smaller is closer to the camera (frontmost). */
  depth: number;
  isShell?: boolean;
}

/**
 * Screen-space hit fallback when direct 3D mesh/wrapper raycast misses a tiny distant sphere or shell edge (2026-12-01):
 * picks the nearest frontmost visible node within `Math.max(minRadius, node.radius)` CSS pixels of `(px, py)`.
 * Prefers non-shell spheres over translucent shells (matching `pickedAt`), then smallest distance past the visual
 * surface, then frontmost depth.
 */
export function pickNearestProjectedNode(
  candidates: readonly ProjectedHitCandidate[],
  px: number,
  py: number,
  minRadius = MIN_SPATIAL_HIT_RADIUS
): string | undefined {
  let best: { id: string; shell: number; edgeDist: number; centerDist: number; depth: number } | null = null;
  for (const c of candidates) {
    if (c.depth < -1 || c.depth > 1) continue;
    const hitRadius = Math.max(minRadius, c.radius);
    const centerDist = Math.hypot(px - c.x, py - c.y);
    if (centerDist > hitRadius) continue;
    const edgeDist = Math.max(0, centerDist - c.radius);
    const shell = c.isShell ? 1 : 0;
    if (!best
      || shell < best.shell
      || (shell === best.shell && (
        edgeDist < best.edgeDist - 1e-6
        || (Math.abs(edgeDist - best.edgeDist) <= 1e-6 && (
          c.depth < best.depth - 1e-6
          || (Math.abs(c.depth - best.depth) <= 1e-6 && centerDist < best.centerDist)
        ))
      ))) {
      best = { id: c.id, shell, edgeDist, centerDist, depth: c.depth };
    }
  }
  return best?.id;
}
