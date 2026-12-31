/**
 * @file roots.ts
 * @description The shape of what a system stands on, under its building. One package is one piece of it, and nothing is
 * drawn that no package stands for: a step down is one step further from the code that uses it, and a root is as thick as
 * what hangs on it, by the rule that holds for roots and for veins (the cubes of the branches add up to that of the trunk).
 */
import { shineOf } from "./light";

/** A package that comes along with another: which it is, its name and version, with which of these it comes (-1 for the one that is asked for), and where it hangs, from the middle of the floor. */
export interface Below { id: number; name: string; by: number; foot: readonly [number, number] }
/** A package a system asks for: which it is, how many of its files use it by name, where it comes through the floor and where it ends below, how high it reaches as a share of the room, and what it brings along, each once, with whichever brings it. */
export interface Beneath { id: number; name: string; version?: string; used: number; x: number; z: number; foot: readonly [number, number]; high: number; /** Which files those are, by their places in the scene. */ by: number[]; /** How many further packages come with it, at any remove, or null where nothing says so. */ brings: number | null; below: Below[]; /** It has a building of its own on this board. */ own?: true }
type Spot = readonly [number, number, number];
/** One package as one curve: its two ends and what bends it, how thick and how bright at each end, and whether its far end is open, where what lies beyond was not read. */
export interface Curve { from: Spot; bend: Spot; bend2: Spot; to: Spot; wide: [number, number]; glow: [number, number]; open: boolean; /** Up in the room, and not below its floor. */ room?: true; key: string; name: string; /** Which of all there are it is, to be known again on another day; which package that is, and under which building. */ id: string; pack: number; under: string; root: Beneath; /** The curve it hangs on. */ on: Curve | null }

const THIN = 0.30, STEP = 6.2, /** How much of the light goes on to the next. */ ON = 0.66;
const thick = (beyond: number): number => THIN * Math.cbrt(1 + beyond);
/** The name without its version: what two systems have in common, whichever version each has. */
export const keyOf = (name: string): string => { const at = name.lastIndexOf("@"); return at > 0 ? name.slice(0, at) : name; };

/**
 * All that hangs under one building. `middle` is the middle of its floor, `room` how far down the board is, and `deep` how many
 * steps down the deepest goes that it ever stood on, so that a step is as long on every day.
 */
export function shapeUnder(which: string, stands: readonly Beneath[], middle: Spot, room: number, deep: number): Curve[] {
  const list: Curve[] = [], [mx, my, mz] = middle, step = Math.min(STEP, (room - 4) / Math.max(1, deep));
  for (const root of stands) {
    const beyond = new Array<number>(root.below.length + 1).fill(0), own: Curve[] = [], down: number[] = [], glow = shineOf(root.used); for (let i = root.below.length; i--;) beyond[root.below[i].by + 1] += 1 + beyond[i + 1];
    [{ id: root.id, name: root.version ? `${root.name}@${root.version}` : root.name, by: -2, foot: root.foot }, ...root.below].forEach(({ id, name, by, foot }, i) => {
      const on = by < -1 ? null : own[by + 1], level = on ? down[by + 1] + 1 : 1, y = my - step * (level - 1), from: Spot = on ? on.to : [mx + root.x, my, mz + root.z], to: Spot = [mx + foot[0], y - step, mz + foot[1]], much = beyond[i];
      const curve: Curve = { from, bend: [from[0], from[1] - step * 0.55, from[2]], bend2: [to[0], to[1] + step * 0.5, to[2]], to, wide: [thick(much), much ? thick(much - 1) : THIN * 0.7], glow: [glow * ON ** (level - 1), glow * ON ** level], open: level === 1 && root.brings === null, key: keyOf(name), name, id: `${which} ${id}`, pack: id, under: which, root, on }; down.push(level); own.push(curve); list.push(curve);
    });
  }
  return list;
}

/** Where on the board the roots of several systems meet that stand on the same. */
export interface Meeting { at: readonly [number, number]; /** The building that this package has here, if it is one of our own. */ home: number | null }
/**
 * A package that several systems ask for reaches the board, which is what they have in common, and there its roots meet; one
 * that has a building of its own is reached beneath that. Where they meet is amid them, clear of the buildings and of the
 * rest, and is one place for all days: `ever` is what each ever asked for.
 */
