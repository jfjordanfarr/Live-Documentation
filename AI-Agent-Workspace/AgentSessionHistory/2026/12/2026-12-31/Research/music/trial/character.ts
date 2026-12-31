/**
 * What is a project's own, a building's own and an era's own, measured once from the files and the changes, when the notes are
 * found. Every rule is anchored at the repository whose sound was tuned by ear, so that this one comes out as it was tuned.
 */
import type { Moment } from "./cadence";
import type { Heard } from "./piece";
/** How much of each is taken, from nought (as it was tuned) to one; `row` is how many notes there are to an octave: 7, 6 without the third, or 5. */
export interface Own { home: number; row: number; pace: number; metre: number; register: number; body: number; order: number; keys: number; strange: number; hand: number }
export const NONE: Own = { home: 0, row: 7, pace: 0, metre: 0, register: 0, body: 0, order: 0, keys: 0, strange: 0, hand: 0 };
/** Pulses to a beat and to a bar, and how strongly each is felt. */
export interface Metre { beat: number; bar: number; felt: readonly number[] }
/** A building as an instrument: where its notes lie (0 is the lowest; not a number where there is only one, which is played as it was tuned) and how wide, how long it rings, how much there is of its overtones. */
export interface Body { at: number; wide: number; ring: number; high: number }
/** From a change on the key is another: so many steps along the circle of fifths from where the piece begins. Which way it goes is for the files to say (`write` in piece.ts). */
export interface Key { from: number; steps: number }
export interface Character { /** Semitones over the lowest note it was tuned at. */ home: number; pace: number; metre: Metre; bodies: Body[]; /** Where a file stands among those of its building, by size: 0 the largest. */ rank: Map<number, number>; keys: Key[]; /** By change: the file that was woken in it. */ woken: Map<number, number>; /** Which is struck first where several are: what more files use. */ first: Map<number, number>; says: Record<string, number>; /** How long it had slept. */ slept: Map<number, number>; /** Which way the note next to a pitch lies that is not in the key at a change, in semitones. */ outside: (pitch: number, change: number) => number }

