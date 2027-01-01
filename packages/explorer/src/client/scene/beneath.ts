/**
 * What a system stands on, all of it, on every day there is: each package that its files name, wherever the manifest lies that
 * asks for it, or that its own manifests ask for and nobody names; how many of its files name it; and every further package
 * that one brings along, as the lock file of the day says. Also what it stands on
 * that has a building of its own on the board. Written down as what changes from day to day, and with one place for each
 * package that ever was there, so that whoever goes through the days sees it come, reach further, draw back and go, and
 * nothing move that has not changed.
 */
import { lockedFor, type LockedPackage, type LockFile } from "@live-documentation/engine/live-docs/lockFiles";
import { packageIn, type Named, type StandsOnPackage } from "@live-documentation/engine/live-docs/packageNames";

import type { SlimGround, SlimGroundDay } from "./payload";

/** A day, as far as the ground goes: every file that names another thing than the day before, null where it is gone, and the lock files as they were. */
export interface NamedDay { changed: readonly (readonly [path: string, named: Named | null])[]; lock: LockFile | null }
/** The names of packages and their versions, each told once for the whole board. */
export class Said { readonly list: string[] = []; private readonly places = new Map<string, number>(); /** The place of a word in the list, which it gets when it is said first. */ of(word: string): number { let at = this.places.get(word); if (at === undefined) { this.places.set(word, at = this.list.length); this.list.push(word); } return at; } }

const folderOf = (path: string): string => path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";

/** A package under a system on one day: which it is among all that ever were, whom it hangs on (another, `ASKED` where the system itself declares it, `OWN` where that is a building here), and how many it brings. */
interface Stood { id: number; name: string; version: string; on: number; brings: number }
/** On whom a package hangs that the system asks for itself, and one that is a building here. */
export const ASKED = -1;
/** The second of them. */
export const OWN = -2;

/** What is asked: the lock files of the days, what the system stands on by each of them (`PackagesUnder`), and which buildings here it stands on, each with those of its files that use it on a day. */
export interface Asked { days: readonly Pick<NamedDay, "lock">[]; asked: (day: number) => ReadonlyMap<string, StandsOnPackage>; libraries: readonly { name: string; users: (day: number) => readonly string[] | null }[]; /** Where each file stood when it was last there, and half of how wide, high and deep the building is. */ stand: ReadonlyMap<string, readonly [number, number]>; half: readonly [number, number, number]; placeOf: (path: string) => number | undefined; names: Said; versions: Said }

/** Whether two days ask for the same, at the same versions and by the same files. */
function sameAsked(a: ReadonlyMap<string, StandsOnPackage>, b: ReadonlyMap<string, StandsOnPackage>): boolean { if (a === b) return true; if (a.size !== b.size) return false; for (const [name, { manifest, label, users }] of a) { const other = b.get(name); if (!other || other.manifest !== manifest || other.label !== label || other.users.length !== users.length || users.some((user, i) => user !== other.users[i])) return false; } return true; }

