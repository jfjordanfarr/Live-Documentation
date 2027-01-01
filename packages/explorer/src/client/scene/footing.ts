/**
 * What stands under a system on any day, read from what changes from one to the next (`beneath.ts` finds it, `SlimGround`
 * holds it), and the life of each package: when it came, which versions of it there were, and when it went.
 */
import { OWN } from "./beneath";
import { reachOf } from "./light";
import type { SlimGround } from "./payload";
import type { Below, Beneath } from "./roots";

interface State { on: number; version: number; brings: number; by: Set<number> }
/** What became of a package on a day. */
export interface Turn { day: number; what: "came" | "left" | "other"; /** The system itself has asked for it from then on, or only something else it stands on. */ asked: boolean; version: string }
/** What came, what left and what is another version on a day, of those the system asks for; and how many came and left along with others. */
export interface Turned { came: string[]; left: string[]; other: [name: string, from: string, to: string][]; along: [came: number, left: number] }

/** What stands under one system, on whichever day it is asked about. */
export class Footing {
  private day = -1; private step = 0; private readonly now = new Map<number, State>();
  constructor(private readonly slim: SlimGround, private readonly packages: readonly string[], private readonly versions: readonly string[]) {}
  private name(id: number): string { return this.packages[this.slim.roots[id][0]]; }
  private to(day: number): void {
    const { days } = this.slim; if (day < this.day) { this.now.clear(); this.step = 0; } this.day = day;
    for (; this.step < days.length && days[this.step].day <= day; this.step++) {
      const { gone = [], there, by } = days[this.step]; for (const id of gone) this.now.delete(id);
      for (const [id, on, version, brings = 0] of there) { const had = this.now.get(id); this.now.set(id, { on, version, brings, by: had && on < 0 && had.on < 0 ? had.by : new Set() }); }
      for (const [id, ...list] of by) { const own = this.now.get(id)?.by; for (const each of list) if (each < 0) own?.delete(~each); else own?.add(each); }
    }
  }
  /** Everything under it on a day, where the building's floor reaches so far from its middle: what it asks for first, that which most files use before the rest. */
  stands(day: number, half: readonly [number, number]): Beneath[] {
    this.to(day); const kids = new Map<number, number[]>(), at = (id: number, from: 1 | 3 | 5): [number, number] => [this.slim.roots[id][from] / 1000 * half[0], this.slim.roots[id][from + 1] / 1000 * half[1]], said = (id: number, version: number): string => version < 0 ? this.name(id) : `${this.name(id)}@${this.versions[version]}`; for (const [id, { on }] of this.now) if (on >= 0) (kids.get(on) ?? kids.set(on, []).get(on)!).push(id);
    return [...this.now].filter(([, { on }]) => on < 0).map(([id, { on, version, brings, by }]): Beneath => {
      const below: Below[] = [], foot = at(id, 5), ways: [number, number, readonly [number, number]][] = [[id, -1, foot]]; for (const [over, by, from] of ways) for (const kid of (kids.get(over) ?? []).sort((a, b) => a - b)) { const off = at(kid, 1), end = [from[0] + off[0], from[1] + off[1]] as const; ways.push([kid, below.length, end]); below.push({ id: kid, name: said(kid, this.now.get(kid)!.version), by, foot: end }); }
      const [x, z] = at(id, 3), used = by.size; return { id, name: this.name(id), ...(version < 0 ? {} : { version: this.versions[version] }), used, x, z, foot, high: used ? 0.07 + 0.23 * reachOf(used) : 0.035, by: [...by], brings: on === OWN || brings < 0 ? null : brings, below, ...(on === OWN ? { own: true as const } : {}) };
    }).sort((a, b) => b.used - a.used || (a.name < b.name ? -1 : 1));
  }
  /** How many days until this one had something else under it than the day before. */
  changesBy(day: number): number { let n = 0; for (const each of this.slim.days) if (each.day <= day) n++; return n; }
  /** How many steps down the deepest ever was, over all days. */
  get deep(): number { return this.slim.deep; }
  /** All that it ever asked for itself, each where it comes through a floor that reaches so far; what hangs on those is left out. */
  ever(half: readonly [number, number]): { name: string; x: number; z: number }[] { return this.slim.roots.flatMap((spot, id) => spot.length > 3 ? [{ name: this.name(id), x: spot[3] / 1000 * half[0], z: spot[4] / 1000 * half[1] }] : []); }
  private readonly turned = new Map<number, Turned>();
  /** What came, left and is another version on a day; on the first of all, nothing is told apart. */
  turnedOn(day: number): Turned {
    const known = this.turned.get(day); if (known) return known; const all: Turned = { came: [], left: [], other: [], along: [0, 0] }; this.turned.set(day, all); if (day <= 0 || !this.slim.days.some(each => each.day === day)) return all;
    this.to(day - 1); const before = new Map([...this.now].map(([id, { on, version }]) => [id, { on, version }])); this.to(day);
    for (const [id, { on, version }] of this.now) { const had = before.get(id); if (on < 0) { if (!had || had.on >= 0) all.came.push(this.name(id)); else if (had.version !== version && version >= 0 && had.version >= 0) all.other.push([this.name(id), this.versions[had.version], this.versions[version]]); } else if (!had) all.along[0]++; }
    for (const [id, { on }] of before) { const now = this.now.get(id); if (on < 0 ? !now || now.on >= 0 : !now) { if (on < 0) all.left.push(this.name(id)); else all.along[1]++; } } for (const list of [all.came, all.left]) list.sort(); all.other.sort(([a], [b]) => a < b ? -1 : 1); return all;
  }
  /** Those that are there on a day and were not the day before, whoever brought them. */
  fresh(day: number): number[] { const step = this.slim.days.find(each => each.day === day); if (day <= 0 || !step) return []; this.to(day - 1); const before = new Set(this.now.keys()); this.to(day); return step.there.flatMap(([id]) => before.has(id) ? [] : [id]); }
  private weights: Map<number, number> | null = null;
  /** How much a package ever brought along, against the one that ever brought most: from 0 to 1, by the logarithm, and the same on every day. */
  weight(id: number): number {
    if (!this.weights) { const most = new Map<number, number>(); for (const { there } of this.slim.days) for (const [one, on, , brings = 0] of there) if (on < 0) most.set(one, Math.max(most.get(one) ?? 0, brings)); const all = Math.log2(2 + Math.max(0, ...most.values())); this.weights = new Map([...most].map(([one, brings]) => [one, Math.log2(1 + Math.max(0, brings)) / all])); } return this.weights.get(id) ?? 0;
  }
  /** What became day by day of all that it asks for itself, for the ear: how much each brings against the one that ever brought most, and how much it is used. */
  heard(): { day: number; id: number; weight: number; loud: number; how: "came" | "changed" | "left" }[] {
    const { days } = this.slim;
    let before = new Map<number, { version: number; used: number }>(); return days.flatMap(({ day }) => { this.to(day); const now = new Map([...this.now].flatMap(([id, { on, version, by }]) => on < 0 ? [[id, { version, used: by.size }] as const] : [])), had = before; before = now; if (day <= 0) return []; const one = (id: number, how: "came" | "changed" | "left", used: number): { day: number; id: number; weight: number; loud: number; how: typeof how } => ({ day, id, how, weight: this.weight(id), loud: 0.3 + 0.7 * reachOf(used) });
      return [...[...now].flatMap(([id, { version, used }]) => { const was = had.get(id); return !was ? [one(id, "came", used)] : was.version !== version && version >= 0 && was.version >= 0 ? [one(id, "changed", used)] : []; }), ...[...had].flatMap(([id, { used }]) => now.has(id) ? [] : [one(id, "left", used)])]; });
  }
  /** What became of a package from the first day to the last. */
  life(id: number): Turn[] {
    const list: Turn[] = []; let had: { on: number; version: number } | null = null;
    for (const { day, gone, there } of this.slim.days) { if (gone?.includes(id) && had) { list.push({ day, what: "left", asked: had.on < 0, version: "" }); had = null; } const now = there.find(([which]) => which === id); if (!now) continue; const [, on, version] = now; const other = had && version >= 0 && had.version !== version; if (!had || other || had.on < 0 !== on < 0) list.push({ day, what: had && had.on < 0 === on < 0 ? "other" : "came", asked: on < 0, version: version < 0 ? "" : this.versions[version] }); had = { on, version: version < 0 && had ? had.version : version }; }
    return list;
  }
}