const E = (name: string, v: number): number => Number(process.env[name] ?? v), LOW = E("LOW", 0.36), HIGH = E("HIGH", 0.64), WIDE = E("WIDE", 0.70), EVEN = E("EVEN", 1);
const HOUR = 36e5, DAY = 864e5, hold = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v)), middle = (list: number[]): number => { const s = [...list].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
/** At the repository that was tuned by ear: how many files, minutes between two changes of a sitting, and how much used what is touched is. */
const TUNED = { files: 6690, pause: 7.9, used: 2.12 };
/** The strength of each pulse: the first of a bar, the first of its half, of a beat, of what a beat falls into. */
export function metreOf(beat: number): Metre {
  const inner: Record<number, number[]> = { 3: [0, 0.1, 0.25], 4: [0, 0.1, 0.3, 0.1], 5: [0, 0.1, 0.1, 0.3, 0.1], 7: [0, 0.1, 0.3, 0.1, 0.3, 0.1, 0.1] }, beats = beat === 7 ? 2 : beat === 5 ? 3 : 4, felt: number[] = [];
  for (let b = 0; b < beats; b++) inner[beat].forEach((v, i) => felt.push(i ? v : b === 0 ? 1 : beats === 4 && b === 2 ? 0.8 : 0.55)); return { beat, bar: beat * beats, felt };
}
/** What a day of the history moved, for the keys. */
interface Day { at: number; came: number[]; left: number[]; stirs?: number[] }
export function characterOf(files: ReadonlyMap<number, Heard>, moments: readonly Moment[], houseOf: (file: number) => number, houses: number, days: readonly Day[] = [], /** When each change of the piece is heard, in seconds, so that no key comes before the last one was at home. */ timeOf?: (moment: number) => number): Character {
  const all = moments.map(({ came, changed, left }) => [...came, ...changed, ...left].filter(file => files.has(file))), n = moments.length;
  // Sittings: changes with less than eight hours between them. How many there were in the sitting of the middle change.
  const sizes: number[] = []; let begin = 0; const pauses: number[] = []; for (let k = 1; k <= n; k++) { const gap = k < n ? moments[k].at - moments[k - 1].at : Infinity; if (gap < 8 * HOUR) pauses.push(Math.max(0, gap)); else { for (let i = begin; i < k; i++) sizes.push(k - begin); begin = k; } }
  const sitting = middle(sizes), beat = sitting > 12 ? 4 : [3, 5, 7].find(each => sitting % each === 0) ?? 4, pause = middle(pauses) / 60_000;
  const usersOf = (file: number): number => 2 ** (7 * files.get(file)!.used) - 1; let sum = 0, many = 0; for (const list of all) for (const file of list) { sum += Math.log2(1 + usersOf(file)); many++; } const used = sum / Math.max(1, many);
  // Buildings: the larger the lower; the seldomer it is touched the longer it rings; the more its files use one another the more overtones.
  const inside: number[][] = Array.from({ length: houses }, () => []); for (const file of files.keys()) { const h = houseOf(file); if (h >= 0) inside[h].push(file); }
  const touched = new Float64Array(houses); for (const list of all) for (const h of new Set(list.map(houseOf))) if (h >= 0) touched[h]++;
  const there = inside.map((_, h) => h).filter(h => inside[h].length && touched[h]), bySize = [...there].sort((a, b) => inside[b].length - inside[a].length), tied = inside.map((list, h) => { let s = 0; for (const file of list) s += Math.log2(1 + files.get(file)!.uses.filter(([to]) => houseOf(to) === h).length); return s / Math.max(1, list.length); }), usual = middle(there.map(h => tied[h])) || 1, share = middle(there.map(h => touched[h]));
  const bodies = inside.map((_, h): Body => { const i = bySize.indexOf(h), m = bySize.length; return m < 2 || i < 0 ? { at: NaN, wide: 1, ring: 1, high: 1 } : { at: LOW + (HIGH - LOW) * i / (m - 1), wide: WIDE, ring: hold((share / touched[h]) ** 0.4, 0.45, 2), high: hold((tied[h] + 0.15) / (usual + 0.15), 0.2, 5) }; });
  // Within a building the largest file is the lowest, and the notes are given out by how often they are struck: the few files that are changed all the time would else share two or three notes at the bottom.
  const rank = new Map<number, number>(), often = new Map<number, number>(); for (const list of all) for (const file of list) often.set(file, (often.get(file) ?? 0) + 1);
  for (const list of inside) { const s = [...list].sort((a, b) => files.get(b)!.size - files.get(a)!.size || a - b), much = (file: number): number => ((often.get(file) ?? 0) + 0.25) ** EVEN; let sum = 0; for (const file of s) sum += much(file); let gone = 0; for (const file of s) { rank.set(file, (gone + much(file) / 2) / sum); gone += much(file); } }
  // The key changes where a fifth of all there is was moved in one step, and never before the last one was at home.
  const keys: Key[] = []; if (days.length) {
    let count = 0; const steps = days.map(day => { count += day.came.length - day.left.length; const much = new Map<number, number>(); const s = day.stirs ?? []; for (let i = 0; i < s.length; i += 2) much.set(s[i], s[i + 1] / 10); const of = (list: number[]): number => list.reduce((a, f) => a + (much.get(f) ?? 0), 0), whole = [...much.values()].reduce((a, b) => a + b, 0); return { stir: whole / Math.sqrt(20 + Math.max(0, count)), share: whole / (1.26 * Math.max(20, count)), more: of(day.came), less: of(day.left) }; });
    let k = 0; const first = days.map(({ at }, d) => { let best = -1, much = -1; while (k < n && moments[k].at <= at) { const size = all[k].length; if (size > much) { much = size; best = k; } k++; } return d ? best : -1; });
    const taken: number[] = []; for (const d of steps.map((_, i) => i).filter(i => first[i] >= 0 && steps[i].share >= 0.2).sort((a, b) => steps[b].stir - steps[a].stir)) { const t = timeOf?.(first[d]) ?? first[d]; if (timeOf && (t < 12 || t > timeOf(n - 1) - 12)) continue; if (taken.every(o => Math.abs((timeOf?.(first[o]) ?? first[o]) - t) >= (timeOf ? 20 : 1))) taken.push(d); }
    for (const d of taken.sort((a, b) => a - b)) keys.push({ from: first[d], steps: 0 });
  }
  // A small change to a file nobody had touched for a quarter of the project's life so far, and at least half a year.
  const last = new Map<number, number>(), woken = new Map<number, number>(), slept = new Map<number, number>(); moments.forEach((moment, k) => { if (all[k].length <= 6) { let most = 0; for (const file of moment.changed) { const was = last.get(file); if (was !== undefined && moment.at - was > Math.max(180 * DAY, 0.25 * (moment.at - moments[0].at)) && moment.at - was > most) { most = moment.at - was; woken.set(k, file); slept.set(k, most); } } } for (const file of all[k]) last.set(file, moment.at); });
  return { home: Math.round(2 * Math.log2(TUNED.files / Math.max(1, files.size))), pace: hold((TUNED.pause / Math.max(0.5, pause)) ** 0.06, 0.88, 1.13), metre: metreOf(beat), bodies, rank, keys, woken, first: new Map([...files.keys()].map(file => [file, usersOf(file)])), says: { sitting, pause, used, files: files.size }, slept, outside: () => -1 };
}
/**
 * The seven notes stand next to one another on the circle of fifths, from three below home to three above. A key is where
 * such a row begins, and a calm set is a row of five of them, which has no two notes a semitone apart. A tongue that falls out
 * of the row goes to the note that took its place, always a semitone off; all others stay where they are.
 */
const FIFTHS = new Map([[3, -3], [10, -2], [5, -1], [0, 0], [7, 1], [2, 2], [9, 3]]);
/**
 * What becomes of each of the twelve places of the octave so many fifths from where the piece begins, and where home is then.
 * All seven notes are a row from three below home; six leave out the lowest, which is the third over home, the one note that
 * tells major from minor; five leave out one more and have no two notes a semitone apart.
 */
export interface Row { from: number; long: number }
export const SEVEN: Row = { from: -3, long: 7 }, OPEN: Row = { from: -2, long: 6 }, FIVES: readonly Row[] = [{ from: -2, long: 5 }, { from: -1, long: 5 }];
export function keyed(steps: number, { from: begins, long } = SEVEN): { by: Int8Array; home: number } {
  const by = new Int8Array(12), from = begins + steps, hop = long === 7 ? 7 : 5, off = long === 7 ? 1 : -1;
  for (const [place, at] of FIFTHS) { let p = at; while (p < from) { p += hop; by[place] += off; } while (p >= from + long) { p -= hop; by[place] -= off; } }
  return { by, home: (((steps * 7) % 12) + 12) % 12 };
}
