/**
 * Pure geometry and phase timing for the reversible 2D-to-3D Local Map
 * transition, kept separate from live DOM capture and canvas drawing.
 *
 * Maps 2D cards to 3D destinations (preferring exact files over single-file
 * directory aliases) and flattens SVG wire paths directly from path strings to
 * avoid slow per-wire browser `getPointAtLength` calls.
 */

/** A screen point shared by a symbol route and its file-level connection. */
export interface TransitionPoint { x: number; y: number }

/** Match each destination once, preferring its exact card over directory aliases derived from canonical containment. */
export function perspectiveCorrespondences(
  localIds: readonly string[], destinations: ReadonlySet<string>, directoryRepresentatives?: ReadonlyMap<string, string>
): Map<string, string> {
  const matches = new Map(localIds.filter(id => destinations.has(id)).map(id => [id, id]));
  const claimed = new Set(matches.values());
  for (const id of localIds) {
    if (matches.has(id)) continue;
    const representative = directoryRepresentatives?.get(id);
    if (!representative || !destinations.has(representative) || claimed.has(representative)) continue;
    matches.set(id, representative);
    claimed.add(representative);
  }
  return matches;
}

/** Smooth a bounded phase without overshoot. */
export function transitionEase(value: number): number {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
}

/** The same lens for the map's surface and the space beyond it, in degrees. */
export const LOCAL_FIELD_OF_VIEW = 50;

/**
 * Turn the 2D map away around the held title and pull back as it turns. A point lower on the map comes
 * toward the eye. A point above the title recedes. Canvas routes and the HTML copies need the same division
 * by depth, including when the title is off centre. Keep remote, unseen endpoints beyond the near plane
 * from reappearing on the opposite side.
 */
export function tiltedMap(progress: number, pivot: TransitionPoint, height: number) {
  const focal = Math.max(1, height) / (2 * Math.tan(LOCAL_FIELD_OF_VIEW * Math.PI / 360));
  const turn = transitionEase(progress / .35);
  const angle = 52 * Math.PI / 180 * turn;
  const retreat = focal * .65 * transitionEase(progress / .52);
  const sin = Math.sin(angle), cos = Math.cos(angle);
  return {
    /** Dot product of the upturned card normal with the room's light in camera coordinates (Y up). */
    incidence(key: { y: number; z: number }): number {
      return Math.max(0, key.y * sin + key.z * cos);
    },
    project(this: void, { x, y }: TransitionPoint): TransitionPoint {
      const scale = focal / Math.max(focal * .1, focal + retreat - (y - pivot.y) * sin);
      return { x: pivot.x + (x - pivot.x) * scale, y: pivot.y + (y - pivot.y) * cos * scale };
    },
    /** The copy has its transform origin at the pivot. */
    transform(x: number, y: number): string {
      return `perspective(${focal}px) translateZ(${-retreat}px) rotateX(${angle}rad) translate(${x - pivot.x}px, ${y - pivot.y}px)`;
    }
  };
}

/**
 * Opacity ramp for a travelling file-name pill during the card fold/unfold phase:
 * stays invisible while the 2D card itself is legible (`fold <= 0.55`, where card opacity >= 0.45)
 * so the floating pill never double-prints over the unfolding 2D card title on 3D -> 2D, and
 * reaches full opacity by the end of the fold (`fold = 1`) for the travel phase.
 */
export function tokenLabelPresence(fold: number): number {
  return transitionEase((fold - 0.55) / 0.45);
}

/**
 * Decode a CSSOM `getComputedStyle(el, "::before" | "::after").content` string into plain text.
 * Returns `null` when the pseudo-element generates no string box (`none`, `normal`, or non-string syntax).
 */
