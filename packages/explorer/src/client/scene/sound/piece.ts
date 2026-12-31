/**
 * @file piece.ts
 * @description What is asked of the tuning, and what becomes of its answer. Everything that was chosen and not measured stands
 * here in one place, as settings that whoever listens can turn: which measure makes a note high or low, which makes it
 * loud, the scale, the range, the voices, what the pulls are worth, and the time.
 */
import { bandsOf, FLAT, isFlat } from "./bands";
import type { Fate, Moment, Side, Tone, Voice } from "./cadence";
import { estate, type Course, type Estate, type Piece } from "./estate";
import type { Voicing } from "./instrument";
import { SOUNDS, type Voiced } from "./mixer";
import { BEGINNINGS, patchOf } from "./patch";
import { homeOf, roughness, settle, together, tune, type Pair, type Pulls, type Range, type Touched, type Tuned } from "./tune";

/** What a file has that can be heard: all from 0 to 1, but where it stands from the middle, from -1 to 1. */
export interface Heard { kind: Voice; /** How high it stands in the room. */ place: number; /** How large it is, by what it offers and its bytes, which is how large its ball is. */ size: number; /** How many files use it. */ used: number; side: Side; uses: readonly (readonly [to: number, much: number])[] }
/** Which measure makes a note low: standing low in the room, a large file, a large change to it, or being used by many. */
export type By = "place" | "file" | "change" | "use";
/** What makes a note loud. */
export type Loud = "use" | "change" | "same";
/** Everything somebody may tune. What their speakers can play is no part of it: that is for whoever listens. */
export interface Settings extends Omit<Voicing, "reach">, Course { by: By; loudBy: Loud; /** Semitones over home, or null for the scale that the pulls find. */ steps: readonly number[] | null; range: Range; pulls: Pulls }
/** What it begins with. The owner found it by ear on December 30, over more than an hour: a large file has a low note, a large change is loud, code and tests are nearly pure tones and the rest is plucked, and nothing rings along. */
export const FIRST: Settings = { by: "file", loudBy: "change", steps: [0, 2, 3, 5, 7, 9, 10], range: { octaves: 7, lowest: 41.7 }, pulls: { height: 0.522522522522523, use: 3, together: 3, near: 0.882882882882883, apart: 1.00900900900901 }, voices: { code: { sound: "Pure", loud: 0.7056 }, test: { sound: "Pure", loud: 0.5488 }, words: { sound: "Pluck", loud: 0.728 }, thing: { sound: "Pluck", loud: 0.5712 }, unread: { sound: "Wood", loud: 0 }, roots: { sound: "Own", loud: 0.45, patch: { ...BEGINNINGS["Pan flute"], octave: 2 } } }, volume: 1, bands: FLAT, room: 1, distance: { least: 0.16, fall: 1, walls: 0, wide: 1, others: 0.4 }, pace: 1.553083218223384, pulse: 0.504504504504505, along: 0, form: { bars: 5, swell: 1, rest: 1, full: 1 }, air: { loud: 1, pipes: 0.5, kind: "band", cutoff: 420, resonance: 2.4, follow: 1.6, wander: 0.8, pace: 0.4, gusts: 0.6, body: 0.35, rush: 1, attack: 0.1, release: 0.18 } };
/** Settings that somebody kept or pasted, also from before there was all that there is now: what they do not say is as it begins. */
export function settingsOf({ bright, ...given }: Partial<Settings> & { /** Until December 31, 2026 the high end had a slider of its own. */ bright?: number }): Settings {
  const voice = (kind: Voice): Voiced => { const base = FIRST.voices[kind], own = given.voices?.[kind], sound = own && (own.sound === "Own" || Object.hasOwn(SOUNDS, own.sound)) ? own.sound : base.sound, patch = own?.patch ?? base.patch; return { sound, loud: typeof own?.loud === "number" && own.loud >= 0 ? Math.min(2, own.loud) : base.loud, ...(patch ? { patch: patchOf(patch) } : {}), ...(isFlat(own?.bands) ? {} : { bands: bandsOf(own?.bands) }) }; };
  return { ...structuredClone(FIRST), ...structuredClone(given), pulls: { ...FIRST.pulls, ...given.pulls }, range: { ...FIRST.range, ...given.range }, form: { ...FIRST.form, ...given.form }, bands: bandsOf(given.bands ?? { high: typeof bright === "number" ? -24 * (1 - bright) : 0 }), distance: { ...FIRST.distance, ...given.distance }, air: { ...FIRST.air, ...given.air }, voices: Object.fromEntries((Object.keys(FIRST.voices) as Voice[]).map(kind => [kind, voice(kind)])) as Settings["voices"] };
}

