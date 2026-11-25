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
  const { id, basePriority, focusedId, hoveredId, inspectedActionId, attentionNodes } = input;
  const isFadedByHover = !!hoveredId && !!attentionNodes && !attentionNodes.has(id);
  if (isFadedByHover) {
    return { isHovered: false, isPartner: false, isFadedByHover: true, priority: null };
  }
  const isHovered = id === hoveredId || id === inspectedActionId;
  const isPartner = !isHovered && !!hoveredId && !!attentionNodes?.has(id);
  const priority = id === focusedId ? 0 : isHovered ? 1 : isPartner ? Math.min(basePriority, 2) : basePriority;
  return { isHovered, isPartner, isFadedByHover: false, priority };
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
    const { x, y, width, height } = label;
    const gap = label.radius + 7;
    const candidates = [
      { x: x - width / 2, y: y + gap },
      { x: x - width / 2, y: y - gap - height },
      { x: x + gap, y: y - height / 2 },
      { x: x - gap - width, y: y - height / 2 },
      { x: x + gap * .7, y: y + gap * .7 },
      { x: x - gap * .7 - width, y: y + gap * .7 },
      { x: x + gap * .7, y: y - gap * .7 - height },
      { x: x - gap * .7 - width, y: y - gap * .7 - height }
    ];
    const remembered = previous.get(label.id);
    const sides = remembered === undefined ? candidates.map((_, i) => i)
      : [remembered, ...candidates.map((_, i) => i).filter(i => i !== remembered)];
    for (const side of sides) {
      const box = { ...candidates[side], width, height, side };
      if (box.x < 8 || box.y < 8 || box.x + width > viewport.width - 8 || box.y + height > viewport.height - 8) continue;
      if (occupied.some(other => overlaps(box, other))) continue;
      // A name must not cover an equal or more important body and look like its identity, even when it has no name.
      if (bodies.some(other => {
        if (other.id === label.id || other.priority > label.priority) return false;
        const radius = other.clear ?? other.radius;
        if (radius <= 0) return false;
        const dx = Math.max(box.x, Math.min(other.x, box.x + width)) - other.x;
        const dy = Math.max(box.y, Math.min(other.y, box.y + height)) - other.y;
        return dx * dx + dy * dy < (radius + 2) ** 2;
      })) continue;
      placed.set(label.id, box);
      occupied.push(box);
      break;
    }
  }
  return placed;
}
