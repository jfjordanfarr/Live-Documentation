/**
 * @file estate.ts
 * @description Many buildings, each with the changes made in it as a piece of its own, on one calendar. What was done on the
 * same day is heard at the same time, each from its own building, and all of them are drawn into one pulse: a day begins in
 * every building with the pulse in which the last one ended in all of them. How fast the calendar goes by is for whoever
 * listens to say. Every change by itself is the longest; in less time the same is told at the beat of the calendar (form.ts).
 */
import { cadence, type Moment, type Score, type Time, type Tone } from "./cadence";
import type { Pace } from "./calendar";
import type { Told } from "./figures";
import { lasts, told as inPhrases, type Form } from "./form";
import type { Pair } from "./tune";

/** A piece, and what is told while it plays: when each stretch of the calendar begins, and when each change, by its place in the list of changes. */
export interface Piece { score: Score; slices: number[]; told: { at: number; moment: number }[]; /** How many strokes there are, and how many changes in how many buildings are told with them. */ strokes: number; changes: number }
/** Which changes belong to each stretch of the calendar, how fast the calendar goes by (every change by itself where it says nothing), and in which building a file stands. */
export interface Estate { moments: readonly Moment[]; slices: readonly (readonly number[])[]; houseOf: (file: number) => number; houses: number; pace?: Pace; /** The figures in each change, in each building. */ figures?: Told; /** How much moved on the map in each stretch of the calendar. */ stirs?: readonly number[]; /** The tones on which a phrase may end, in semitones from the lowest, and how far a note may give way for them, in octaves. */ ends?: { tones: readonly number[]; reach: number } }
/** How the time goes: how fast, how much in step, what rings along, and how the short of a long history is made. */
export interface Course extends Time { form: Form }

/** The part of a change that was made in one building, or nothing. */
function within(moment: Moment, inIt: (file: number) => boolean): Moment | null {
  const lines: number[] = []; let k = 0; const own = (list: readonly number[]): number[] => list.filter(file => { const much = moment.lines?.[k++] ?? 0; if (!inIt(file)) return false; lines.push(much); return true; });
  const came = own(moment.came), changed = own(moment.changed), left = own(moment.left); return lines.length ? { at: moment.at, day: moment.day, words: moment.words, came, changed, left, ...(moment.lines ? { lines } : {}) } : null;
}
/** What was done in each building by one change, by the building's place. */
function parted(moment: Moment, houseOf: (file: number) => number, houses: number): (Moment | null)[] {
  const own = new Array<Moment | null>(houses).fill(null); let k = 0; for (const how of ["came", "changed", "left"] as const) for (const file of moment[how]) { const lines = moment.lines?.[k++] ?? 0, house = houseOf(file); if (house < 0 || house >= houses) continue; const part = own[house] ??= { at: moment.at, day: moment.day, words: moment.words, came: [], changed: [], left: [], lines: [] }; part[how].push(file); part.lines!.push(lines); } return own;
}
/** How long a pulse is at the speeds of the calendar, in seconds. */
const pulseAt = ({ pace }: Pick<Course, "pace">): number => Math.max(0.09, Math.min(0.3, 0.21 / pace));
/** The pause between two changes that are so many milliseconds apart: by its logarithm. */
const pauseOf = (apart: number): number => 0.22 + 0.30 * Math.log2(1 + Math.max(0, apart) / 720_000);
/** About how long the piece of a board is, in seconds, without writing it: to choose a speed by, and to say beside each. Every change by itself is reckoned to within a tenth or so. */
export function about({ moments, slices, houseOf, pace }: Pick<Estate, "moments" | "slices" | "houseOf" | "pace">, time: Course): number {
  if (pace !== undefined) return lasts(slices.flat().map(k => moments[k].at), pace, pulseAt(time), time.form); let sum = 0, before: number | undefined;
  for (const slice of slices) { if (!slice.length) continue; if (before !== undefined) sum += pauseOf(moments[slice[0]].at - before); const houses = new Map<number, { at: number; long: number }>(); for (const k of slice) { const { at, came, changed, left } = moments[k], many = new Map<number, number>(); for (const list of [came, changed, left]) for (const file of list) many.set(houseOf(file), (many.get(houseOf(file)) ?? 0) + 1); for (const [house, n] of many) { const had = houses.get(house), run = Math.min(n > 1 ? 0.11 + 0.22 * n : 0, 0.8 + 0.95 * Math.log2(n), 4.6) + (n >= 40 ? 0.42 * Math.log2(n) : 0) + 0.12; houses.set(house, { at, long: (had ? had.long + pauseOf(at - had.at) : 0) + run }); } } sum += Math.max(0.2, ...[...houses.values()].map(one => one.long)); before = moments[slice.at(-1)!].at; }
  return 0.6 + sum / time.pace + 2.5;
}
/**
 * Writes the piece of a whole board. `toneIn` says how a file sounds in a change, by that change's place in the list. Every
 * change by itself takes the time it takes; whoever has less of it is told the same in phrases.
 */
