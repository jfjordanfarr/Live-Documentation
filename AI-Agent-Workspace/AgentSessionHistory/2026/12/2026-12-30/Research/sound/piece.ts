/**
 * @file piece.ts
 * @description What is asked of the tuning, and what becomes of its answer. Everything that was chosen and not measured stands
 * here in one place, as settings that whoever listens can turn: which measure makes a note high or low, which makes it
 * loud, the scale, the range, the voices, what the pulls are worth, and the time.
 */
import { cadence, type Moment, type Score, type Time, type Tone, type Voice } from "./cadence";
import type { Voicing } from "./instrument";
import { homeOf, PULLS, RANGE, roughness, together, tune, type Pair, type Pulls, type Range } from "./tune";

/** What a file has that can be heard: all from 0 to 1, but the side it stands on, from -1 to 1. */
export interface Heard { kind: Voice; /** How high it stands in the room. */ place: number; /** How much it offers, which is how large its ball is. */ size: number; /** How many files use it. */ used: number; side: number; uses: readonly (readonly [to: number, much: number])[] }
/** Which measure makes a note low: standing low in the room, a large file, a large change to it, or being used by many. */
export type By = "place" | "file" | "change" | "use";
export type Loud = "use" | "change" | "same";
export interface Settings extends Voicing, Time { by: By; loudBy: Loud; /** Semitones over home, or null for the scale that the pulls find. */ steps: readonly number[] | null; range: Range; pulls: Pulls }
export const FIRST: Settings = { by: "place", loudBy: "use", steps: null, range: { ...RANGE }, pulls: { ...PULLS }, voices: { code: { sound: "Pluck", loud: 1 }, test: { sound: "Glass", loud: 0.7 }, words: { sound: "Breath", loud: 0.7 }, thing: { sound: "Wood", loud: 1 } }, room: 1, bright: 0.6, pace: 1, pulse: 0.8, along: 1 };

/** What goes to the tuning: heights, and who pulls at whom. A file has one pitch for the whole piece; only where the size of a change makes the pitch does it have one for each change. */
export interface Question { heights: Float64Array; uses: Pair[]; partners: Pair[]; often: Float64Array; settings: Settings; items: { file: number; change: number }[] }
export interface Answer { pitches: Float64Array; home: number; /** How much of the piece stands on each twelfth of the octave, from home. */ twelfths: number[]; rough: number; tongues: number }
const filesOf = ({ came, changed, left }: Moment): number[] => [...new Set([...came, ...changed, ...left])], LINES = Math.log2(1 + 600);
/** How large a change to a file was, from 0 to 1 at six hundred lines, by the logarithm. */
export function largeness(moment: Moment, file: number): number { const { came, changed, left, lines } = moment; if (!lines) return 0.5; const i = came.indexOf(file), j = i >= 0 ? i : changed.indexOf(file), k = i >= 0 ? i : j >= 0 ? came.length + j : came.length + changed.length + left.indexOf(file); return Math.min(1, Math.log2(1 + (lines[k] ?? 0)) / LINES); }
export function ask(files: ReadonlyMap<number, Heard>, moments: readonly Moment[], settings: Settings): Question {
  const { by } = settings, items: Question["items"] = [], at = new Map<string, number>(), changes = moments.map(moment => filesOf(moment).filter(file => files.has(file))), put = (file: number, change: number): number => { const key = `${file} ${change}`; let i = at.get(key); if (i === undefined) { i = items.length; at.set(key, i); items.push({ file, change }); } return i; };
  const heard = changes.map((list, k) => list.map(file => put(file, by === "change" ? k : -1)));
  // Files that only ring along have a pitch as well.
  if (by !== "change") { const usedBy = new Map<number, number[]>(); for (const [file, { uses }] of files) for (const [to] of uses) (usedBy.get(to) ?? usedBy.set(to, []).get(to)!).push(file); for (const file of new Set(changes.flat())) { for (const [to] of files.get(file)!.uses) if (files.has(to)) put(to, -1); for (const from of usedBy.get(file) ?? []) put(from, -1); } }
  const uses: Pair[] = []; items.forEach(({ file, change }, i) => { for (const [to, much] of files.get(file)!.uses) { const j = at.get(`${to} ${change}`); if (j !== undefined) uses.push([i, j, much]); } });
  const heights = Float64Array.from(items, ({ file, change }) => { const { place, size, used } = files.get(file)!; return by === "place" ? place : by === "file" ? 1 - size : by === "use" ? 1 - used : 1 - largeness(moments[change], file); }), often = new Float64Array(items.length); for (const list of heard) for (const i of list) often[i]++;
  return { heights, uses, partners: together(heard), often, settings, items };
}
/** Finds the pitches, unless they are known, and says what came of it. */
export function answer({ heights, uses, partners, often, settings: { steps, pulls, range } }: Question, known?: Float64Array): Answer {
  const pitches = known ?? tune(heights, uses, partners, steps && { steps, home: 0 }, pulls, range), home = steps ? 0 : homeOf(pitches, often), sum = often.reduce((a, b) => a + b, 0) || 1, twelfths = new Array<number>(12).fill(0), tongues = new Set<number>(); pitches.forEach((p, i) => { twelfths[Math.round(((p - home) % 1 + 1) % 1 * 12) % 12] += often[i] / sum; if (often[i]) tongues.add(Math.round(p * 40)); });
  let rough = 0, much = 0; for (const [a, b, w] of partners) { rough += w * roughness(pitches[a], pitches[b], range); much += w; } return { pitches, home, twelfths, rough: rough / (much || 1), tongues: tongues.size };
}
export function write(files: ReadonlyMap<number, Heard>, moments: readonly Moment[], { items, settings }: Question, { pitches }: Answer): Score {
  const pitchOf = new Map(items.map(({ file, change }, i) => [`${file} ${change}`, pitches[i]])), whole = settings.by !== "change", { loudBy } = settings, last = new Map<number, number>(); if (!whole) items.forEach(({ file }, i) => last.set(file, pitches[i]));
  const toneIn = (file: number, change: number): Tone | null => { const one = files.get(file), pitch = pitchOf.get(`${file} ${whole ? -1 : change}`) ?? last.get(file); if (!one || pitch === undefined) return null; return { pitch, voice: one.kind, loud: loudBy === "use" ? 0.15 + 0.85 * one.used : loudBy === "same" ? 0.5 : 0.15 + 0.85 * largeness(moments[change] ?? moments[0], file), side: one.side }; };
  return cadence(moments, toneIn, [...files].flatMap(([file, { uses }]) => uses.map(([to, much]): Pair => [file, to, much])), settings.range.lowest, settings);
}