export function parseCssContent(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "none" || trimmed === "normal") return null;
  const quote = trimmed[0];
  if ((quote !== '"' && quote !== "'") || trimmed[trimmed.length - 1] !== quote || trimmed.length < 2) return null;
  let out = "";
  for (let i = 1; i < trimmed.length - 1; i++) {
    const ch = trimmed[i];
    if (ch !== "\\") { out += ch; continue; }
    i++;
    if (i >= trimmed.length - 1) break;
    const next = trimmed[i];
    if (/[0-9a-fA-F]/u.test(next)) {
      let hex = next;
      while (hex.length < 6 && i + 1 < trimmed.length - 1 && /[0-9a-fA-F]/u.test(trimmed[i + 1])) hex += trimmed[++i];
      if (i + 1 < trimmed.length - 1 && (trimmed[i + 1] === " " || trimmed[i + 1] === "\t")) i++;
      const code = Number.parseInt(hex, 16);
      if (Number.isFinite(code) && code > 0) out += String.fromCodePoint(code);
    } else {
      out += next;
    }
  }
  return out;
}

/** Outward phase: remove containment, gather interfaces, then move file tokens. */
export function perspectivePhases(progress: number): { fold: number; move: number; background: number } {
  return {
    fold: transitionEase((progress - .22) / .3),
    move: transitionEase((progress - .52) / .42),
    background: transitionEase((progress - .5) / .5)
  };
}

/** Peel ancestors before children; running progress backward builds from leaves outward. */
export function directoryOpacity(progress: number, depth: number, levels: number): number {
  const step = .22 / Math.max(1, levels);
  return 1 - transitionEase((progress - depth * step) / step);
}

/** Gather a sampled native curve onto one file wire, preserving its exact endpoints at rest. */
export function gatherWire(
  points: readonly TransitionPoint[], provider: TransitionPoint, consumer: TransitionPoint, fold: number
): TransitionPoint[] {
  return points.map((point, i) => {
    const along = points.length > 1 ? i / (points.length - 1) : 0;
    const x = provider.x + (consumer.x - provider.x) * along;
    const y = provider.y + (consumer.y - provider.y) * along;
    return { x: point.x + (x - point.x) * fold, y: point.y + (y - point.y) * fold };
  });
}

/**
 * A native wire's outline as a polyline, from the path data the Local Map writes (absolute M, L, C and Q, the commands
 * `connections.ts` and `branch-routing.ts` use), each curve flattened finely enough that its length and its points
 * agree with the browser's to a small fraction of a pixel; null for data of any other form, which the caller samples
 * through the browser instead. Until 2026-11-07 every wire was sampled by `getPointAtLength`, up to 257 calls a wire, about
 * 15 ms a wire and 2.5 s of the switch on this repository's picture pinned on one file.
 */