export function meetings(systems: readonly { name: string; at: readonly [number, number]; half: readonly [number, number]; ever: readonly { name: string; x: number; z: number }[] }[]): Map<string, Meeting> {
  const all = new Map<string, { at: [number, number]; ends: number[][]; home: number | null }>(), homes = new Map(systems.map(({ name }, i) => [name, i]));
  for (const { at, ever } of systems) for (const { name, x, z } of ever) (all.get(name) ?? all.set(name, { at: [0, 0], ends: [], home: homes.get(name) ?? null }).get(name)!).ends.push([at[0] + x, at[1] + z]);
  for (const [name, { ends, home }] of [...all]) if (home === null && ends.length < 2) all.delete(name);
  [...all.values()].forEach((one, k) => { const { ends, home } = one, n = ends.length; one.at = home !== null ? [...systems[home].at] : [ends.reduce((sum, p) => sum + p[0], 0) / n + 3 * Math.cos(k * 2.4), ends.reduce((sum, p) => sum + p[1], 0) / n + 3 * Math.sin(k * 2.4)]; });
  const free = [...all.values()].filter(({ home }) => home === null);
  for (let round = 0; round < 160; round++) {
    for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) { const a = free[i].at, b = free[j].at, dx = b[0] - a[0] || 0.1, dy = b[1] - a[1] || 0.1, d = Math.hypot(dx, dy); if (d >= 24) continue; const by = (24 - d) / d / 2; a[0] -= dx * by; a[1] -= dy * by; b[0] += dx * by; b[1] += dy * by; }
    for (const { at } of free) for (const { at: [x, y], half } of systems) { const dx = at[0] - x, dy = at[1] - y, ox = half[0] + 13 - Math.abs(dx), oy = half[1] + 13 - Math.abs(dy); if (ox <= 0 || oy <= 0) continue; if (ox < oy) at[0] += ox * Math.sign(dx || 1); else at[1] += oy * Math.sign(dy || 1); }
  }
  return all;
}
/** The way from under each building to where they meet: down to the board, and along it. One that a single system stands on that day goes no farther than under that. */
export function runners(meets: ReadonlyMap<string, Meeting>, under: readonly (readonly Curve[])[], ground: (x: number, z: number) => number, floorOf: (system: number) => number, /** Whether a building stands that day. */ stands: (system: number) => boolean): Curve[] {
  const ends = new Map<string, { system: number; own: Curve }[]>(); under.forEach((list, system) => { for (const own of list) if (own.on === null && meets.has(own.root.name)) (ends.get(own.root.name) ?? ends.set(own.root.name, []).get(own.root.name)!).push({ system, own }); });
  return [...ends].flatMap(([key, list]) => { const { at, home } = meets.get(key)!; if (home === null ? list.length < 2 : !stands(home)) return []; return list.flatMap(({ system, own }): Curve[] => {
    const [x, y, z] = own.to, low = ground(x, z), end = ground(...at), dx = at[0] - x, dz = at[1] - z, far = Math.hypot(dx, dz) || 1, ux = dx / far, uz = dz / far, turn = Math.min(16, far * 0.3), foot: Spot = [x + ux * turn, low, z + uz * turn], glow = own.glow[1], wide = own.wide[1] * 1.15, both = { open: false, key, name: own.name, root: own.root, pack: own.pack, under: own.under }, id = `along ${system} ${key}`;
    const down: Curve = { ...both, id: `${id} 0`, from: own.to, bend: [x, y + (low - y) * 0.6, z], bend2: [x + ux * turn * 0.35, low, z + uz * turn * 0.35], to: foot, wide: [wide, wide], glow: [glow, glow * 0.8], on: own };
    const side = 0.10 * far, last: Spot = home === null ? [at[0], end, at[1]] : [at[0] - ux * 14, end, at[1] - uz * 14];
    const along: Curve = { ...both, id: `${id} 1`, from: foot, bend: [foot[0] + ux * far * 0.25, low, foot[2] + uz * far * 0.25], bend2: [last[0] - ux * far * 0.25 - uz * side, end, last[2] - uz * far * 0.25 + ux * side], to: last, wide: [wide, wide], glow: [glow * 0.8, glow * 0.8], on: down };
    return home === null ? [down, along] : [down, along, { ...both, id: `${id} 2`, from: last, bend: [last[0] + ux * 9, end, last[2] + uz * 9], bend2: [at[0], end + (floorOf(home) - end) * 0.4, at[1]], to: [at[0], floorOf(home), at[1]], wide: [wide, wide], glow: [glow * 0.8, glow * 0.8], on: along }];
  }); });
}

/** A curve as it is drawn, in numbers: its four points, and how wide and how bright at each end. */
export type Laid = readonly number[];
/** A curve in those numbers. */
export const laid = ({ from, bend, bend2, to, wide, glow }: Curve): Laid => [...from, wide[0], ...bend, wide[1], ...bend2, glow[0], ...to, glow[1]];
/** The same drawn together into a point, with no width and no light. */
export const laidIn = ([x, y, z]: Spot): Laid => [x, y, z, 0, x, y, z, 0, x, y, z, 0, x, y, z, 0];
/**
 * From what was drawn to what is to be drawn, for each curve that is there on either day. One that is new grows out of the
 * end of whom it hangs on that was there already, or out of the floor; one that is gone draws back into the same.
 */
export function growth<T extends { curve: Curve }>(was: ReadonlyMap<string, T & { at: Laid }>, next: readonly T[]): (T & { from: Laid; to: Laid; gone: boolean })[] {
  const now = new Map(next.map(one => [one.curve.id, one.curve])), out = (curve: Curve): Spot => { let each = curve; while (each.on && !was.has(each.on.id)) each = each.on; const at = each.on && was.get(each.on.id)!.at; return at ? [at[12], at[13], at[14]] : each.from; }, into = (curve: Curve): Spot => { let each = curve; while (each.on && !now.has(each.on.id)) each = each.on; return each.on ? now.get(each.on.id)!.to : each.from; };
  return [...next.map(one => { const to = laid(one.curve), at = was.size ? was.get(one.curve.id)?.at ?? laidIn(out(one.curve)) : to; return { ...one, from: at.every((v, i) => v === to[i]) ? to : at, to, gone: false }; }), ...[...was.values()].flatMap(({ at, ...one }) => now.has(one.curve.id) ? [] : [{ ...one as unknown as T, from: at, to: laidIn(into(one.curve)), gone: true }])];
}
