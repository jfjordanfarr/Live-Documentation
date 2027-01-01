/**
 * @file written.ts
 * @description Finds the notes of a history and writes the piece at one of its speeds. In a history of thousands of changes that takes
 * seconds, so a page has it done by a worker (tuner.ts); a command has nobody waiting and asks for it here. What comes out hangs on
 * nothing but what is asked: no clock and no chance, so the same history at the same speed is the same piece, note for note.
 */
import type { Moment } from "./cadence";
import { PACES, type Pace } from "./calendar";
import { chaptersOf, type Chapter } from "./chapters";
import type { Piece } from "./estate";
import { answer, ask, figuresIn, FIRST, learnt, withRoots, write, type Answer, type Heard, type Learnt, type Question, type Settings, type Turning } from "./piece";
import { withTies, type Link } from "./ties";
import type { Touched, Tuned } from "./tune";

/** All there is to hear: every file, every change, how the calendar is cut, and in which building a file stands, by its place in the list. */
export interface Matter { files: ReadonlyMap<number, Heard>; paths: readonly string[]; moments: readonly Moment[]; past?: readonly Touched[]; tuned?: Tuned; pitches?: readonly (readonly [file: number, pitch: number])[]; slices: readonly (readonly number[])[]; houseBy: Int16Array; houses: number; /** How much moved on the map in each stretch of the calendar, as the bar of time shows it; nothing where that is not known. */ stirs: readonly number[]; /** What became of the packages under each building, day by day. */ turnings: readonly Turning[]; /** The connections that were made, day by day. */ links: readonly Link[]; /** Whether it is worth telling in less time than every change by itself takes. */ shorter: boolean }
/** How fast a history can go by: a part of the calendar to a beat, or every change by itself. */
export type Speed = Pace | "each";
/** What is wanted: the piece in these settings, so fast; where nobody said yet, as fast as comes nearest to three minutes. `retune` where the notes themselves may be others by now. */
export interface Wanted { id: number; settings: Settings; speed?: Speed; retune: boolean }
/** How long the piece takes at one of the speeds it can have, in seconds, and how many changes one stroke then tells of. */
export interface Length { speed: Speed; takes: number; each: number }
/** What was found: the notes, the piece at one speed and its chapters, and all the speeds worth offering. */
export interface Written { id: number; answer: Answer; piece: Piece; speed: Speed; chapters: Chapter[]; lengths: Length[] }
/** How long a piece is to be at least, in seconds, and how long somebody is likely to listen who has not said. */
const SHORTEST = 25, USUAL = 180;

/** Whether the notes are to be found as they were for the map ahead of time: those are the notes of the tuning it begins with, and of no other. */
const asBegun = (settings: Settings): boolean => (["by", "steps", "range", "middle", "pulls"] as const).every(key => JSON.stringify(settings[key]) === JSON.stringify(FIRST[key]));
/** Takes in what there is to hear once, and then writes whatever is wanted of it. */
export function writer({ files, paths, moments, past, tuned, pitches, slices, houseBy, houses, shorter, stirs, turnings, links }: Matter): (wanted: Wanted) => Written {
  let known: Learnt | null = null, found: { question: Question; answer: Answer } | null = null, /** The piece at all its speeds, as it was written last, and for which notes and settings: whoever asks for another speed has it at once. */ last: { by: string; notes: Answer; all: { speed: Speed; piece: Piece }[] } | null = null; return ({ id, settings, speed, retune }) => {
    if (found && !retune) found.question = { ...found.question, settings };
    else { const question = ask(files, moments, settings, past, tuned), had = !found && pitches && asBegun(settings) ? new Map(pitches) : null; found = { question, answer: answer(question, had ? Float64Array.from(question.items, ({ file }) => had.get(file) ?? 0) : undefined) }; }
    const { question, answer: notes } = found, pitchOf = new Map(question.items.map(({ file }, i) => [file, notes.pitches[i]])), hertzOf = (file: number): number | undefined => { const pitch = pitchOf.get(file); return pitch === undefined ? undefined : settings.range.lowest * 2 ** pitch; };
    const houseOf = (file: number): number => houseBy[file], by = JSON.stringify(settings);
    if (last?.by !== by || last.notes !== notes) { const figures = figuresIn(known ??= learnt(moments, houseOf, houses), question, notes); last = { by, notes, all: [...shorter ? PACES : [], "each" as const].map(own => ({ speed: own, piece: withTies(withRoots(write(files, moments, question, notes, { slices, houseOf, houses, stirs, ...(own === "each" ? {} : { pace: own }), figures }), turnings, settings, notes), links, hertzOf, files, settings.voices.ties.loud) })) }; }
    const { all } = last, whole = all.at(-1)!.piece.score.length;
    // Shorter than the whole, or it is not worth offering beside it.
    const worth = all.filter(one => one.speed === "each" || one.piece.score.length < 0.95 * whole && one.piece.score.length > SHORTEST), off = (one: (typeof all)[number]): number => Math.abs(Math.log(one.piece.score.length / USUAL)), chosen = worth.find(one => one.speed === speed) ?? worth.reduce((a, b) => off(b) < off(a) ? b : a);
    return { id, answer: notes, piece: chosen.piece, speed: chosen.speed, chapters: chaptersOf(chosen.piece, moments, paths, houseOf), lengths: worth.length < 2 ? [] : worth.map(({ speed: own, piece: { score, changes, strokes } }) => ({ speed: own, takes: score.length, each: changes / Math.max(1, strokes) })) };
  };
}
