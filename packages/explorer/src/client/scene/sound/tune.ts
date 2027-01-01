/**
 * @file tune.ts
 * @description Gives every file a pitch the way grow.ts gives it a place: nobody writes a scale or a tune, several things that
 * are measured pull at once and what gives up least is what one hears. A file is drawn to a height, which is
 * where it stands in the room unless another measure is chosen for it. Files that use one another want to sound well together, by how rough two tones
 * are to an ear; those that change together are struck one after another, so they want to follow one another well, by a step or a third, and to be near, so that a change is a figure and not a
 * scatter; and no two that belong together may be the same note, or nobody could tell them apart. A file keeps the note it
 * found, so that it is the same in every piece.
 */
/** What the pulls are worth against one another. */
export interface Pulls { height: number; use: number; together: number; near: number; apart: number }
/** How strongly each pull draws, before anybody has tuned it. */
export const PULLS: Pulls = { height: 0.55, use: 1.0, together: 1.3, near: 0.42, apart: 1.5 };
/** How much there is of each overtone in a note. The plain sounds of mixer.ts are made of these; the instruments have had their own since December 31, 2026 (timbres.ts), and what is calm on a marimba is not quite what is reckoned here. */
export const OVERTONES = [1, 0.50, 0.33, 0.21, 0.13, 0.08];
/** How much a note an octave off counts as the same one. */
const OCTAVE = 0.35;
/**
 * The range, in octaves, and its lowest note in vibrations a second: from a low C, two octaves under the middle one, up to
 * three and a half over it. As wide as notes are still told apart in; the wider, the finer height is heard.
 */
export interface Range { octaves: number; lowest: number }
/** From how low to how high it goes, before anybody has tuned it. */
export const RANGE: Range = { octaves: 5.4, lowest: 65.4 };
/**
 * What it costs that two notes follow one another, by how many semitones apart they are, between which it goes evenly: a step least, a fourth or more the same whatever it is. Files that change together are
 * struck one after another and hardly ever at once. Until the evening of January 1, 2027 they were weighed by how they would rub at once, which drove neighbours on the scale
 * apart to fourths and fifths: 7 of 100 pairs that followed one another were a step apart, where it is 22 to 37 in music, and 15 of 100 that were changed together had the very same note.
 */
const FOLLOWS: readonly (readonly [semitones: number, cost: number])[] = [[0, 1], [1, 0.39], [2, 0.13], [3, 0.13], [4, 0.15], [5, 0.22], [7, 0.23], [9, 0.22], [12, 0.18]];
const followsBy = (semitones: number): number => { const k = FOLLOWS.findIndex(([to]) => to >= semitones); if (k < 1) return FOLLOWS[k < 0 ? FOLLOWS.length - 1 : 0][1]; const [a, from] = FOLLOWS[k - 1], [b, to] = FOLLOWS[k]; return from + (to - from) * (semitones - a) / (b - a); };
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

