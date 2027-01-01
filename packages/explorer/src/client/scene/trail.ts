/**
 * Going from building to building on the board, hop by hop, as the World Map has it since December 2026. Whatever somebody points
 * at or presses stands in full light with all that is one step from it, and the rest grows quiet; each press keeps what it
 * shows, so that a picture of how things are joined builds up under the hand. "Making this exploratory/discovery-based by
 * default has had the absolute biggest impact on the time it takes a colleague to understand" (the owner, December 18, 2026).
 */

/** What is pointed at or pressed: a building, or several at once, where it is a part of the board. `alone` where what is one step from it does not belong with it, as with the two ends of a wire. */
export interface Subject { key: string; names: readonly string[]; alone?: boolean }
/** What somebody has pressed so far, the earliest first. */
export type Trail = readonly Subject[];
/** What is before one: the thing pointed at or whose panel is open, and all that was pressed. */
export interface Looked { lead: Subject | null; trail: Trail }
/** From one building to another. */
export interface Hop { from: string; to: string }

/** How much light is left to what has nothing to do with it; and to what was pressed before and is not joined to what one is at now. */
export const REST = 0.3, EARLIER = 0.62;
/** How far a way comes out that belongs to an earlier press, or that is there only since all of them are to be seen. */
export const DIMMED = 0.28;

/** Whoever is one step from a building, whichever way. */
export function hopsOf(ways: Iterable<Hop>): ReadonlyMap<string, ReadonlySet<string>> {
  const by = new Map<string, Set<string>>(), join = (a: string, b: string): void => { (by.get(a) ?? by.set(a, new Set()).get(a)!).add(b); };
  for (const { from, to } of ways) if (from !== to) { join(from, to); join(to, from); } return by;
}
/** All that stands in full light with this. */
export function withHops({ names, alone }: Subject, hops: ReadonlyMap<string, ReadonlySet<string>>): Set<string> { return new Set(alone ? names : names.flatMap(name => [name, ...hops.get(name) ?? []])); }
/** How much light falls on each building that has less than all of it. */
export function dimmed(all: Iterable<string>, { lead, trail }: Looked, hops: ReadonlyMap<string, ReadonlySet<string>>): Map<string, number> {
  const less = new Map<string, number>(); if (!lead && !trail.length) return less;
  const full = new Set((lead ? [lead] : trail).flatMap(each => [...withHops(each, hops)])), before = new Set(trail.flatMap(({ names }) => names));
  for (const name of all) if (!full.has(name)) less.set(name, before.has(name) ? EARLIER : REST); return less;
}
/** How far the way between two buildings comes out. `every` where somebody asked for all of them. */
export function wayLight({ from, to }: Hop, { lead, trail }: Looked, every: boolean): number {
  const has = ({ names, alone }: Subject): boolean => alone ? names.includes(from) && names.includes(to) : names.includes(from) || names.includes(to), rest = every ? DIMMED : 0;
  if (lead) return has(lead) ? 1 : trail.some(has) ? DIMMED : rest; if (trail.length) return trail.some(has) ? 1 : rest; return every ? 1 : 0;
}
/** What is kept after a press, and whether its panel is open then. The same press again, while its panel is open, lets go of it; a press on something pressed before brings that one to the front. */
export function pressOn(trail: Trail, subject: Subject, open: boolean): { trail: Trail; open: boolean } {
  const others = trail.filter(({ key }) => key !== subject.key); return open ? { trail: others, open: false } : { trail: [...others, subject], open: true };
}