/** All a system ever stood on, or null where that is nothing. */
export function groundOf({ days, asked: askedOn, libraries, stand, half, placeOf, names, versions }: Asked): SlimGround | null {
  const told: SlimGroundDay[] = [], ever: { name: string; slot: number }[] = [], idOf = new Map<string, number>(), slots = new Map<string, Map<number, string>>(), idFor = (name: string, slot: number): number => { const key = `${name}\0${slot}`; let id = idOf.get(key); if (id === undefined) { idOf.set(key, id = ever.length); ever.push({ name, slot }); } return id; };
  let before = new Map<number, Stood>(), usedBefore = new Map<number, ReadonlySet<string>>(), lockBefore: LockFile | null = null, ownBefore = "", askedBefore: ReadonlyMap<string, StandsOnPackage> = new Map(); /** As each was when it was last there: whom it hung on, how far down it was, and who used it. */ const last = new Map<number, { on: number; level: number; users: ReadonlySet<string> | null }>(); let deep = 1;
  days.forEach(({ lock }, day) => {
    let stirred = !day || lock !== lockBefore; lockBefore = lock; const byName = askedOn(day); if (!sameAsked(byName, askedBefore)) stirred = true; askedBefore = byName;
    const others = libraries.flatMap(({ name, users }) => { const list = users(day); return list ? [{ name, list }] : []; }), ownNow = others.map(({ name, list }) => `${name}\0${list.join("\0")}`).join("\n"); if (ownNow !== ownBefore) stirred = true; ownBefore = ownNow; if (!stirred) return;
    // What is asked for, in the folder of the manifest that does, and who uses it.
    const asked = new Map([...byName].map(([name, { manifest }]) => [name, folderOf(manifest)])), users = new Map([...byName].map(([name, { users: list }]) => [name, new Set(list)]));
    const next = new Map<number, Stood>(), usedNow = new Map<number, ReadonlySet<string>>(), mine = new Set(others.map(({ name }) => name)), put = (one: Stood, by: ReadonlySet<string> | null, level: number): void => { next.set(one.id, one); if (by) usedNow.set(one.id, by); last.set(one.id, { on: one.on, level, users: by ?? last.get(one.id)?.users ?? null }); deep = Math.max(deep, level); };
    for (const { name, list } of others) put({ id: idFor(name, 0), name, version: "", on: OWN, brings: 0 }, new Set(list), 1);
    // Then what each brings along, step by step, once and under whoever is the fewest steps away. Among several as near it stays with the one it was with.
    const declared = [...asked].filter(([name]) => !mine.has(name)).sort(([a], [b]) => users.get(b)!.size - users.get(a)!.size || (a < b ? -1 : 1)).map(([name, folder]) => ({ name, key: lock && lockedFor(lock, folder, name) })), one = (key: string): LockedPackage => lock!.packages.get(key) ?? /* One that is asked for and that the file does not list. */ { ...packageIn(key), brings: [] }, called = (key: string): string => { const { name, version } = one(key); return `${name}@${version}`; };
    const seen = new Map<string, { key: string; who: string[] }>(), rows: string[][] = [[]]; for (const { key } of declared) if (key && !seen.has(called(key))) { seen.set(called(key), { key, who: [] }); rows[0].push(called(key)); }
    for (let row = rows[0]; row.length; row = rows[rows.length - 1]) { const below: string[] = [], fresh = new Set<string>(); for (const who of row) for (const key of one(seen.get(who)!.key).brings) { const word = called(key), had = seen.get(word); if (!had) { seen.set(word, { key, who: [who] }); fresh.add(word); below.push(word); } else if (fresh.has(word) && !had.who.includes(who)) had.who.push(who); } rows.push(below); }
    // A package is the same one from day to day, also at another version; where there are two versions of one at once, each is the one that is nearer to what it was.
    const wants = new Map<string, { word: string; version: string }[]>(), idBy = new Map<string, number>(), want = (name: string, version: string, word: string): void => { (wants.get(name) ?? wants.set(name, []).get(name)!).push({ word, version }); };
    for (const { name, key } of declared) want(name, key ? one(key).version : "", `\0${name}`); for (const word of rows.slice(1).flat()) { const { name, version } = one(seen.get(word)!.key); want(name, version, word); }
    for (const [name, list] of wants) { const had = slots.get(name) ?? new Map<number, string>(), free = new Set(list), taken = new Map<number, string>(); for (const each of list) { const slot = [...had].find(([at, version]) => version === each.version && !taken.has(at))?.[0]; if (slot !== undefined) { taken.set(slot, each.version); idBy.set(each.word, idFor(name, slot)); free.delete(each); } } for (const each of free) { let slot = 0; while (taken.has(slot)) slot++; taken.set(slot, each.version); idBy.set(each.word, idFor(name, slot)); } slots.set(name, taken); }
    for (const { name, key } of declared) if (key && !idBy.has(called(key))) idBy.set(called(key), idBy.get(`\0${name}`)!);
    const reaches = (key: string): number => { const all = new Set([key]); for (const each of all) for (const further of one(each).brings) all.add(further); return new Set([...all].map(called)).size - 1; };
    for (const { name, key } of declared) put({ id: idBy.get(`\0${name}`)!, name, version: key ? one(key).version : "", on: ASKED, brings: key ? reaches(key) : -1 }, users.get(name)!, 1);
    rows.slice(1).forEach((row, i) => { for (const word of row) { const { key, who } = seen.get(word)!, { name, version } = one(key), id = idBy.get(word)!, over = who.map(each => idBy.get(each)!), was = before.get(id)?.on; put({ id, name, version, on: was !== undefined && over.includes(was) ? was : over[0], brings: 0 }, null, i + 2); } });
    // What is another than the day before.
    const gone = [...before.keys()].filter(id => !next.has(id)), there = [...next.values()].flatMap(({ id, on, version, brings }): SlimGroundDay["there"] => { const had = before.get(id); return had && had.on === on && had.version === version && had.brings === brings ? [] : [[id, on, version ? versions.of(version) : -1, ...(on < 0 ? [brings] : [])]]; }), by: number[][] = [], at = (path: string): number[] => { const place = placeOf(path); return place === undefined ? [] : [place]; };
    for (const [id, list] of usedNow) { const had = usedBefore.get(id), more = [...list].filter(path => !had?.has(path)).flatMap(at), less = [...had ?? []].filter(path => !list.has(path)).flatMap(at).map(place => ~place); if (more.length + less.length) by.push([id, ...more, ...less]); }
    if (gone.length + there.length + by.length) told.push({ day, ...(gone.length ? { gone } : {}), there, by }); before = next; usedBefore = usedNow;
  });
  if (!ever.length) return null; const places = laidOut(ever.map((_, id) => last.get(id)!), stand, half, deep), thousandths = (v: number, most: number): number => Math.round(1000 * v / most);
  return { roots: ever.map(({ name }, id) => { const { x, z, top, foot } = places[id]; return [names.of(name), thousandths(x, half[0]), thousandths(z, half[2]), ...(top ? [thousandths(top[0], half[0]), thousandths(top[1], half[2]), thousandths(foot[0], half[0]), thousandths(foot[1], half[2])] : [])]; }), deep, days: told };
}