export function pathOutline(d: string): TransitionPoint[] | null {
  const tokens = d.match(/[A-Za-z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? [];
  const outline: TransitionPoint[] = [];
  let at = 0, current: TransitionPoint | null = null;
  const number = (): number => {
    const value = Number(tokens[at++]);
    if (!Number.isFinite(value)) throw new RangeError("not a number");
    return value;
  };
  const point = (): TransitionPoint => ({ x: number(), y: number() });
  // A curve's pieces: enough that each is nearly straight, by the length of its control polygon.
  const pieces = (...polygon: TransitionPoint[]): number => {
    let length = 0;
    for (let i = 1; i < polygon.length; i++) length += Math.hypot(polygon[i].x - polygon[i - 1].x, polygon[i].y - polygon[i - 1].y);
    return Math.max(8, Math.min(512, Math.ceil(length / 2)));
  };
  try {
    let command = "";
    while (at < tokens.length) {
      if (/[A-Za-z]/.test(tokens[at])) command = tokens[at++];
      if (command === "M") { current = point(); outline.push(current); command = "L"; continue; }
      if (!current) return null;
      const from: TransitionPoint = current;
      if (command === "L") { current = point(); outline.push(current); continue; }
      if (command === "C") {
        const c1 = point(), c2 = point(), to = point(), n = pieces(from, c1, c2, to);
        for (let i = 1; i <= n; i++) {
          const t = i / n, u = 1 - t;
          outline.push({ x: u * u * u * from.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * to.x,
            y: u * u * u * from.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * to.y });
        }
        current = to; continue;
      }
      if (command === "Q") {
        const c = point(), to = point(), n = pieces(from, c, to);
        for (let i = 1; i <= n; i++) {
          const t = i / n, u = 1 - t;
          outline.push({ x: u * u * from.x + 2 * u * t * c.x + t * t * to.x, y: u * u * from.y + 2 * u * t * c.y + t * t * to.y });
        }
        current = to; continue;
      }
      return null;
    }
  } catch {
    return null;
  }
  return outline.length ? outline : null;
}

/** A polygon's outline, closed, from its `points` attribute; null for an attribute it cannot read. */
export function polygonOutline(points: string): TransitionPoint[] | null {
  const values = (points.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) ?? []).map(Number);
  if (values.length < 2 || values.length % 2) return null;
  const outline = Array.from({ length: values.length / 2 }, (_, i) => ({ x: values[2 * i], y: values[2 * i + 1] }));
  return [...outline, outline[0]];
}

/**
 * Two closed shapes by the same points, each as far round its own shape from the upper left as its match is round the
 * other, so that one can be drawn turning into the other and both keep every corner they have. A shape drawn the other
 * way round, as a reflected one is, is read backwards.
 */
export function matchedRims(from: readonly TransitionPoint[], to: readonly TransitionPoint[]): Array<[TransitionPoint, TransitionPoint]> {
  const round = (shape: readonly TransitionPoint[]): { points: TransitionPoint[]; at: number[] } => {
    const open = shape.filter((point, index) => { const before = shape.at(index - 1)!; return Math.hypot(point.x - before.x, point.y - before.y) > 1e-6; });
    if (open.reduce((sum, a, index) => { const b = open[(index + 1) % open.length]; return sum + a.x * b.y - b.x * a.y; }, 0) < 0) open.reverse();
    const first = open.reduce((least, point, index) => point.x + point.y < open[least].x + open[least].y ? index : least, 0);
    const points = [...open.slice(first), ...open.slice(0, first), open[first]], total = outlineLength(points);
    let walked = 0;
    return { points, at: points.map((point, index) => { if (index) walked += Math.hypot(point.x - points[index - 1].x, point.y - points[index - 1].y); return index === points.length - 1 ? 1 : walked / total; }) };
  };
  const a = round(from), b = round(to), stops = [...new Set([...a.at, ...b.at])].sort((one, other) => one - other);
  const along = ({ points, at }: ReturnType<typeof round>): TransitionPoint[] => {
    let next = 1;
    return stops.map(stop => {
      while (next < points.length - 1 && at[next] < stop) next++;
      const t = Math.max(0, Math.min(1, (stop - at[next - 1]) / (at[next] - at[next - 1] || 1))), p = points[next - 1], q = points[next];
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    });
  };
  const starts = along(a), ends = along(b);
  return starts.map((start, index) => [start, ends[index]]);
}

/** An outline's length. */
export function outlineLength(outline: readonly TransitionPoint[]): number {
  let length = 0;
  for (let i = 1; i < outline.length; i++) length += Math.hypot(outline[i].x - outline[i - 1].x, outline[i].y - outline[i - 1].y);
  return length;
}

/** Maximum screen-space radius (px) for a single captured file sphere during 3D ↔ 2D transitions. */
export const MAX_TRANSITION_SPHERE_RADIUS = 44;

/**
 * Bound a 3D file sphere's projected screen radius during `captureScene()` so foreground spheres
 * grazing or crossing the camera near plane never explode (`1/w → ∞`) into giant discs mid-tilt.
 * Returns `null` when the sphere is behind the camera or intersects the near-plane exclusion zone.
 */
export function capturedSphereScreenRadius(
  viewDepth: number,
  worldRadius: number,
  projectedRadiusPx: number,
  nearPlane: number,
  maxRadiusPx = MAX_TRANSITION_SPHERE_RADIUS
): number | null {
  if (!Number.isFinite(viewDepth) || !Number.isFinite(worldRadius) || !Number.isFinite(projectedRadiusPx)) return null;
  const minDepth = Math.max(nearPlane * 2, worldRadius * 1.15);
  if (!(viewDepth > minDepth)) return null;
  return Math.max(0.5, Math.min(maxRadiusPx, projectedRadiusPx));
}

/** One travelling file-name pill box used for overlap-free vertical nudging during 3D ↔ 2D tilt. */
export interface TravellingLabelBox {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Top of a second slot, above the same sphere. Chosen once at the tightest point of the turn. */
  above?: number;
  /** Landmarks (held focus and path ends) keep their exact anchor while non-landmark siblings yield. */
  fixed?: boolean;
}

/**
 * Compute minimal, bounded vertical Y offsets (px, same index order as `labels`) so non-fixed travelling
 * file-name pills yield symmetrically around colliding neighbours without cascading away from their bodies.
 */
export function resolveTravellingLabelOffsets(labels: readonly TravellingLabelBox[], gapPx = 2, maxOffsetPx = 28): number[] {
  const offsets = new Array<number>(labels.length).fill(0);
  if (labels.length <= 1) return offsets;
  interface PlacedBox { left: number; right: number; top: number; bottom: number }
  const placed: PlacedBox[] = [];
  const order = labels.map((box, index) => ({ box, index }));
  // Place fixed anchors (landmarks and directory skins) first so sibling pills yield cleanly around them.
  order.sort((a, b) => Number(Boolean(b.box.fixed)) - Number(Boolean(a.box.fixed)) || a.box.y - b.box.y || a.box.x - b.box.x || a.index - b.index);
  const overlapsAny = (left: number, right: number, top: number, bottom: number): boolean => {
    for (const other of placed) {
      if (right + gapPx <= other.left || left - gapPx >= other.right) continue;
      if (top < other.bottom + gapPx && bottom + gapPx > other.top) return true;
    }
    return false;
  };
  for (const { box, index } of order) {
    const halfW = box.width * 0.5;
    const left = box.x - halfW;
    const right = box.x + halfW;
    let top = box.y;
    if (!box.fixed && overlapsAny(left, right, top, top + box.height)) {
      const slot = (origin: number, below: boolean): number => {
        let y = origin;
        for (let i = 0; i < labels.length; i++) {
          const before = y;
          for (const other of placed) {
            if (right + gapPx <= other.left || left - gapPx >= other.right) continue;
            if (y < other.bottom + gapPx && y + box.height + gapPx > other.top) {
              y = below ? other.bottom + gapPx : other.top - gapPx - box.height;
            }
          }
          if (Math.abs(y - origin) > maxOffsetPx) return Infinity;
          if (y === before) return y;
        }
        return Infinity;
      };
      const above = box.above ?? box.y;
      const down = slot(box.y, true), up = slot(above, false);
      const nearest = Math.abs(up - above) < down - box.y ? up : down;
      if (Number.isFinite(nearest)) top = nearest;
      offsets[index] = top - box.y;
    }
    placed.push({ left, right, top, bottom: top + box.height });
  }
  return offsets;
}

/** As two travelling names pass, yield to the fixed name or the one already occupying that space. */
export function travellingLabelClearance(boxes: readonly TravellingLabelBox[]): number[] {
  return boxes.map((box, index) => {
    if (box.fixed) return 1;
    let gap = Infinity;
    for (let i = 0; i < boxes.length; i++) {
      const other = boxes[i];
      if (!other.fixed && i >= index) continue;
      gap = Math.min(gap, Math.max(
        Math.abs(other.x - box.x) - (box.width + other.width) / 2,
        box.y - other.y - other.height, other.y - box.y - box.height
      ));
    }
    return transitionEase(gap / 6);
  });
}

/** `steps + 1` points at equal distances along an outline, its ends exact, as the browser's `getPointAtLength` gives them. */
export function sampleOutline(outline: readonly TransitionPoint[], steps: number): TransitionPoint[] {
  const total = outlineLength(outline);
  const samples: TransitionPoint[] = [];
  let segment = 1, walked = 0;
  for (let i = 0; i <= steps; i++) {
    const wanted = total * i / steps;
    while (segment < outline.length - 1) {
      const length = Math.hypot(outline[segment].x - outline[segment - 1].x, outline[segment].y - outline[segment - 1].y);
      if (walked + length >= wanted) break;
      walked += length; segment++;
    }
    const a = outline[Math.min(segment - 1, outline.length - 1)], b = outline[Math.min(segment, outline.length - 1)];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    const t = length > 0 ? Math.max(0, Math.min(1, (wanted - walked) / length)) : 0;
    samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  }
  return samples;
}
