/**
 * The mark of a door of the World Map on its way from the wall to the row that serves it, as one goes in by that door
 * (passageStage.ts): it leaves the wall as the board draws it, a square where the door offers and a circle where it
 * uses, and ends as the pin of the row, so that one sees which row the door was.
 */

import { mix } from "../palette";

/** A place on the screen, in CSS pixels. */
export type MarkPoint = readonly [number, number];
type Quad = readonly [MarkPoint, MarkPoint, MarkPoint, MarkPoint];

/** A shape by its middle, the way from there to the middles of two of its sides, and how round it is, from 0 for corners to 1, so that each turns into another. */
export interface MarkShape { middle: MarkPoint; across: MarkPoint; along: MarkPoint; round: number }

/** The corners in one order, from the one nearest the upper left, so that two shapes turn into each other without a twist. */
export function orderQuadCorners(pts: readonly MarkPoint[]): Quad | null {
  if (pts.length < 4) return null;
  const four = pts.slice(0, 4), cx = four.reduce((sum, p) => sum + p[0] / 4, 0), cy = four.reduce((sum, p) => sum + p[1] / 4, 0);
  const sorted = four.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const start = sorted.reduce((best, p, i) => p[0] + p[1] < sorted[best][0] + sorted[best][1] ? i : best, 0);
  return [sorted[start], sorted[(start + 1) % 4], sorted[(start + 2) % 4], sorted[(start + 3) % 4]];
}

/** The shape with these corners, or the round one that touches the middles of their sides. */
export function markShape(corners: readonly MarkPoint[], round: boolean): MarkShape | null {
  const quad = orderQuadCorners(corners);
  if (!quad) return null;
  const [a, b, c, d] = quad;
  return {
    middle: [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4],
    across: [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2], along: [(d[0] - a[0]) / 2, (d[1] - a[1]) / 2], round: round ? 1 : 0
  };
}

/** The outline of a shape, always of as many points, its corners among them. */
export function outlineOf({ middle, across, along, round }: MarkShape): MarkPoint[] {
  return Array.from({ length: 40 }, (_, i) => {
    const turn = i * Math.PI / 20, c = Math.cos(turn), s = Math.sin(turn);
    const reach = 1 / (Math.max(Math.abs(c), Math.abs(s)) * (1 - round) + round);
    return [middle[0] + (across[0] * c + along[0] * s) * reach, middle[1] + (across[1] * c + along[1] * s) * reach];
  });
}

/** One shape on its way to another. */
export function between(from: MarkShape, to: MarkShape, t: number): MarkShape {
  const at = (a: MarkPoint, b: MarkPoint): MarkPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  return { middle: at(from.middle, to.middle), across: at(from.across, to.across), along: at(from.along, to.along), round: from.round * (1 - t) + to.round * t };
}

/** A door gone through. */
export interface DoorMark {
  /** The mark as it stands on the wall now, or nothing while the board does not draw it. */
  onWall(): MarkShape | null;
  /** The middle of the pin it goes to, and that pin's radius, or nothing while the picture inside has none. */
  pin(): { x: number; y: number; radius: number } | null;
  /** Its line and its ground, on the board and inside. */
  line: readonly [string, string];
  ground: readonly [string, string];
}

/** Draws a door's mark over the page. */
export function drawDoorMark(door: DoorMark): { draw(gone: number, seen: number): void; remove(): void } {
  const overlay = document.createElement("div"), svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), mark = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
  overlay.className = "door-mark";
  overlay.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", `0 0 ${window.innerWidth} ${window.innerHeight}`);
  mark.setAttribute("stroke-width", "2");
  mark.setAttribute("stroke-linejoin", "round");
  svg.append(mark);
  overlay.append(svg);
  document.body.append(overlay);
  let last: MarkShape | null = null;
  return {
    draw(gone, seen) {
      const wall = last = door.onWall() ?? last, pin = door.pin();
      if (!wall) return;
      const shape = pin ? between(wall, { middle: [pin.x, pin.y], across: [pin.radius, 0], along: [0, pin.radius], round: wall.round }, gone) : wall;
      mark.setAttribute("points", outlineOf(shape).map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "));
      mark.setAttribute("stroke", mix(...door.line, gone));
      mark.setAttribute("fill", mix(...door.ground, gone));
      mark.setAttribute("opacity", seen.toFixed(3));
    },
    remove: () => overlay.remove()
  };
}
