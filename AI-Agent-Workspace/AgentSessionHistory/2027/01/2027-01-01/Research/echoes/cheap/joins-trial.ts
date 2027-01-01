/** The product's own Joins, with its three numbers open, and a test against chance that can stand in their place. */
/** From how many times on two belong together, in how large a part of the times that either comes both must come, how many files a figure has at most, and past how many things a change says nothing of who belongs together. */
const MOST = 5, LARGE = 40, SEASON = 256;
import { tail } from "./echoes.ts";
/** Two that became one: files by their numbers, and what was joined before by its place in the list, counted down from -1. */
export type Join = readonly [first: number, second: number];

/** What belongs together in one building, learnt change by change, and never unlearnt. */
export class Joins {
  constructor(private readonly set: { OFTEN?: number; CLOSE?: number; LINE?: number } = {}) {}
  private k = -1; private readonly touches: number[] = []; private readonly shared: number[] = []; private readonly came = new Map<number, Map<number, number>>();
  /** How often two would come together by chance, if the touches of each season were dealt anew among its changes. What was joined counts as often as the rarer of its parts. */
  private expected(a: number, b: number): number { const x = this.came.get(a)!, y = this.came.get(b)!; let sum = 0; for (const [s, n] of x) { const m = y.get(s); if (m) sum += this.shared[s] / Math.max(1, this.touches[s] * (this.touches[s] - 1)) * n * m; } return sum; }
  readonly list: Join[] = []; private readonly sizes: number[] = []; private readonly times = new Map<number, number>(); private readonly pairs = new Map<string, number>(); private readonly partners = new Map<number, Map<number, number>>();
  private size(one: number): number { return one < 0 ? this.sizes[-one - 1] : 1; }
  /** What a change falls into: whole figures, by their place counted down from -1, and single files. The same for all that is known by now, whenever it is asked. */
  within(files: readonly number[]): number[] {
    const left = new Set(files); // What is added while one goes through a set is come to as well.
    for (const one of left) { const own = this.partners.get(one); if (!own) continue; let as = -Infinity, other = 0; for (const [partner, both] of own) if (both > as && left.has(partner)) { as = both; other = partner; } if (as > -Infinity) { left.delete(one); left.delete(other); left.add(as); } }
    return [...left];
  }
  /** Takes in a change, and joins what has now come together often enough. */
  learn(files: readonly number[]): void {
    const { OFTEN = 3, LINE } = this.set, CLOSE = this.set.CLOSE ?? (LINE ? 0 : 0.25), s = Math.floor(++this.k / SEASON), n = files.length; if (n <= LARGE) { this.touches[s] = (this.touches[s] ?? 0) + n; this.shared[s] = (this.shared[s] ?? 0) + n * (n - 1); } else { this.touches[s] ??= 0; this.shared[s] ??= 0; }
    const own = this.within(files).sort((a, b) => a - b), { times, pairs } = this; for (const one of own) { const c = this.came.get(one) ?? this.came.set(one, new Map()).get(one)!; c.set(s, (c.get(s) ?? 0) + 1); } for (const one of own) times.set(one, (times.get(one) ?? 0) + 1); if (own.length > LARGE) return;
    // A file that is here for the first time has not been seen with anyone before, so the first time is not counted for pairs.
    const known = own.filter(one => times.get(one)! > 1), keyOf = (a: number, b: number): string => a < b ? `${a} ${b}` : `${b} ${a}`; for (let i = 0; i < known.length; i++) for (let j = i + 1; j < known.length; j++) if (this.size(known[i]) + this.size(known[j]) <= MOST) { const key = keyOf(known[i], known[j]); pairs.set(key, (pairs.get(key) ?? 0) + 1); }
    for (;;) {
      let best = 0, pair: readonly [number, number, number] | null = null; for (let i = 0; i < known.length; i++) for (let j = i + 1; j < known.length; j++) { const a = known[i], b = known[j], both = pairs.get(keyOf(a, b)) ?? 0; if (both + 1 < OFTEN || this.size(a) + this.size(b) > MOST) continue; const near = both / (times.get(a)! + times.get(b)! - both); if (near >= CLOSE && both * near > best && (!LINE || tail(both + 1, this.expected(a, b)) < LINE)) { best = both * near; pair = [a, b, both]; } } if (!pair) return;
      const [a, b, both] = pair, as = -this.list.length - 1; this.list.push(times.get(a)! >= times.get(b)! ? [a, b] : [b, a]); this.sizes.push(this.size(a) + this.size(b)); for (const [one, other] of [[a, b], [b, a]]) (this.partners.get(one) ?? this.partners.set(one, new Map()).get(one)!).set(other, as); times.set(as, both); { const x = this.came.get(a)!, y = this.came.get(b)!, c = new Map<number, number>(); for (const [s, n] of x) { const m = y.get(s); if (m) c.set(s, Math.min(n, m)); } this.came.set(as, c); } times.set(a, times.get(a)! - both); times.set(b, times.get(b)! - both); pairs.delete(keyOf(a, b));
      // With a third the new one has come as often as both of its parts had, at most.
      known.splice(known.indexOf(a), 1); known.splice(known.indexOf(b), 1); for (const other of known) if (this.size(as) + this.size(other) <= MOST) { const much = Math.min(pairs.get(keyOf(a, other)) ?? 0, pairs.get(keyOf(b, other)) ?? 0); if (much) pairs.set(keyOf(as, other), much); } known.push(as);
    }
  }
  /** How often a figure has come by itself or in something larger, by its place counted down from -1. */
  often(one: number): number { return this.times.get(one) ?? 0; }
}

