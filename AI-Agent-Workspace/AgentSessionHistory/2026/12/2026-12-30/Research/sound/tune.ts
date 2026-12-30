/**
 * @file tune.ts
 * @description Gives every file a pitch the way grow.ts gives it a place: nobody writes a scale or a tune, several things that
 * are measured pull at once and what gives up least is what one hears. A file is drawn to a height, which is
 * where it stands in the room unless another measure is chosen for it. Files that use one another, and files that change together, want to sound well together, by how rough two tones
 * are to an ear; those that change together also want to be near one another, so that a change is a figure and not a
 * scatter; and no two that belong together may be the same note, or nobody could tell them apart.
 */
/** What the pulls are worth against one another. */
export interface Pulls { height: number; use: number; together: number; near: number; apart: number }
export const PULLS: Pulls = { height: 0.55, use: 1.0, together: 1.3, near: 0.42, apart: 1.5 };
/** How much there is of each overtone in a note. The instrument plays these, so the ear meets what was reckoned with. */
export const OVERTONES = [1, 0.50, 0.33, 0.21, 0.13, 0.08];
/** How much a note an octave off counts as the same one. */
const OCTAVE = 0.35;
/**
 * The range, in octaves, and its lowest note in vibrations a second: from a low C, two octaves under the middle one, up to
 * three and a half over it. As wide as notes are still told apart in; the wider, the finer height is heard.
 */
export interface Range { octaves: number; lowest: number }
export const RANGE: Range = { octaves: 5.4, lowest: 65.4 };
/** Steps to an octave in which a pitch is looked for: ten cents, finer than an ear tells in passing. */
const FINE = 120;
/**
 * How rough two notes are together, by how far apart they are: from Plomp and Levelt's listeners, in Sethares' formula,
 * summed over the overtones. It has its valleys where two notes share overtones, at the octave, the fifth, the fourth and
 * so on, and low down a narrow step is rougher than the same step higher up. That is the only thing here that knows of
 * music, and it was measured on ears.
 */
const LEVELS = 2; interface Ear { reach: number; rough: Float64Array[] } const ears = new Map<string, Ear>();
function earFor({ octaves, lowest }: Range): Ear {
  const key = `${octaves} ${lowest}`, known = ears.get(key); if (known) return known; const reach = Math.ceil(octaves * FINE);
  const pair = (f: number, a: number, g: number, b: number): number => { const s = 0.24 / (0.021 * Math.min(f, g) + 19), x = s * Math.abs(g - f); return Math.min(a, b) * (Math.exp(-3.5 * x) - Math.exp(-5.75 * x)); };
  const tables = Array.from({ length: Math.ceil(octaves * LEVELS) + 1 }, (_, level) => { const table = new Float64Array(2 * reach + 1), base = lowest * 2 ** (level / LEVELS); for (let d = 0; d <= reach; d++) { const low = base * 2 ** (-d / FINE / 2), high = base * 2 ** (d / FINE / 2); let sum = 0; OVERTONES.forEach((a, i) => OVERTONES.forEach((b, j) => { sum += pair(low * (i + 1), a, high * (j + 1), b); })); table[reach + d] = table[reach - d] = sum; } return table; });
  const most = Math.max(...tables.map(table => Math.max(...table))), ear = { reach, rough: tables.map(table => table.map(v => v / most)) }; ears.set(key, ear); return ear;
}
/** Of two pitches, in octaves above the lowest. */
export function roughness(a: number, b: number, range = RANGE): number { const { reach, rough } = earFor(range), p = Math.max(0, Math.min(reach, Math.round(a * FINE))), q = Math.max(0, Math.min(reach, Math.round(b * FINE))); return rough[Math.round((p + q) / 2 / FINE * LEVELS)][reach + p - q]; }

