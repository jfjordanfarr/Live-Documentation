/**
 * @file roots.ts
 * @description The shape of what a system stands on, under its building. One package is one piece of it, and nothing is
 * drawn that no package stands for: a step down is one step further from the code that uses it, and a root is as thick as
 * what hangs on it, by the rule that holds for roots and for veins (the cubes of the branches add up to that of the trunk).
 */
import { shineOf } from "./light";

/** A package a system declares: how many of its files use it by name, where it comes through the floor, how high it reaches as a share of the room, and what it brings along, each once, with whichever brings it (-1 for the package itself). */
export interface Beneath { name: string; version?: string; used: number; x: number; z: number; high: number; /** Which files those are: by path, and in a scene by their places in it. */ by: number[]; /** How many further packages come with it, at any remove, or null where nothing says so. */ brings: number | null; below: [name: string, by: number][]; /** It has a building of its own on this board. */ own?: true }
/** How what a building stands on is drawn. */
export type Form = "roots" | "vines" | "crust";
/** Every form, in the order a person goes through them. */
export const FORMS: readonly Form[] = ["roots", "vines", "crust"];
type Spot = readonly [number, number, number];
/** One package as one curve: its two ends and what bends it, how thick and how bright at each end, and whether its far end is open, where what lies beyond was not read. */
export interface Curve { from: Spot; bend: Spot; bend2: Spot; to: Spot; wide: [number, number]; glow: [number, number]; open: boolean; key: string; name: string; root: Beneath; /** The curve it hangs on. */ on: Curve | null }

const THIN = 0.30, STEP = 6.2, /** How much of the light goes on to the next. */ ON = 0.66;
const thick = (beyond: number): number => THIN * Math.cbrt(1 + beyond);
/** The name without its version: what two systems have in common, whichever version each has. */
export const keyOf = (name: string): string => { const at = name.lastIndexOf("@"); return at > 0 ? name.slice(0, at) : name; };

