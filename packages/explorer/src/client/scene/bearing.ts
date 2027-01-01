/**
 * @file bearing.ts
 * @description From where a folder is best seen when somebody goes into it. Whoever presses a folder comes to stand before it looking the
 * way they looked before, and what stands nearest may cover the rest. So the view turns on the way in, by a twelfth of a circle at most, to where
 * the most of the folder's own things can be read: that is what one goes in for. "For sure!" (the owner, January 1, 2027, asked whether it may turn by
 * up to thirty degrees). Where it gains nothing it does not turn. Whoever looks up at the board from below comes in over the floor, which is a longer way.
 */
type Spot = readonly [x: number, y: number, z: number];
/** Something in the folder: where it is, how large, how long its name is, and whether one sees through it, as through the skin of a folder. */
export interface Own { at: Spot; r: number; letters: number; clear?: true }
/** Where one looks from: round the upright, and how far down. */
export interface Bearing { turn: number; lift: number }
/** The window: how wide and high it is, how much of it at its foot lies under the page's own bars, how far one stands from the place one looks at, and how many pixels a unit is at a distance of one. */
export interface Window { width: number; height: number; foot?: number; distance: number; perUnit: number }

const DEGREE = Math.PI / 180;
/** How far it may turn to either side and up or down, in degrees, and what so many degrees cost, in names. */
const ROUND = [0, -10, 10, -20, 20, -30, 30], LIFTS = [0, -12, 12, -24, 24], COSTS = 1 / 15;
/** How large a ball has to look for its name to stand on it, and for it to have one at all; how much of a ball covers what is behind it. */
const ON = 20, NAMED = 7, COVERS = 0.92;
/** Where a name is looked for round its ball, and how large it is: as in the scene itself. */
const WIDE = 7.2, MORE = 16, HIGH = 22;

/** How many names can be read from there. */
export function readable(own: readonly Own[], at: Spot, { turn, lift }: Bearing, { width, height, foot: bars = 0, distance, perUnit }: Window): number {
  const [s, c, l, m] = [Math.sin(turn), Math.cos(turn), Math.sin(lift), Math.cos(lift)], seen = own.map(({ at: [x, y, z], r, letters, clear }) => {
    const dx = x - at[0], dy = y - at[1], dz = z - at[2], deep = distance - (dx * m * s + dy * l + dz * m * c), k = perUnit / Math.max(1e-4, deep); return { x: width / 2 + (dx * c - dz * s) * k, y: height / 2 - (-dx * l * s + dy * m - dz * l * c) * k, px: r * k, deep, r, wide: letters * WIDE + MORE, clear };
  }).filter(({ deep }) => deep > 0.4 * distance), balls = seen.filter(({ clear }) => !clear), taken: [number, number, number, number][] = []; let many = 0;
  for (const one of seen.filter(({ px, clear }) => clear || px > NAMED).sort((a, b) => b.px - a.px)) {
    if (!one.clear && balls.some(other => other !== one && other.px > 14 && other.deep < one.deep - 0.3 * other.r && Math.hypot(other.x - one.x, other.y - one.y) < COVERS * other.px)) continue; const { x, y, px, wide } = one;
    const places: [number, number, boolean][] = one.clear ? [[x, y - px - 13, true]] : [...px > ON ? [[x, y, true] as [number, number, boolean]] : [], [x, y + px + 13, false], [x + px + 5 + wide / 2, y, false], [x - px - 5 - wide / 2, y, false], [x, y - px - 13, false]];
    const box = places.map(([px_, py, on]) => ({ on, box: [px_ - wide / 2, py - HIGH / 2, px_ + wide / 2, py + HIGH / 2] as [number, number, number, number] })).find(({ on, box: [left, top, right, foot] }) => left > 2 && right < width - 2 && top > 2 && foot < height - bars - 2 && !taken.some(t => t[0] < right + 3 && t[2] > left - 3 && t[1] < foot + 2 && t[3] > top - 2) && (on || !balls.some(other => other !== one && Math.hypot(Math.max(left - other.x, 0, other.x - right), Math.max(top - other.y, 0, other.y - foot)) < other.px)));
    if (box) { taken.push(box.box); many++; }
  } return many;
}
/** The best way to look at these from a place, near the way one looks now. `lowest` and `highest` are how far up and down one may look at all. */
export function bearingOn(own: readonly Own[], at: Spot, now: Bearing, window: Window, lowest = 0.08, highest = 1.4): Bearing {
  let best = now, most = readable(own, at, now, window); if (most >= Math.min(own.length, 46)) return now;
  for (const round of ROUND) for (const up of LIFTS) { if (!round && !up) continue; const one = { turn: now.turn + round * DEGREE, lift: Math.max(lowest, Math.min(highest, now.lift + up * DEGREE)) }, worth = readable(own, at, one, window) - (Math.abs(round) + Math.abs(one.lift - now.lift) / DEGREE) * COSTS; if (worth > most + 1e-9) { most = worth; best = one; } }
  return best;
}
