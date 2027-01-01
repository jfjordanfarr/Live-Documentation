/**
 * @file tuner.ts
 * @description Finds the notes and writes the piece beside the page. In a history of thousands of changes that takes
 * seconds, in which nobody should have to stand still. It is told once what there is to hear, and then what is wanted of it.
 */
import type { Moment } from "./cadence";
import { PACES, type Pace } from "./calendar";
import type { Piece } from "./estate";
import { answer, ask, figuresIn, learnt, withRoots, write, type Answer, type Heard, type Learnt, type Question, type Settings, type Turning } from "./piece";
import { withTies, type Link } from "./ties";
import type { Touched, Tuned } from "./tune";

/** All there is to hear: every file, every change, how the calendar is cut, and in which building a file stands, by its place in the list. */
export interface Matter { files: ReadonlyMap<number, Heard>; moments: readonly Moment[]; past?: readonly Touched[]; tuned?: Tuned; pitches?: readonly (readonly [file: number, pitch: number])[]; slices: readonly (readonly number[])[]; houseBy: Int16Array; houses: number; /** What became of the packages under each building, day by day. */ turnings: readonly Turning[]; /** The connections that were made, day by day. */ links: readonly Link[]; /** Whether it is worth telling in less time than every change by itself takes. */ shorter: boolean }
/** How fast a history can go by: a part of the calendar to a beat, or every change by itself. */
export type Speed = Pace | "each";
/** What is wanted: the piece in these settings, so fast; where nobody said yet, as fast as comes nearest to three minutes. `retune` where the notes themselves may be others by now. */
export interface Wanted { id: number; settings: Settings; speed?: Speed; retune: boolean }
/** How long the piece takes at one of the speeds it can have, in seconds, and how many changes one stroke then tells of. */
export interface Length { speed: Speed; takes: number; each: number }
/** What was found: the notes, the piece at one speed, and all the speeds worth offering. */
export interface Written { id: number; answer: Answer; piece: Piece; speed: Speed; lengths: Length[] }
/** How long a piece is to be at least, in seconds, and how long somebody is likely to listen who has not said. */
const SHORTEST = 25, USUAL = 180;

const self_ = self as unknown as { onmessage: ((event: MessageEvent<{ matter: Matter } | { wanted: Wanted }>) => void) | null; postMessage(message: Written): void };
/** The piece at all its speeds, as it was written last, and for which notes and settings: whoever asks for another speed has it at once. */
let written: { by: string; notes: Answer; all: { speed: Speed; piece: Piece }[] } | null = null;
let matter: Matter | null = null, known: Learnt | null = null, found: { question: Question; answer: Answer } | null = null;
self_.onmessage = ({ data }) => {
  if ("matter" in data) { ({ matter } = data); known = found = written = null; return; } if (!matter) return;
  const { files, moments, past, tuned, pitches, slices, houseBy, houses, shorter, turnings, links } = matter, { id, settings, speed, retune } = data.wanted;
  if (found && !retune) found.question = { ...found.question, settings };
  else { const question = ask(files, moments, settings, past, tuned), had = !found && pitches ? new Map(pitches) : null; found = { question, answer: answer(question, had ? Float64Array.from(question.items, ({ file }) => had.get(file) ?? 0) : undefined) }; }
  const { question, answer: notes } = found, pitchOf = new Map(question.items.map(({ file }, i) => [file, notes.pitches[i]])), hertzOf = (file: number): number | undefined => { const pitch = pitchOf.get(file); return pitch === undefined ? undefined : settings.range.lowest * 2 ** pitch; };
  const houseOf = (file: number): number => houseBy[file], by = JSON.stringify(settings);
  if (written?.by !== by || written.notes !== notes) { const figures = figuresIn(known ??= learnt(moments, houseOf, houses), question, notes); written = { by, notes, all: [...shorter ? PACES : [], "each" as const].map(own => ({ speed: own, piece: withTies(withRoots(write(files, moments, question, notes, { slices, houseOf, houses, ...(own === "each" ? {} : { pace: own }), figures }), turnings, settings, notes), links, hertzOf, files, settings.voices.ties.loud) })) }; }
  const { all } = written, whole = all.at(-1)!.piece.score.length;
  // Shorter than the whole, or it is not worth offering beside it.
  const worth = all.filter(one => one.speed === "each" || one.piece.score.length < 0.95 * whole && one.piece.score.length > SHORTEST), off = (one: (typeof all)[number]): number => Math.abs(Math.log(one.piece.score.length / USUAL)), chosen = worth.find(one => one.speed === speed) ?? worth.reduce((a, b) => off(b) < off(a) ? b : a);
  self_.postMessage({ id, answer: notes, piece: chosen.piece, speed: chosen.speed, lengths: worth.length < 2 ? [] : worth.map(({ speed: own, piece: { score, changes, strokes } }) => ({ speed: own, takes: score.length, each: changes / Math.max(1, strokes) })) });
};