interface Laid { /** Where it hangs, from whoever brings it. */ x: number; z: number; /** Where it comes through the floor, for one that was ever asked for, and where it ends below while it is. */ top: [number, number] | null; foot: [number, number] }
/**
 * One place for each package that ever was there. One that the system asks for comes through the floor below the files that
 * use it; one that no file names, at the edge. The rest hang beside whoever brings them. Those at the same depth make room for
 * one another, and none leaves whom it hangs on farther than it must.
 */
function laidOut(all: readonly { on: number; level: number; users: ReadonlySet<string> | null }[], stand: ReadonlyMap<string, readonly [number, number]>, half: readonly [number, number, number], deep: number): Laid[] {
  const places: Laid[] = all.map(() => ({ x: 0, z: 0, top: null, foot: [0, 0] })), tops = all.flatMap(({ users }, id) => users ? [{ id, users }] : []).sort((a, b) => b.users.size - a.users.size || a.id - b.id), wide = 0.86, space = Math.min(0.17, 1.25 / Math.sqrt(tops.length + 1)) * Math.min(half[0], half[2]);
  tops.forEach(({ id, users }, i) => { const by = [...users].flatMap(path => { const at = stand.get(path); return at ? [at] : []; }), turn = i * 2.39996, edge = 0.62 + 0.24 * ((i * 0.618) % 1), mean = (axis: 0 | 1): number => by.reduce((sum, p) => sum + p[axis], 0) / by.length; places[id].top = by.length ? [mean(0), mean(1)] : [Math.cos(turn) * half[0] * edge, Math.sin(turn) * half[2] * edge]; });
  /** How far from the middle roots reach so many steps down, and how much room each has where there are so many. */
  const reachAt = (level: number): [number, number] => [half[0] * (1 + 0.07 * level), half[2] * (1 + 0.07 * level)], gapFor = (level: number, count: number): number => Math.min(3.4, 0.93 * Math.sqrt(4 * reachAt(level)[0] * reachAt(level)[1] / Math.max(1, count)));
  const apart = (spots: readonly { at: { x: number; z: number }; to: { x: number; z: number } | null }[], gap: number, rounds: number, reach: readonly [number, number], much: number): void => {
    for (let round = 0; round < rounds; round++) {
      const cells = new Map<string, { x: number; z: number }[]>(), cell = (x: number, z: number): string => `${Math.floor(x / gap)},${Math.floor(z / gap)}`; for (const { at } of spots) { const key = cell(at.x, at.z); (cells.get(key) ?? cells.set(key, []).get(key)!).push(at); }
      for (const { at: a } of spots) for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const b of cells.get(cell(a.x + i * gap, a.z + j * gap)) ?? []) { if (a === b) continue; const dx = b.x - a.x || 0.01, dz = b.z - a.z || 0.013, d = Math.hypot(dx, dz); if (d >= gap) continue; const by = (gap - d) / d * much; a.x -= dx * by; a.z -= dz * by; b.x += dx * by; b.z += dz * by; }
      for (const { at, to } of spots) { if (to) { at.x += (to.x - at.x) * 0.02; at.z += (to.z - at.z) * 0.02; } at.x = Math.max(-reach[0], Math.min(reach[0], at.x)); at.z = Math.max(-reach[1], Math.min(reach[1], at.z)); }
    }
  };
  const floor = tops.map(({ id }) => ({ id, at: { x: places[id].top![0], z: places[id].top![1] }, to: null })); apart(floor, space, 120, [wide * half[0], wide * half[2]], 0.25); for (const { id, at } of floor) places[id].top = [at.x, at.z];
  apart(floor, gapFor(1, floor.length), 50, reachAt(1), 0.25); for (const { id, at } of floor) { places[id].foot = [at.x, at.z]; Object.assign(places[id], at); }
  for (let level = 2; level <= deep; level++) {
    const row = all.flatMap((one, id) => one.level === level ? [id] : []), reach = reachAt(level), gap = gapFor(level, row.length), kids = new Map<number, number>();
    // One that hung on a package that has gone deeper since has no place beside that one yet, and is put anywhere.
    const over = (id: number): Laid | null => { const { on } = all[id]; return on >= 0 && all[on].level < level ? places[on] : null; };
    for (const id of row) if (all[id].on >= 0) { const { on } = all[id], base = over(id) ?? { x: Math.cos(id * 2.39996) * half[0] * Math.sqrt(id * 0.618 % 1), z: Math.sin(id * 2.39996) * half[2] * Math.sqrt(id * 0.618 % 1) }, n = (kids.get(on) ?? 0) + 1, turn = n * 2.39996 + on % 7, far = 2.2 + 0.9 * Math.sqrt(n); kids.set(on, n); places[id].x = base.x + Math.cos(turn) * far; places[id].z = base.z + Math.sin(turn) * far; }
    apart(row.map(id => ({ at: places[id], to: over(id) })), gap, 50, reach, 0.25);
  }
  // Told from whoever each hangs on, so that on a day on which that was another it hangs beside that one, and no root goes across the whole floor.
  return places.map((own, id): Laid => { const { on } = all[id]; if (on < 0) { const turn = id * 2.39996; return { ...own, x: 2.6 * Math.cos(turn), z: 2.6 * Math.sin(turn) }; } const { foot, x, z } = places[on], from = all[on].on < 0 ? foot : [x, z]; return { ...own, x: own.x - from[0], z: own.z - from[1] }; });
}
