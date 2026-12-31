/**
 * @file piece.ts
 * @description What is asked of the tuning, and what becomes of its answer. Everything that was chosen and not measured stands
 * here in one place, as settings that whoever listens can turn: which measure makes a note high or low, which makes it
 * loud, the scale, the range, the voices, what the pulls are worth, and the time.
 */
import type { Moment, Tone, Voice } from "./cadence";
import { estate, type Course, type Estate, type Piece } from "./estate";
import type { Voicing } from "./instrument";
import { homeOf, roughness, settle, together, tune, type Pair, type Pulls, type Range, type Touched, type Tuned } from "./tune";

/** What a file has that can be heard: all from 0 to 1, but the side it stands on, from -1 to 1. */
export interface Heard { kind: Voice; /** How high it stands in the room. */ place: number; /** How large it is, by what it offers and its bytes, which is how large its ball is. */ size: number; /** How many files use it. */ used: number; side: number; uses: readonly (readonly [to: number, much: number])[] }
/** Which measure makes a note low: standing low in the room, a large file, a large change to it, or being used by many. */
export type By = "place" | "file" | "change" | "use";
/** What makes a note loud. */
export type Loud = "use" | "change" | "same";
/** Everything somebody may tune. */
export interface Settings extends Voicing, Course { by: By; loudBy: Loud; /** Semitones over home, or null for the scale that the pulls find. */ steps: readonly number[] | null; range: Range; pulls: Pulls }
/** What it begins with. The owner found it by ear on December 30, over more than an hour: a large file has a low note, a large change is loud, code and tests are nearly pure tones and the rest is plucked, and nothing rings along. */
export const FIRST: Settings = { by: "file", loudBy: "change", steps: [0, 2, 3, 5, 7, 9, 10], range: { octaves: 7, lowest: 41.7 }, pulls: { height: 0.522522522522523, use: 3, together: 3, near: 0.882882882882883, apart: 1.00900900900901 }, voices: { code: { sound: "Pure", loud: 0.7056 }, test: { sound: "Pure", loud: 0.5488 }, words: { sound: "Pluck", loud: 0.728 }, thing: { sound: "Pluck", loud: 0.5712 } }, volume: 1, room: 1, bright: 1, pace: 1.553083218223384, pulse: 0.504504504504505, along: 0, form: { bars: 5, swell: 1, rest: 1, full: 1 }, air: { loud: 1, rush: 1, bright: 1 } };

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
/** Writes what is heard, once the pitches are found. */
export function write(files: ReadonlyMap<number, Heard>, moments: readonly Moment[], { items, settings }: Question, { pitches, home }: Answer, /** Which building each file stands in, how the calendar is cut, and how long it may take. */ how: Omit<Estate, "moments">): Piece {
  const pitchOf = new Map(items.map(({ file, change }, i) => [`${file} ${change}`, pitches[i]])), whole = settings.by !== "change", { loudBy } = settings, last = new Map<number, number>(); if (!whole) items.forEach(({ file }, i) => last.set(file, pitches[i]));
  const toneIn = (file: number, change: number): Tone | null => { const one = files.get(file), pitch = pitchOf.get(`${file} ${whole ? -1 : change}`) ?? last.get(file); if (!one || pitch === undefined) return null; return { pitch, voice: one.kind, loud: loudBy === "use" ? 0.15 + 0.85 * one.used : loudBy === "same" ? 0.5 : 0.15 + 0.85 * largeness(moments[change] ?? moments[0], file), side: one.side }; };
  return estate({ moments, ...how }, toneIn, [...files].flatMap(([file, { uses }]) => uses.map(([to, much]): Pair => [file, to, much])), settings.range.lowest, settings, home);
}