/** All that hangs under one building. `middle` is the middle of its floor, `half` how far that reaches, `room` how far down the board is. */
export function shapeUnder(stands: readonly Beneath[], form: Form, middle: Spot, half: readonly [number, number], room: number): Curve[] {
  const list: Curve[] = [], [mx, my, mz] = middle;
  if (form === "vines") {
    for (const root of stands) { const x = mx + root.x, z = mz + root.z, long = Math.min(room - 3, 3 + 5.4 * Math.log2(1 + (root.brings ?? 0))), sway = 0.05 * long, glow = shineOf(root.used); list.push({ from: [x, my, z], bend: [x + sway, my - long * 0.35, z], bend2: [x - sway, my - long * 0.7, z + sway], to: [x, my - long, z], wide: [thick(root.brings ?? 0), THIN], glow: [glow, glow * 0.4], open: root.brings === null, key: root.name, name: root.name, root, on: null }); }
    return list;
  }
  if (form === "crust") {
    for (const root of stands) { const glow = shineOf(root.used); [[root.name, -1] as [string, number], ...root.below].forEach(([name], k) => { const turn = k * 2.39996, far = 1.25 * Math.sqrt(k), x = mx + Math.max(-half[0], Math.min(half[0], root.x + Math.cos(turn) * far)), z = mz + Math.max(-half[1], Math.min(half[1], root.z + Math.sin(turn) * far)), deep = 1.1 + 5.5 / (1 + 0.35 * far); list.push({ from: [x, my, z], bend: [x, my - deep * 0.4, z], bend2: [x, my - deep * 0.8, z], to: [x, my - deep, z], wide: [0.75, 0.6], glow: [glow * (k ? 0.5 : 1), glow * (k ? 0.5 : 1)], open: false, key: keyOf(name), name, root, on: null }); }); }
    return list;
  }
  // Roots: how many hang on each, and how far down it is.
  interface Knot { x: number; z: number; level: number; beyond: number; up: Knot | null; curve: Curve | null; name: string; root: Beneath; kids: number }
  const knots: Knot[] = [];
  for (const root of stands) {
    const own: Knot = { x: root.x, z: root.z, level: 1, beyond: 0, up: null, curve: null, name: root.version ? `${root.name}@${root.version}` : root.name, root, kids: 0 }, below: Knot[] = []; knots.push(own);
    root.below.forEach(([name, by]) => { const up = by < 0 ? own : below[by], turn = up.kids++ * 2.39996 + (knots.length % 7), far = 2.2 + 0.9 * Math.sqrt(up.kids); const knot: Knot = { x: Math.cos(turn) * far, z: Math.sin(turn) * far, level: up.level + 1, beyond: 0, up, curve: null, name, root, kids: 0 }; below.push(knot); knots.push(knot); });
    for (let i = below.length; i--;) below[i].up!.beyond += 1 + below[i].beyond;
  }
  // Those at the same depth make room for one another, and none leaves whom it hangs on farther than it must. Each starts beside that one, once that one has its place.
  const deepest = Math.max(1, ...knots.map(({ level }) => level)), step = Math.min(STEP, (room - 4) / deepest);
  for (let level = 1; level <= deepest; level++) {
    const row = knots.filter(knot => knot.level === level), reach = [half[0] * (1 + 0.07 * level), half[1] * (1 + 0.07 * level)], gap = Math.min(3.4, 1.5 * Math.sqrt(4 * reach[0] * reach[1] / Math.max(1, row.length)) * 0.62);
    for (const knot of row) if (knot.up) { knot.x += knot.up.x; knot.z += knot.up.z; }
    for (let round = 0; round < 50; round++) {
      const cells = new Map<string, Knot[]>(), cell = (x: number, z: number): string => `${Math.floor(x / gap)},${Math.floor(z / gap)}`; for (const knot of row) { const key = cell(knot.x, knot.z); (cells.get(key) ?? cells.set(key, []).get(key)!).push(knot); }
      for (const a of row) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const b of cells.get(cell(a.x + i * gap, a.z + j * gap)) ?? []) { if (a === b) continue; const dx = b.x - a.x || 0.01, dz = b.z - a.z || 0.013, d = Math.hypot(dx, dz); if (d >= gap) continue; const by = (gap - d) / d * 0.25; a.x -= dx * by; a.z -= dz * by; b.x += dx * by; b.z += dz * by; }
      for (const knot of row) { if (knot.up) { knot.x += (knot.up.x - knot.x) * 0.02; knot.z += (knot.up.z - knot.z) * 0.02; } knot.x = Math.max(-reach[0], Math.min(reach[0], knot.x)); knot.z = Math.max(-reach[1], Math.min(reach[1], knot.z)); }
    }
  }
  for (const knot of knots) {
    const { up, level, beyond, root, name } = knot, glow = shineOf(root.used), y = my - step * (level - 1), from: Spot = up ? up.curve!.to : [mx + root.x, my, mz + root.z], to: Spot = [mx + knot.x, y - step, mz + knot.z];
    const curve: Curve = { from, bend: [from[0], from[1] - step * 0.55, from[2]], bend2: [to[0], to[1] + step * 0.5, to[2]], to, wide: [thick(beyond), beyond ? thick(beyond - 1) : THIN * 0.7], glow: [glow * ON ** (level - 1), glow * ON ** level], open: level === 1 && root.brings === null, key: keyOf(name), name, root, on: up?.curve ?? null }; knot.curve = curve; list.push(curve);
  }
  return list;
}

/** What several systems stand on, and where on the board their roots meet. */
export interface Shared { key: string; at: [number, number]; ends: { system: number; root: Beneath }[]; /** The building that this package has here, if it is one of our own. */ home: number | null }
/**
 * A package that several systems declare reaches the board, which is what they have in common, and there its roots meet; one
 * that has a building of its own is reached beneath that. Where they meet is amid them, clear of the buildings and of the rest.
 */