/** What goes to the tuning: heights, who pulls at whom, and all changes there ever were, since a file keeps the note it found when it came. Only where the size of a change makes the pitch does it have one for each change. */
export interface Question { heights: Float64Array; uses: Pair[]; /** What is heard at each change, by its place among the items: from this it follows who changes together with whom. */ heard: number[][]; often: Float64Array; touched: Touched[]; tuned: Tuned | null; settings: Settings; items: { file: number; change: number }[] }
/** The pitch of every file, and the tone the whole piece rests on. */
export interface Answer { pitches: Float64Array; home: number; /** How much of the piece stands on each twelfth of the octave, from home. */ twelfths: number[]; /** How rough what sounds together is; not worked out where the pitches were known before. */ rough: number | null; tongues: number }
const filesOf = ({ came, changed, left }: Moment): number[] => [...new Set([...came, ...changed, ...left])], LINES = Math.log2(1 + 600);
/** How large a change to a file was, from 0 to 1 at six hundred lines, by the logarithm. */
export function largeness(moment: Moment, file: number): number { const { came, changed, left, lines } = moment; if (!lines) return 0.5; const i = came.indexOf(file), j = i >= 0 ? i : changed.indexOf(file), k = i >= 0 ? i : j >= 0 ? came.length + j : came.length + changed.length + left.indexOf(file); return Math.min(1, Math.log2(1 + (lines[k] ?? 0)) / LINES); }
/** What is asked of the tuning. */
export function ask(files: ReadonlyMap<number, Heard>, moments: readonly Moment[], settings: Settings, /** What changed before the piece begins. */ past: readonly Touched[] = [], /** The piece at which it was tuned: this one, unless it was another. */ on?: Tuned): Question {
  const { by } = settings, items: Question["items"] = [], at = new Map<string, number>(), changes = moments.map(moment => filesOf(moment).filter(file => files.has(file))), put = (file: number, change: number): number => { const key = `${file} ${change}`; let i = at.get(key); if (i === undefined) { i = items.length; at.set(key, i); items.push({ file, change }); } return i; };
  // Every file has its note, since each has listened to those that were there before it; and in the same order whatever the piece is.
  const whole = by !== "change"; if (whole) for (const file of files.keys()) put(file, -1);
  const heard = changes.map((list, k) => list.map(file => put(file, by === "change" ? k : -1)));
  const spot = (file: number): number => at.get(`${file} -1`)!;
  const touched: Touched[] = whole ? [...past.map(({ at: when, files: list }) => ({ at: when, files: list.filter(file => files.has(file)).map(spot) })), ...heard.map((list, k) => ({ at: moments[k].day === undefined ? moments[k].at : moments[k].day * 864e5, files: list }))] : [], times = touched.slice(past.length).map(one => one.at);
  const uses: Pair[] = []; items.forEach(({ file, change }, i) => { for (const [to, much] of files.get(file)!.uses) { const j = at.get(`${to} ${change}`); if (j !== undefined) uses.push([i, j, much]); } });
  const heights = Float64Array.from(items, ({ file, change }) => { const { place, size, used } = files.get(file)!; return by === "place" ? place : by === "file" ? 1 - size : by === "use" ? 1 - used : 1 - largeness(moments[change], file); }), often = new Float64Array(items.length); for (const list of heard) for (const i of list) often[i]++;
  return { heights, uses, heard, often, touched, tuned: on ?? (times.length ? [Math.min(...times), Math.max(...times)] : null), settings, items };
}
/** Finds the pitches, unless they are known, and says what came of it. */
export function answer({ heights, uses, heard, often, touched, tuned, settings: { steps, pulls, range, by } }: Question, known?: Float64Array): Answer {
  // Who changes together with whom are millions of pairs in a long history, and nothing hangs on them any more once the pitches are known.
  const partners = known ? [] : together(heard), scale = steps && { steps, home: 0 }, pitches = known ?? (by === "change" ? tune(heights, uses, partners, scale, pulls, range) : settle(heights, uses, touched, tuned, scale, pulls, range)), home = steps ? 0 : homeOf(pitches, often), sum = often.reduce((a, b) => a + b, 0) || 1, twelfths = new Array<number>(12).fill(0), tongues = new Set<number>(); pitches.forEach((p, i) => { twelfths[Math.round(((p - home) % 1 + 1) % 1 * 12) % 12] += often[i] / sum; if (often[i]) tongues.add(Math.round(p * 40)); });
  let rough = 0, much = 0; for (const [a, b, w] of partners) { rough += w * roughness(pitches[a], pitches[b], range); much += w; } return { pitches, home, twelfths, rough: known ? null : rough / (much || 1), tongues: tongues.size };
}
/** The notes that packages can have, from the lowest up: those of the scale, over the lowest two octaves and a half. */
export const tubes = (steps: readonly number[] | null, home: number, twelfths: readonly number[]): number[] => { const own = steps ?? twelfths.flatMap((much, i) => much > 0.03 ? [i] : []); return [0, 1, 2].flatMap(octave => (own.length ? own : [0]).map(step => ((home % 1) + 1) % 1 + octave + step / 12)).filter(pitch => pitch < 2.6).sort((a, b) => a - b); };
/** The note of a package that brings so much along, from 0 to 1: as in a pan flute, the longer the tube, the lower it sounds. */
export const tubeOf = (pitches: readonly number[], weight: number): number => pitches[Math.round((1 - weight) * (pitches.length - 1))];
/** What became of a package on a day: in which stretch of the calendar, under which building, how much it brings against the one that brings most, and how loud. */
export interface Turning { slice: number; house: number; weight: number; loud: number; how: Fate }
/**
 * Adds what the systems stand on, for whoever wants to hear that: a package that comes is struck where its day begins, one that
 * goes is heard backward, and all that are at another version together are one soft note, that of the largest of them. The more it brings along the lower it is, on the notes the rest of
 * the piece has, and always the same.
 */