export function estate({ moments, slices, houseOf, houses, pace, figures = () => [], stirs, ends }: Estate, toneIn: (file: number, change: number) => Tone | null, ties: readonly Pair[], lowest: number, time: Course, home = 0): Piece {
  if (pace !== undefined) return inPhrases({ moments, slices, parts: moment => houses === 1 ? [moment] : parted(moment, houseOf, houses), pace, pulse: pulseAt(time), step: time.pulse, form: time.form, home, figures, ...(stirs?.length ? { stirs } : {}), ...(ends ? { ends } : {}) }, toneIn, lowest);
  const score: Score = { notes: [], rings: [], starts: [], ends: [], length: 0, pulse: [] }, piece: Piece = { score, slices: [], told: [], strokes: 0, changes: 0 }, inHouse = Array.from({ length: houses }, (_, house) => (file: number): boolean => houseOf(file) === house), own = new Array<Pair[]>(houses); let now = 0.6, pulse = 0.21, sung = 0;
  if (houses > 1) { for (let house = 0; house < houses; house++) own[house] = []; for (const tie of ties) { const a = houseOf(tie[0]); if (a >= 0 && a === houseOf(tie[1])) own[a].push(tie); } } else own[0] = [...ties];
  slices.forEach((slice, s) => {
    piece.slices.push(now); score.starts.push(now); if (!slice.length) { now += 0.05; score.ends.push(now); return; }
    const parts = inHouse.flatMap((inIt, house) => {
      const list = slice.flatMap(k => { const part = houses === 1 ? moments[k] : within(moments[k], inIt); return part ? [{ part, k }] : []; }); if (!list.length) return [];
      const written = cadence(list.map(one => one.part), (file, k) => toneIn(file, list[k].k), own[house], lowest, { ...time, pace: 1 }, pulse, k => figures(list[k].k, house));
      return [{ list, written, whole: Math.max(0.2, written.ends.at(-1)! - 0.6) }];
    });
    const whole = Math.max(0, ...parts.map(part => part.whole)), from = slice.reduce((least, k) => Math.min(least, moments[k].at), Infinity), until = slice.reduce((most, k) => Math.max(most, moments[k].at), -Infinity), span = Math.max(1, until - from); // Clocks differ, so that the first change that is told is not always the earliest.
    for (const { list, written, whole: natural } of parts) {
      // One that did less that day begins where in the day it began, and none runs over the end of it.
      const wait = Math.max(0, whole - natural) * Math.min(1, (list[0].part.at - from) / span), put = (at: number): number => now + wait + at - 0.6;
      for (const note of written.notes) score.notes.push({ ...note, at: put(note.at), ...(note.sung === undefined ? {} : { sung: sung + note.sung }) }); sung += written.notes.reduce((most, note) => Math.max(most, (note.sung ?? -1) + 1), 0); for (const ring of written.rings) score.rings.push({ ...ring, at: Math.max(0, put(ring.at)) }); piece.strokes += list.length; piece.changes += list.length; written.starts.forEach((at, g) => piece.told.push({ at: put(at), moment: list[g].k }));
    }
    if (parts.length) pulse = parts.reduce((sum, { written }) => sum + written.pulse.at(-1)!, 0) / parts.length; score.pulse.push(pulse); now += whole; score.ends.push(now);
    // Between two of them the pause there was, by its logarithm.
    const next = slices.slice(s + 1).find(one => one.length); now += next ? pauseOf(moments[next[0]].at - until) : 0.3;
  });
  score.notes.sort((a, b) => a.at - b.at); score.rings.sort((a, b) => a.at - b.at); piece.told.sort((a, b) => a.at - b.at); score.length = now + 2.5;
  if (time.pace !== 1) { const quicker = (at: number): number => at / time.pace; for (const one of [...score.notes, ...score.rings, ...piece.told]) one.at = quicker(one.at); for (const note of score.notes) if (note.again) note.again /= time.pace; for (const ring of score.rings) ring.rise /= time.pace; score.starts = score.starts.map(quicker); score.ends = score.ends.map(quicker); piece.slices = piece.slices.map(quicker); score.length = quicker(now) + 2.5; }
  return piece;
}
