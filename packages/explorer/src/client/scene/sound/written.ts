/**
 * @file written.ts
 * @description Finds the notes of a history and writes the piece at one of its speeds. In a history of thousands of changes that takes
 * seconds, so a page has it done by a worker (tuner.ts); a command has nobody waiting and asks for it here. What comes out hangs on
 * nothing but what is asked: no clock and no chance, so the same history at the same speed is the same piece, note for note.
 */
import type { Moment } from "./cadence";
import { PACES, type Pace } from "./calendar";
import { chaptersOf, type Chapter } from "./chapters";
import { about, type Piece } from "./estate";
import { answer, ask, figuresIn, FIRST, learnt, withRoots, write, type Answer, type Heard, type Learnt, type Question, type Settings, type Turning } from "./piece";
import { withTies, type Link } from "./ties";
import type { Touched, Tuned } from "./tune";

/** All there is to hear: every file, every change, how the calendar is cut, and in which building a file stands, by its place in the list. */
export interface Matter { files: ReadonlyMap<number, Heard>; paths: readonly string[]; moments: readonly Moment[]; past?: readonly Touched[]; tuned?: Tuned; pitches?: readonly (readonly [file: number, pitch: number])[]; slices: readonly (readonly number[])[]; houseBy: Int16Array; houses: number; /** How large files are from each stretch of the calendar on, in hundredths of what they are in the end: the place of each and its size, one after another. */ sizes?: readonly (readonly number[])[]; /** How much moved on the map in each stretch of the calendar, as the bar of time shows it; nothing where that is not known. */ stirs: readonly number[]; /** What became of the packages under each building, day by day. */ turnings: readonly Turning[]; /** The connections that were made, day by day. */ links: readonly Link[]; /** Whether it is worth telling in less time than every change by itself takes. */ shorter: boolean }
/** How fast a history can go by: a part of the calendar to a beat, or every change by itself. */
export type Speed = Pace | "each";
/** What is wanted: the piece in these settings, so fast; where nobody said yet, as fast as comes nearest to three minutes. `retune` where the notes themselves may be others by now. */
export interface Wanted { id: number; settings: Settings; speed?: Speed; retune: boolean }
/** How long the piece takes at one of the speeds it can have, in seconds, and how many changes one stroke then tells of, where it is written. */
export interface Length { speed: Speed; takes: number; each?: number }
/** What was found: the notes, the piece at one speed and its chapters, and all the speeds worth offering. */
export interface Written { id: number; answer: Answer; piece: Piece; speed: Speed; chapters: Chapter[]; lengths: Length[] }
/** How long a piece is to be at least, in seconds, and how long somebody is likely to listen who has not said. */
const SHORTEST = 25, USUAL = 180;

/** Whether the notes are to be found as they were for the map ahead of time: those are the notes of the tuning it begins with, and of no other. */
const asBegun = (settings: Settings): boolean => (["by", "steps", "range", "middle", "pulls"] as const).every(key => JSON.stringify(settings[key]) === JSON.stringify(FIRST[key]));
/** Says how large a file was at a change, against the end, from what is told of each stretch of the calendar. */
function growing(slices: Matter["slices"], sizes: readonly (readonly number[])[]): (file: number, change: number) => number {
  const sliceOf = new Map(slices.flatMap((slice, s) => slice.map(k => [k, s] as const))), of = new Map<number, [slice: number, share: number][]>(); sizes.forEach((list, s) => { for (let k = 0; k < list.length; k += 2) (of.get(list[k]) ?? of.set(list[k], []).get(list[k])!).push([s, list[k + 1] / 100]); });
  return (file, change) => { const all = of.get(file), slice = sliceOf.get(change) ?? 0; if (!all) return 1; let share = 1; for (const [s, own] of all) { if (s > slice) break; share = own; } return share; };
}
/** Writes whatever is wanted; and, asked for it while nobody waits, one more of the speeds of the calendar ahead, for as long as there is one left. */
export interface Writer { (wanted: Wanted): Written; ahead(): boolean }
/** Takes in what there is to hear once, and then writes whatever is wanted of it. */
export function writer({ files, paths, moments, past, tuned, pitches, slices, houseBy, houses, shorter, stirs, turnings, links, sizes = [] }: Matter): Writer {
  const grown = growing(slices, sizes);
  let known: Learnt | null = null, found: { question: Question; answer: Answer } | null = null, /** What was written last, speed by speed, and for which notes and settings: whoever goes back to one has it at once. */ last: { by: string; notes: Answer; at: (speed: Speed) => Piece; all: Map<Speed, Piece>; takes: Map<Speed, number>; offers: readonly Speed[] } | null = null; const write_ = ({ id, settings, speed, retune }: Wanted): Written => {
    if (found && !retune) found.question = { ...found.question, settings };
    else { const question = ask(files, moments, settings, past, tuned), had = !found && pitches && asBegun(settings) ? new Map(pitches) : null; found = { question, answer: answer(question, had ? Float64Array.from(question.items, ({ file }) => had.get(file) ?? 0) : undefined) }; }
    const { question, answer: notes } = found, pitchOf = new Map(question.items.map(({ file }, i) => [file, notes.pitches[i]])), hertzOf = (file: number): number | undefined => { const pitch = pitchOf.get(file); return pitch === undefined ? undefined : settings.range.lowest * 2 ** pitch; };
    const houseOf = (file: number): number => houseBy[file], by = JSON.stringify(settings);
    if (last?.by !== by || last.notes !== notes) {
      const figures = figuresIn(known ??= learnt(moments, houseOf, houses), question, notes), all = new Map<Speed, Piece>(), takes = new Map(([...shorter ? PACES : [], "each"] as const).map(own => [own, about({ moments, slices, houseOf, ...(own === "each" ? {} : { pace: own }) }, settings)]));
      // Only what is wanted is written. Until January 1, 2027 it was all five speeds each time, and whoever turned a dial waited for four pieces nobody heard: 13 seconds in T3 Code, where it is 2.
      const at = (own: Speed): Piece => { let piece = all.get(own); if (!piece) { piece = withTies(withRoots(write(files, moments, question, notes, { slices, houseOf, houses, stirs, ...(own === "each" ? {} : { pace: own }), figures }, grown), turnings, settings, notes), links, hertzOf, files, settings.voices.ties.loud); all.set(own, piece); takes.set(own, piece.score.length); } return piece; };
      // Shorter than the whole, or it is not worth offering beside it.
      last = { by, notes, at, all, takes, offers: [...takes].flatMap(([own, long]) => own === "each" || long < 0.95 * takes.get("each")! && long > SHORTEST ? [own] : []) };
    }
    const { at, all, takes, offers } = last, off = (own: Speed): number => Math.abs(Math.log(takes.get(own)! / USUAL)), chosen = offers.find(own => own === speed) ?? offers.reduce((a, b) => off(b) < off(a) ? b : a), piece = at(chosen);
    return { id, answer: notes, piece, speed: chosen, chapters: chaptersOf(piece, moments, paths, houseOf), lengths: offers.length < 2 ? [] : offers.map(own => { const written = all.get(own); return { speed: own, takes: takes.get(own)!, ...(written ? { each: written.changes / Math.max(1, written.strokes) } : {}) }; }) };
  };
  return Object.assign(write_, { ahead: (): boolean => { const next = last?.offers.find(own => own !== "each" && !last!.all.has(own)); if (next) last!.at(next); return next !== undefined; } });
}