export function sharedBy(systems: readonly { name: string; at: readonly [number, number]; half: readonly [number, number]; stands: readonly Beneath[] }[]): Shared[] {
  const all = new Map<string, Shared>(); systems.forEach(({ stands }, system) => { for (const root of stands) { const one = all.get(root.name) ?? all.set(root.name, { key: root.name, at: [0, 0], ends: [], home: root.own ? systems.findIndex(({ name }) => name === root.name) : null }).get(root.name)!; one.ends.push({ system, root }); } });
  const list = [...all.values()].filter(({ ends, home }) => home !== null ? ends.length > 0 : ends.length > 1);
  list.forEach((one, k) => { const spots = one.ends.map(({ system, root }) => [systems[system].at[0] + root.x, systems[system].at[1] + root.z]), n = spots.length; one.at = one.home !== null ? [...systems[one.home].at] : [spots.reduce((sum, p) => sum + p[0], 0) / n + 3 * Math.cos(k * 2.4), spots.reduce((sum, p) => sum + p[1], 0) / n + 3 * Math.sin(k * 2.4)]; });
  const free = list.filter(({ home }) => home === null);
  for (let round = 0; round < 160; round++) {
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) { const a = free[i].at, b = free[j].at, dx = b[0] - a[0] || 0.1, dy = b[1] - a[1] || 0.1, d = Math.hypot(dx, dy); if (d >= 24) continue; const by = (24 - d) / d / 2; a[0] -= dx * by; a[1] -= dy * by; b[0] += dx * by; b[1] += dy * by; }
    for (const { at } of free) for (const { at: [x, y], half } of systems) { const dx = at[0] - x, dy = at[1] - y, ox = half[0] + 13 - Math.abs(dx), oy = half[1] + 13 - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; if (ox < oy) at[0] += ox * Math.sign(dx || 1); else at[1] += oy * Math.sign(dy || 1); }
  }
  return list;
}
/** The way from under each building to where they meet: down to the board, and along it. */
export function runners(shared: readonly Shared[], under: readonly (readonly Curve[])[], ground: (x: number, z: number) => number, floorOf: (system: number) => number): Curve[] {
  return shared.flatMap(({ key, at, ends, home }) => ends.flatMap(({ system, root }): Curve[] => {
    const own = under[system].find(curve => curve.root === root); if (!own) return [];
    const [x, y, z] = own.to, low = ground(x, z), end = ground(...at), dx = at[0] - x, dz = at[1] - z, far = Math.hypot(dx, dz) || 1, ux = dx / far, uz = dz / far, turn = Math.min(16, far * 0.3), foot: Spot = [x + ux * turn, low, z + uz * turn], glow = own.glow[1], wide = own.wide[1] * 1.15, both = { open: false, key, name: own.name, root };
    const down: Curve = { ...both, from: own.to, bend: [x, y + (low - y) * 0.6, z], bend2: [x + ux * turn * 0.35, low, z + uz * turn * 0.35], to: foot, wide: [wide, wide], glow: [glow, glow * 0.8], on: own };
    const side = 0.10 * far, last: Spot = home === null ? [at[0], end, at[1]] : [at[0] - ux * 14, end, at[1] - uz * 14];
    const along: Curve = { ...both, from: foot, bend: [foot[0] + ux * far * 0.25, low, foot[2] + uz * far * 0.25], bend2: [last[0] - ux * far * 0.25 - uz * side, end, last[2] - uz * far * 0.25 + ux * side], to: last, wide: [wide, wide], glow: [glow * 0.8, glow * 0.8], on: down };
    return home === null ? [down, along] : [down, along, { ...both, from: last, bend: [last[0] + ux * 9, end, last[2] + uz * 9], bend2: [at[0], end + (floorOf(home) - end) * 0.4, at[1]], to: [at[0], floorOf(home), at[1]], wide: [wide, wide], glow: [glow * 0.8, glow * 0.8], on: along }];
  }));
}
