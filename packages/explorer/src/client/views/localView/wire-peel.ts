/** Draw one reference beside the routed trunk, keeping the original ports and hit corridors fixed. */
import { gatheredWidth } from "./wire-gathering";
import { pathPoints, type MarkPoint } from "./wire-marks";

interface Obstacle { left: number; right: number; top: number; bottom: number }

/** Try either side of the existing route. On a crowded lane the answer panel can still show the pair. */
export function splitLane(d: string, obstacles: readonly Obstacle[], gap: number): string | undefined {
  const points = pathPoints(d);
  if (points.length < 2 || !Number.isFinite(gap) || gap <= 0) return;
  const distance = [0];
  for (let i = 1; i < points.length; i++) {
    distance.push(distance[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  }
  const length = distance.at(-1)!;
  if (length < gap * 4) return;
  const at = (p: MarkPoint) => p.x + " " + p.y;
  for (const side of [-1, 1]) {
    const lane = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const size = distance[i] - distance[i - 1];
      if (!size) continue;
      // Subdivide long straight runs too. Taper only at the actual endpoints.
      const steps = Math.min(64, Math.ceil(size / gap));
      for (let j = 1; j <= steps; j++) {
        const t = j / steps, s = distance[i - 1] + size * t;
        const amount = side * Math.min(gap, s / 2, (length - s) / 2) / size;
        lane.push({ x: a.x + t * dx - dy * amount, y: a.y + t * dy + dx * amount });
      }
    }
    // Reject even a grazing segment. The two endpoint cards are outside this gutter.
    const blocked = lane.some((p, i) => i && obstacles.some(rect =>
      Math.min(p.x, lane[i - 1].x) <= rect.right && Math.max(p.x, lane[i - 1].x) >= rect.left &&
      Math.min(p.y, lane[i - 1].y) <= rect.bottom && Math.max(p.y, lane[i - 1].y) >= rect.top));
    if (!blocked) return "M " + lane.map(at).join(" L ");
  }
  return;
}

/** Width of the remaining references in the same units as the gathering renderer. */
export function remainderWidth(count: number): string {
  return (count > 0 ? gatheredWidth(count) : 0) + "px";
}
