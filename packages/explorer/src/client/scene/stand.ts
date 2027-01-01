/**
 * From where a board is seen: the lens, and the stand from which a given piece of ground is all in sight. In plain numbers, so
 * that the sketch of a board that is still being built (sketch.ts) stands on the screen just where the scene will.
 */
import type { SceneData } from "./payload";

/** A piece of the board, and how high what stands on it is. */
export interface Patch { x: number; y: number; w: number; d: number; high: number }
type Spot = readonly [number, number, number];
/** A place one looks at, how much of the world the window is high there, which way one is turned and how steeply one looks down. */
export interface Looking { at: [number, number, number]; span: number; turn: number; lift: number }
/** The window, and what is taken of it at its foot and at its left. */
export interface Frame { width: number; height: number; foot: number; left?: number }

const mix = (a: number, b: number, t: number): number => a + (b - a) * t, smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far the lens is open, in degrees. Far away it is long, so the board looks as it does from above; it opens on the way in, and one is inside. */
export const lens = (span: number): number => mix(46, 9, smooth(Math.log(60), Math.log(700), Math.log(span)));
/** How much of the foot of the picture the dock takes, and the bar of time where there is one. */
export const footOf = (timely: boolean): number => 74 + (timely ? 76 : 0);

/** To the right of whoever looks, up, and ahead. */
function waysOf(turn: number, lift: number): { right: Spot; rise: Spot; ahead: Spot } {
  return { right: [Math.cos(turn), 0, -Math.sin(turn)], rise: [-Math.sin(lift) * Math.sin(turn), Math.cos(lift), -Math.sin(lift) * Math.cos(turn)], ahead: [-Math.cos(lift) * Math.sin(turn), -Math.sin(lift), -Math.cos(lift) * Math.cos(turn)] };
}
const dot = (a: Spot, b: Spot): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Where a point of the board is in a window, from its upper left corner, for whoever stands there; and how far off it is. */
export function seenFrom({ at, span, turn, lift }: Looking, { width, height }: { width: number; height: number }): (point: Spot) => { x: number; y: number; deep: number } {
  const { right, rise, ahead } = waysOf(turn, lift), half = lens(span) * Math.PI / 360, far = span / 2 / Math.tan(half), per = height / 2 / Math.tan(half);
  return ([x, y, z]) => { const off: Spot = [x - at[0], y - at[1], z - at[2]], deep = dot(off, ahead) + far, k = per / Math.max(1, deep); return { x: width / 2 + dot(off, right) * k, y: height / 2 - dot(off, rise) * k, deep }; };
}
/** All the ground there is, with what stands on it. Where somebody can put a building there (`spot` is how long one is) there is ground to see on every side for it. */
export function wholeOf({ regions, systems }: Pick<SceneData, "regions" | "systems">, spot?: number): Patch[] {
  const all: Patch[] = [...regions.map(({ rect: { x, y, w, d } }) => ({ x: x - 10, y: y - 10, w: w + 20, d: d + 20, high: 0 })), ...systems.map(({ box: [x, y, w, d, h, low] }) => ({ x: x - w / 2, y: y - d / 2, w, d, high: low + h }))];
  if (spot) { const l = Math.min(...all.map(({ x }) => x)), t = Math.min(...all.map(({ y }) => y)), r = Math.max(...all.map(({ x, w }) => x + w)), b = Math.max(...all.map(({ y, d }) => y + d)), room = 2.6 * spot; all.push({ x: l - room, y: t - room, w: r - l + 2 * room, d: b - t + 2 * room, high: 0 }); }
  return all;
}
/** The eight corners of what stands on a piece of ground. */
export const cornersOf = ({ x, y, w, d, high }: Patch): Spot[] => [x, x + w].flatMap(cx => [y, y + d].flatMap(cz => [0, high].map((cy): Spot => [cx, cy, cz])));
/**
 * Where one stands to have all of this ground in sight, and which box of the window each piece takes then. The board is seen as
 * near things are, larger than far ones, so what fits is tried and set right: under the bars, over what stands at the foot, and with room for the names on the roofs.
 */
export function inSight(all: readonly Patch[], { width, height, foot, left = 0 }: Frame, turn = Math.PI / 4, lift = 0.56): Looking & { boxes: [number, number, number, number][] } {
  const { right, rise } = waysOf(turn, lift), corners = all.map(cornersOf), flat = corners.flat(), at = [0, 1, 2].map(i => flat.reduce((sum, corner) => sum + corner[i], 0) / flat.length) as [number, number, number], top = 66, edge = 24, tall = Math.max(120, height - top - foot), broad = Math.max(160, width - 2 * edge - left); let span = 1000, boxes: [number, number, number, number][] = [];
  for (let round = 0; round < 12; round++) {
    const see = seenFrom({ at, span, turn, lift }, { width, height }); boxes = corners.map(own => { const box: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]; for (const corner of own) { const { x, y } = see(corner); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); } return box; });
    const l = Math.min(...boxes.map(box => box[0])), r = Math.max(...boxes.map(box => box[2])), t = Math.min(...boxes.map(box => box[1])), b = Math.max(...boxes.map(box => box[3])), unit = span / height, x = ((l + r) / 2 - width / 2 - left / 2) * unit, y = -((t + b) / 2 - height / 2 - (top - foot) / 2) * unit;
    for (let i = 0; i < 3; i++) at[i] += right[i] * x + rise[i] * y; span *= Math.max((r - l) / broad, (b - t) / tall);
  }
  return { at, span, turn, lift, boxes };
}
/** How far from straight ahead the lines of a file lie at least, or its own ball hides them, and at most, or they come out of the picture beside one or behind. */
const AHEAD = 0.6, BESIDE = 1.25;
/**
 * How one is turned on arriving at a file, to have in sight what it is tied to: as one is turned already where that will do, and else by as little as
 * will do. `ways` are the directions over the ground to whatever it uses or is used by. Where they lead to all sides, each side is as good as another.
 */
export function turnedTo(turn: number, ways: readonly (readonly [east: number, south: number])[]): number {
  let x = 0, z = 0, n = 0; for (const [east, south] of ways) { const far = Math.hypot(east, south); if (far < 1e-6) continue; x += east / far; z += south / far; n++; } if (!n || Math.hypot(x, z) < 0.3 * n) return turn;
  const off = Math.atan2(x, z) - turn - Math.PI, aside = Math.atan2(Math.sin(off), Math.cos(off)), want = (aside < 0 ? -1 : 1) * Math.max(AHEAD, Math.min(BESIDE, Math.abs(aside))); return turn + aside - want;
}