export function withRoots(piece: Piece, turnings: readonly Turning[], { steps, voices, range: { lowest } }: Settings, { home, twelfths }: Answer): Piece {
  if (voices.roots.loud < 0.02 || !turnings.length) return piece; const pitches = tubes(steps, home, twelfths), { notes } = piece.score, groups = new Map<string, Map<string, { pitch: number; loud: number; how: Fate }>>();
  // New versions come by the dozen, and most days: each by itself would drown what comes and goes.
  const others = new Map<string, Turning & { count: number }>(), told: Turning[] = []; for (const one of turnings) { if (one.how !== "changed") { told.push(one); continue; } const key = `${one.slice} ${one.house}`, had = others.get(key); others.set(key, { ...(had && had.weight >= one.weight ? had : one), count: (had?.count ?? 0) + 1 }); } for (const { count, ...one } of others.values()) told.push({ ...one, loud: Math.min(1, 0.45 + 0.1 * Math.log2(count)) });
  for (const { slice, house, weight, loud, how } of told) { const group = groups.get(`${slice} ${house}`) ?? groups.set(`${slice} ${house}`, new Map()).get(`${slice} ${house}`)!, pitch = tubeOf(pitches, weight), key = `${pitch} ${how}`, had = group.get(key); group.set(key, { pitch, how, loud: Math.min(1, had ? Math.max(had.loud, loud) + 0.06 : loud) }); }
  for (const [key, group] of groups) { const [slice, house] = key.split(" ").map(Number), list = [...group.values()].sort((a, b) => a.pitch - b.pitch), begins = piece.slices[slice]; if (begins === undefined) continue; list.forEach(({ pitch, loud, how }, i) => notes.push({ at: begins + i * Math.min(0.12, 1.2 / list.length), hertz: lowest * 2 ** pitch, voice: "roots", loud: how === "changed" ? 0.4 * loud : loud, side: [0, 0], how, files: [], house })); }
  notes.sort((a, b) => a.at - b.at); return piece;
}
/** Writes what is heard, once the pitches are found. */
export function write(files: ReadonlyMap<number, Heard>, moments: readonly Moment[], { items, settings }: Question, { pitches, home }: Answer, /** Which building each file stands in, how the calendar is cut, and how long it may take. */ how: Omit<Estate, "moments">): Piece {
  const pitchOf = new Map(items.map(({ file, change }, i) => [`${file} ${change}`, pitches[i]])), whole = settings.by !== "change", { loudBy } = settings, last = new Map<number, number>(); if (!whole) items.forEach(({ file }, i) => last.set(file, pitches[i]));
  const toneIn = (file: number, change: number): Tone | null => { const one = files.get(file), pitch = pitchOf.get(`${file} ${whole ? -1 : change}`) ?? last.get(file); if (!one || pitch === undefined) return null; return { pitch, voice: one.kind, loud: loudBy === "use" ? 0.15 + 0.85 * one.used : loudBy === "same" ? 0.5 : 0.15 + 0.85 * largeness(moments[change] ?? moments[0], file), side: one.side, used: one.used }; };
  return estate({ moments, ...how }, toneIn, [...files].flatMap(([file, { uses }]) => uses.map(([to, much]): Pair => [file, to, much])), settings.range.lowest, settings, home);
}