/** Two files that belong together, and how much. */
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
/** The pitch of each file, in octaves above the lowest; those that are held already have theirs, and the rest listen to them. One after another each file takes the pitch that suits it best among the others as they are, at first with much chance in it and then with less and less, as a metal settles that cools slowly. */
export function tune(heights: ArrayLike<number>, uses: readonly Pair[], partners: readonly Pair[], scale: Scale | null = null, pulls = PULLS, range = RANGE, held: ArrayLike<number> | null = null, rounds = scale ? 14 : 26): Float64Array {
  const { reach: REACH, rough } = earFor(range), levelOf = (p: number, q: number): Float64Array => rough[Math.round((p + q) / 2 / FINE * LEVELS)];
  // The places a note may have: all, or with a scale set by somebody only its steps. Which one is still for the pulls to say.
  const spots = Int32Array.from(Array.from({ length: REACH + 1 }, (_, p) => p).filter(p => !scale || scale.steps.some(step => { const off = ((p - Math.round((scale.home % 1) * FINE) - step * FINE / 12) % FINE + FINE) % FINE; return Math.min(off, FINE - off) <= 0.5; }))), from = (p: number): number => { let i = scale ? Math.max(0, Math.floor(p / (REACH + 1) * spots.length) - 12) : p; while (i < spots.length && spots[i] < p) i++; return i; };
  let seed = 20261230; const random = (): number => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 2 ** 32; };
  const home = Int32Array.from(heights, height => Math.round(Math.max(0, Math.min(1, height)) * REACH)), holds = (i: number): boolean => held !== null && !Number.isNaN(held[i]), at = Int32Array.from(home, (height, i) => holds(i) ? Math.round(held![i] * FINE) : height), kin: { to: number; use: number; co: number }[][] = Array.from(home, () => []), known = new Map<number, { a: { to: number; use: number; co: number }; b: { to: number; use: number; co: number } }>();
  const join = (list: readonly Pair[], what: "use" | "co"): void => { for (const [a, b, much] of list) { const key = Math.min(a, b) * 1e5 + Math.max(a, b); let both = known.get(key); if (!both) { both = { a: { to: b, use: 0, co: 0 }, b: { to: a, use: 0, co: 0 } }; known.set(key, both); kin[a].push(both.a); kin[b].push(both.b); } both.a[what] += much; both.b[what] += much; } }; join(uses, "use"); join(partners, "co");
  // Nobody listens to more than two dozen at a time.
  for (const list of kin) if (list.length > 26) { list.sort((p, q) => q.use + q.co - p.use - p.co); list.length = 26; }
  const /* An octave higher is half the same note again: that is how people hear it. */ alike = (semitones: number): number => Math.exp(-((semitones / 0.9) ** 2)), apart = Float64Array.from({ length: 2 * REACH + 1 }, (_, i) => { const d = Math.abs(i - REACH) / FINE * 12; return d < 6 ? alike(d) : OCTAVE * alike(Math.min(d % 12, 12 - d % 12)); }), near = Float64Array.from({ length: 2 * REACH + 1 }, (_, i) => Math.min(1.4, Math.abs(i - REACH) / FINE)), follows = Float64Array.from({ length: 2 * REACH + 1 }, (_, i) => followsBy(Math.abs(i - REACH) / FINE * 12)), cost = new Float64Array(REACH + 1), order = Array.from(home, (_, i) => i).filter(i => !holds(i));
  // What a file hears from those that hold their notes, and from its own height, is the same in every round.
  const steady: (Float64Array | undefined)[] = [], sums = kin.map(list => { let sum = 0; for (const { use, co } of list) sum += use + co; return sum; }), moving = kin.map(list => held ? list.filter(({ to }) => !holds(to)) : list), hears = (i: number, list: typeof kin[number], low: number, high: number, step: number): void => { const share = 1 / Math.sqrt(1 + sums[i]); for (const { to, use, co } of list) { const there = at[to], sound = share * pulls.use * use, tune_ = share * pulls.together * co, closer = share * co * pulls.near, other = share * (use + co) * pulls.apart; for (let k = low; k < high; k += step) { const p = spots[k], d = REACH + p - there; cost[k] += sound * levelOf(p, there)[d] + tune_ * follows[d] + closer * near[d] + other * apart[d]; } } };
  for (let round = 0; round < rounds; round++) {
    const heat = round < rounds - 5 ? 0.30 * (1 - round / (rounds - 5)) ** 2 + 0.004 : 0; for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const i of order) {
      const low = from(Math.max(0, home[i] - Math.round(1.1 * FINE))), high = from(Math.min(REACH, home[i] + Math.round(1.1 * FINE)) + 1), step = heat > 0.03 && !scale ? 2 : 1; let least = Infinity; // Coarsely while it is hot.
      let own = steady[i]; if (!own) { for (let k = low; k < high; k++) cost[k] = pulls.height * ((spots[k] - home[i]) / FINE) ** 2; if (held) hears(i, kin[i].filter(({ to }) => holds(to)), low, high, 1); own = steady[i] = cost.slice(low, high); }
      for (let k = low; k < high; k += step) cost[k] = own[k - low]; hears(i, moving[i], low, high, step); for (let k = low; k < high; k += step) if (cost[k] < least) least = cost[k];
      let pick = home[i]; if (heat) { let all = 0; for (let k = low; k < high; k += step) all += Math.exp((least - cost[k]) / heat); let r = random() * all; for (let k = low; k < high; k += step) if ((r -= Math.exp((least - cost[k]) / heat)) <= 0) { pick = spots[k]; break; } } else for (let k = low; k < high; k++) if (cost[k] === least) { pick = spots[k]; break; }
      at[i] = pick;
    }
  }
  return Float64Array.from(at, p => p / FINE);
}
/** Files that changed together, and when, in milliseconds. */
export interface Touched { at: number; files: readonly number[] }
const dayOf = ({ at }: Touched): number => Math.floor(at / 864e5);
/** When the first and the last change were made of the piece at which somebody tuned. To the moment, since what is committed later the same day must move nothing. */
export type Tuned = readonly [from: number, to: number];
/**
 * The pitches of all files. An instrument is tuned to what is played on it when somebody tunes it: so the files of those days,
 * and what they are tied to, settle first and all at once, just as they were heard. All others find their notes round them, in
 * the order in which they came, and from then on every file keeps its note. So it has the same one whichever stretch of time
 * one listens to, and nothing that happens later can take it away, until somebody tunes anew.
 */
