/**
 * @file echoes.ts
 * @description What comes back, found in one pass over a history in the order in which it was made: who shares a change, and who comes soon after whom,
 * oftener than the work of that season explains. Nothing is ever unlearnt, and nothing is asked that lies in the future.
 */
/** How many changes are a season, by which it is told how often a file comes anyway; how soon is soon; past how many files a change says nothing; and how little chance may have to do with it. */
export interface Line { season: number; changes: number; seconds: number; large: number; often: number; line: number }
export const LINE: Line = { season: 256, changes: 8, seconds: 7200, large: 40, often: 3, line: 1e-4 };
/** The chance of so many or more where so many are expected, by Poisson. */
export function tail(times: number, expected: number): number { let term = Math.exp(-expected), sum = 0; for (let i = 1; i <= times; i++) term *= expected / i; for (let i = times; i < times + 60 && term > 1e-18; i++) { sum += term; term *= expected / (i + 1); } return Math.min(1, sum); }
const WIDE = 2 ** 26;
/** Counts by pair, in plain memory: a Map of two million pairs takes ten times as long. */
class Tally {
  private room = 1 << 16; private keys = new Float64Array(this.room).fill(-1); private counts = new Uint16Array(this.room); private ends = new Int32Array(this.room); size = 0;
  /** Where a pair is kept, or will be. */
  at(key: number): number { const mask = this.room - 1; let i = (Math.imul(Math.floor(key / WIDE), 0x9E3779B1) ^ Math.imul(key % WIDE, 0x85EBCA6B)) >>> 0; i = (i ^ (i >>> 15)) & mask; while (this.keys[i] !== key && this.keys[i] >= 0) i = (i + 1) & mask; if (this.keys[i] < 0) { if (this.size * 2 > this.room) { this.grow(); return this.at(key); } this.keys[i] = key; this.size++; this.ends[i] = -1; } return i; }
  private grow(): void { const { keys, counts, ends } = this; this.room *= 2; this.keys = new Float64Array(this.room).fill(-1); this.counts = new Uint16Array(this.room); this.ends = new Int32Array(this.room); this.size = 0; keys.forEach((key, i) => { if (key >= 0) { const to = this.at(key); this.counts[to] = counts[i]; this.ends[to] = ends[i]; } }); }
  add(i: number): number { return this.counts[i] < 65535 ? ++this.counts[i] : 65535; } end(i: number): number { return this.ends[i]; } close(i: number, k: number): void { this.ends[i] = k; }
  /** One that was learnt is not asked again. */
  learnt(i: number): void { this.ends[i] = 2 ** 31 - 1; } known(i: number): boolean { return this.ends[i] === 2 ** 31 - 1; }
}
export class Echoes {
  /** What was learnt and when: [first, second, change], one list for those that share a change and one for those that follow. */
  readonly same: [number, number, number][] = []; readonly after: [number, number, number][] = [];
  private k = -1; private readonly came: { s: number[]; n: number[] }[] = []; private readonly total: number[] = []; private readonly pairs = new Tally(); private readonly follow = new Tally();
  /** Of every season: how many changes, touches, pairs of touches in one change, and pairs of changes that are soon one after the other. */
  private readonly changes: number[] = []; private readonly touches: number[] = []; private readonly shared: number[] = []; private readonly soon: number[] = []; private readonly last: { at: number; k: number; season: number; files: number[] }[] = [];
  constructor(private readonly how: Line = LINE) {}
  private expected(a: number, b: number, of: (season: number) => number): number { const x = this.came[a], y = this.came[b]; let i = 0, j = 0, sum = 0; while (i < x.s.length && j < y.s.length) if (x.s[i] < y.s[j]) i++; else if (x.s[i] > y.s[j]) j++; else { sum += of(x.s[i]) * x.n[i] * y.n[j]; i++; j++; } return sum; }
  /** Takes in the next change, `at` in seconds, and says which earlier changes it answers by what is known by now. */
  learn(files: readonly number[], at: number): number[] {
    const { season, changes, seconds, large, often, line } = this.how; if (files.length > large) return []; const k = ++this.k, s = Math.floor(k / season), { pairs, follow } = this, n = files.length;
    this.changes[s] = (this.changes[s] ?? 0) + 1; this.touches[s] = (this.touches[s] ?? 0) + n; this.shared[s] = (this.shared[s] ?? 0) + n * (n - 1); this.soon[s] ??= 0;
    for (const file of files) { const own = this.came[file] ??= { s: [], n: [] }; if (own.s.at(-1) === s) own.n[own.n.length - 1]++; else { own.s.push(s); own.n.push(1); } this.total[file] = (this.total[file] ?? 0) + 1; }
    // A file that is here for the first time says nothing of who it belongs to.
    const known = files.filter(file => this.total[file] > 1).sort((a, b) => a - b), sharing = (of: number): number => this.shared[of] / Math.max(1, this.touches[of] * (this.touches[of] - 1)), soonIn = (of: number): number => this.soon[of] / Math.max(1, this.changes[of] * (this.changes[of] - 1));
    for (let i = 0; i < known.length; i++) for (let j = i + 1; j < known.length; j++) { const spot = pairs.at(known[i] * WIDE + known[j]), times = pairs.add(spot); if (times < often || pairs.known(spot)) continue; if (tail(times, this.expected(known[i], known[j], sharing)) < line) { pairs.learnt(spot); this.same.push([known[i], known[j], k]); } }
    const answers: number[] = []; while (this.last.length && (k - this.last[0].k > changes || at - this.last[0].at > seconds)) this.last.shift(); for (const one of this.last) if (one.season === s) this.soon[s]++;
    for (let l = this.last.length - 1; l >= 0; l--) { const one = this.last[l]; if (one.season !== s) continue; let answered = false; for (const a of one.files) { if (this.total[a] < 2) continue; for (const b of known) { if (a === b) continue; const spot = follow.at(a * WIDE + b); if (follow.known(spot)) { answered = true; continue; } if (one.k <= follow.end(spot)) continue; const times = follow.add(spot); follow.close(spot, k + 3); if (times < often) continue; if (tail(times, this.expected(a, b, soonIn)) < line) { follow.learnt(spot); this.after.push([a, b, k]); answered = true; } } } if (answered) answers.push(k - one.k); }
    this.last.push({ at, k, season: s, files: [...files] }); return answers;
  }
  get kept(): number { return this.pairs.size + this.follow.size; }
}