export type Pair = readonly [a: number, b: number, much: number];
/** Which files change together, and how much: a pair in a small change belongs together more than one in a large; and a little for two changes that follow one another, since the one still rings when the other begins. */
export function together(changes: readonly (readonly number[])[]): Pair[] {
  const all = new Map<number, number>(), add = (a: number, b: number, much: number): void => { if (a === b) return; const key = a < b ? a * 1e5 + b : b * 1e5 + a; all.set(key, (all.get(key) ?? 0) + much); };
  // In a change of hundreds each file listens to a dozen of the others, spread over all of them; that is enough for all to agree.
  changes.forEach((files, k) => { const n = files.length; if (n > 1 && n <= 60) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) add(files[i], files[j], 1 / Math.sqrt(n - 1)); else if (n > 60) for (let i = 0; i < n; i++) for (let j = 1; j <= 6; j++) add(files[i], files[(i + Math.floor(j * j * n / 41) + j) % n], 0.12); const next = changes[k + 1]; if (next && files.length * next.length <= 400) for (const a of files) for (const b of next) add(a, b, 0.25 / Math.sqrt(files.length * next.length)); });
  return [...all].map(([key, much]): Pair => [Math.floor(key / 1e5), key % 1e5, Math.min(1, much)]);
}
/** Steps in semitones over a home note, which is a place in the octave. */
export interface Scale { steps: readonly number[]; home: number }
/** The note of the octave where most of what is heard stands: what an ear takes for home. */
export function homeOf(pitches: ArrayLike<number>, often: ArrayLike<number>): number { const bins = new Float64Array(FINE); for (let i = 0; i < pitches.length; i++) for (const [d, much] of [[-2, 0.5], [-1, 0.8], [0, 1], [1, 0.8], [2, 0.5]]) bins[(Math.round(pitches[i] * FINE) + d + FINE) % FINE] += much * often[i]; return bins.indexOf(Math.max(...bins)) / FINE; }
/** The pitch of each file, in octaves above the lowest. One after another each file takes the pitch that suits it best among the others as they are, at first with much chance in it and then with less and less, as a metal settles that cools slowly. */
export function tune(heights: ArrayLike<number>, uses: readonly Pair[], partners: readonly Pair[], scale: Scale | null = null, pulls = PULLS, range = RANGE, rounds = scale ? 14 : 26): Float64Array {
  const { reach: REACH, rough } = earFor(range), levelOf = (p: number, q: number): Float64Array => rough[Math.round((p + q) / 2 / FINE * LEVELS)];
  // With a scale set by somebody a file may only take one of its steps. Which one is still for the pulls to say.
  const may = scale && Uint8Array.from({ length: REACH + 1 }, (_, p) => scale.steps.some(step => Math.abs(((p - Math.round((scale.home % 1) * FINE) - step * FINE / 12) % FINE + FINE) % FINE) < 0.5) ? 1 : 0);
  let seed = 20261230; const random = (): number => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 2 ** 32; };
  const n = heights.length, home = Int32Array.from(heights, height => Math.round(Math.max(0, Math.min(1, height)) * REACH)), at = Int32Array.from(home), kin: { to: number; use: number; co: number }[][] = Array.from(home, () => []), known = new Map<number, { a: { to: number; use: number; co: number }; b: { to: number; use: number; co: number } }>();
  const join = (list: readonly Pair[], what: "use" | "co"): void => { for (const [a, b, much] of list) { const key = Math.min(a, b) * 1e5 + Math.max(a, b); let both = known.get(key); if (!both) { both = { a: { to: b, use: 0, co: 0 }, b: { to: a, use: 0, co: 0 } }; known.set(key, both); kin[a].push(both.a); kin[b].push(both.b); } both.a[what] += much; both.b[what] += much; } }; join(uses, "use"); join(partners, "co");
  // Nobody listens to more than two dozen at a time.
  for (const list of kin) if (list.length > 26) { list.sort((p, q) => q.use + q.co - p.use - p.co); list.length = 26; }
  const /* An octave higher is half the same note again: that is how people hear it. */ alike = (semitones: number): number => Math.exp(-((semitones / 0.9) ** 2)), apart = Float64Array.from({ length: 2 * REACH + 1 }, (_, i) => { const d = Math.abs(i - REACH) / FINE * 12; return d < 6 ? alike(d) : OCTAVE * alike(Math.min(d % 12, 12 - d % 12)); }), near = Float64Array.from({ length: 2 * REACH + 1 }, (_, i) => Math.min(1.4, Math.abs(i - REACH) / FINE)), cost = new Float64Array(REACH + 1), order = Array.from(home, (_, i) => i);
  for (let round = 0; round < rounds; round++) {
    const heat = round < rounds - 5 ? 0.30 * (1 - round / (rounds - 5)) ** 2 + 0.004 : 0; for (let i = n - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const i of order) {
      const list = kin[i], low = Math.max(0, home[i] - Math.round(1.1 * FINE)), high = Math.min(REACH, home[i] + Math.round(1.1 * FINE)); let sum = 0; for (const { use, co } of list) sum += use + co; const share = 1 / Math.sqrt(1 + sum); let least = Infinity; const step = heat > 0.03 && !may ? 2 : 1; /* Coarsely while it is hot. */
      for (let p = low; p <= high; p += step) { if (may && !may[p]) { cost[p] = Infinity; continue; } let e = pulls.height * ((p - home[i]) / FINE) ** 2; for (const { to, use, co } of list) { const d = REACH + p - at[to]; e += share * ((pulls.use * use + pulls.together * co) * levelOf(p, at[to])[d] + co * pulls.near * near[d] + (use + co) * pulls.apart * apart[d]); } cost[p] = e; if (e < least) least = e; }
      let pick = low; if (heat) { let all = 0; for (let p = low; p <= high; p += step) all += Math.exp((least - cost[p]) / heat); let r = random() * all; for (let p = low; p <= high; p += step) if ((r -= Math.exp((least - cost[p]) / heat)) <= 0) { pick = p; break; } } else for (let p = low; p <= high; p++) if (cost[p] === least) { pick = p; break; }
      at[i] = pick;
    }
  }
  return Float64Array.from(at, p => p / FINE);
}