export function settle(heights: ArrayLike<number>, uses: readonly Pair[], touched: readonly Touched[], tuned: Tuned | null, scale: Scale | null = null, pulls = PULLS, range = RANGE): Float64Array {
  const n = heights.length, pitches = new Float64Array(n).fill(NaN), outOf: [number, number][][] = Array.from(pitches, () => []), into: [number, number][][] = Array.from(pitches, () => []), known = (file: number): boolean => !Number.isNaN(pitches[file]); for (const [a, b, much] of uses) { outOf[a].push([b, much]); into[b].push([a, much]); }
  const join = (fresh: readonly number[], changes: readonly (readonly number[])[]): void => {
    const list = [...fresh], at = new Map(fresh.map((file, i) => [file, i])), place = (file: number): number => { let i = at.get(file); if (i === undefined) { i = list.length; at.set(file, i); list.push(file); } return i; }, isNew = new Set(fresh), ties: Pair[] = [];
    for (const file of fresh) { for (const [to, much] of outOf[file]) if (isNew.has(to) || known(to)) ties.push([place(file), place(to), much]); for (const [from, much] of into[file]) if (known(from)) ties.push([place(from), place(file), much]); }
    const partners = together(changes).filter(([a, b]) => (isNew.has(a) || isNew.has(b)) && (isNew.has(a) || known(a)) && (isNew.has(b) || known(b))).map(([a, b, much]): Pair => [place(a), place(b), much]), found = tune(list.map(file => heights[file]), ties, partners, scale, pulls, range, list.map(file => pitches[file])); fresh.forEach((file, i) => { pitches[file] = found[i]; });
  };
  if (tuned) {
    const [from, to] = tuned, came = new Map<number, number>(); for (const { at, files } of touched) for (const file of files) if (!came.has(file)) came.set(file, at);
    const changes = touched.filter(({ at }) => at >= from && at <= to).map(({ files }) => files), first = new Set(changes.flat()), there = (file: number): boolean => (came.get(file) ?? Infinity) <= to; for (const file of [...first]) { for (const [other] of outOf[file]) if (there(other)) first.add(other); for (const [other] of into[file]) if (there(other)) first.add(other); } if (first.size) join([...first], changes);
  }
  for (let from = 0; from < touched.length;) { let to = from; while (to < touched.length && dayOf(touched[to]) === dayOf(touched[from])) to++; const changes = touched.slice(from, to).map(({ files }) => files), fresh = [...new Set(changes.flat())].filter(file => !known(file)); if (fresh.length) join(fresh, changes); from = to; }
  // Those of which no change is known come last, so that nobody has listened to them: one that is not committed yet must not move the others tomorrow.
  const left = Array.from(pitches, (_, i) => i).filter(i => !known(i)); if (left.length) join(left, []);
  return pitches;
}
