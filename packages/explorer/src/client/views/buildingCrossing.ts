/**
 * The way into a building of the World Map and out of it, as one steps from the sun into a room. The board draws near,
 * the building's roof opens on a dark inside, that inside grows into the plan of the room, and the files come out of the
 * dark as eyes get used to it. What lies round the plan is what lay round the board (daylight.ts), so nothing outside
 * changes but that it goes out of sight. Out of a building the same runs back.
 *
 * Until December 27 a picture that stood still was wiped open over a board that stood still, in 380 ms, which the owner
 * found "extremely sudden and surprising".
 */

/** A place on the screen, in CSS pixels. */
export type CrossingPoint = readonly [number, number];
/** Four corners in one order. */
export type CrossingQuad = readonly [CrossingPoint, CrossingPoint, CrossingPoint, CrossingPoint];

/** How long the way in takes, and the way out, which leads to a place already known. */
export const INTO_BUILDING_MS = 820, OUT_OF_BUILDING_MS = 620;
/** Where the inside stands dark over its plan, so that a picture not drawn yet can be waited for there, and how long at most. */
export const DARK_AT = 0.5, DARK_WAIT_MS = 900;

/** Between 0 and 1. */
export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Slow at both ends. */
export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);
/** Quick at first, slow at the end. */
export const easeOutCubic = (t: number): number => 1 - ((1 - t) ** 3);

/** The corners in one order, from the one nearest the upper left, so that two shapes turn into each other without a twist. */
export function orderQuadCorners(pts: readonly CrossingPoint[]): CrossingQuad | null {
  if (pts.length < 4) return null;
  const four = pts.slice(0, 4), cx = four.reduce((sum, p) => sum + p[0] / 4, 0), cy = four.reduce((sum, p) => sum + p[1] / 4, 0);
  const sorted = four.sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const start = sorted.reduce((best, p, i) => p[0] + p[1] < sorted[best][0] + sorted[best][1] ? i : best, 0);
  return [sorted[start], sorted[(start + 1) % 4], sorted[(start + 2) % 4], sorted[(start + 3) % 4]];
}

/** Four corners on their way to four others. */
export function lerpQuad(from: CrossingQuad, to: CrossingQuad, t: number): CrossingQuad {
  const at = (i: 0 | 1 | 2 | 3): CrossingPoint => [from[i][0] + (to[i][0] - from[i][0]) * t, from[i][1] + (to[i][1] - from[i][1]) * t];
  return [at(0), at(1), at(2), at(3)];
}

/** The corners of a box of the page. */
export function rectQuad({ left, top, right, bottom }: Pick<DOMRect, "left" | "top" | "right" | "bottom">): CrossingQuad {
  return [[left, top], [right, top], [right, bottom], [left, bottom]];
}

/** The clip that shows of a view only what lies within an outline. */
export function clipTo(outline: readonly CrossingPoint[], view: Pick<DOMRect, "left" | "top">): string {
  return `polygon(${outline.map(([x, y]) => `${(x - view.left).toFixed(1)}px ${(y - view.top).toFixed(1)}px`).join(", ")})`;
}

/** What is seen at a moment of the way in, 0 at the board and 1 inside; each part from 0 to 1. */
export interface CrossingMoment {
  /** How far the inside has grown from the roof to the plan. */
  grown: number;
  /** How dark the inside is. */
  dark: number;
  /** How far the rest of the board has gone out of sight. */
  gone: number;
  /** Whether the inside's own picture may be seen: never while the roof has yet to open. */
  open: boolean;
}

/** The moment at this share of the way in. */
export function crossingAt(progress: number): CrossingMoment {
  const opened = clamp01(progress / 0.16);
  return {
    grown: easeInOutCubic(clamp01((progress - 0.06) / 0.5)),
    dark: progress < DARK_AT ? easeOutCubic(opened) : 1 - easeInOutCubic(clamp01((progress - DARK_AT) / (1 - DARK_AT))),
    gone: easeInOutCubic(clamp01((progress - 0.1) / 0.4)),
    open: opened >= 1
  };
}

/**
 * An opening: its middle, the way from there to the middles of two of its sides, and how round it is, from 0 for corners
 * to 1. The roof of a box, that of a database and the plan of a room are three of one kind, so each turns into another.
 */
export interface Opening {
  middle: CrossingPoint;
  across: CrossingPoint;
  along: CrossingPoint;
  round: number;
}

/** The opening with these corners, or the round one that touches the middles of their sides. */
export function openingOf([a, b, c, d]: CrossingQuad, round: boolean): Opening {
  return {
    middle: [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4],
    across: [(b[0] - a[0]) / 2, (b[1] - a[1]) / 2], along: [(d[0] - a[0]) / 2, (d[1] - a[1]) / 2], round: round ? 1 : 0
  };
}

/** The outline of an opening, always of as many points, its corners among them. */
export function outlineOf({ middle, across, along, round }: Opening): CrossingPoint[] {
  return Array.from({ length: 40 }, (_, i) => {
    const turn = i * Math.PI / 20, c = Math.cos(turn), s = Math.sin(turn);
    const reach = 1 / (Math.max(Math.abs(c), Math.abs(s)) * (1 - round) + round);
    return [middle[0] + (across[0] * c + along[0] * s) * reach, middle[1] + (across[1] * c + along[1] * s) * reach];
  });
}

/** The roof on its way to the plan, and the board that comes near with it: how much larger, and how far it has moved. */
export function openingAt(roof: Opening, plan: Opening, grown: number): { opening: Opening; scale: number; dx: number; dy: number } {
  const wide = ({ across, along }: Opening): number => 2 * (Math.abs(across[0]) + Math.abs(along[0]));
  const nearest = Math.min(2.4, Math.max(1.2, 0.7 * wide(plan) / Math.max(1, wide(roof))));
  const between = (from: CrossingPoint, to: CrossingPoint): CrossingPoint => [from[0] + (to[0] - from[0]) * grown, from[1] + (to[1] - from[1]) * grown];
  const middle = between(roof.middle, plan.middle);
  return {
    opening: { middle, across: between(roof.across, plan.across), along: between(roof.along, plan.along), round: roof.round * (1 - grown) + plan.round * grown },
    scale: 1 + (nearest - 1) * grown, dx: middle[0] - roof.middle[0], dy: middle[1] - roof.middle[1]
  };
}

/** Draws the crossing over the two views while it runs. */
export interface BuildingCrossing {
  draw(progress: number): void;
  remove(): void;
}

/** What the crossing draws with. */
export interface BuildingCrossingParts {
  /** The view of the inside, which is shown through the opening and never moved, since it measures itself. */
  local: HTMLElement;
  world: HTMLElement;
  roof: Opening;
  /** The drawing over both views, in the window's own pixels. */
  svg: SVGSVGElement;
  /** The colour of the inside before eyes are used to it, and of what lies round the board. */
  inside: string;
  around: string;
}

/** Begin a crossing. Nothing of it is left on the page once it is removed. */
export function createBuildingCrossing({ local, world, roof, svg, inside, around }: BuildingCrossingParts): BuildingCrossing {
  const board = world.querySelector<SVGSVGElement>(".world-svg"), at = board?.getBoundingClientRect();
  if (board && at) board.style.transformOrigin = `${roof.middle[0] - at.left}px ${roof.middle[1] - at.top}px`;
  const veil = document.createElement("div");
  veil.className = "building-crossing-veil";
  veil.setAttribute("aria-hidden", "true");
  world.after(veil);
  const plate = document.createElementNS("http://www.w3.org/2000/svg", "polygon");
  for (const [name, value] of Object.entries({ fill: inside, stroke: inside, "stroke-width": "1.5", "stroke-linejoin": "round" })) plate.setAttribute(name, value);
  svg.append(plate);
  return {
    draw(progress) {
      const view = local.getBoundingClientRect(), { grown, dark, gone, open } = crossingAt(progress);
      // The plan of the room is the outline round everything, where the 2D map draws one; else the inside fills the view.
      const wall = local.querySelector<HTMLElement>(".is-wall > .local-membrane")?.getBoundingClientRect();
      const plan = openingOf(rectQuad(wall?.width && wall.height ? {
        left: Math.max(view.left, wall.left), top: Math.max(view.top, wall.top), right: Math.min(view.right, wall.right), bottom: Math.min(view.bottom, wall.bottom)
      } : view), false);
      const { opening, scale, dx, dy } = openingAt(roof, plan, grown), outline = outlineOf(opening);
      if (board) board.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(${scale.toFixed(4)})`;
      // Below the 2D map stand its buttons, on the page's own ground.
      veil.style.background = `linear-gradient(${around}, ${around}) 0 0 / 100% ${view.height}px no-repeat, var(--ground-surface)`;
      veil.style.opacity = gone.toFixed(3);
      plate.setAttribute("points", outline.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "));
      plate.setAttribute("opacity", dark.toFixed(3));
      local.style.clipPath = !open ? "inset(50%)" : grown < 1 ? clipTo(outline, view) : "";
    },
    remove() {
      veil.remove();
      plate.remove();
      if (board) board.style.transform = board.style.transformOrigin = "";
      local.style.clipPath = "";
    }
  };
}
