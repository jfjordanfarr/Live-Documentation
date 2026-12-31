/**
 * @file tuner.ts
 * @description Finds the notes and writes the piece beside the page. In a history of thousands of changes that takes
 * seconds, in which nobody should have to stand still. It is told once what there is to hear, and then what is wanted of it.
 */
import type { Moment } from "./cadence";
import type { Piece } from "./estate";
import { answer, ask, withRoots, write, type Answer, type Heard, type Question, type Settings, type Turning } from "./piece";
import { withTies, type Link } from "./ties";
import type { Touched, Tuned } from "./tune";

/** All there is to hear: every file, every change, how the calendar is cut, and in which building a file stands, by its place in the list. */
export interface Matter { files: ReadonlyMap<number, Heard>; moments: readonly Moment[]; past?: readonly Touched[]; tuned?: Tuned; pitches?: readonly (readonly [file: number, pitch: number])[]; slices: readonly (readonly number[])[]; houseBy: Int16Array; houses: number; /** What became of the packages under each building, day by day. */ turnings: readonly Turning[]; /** The connections that were made, day by day. */ links: readonly Link[]; /** How long the whole may take, in seconds: every change by itself where nothing is said. */ longs: readonly { long?: number }[] }
/** What is wanted: the piece in these settings, so long. `retune` where the notes themselves may be others by now. */
export interface Wanted { id: number; settings: Settings; long?: number; retune: boolean }
/** How long the piece takes in one of the lengths it can have, and how many changes one stroke then tells of. */
export interface Length { long?: number; takes: number; each: number }
/** What was found: the notes, the piece in one length, and all the lengths worth offering. */
export interface Written { id: number; answer: Answer; piece: Piece; long?: number; lengths: Length[] }

const self_ = self as unknown as { onmessage: ((event: MessageEvent<{ matter: Matter } | { wanted: Wanted }>) => void) | null; postMessage(message: Written): void };
let matter: Matter | null = null, found: { question: Question; answer: Answer } | null = null;
self_.onmessage = ({ data }) => {
  if ("matter" in data) { ({ matter } = data); found = null; return; } if (!matter) return;
  const { files, moments, past, tuned, pitches, slices, houseBy, houses, longs, turnings, links } = matter, { id, settings, long, retune } = data.wanted;
  if (found && !retune) found.question = { ...found.question, settings };
  else { const question = ask(files, moments, settings, past, tuned), known = !found && pitches ? new Map(pitches) : null; found = { question, answer: answer(question, known ? Float64Array.from(question.items, ({ file }) => known.get(file) ?? 0) : undefined) }; }
  const { question, answer: notes } = found, pitchOf = new Map(question.items.map(({ file }, i) => [file, notes.pitches[i]])), hertzOf = (file: number): number | undefined => { const pitch = pitchOf.get(file); return pitch === undefined ? undefined : settings.range.lowest * 2 ** pitch; };
  const all = longs.map(one => ({ long: one.long, piece: withTies(withRoots(write(files, moments, question, notes, { slices, houseOf: file => houseBy[file], houses, long: one.long }), turnings, settings, notes), links, hertzOf, files, settings.voices.ties.loud) })), whole = all.at(-1)!.piece.score.length;
  // Shorter than half of the whole, or it is not worth offering beside it.
  const worth = all.filter(one => one.long === undefined || one.piece.score.length < 0.5 * whole), chosen = worth.find(one => one.long === long) ?? worth[0];
  self_.postMessage({ id, answer: notes, piece: chosen.piece, long: chosen.long, lengths: worth.length < 2 ? [] : worth.map(({ long: own, piece: { score, changes, strokes } }) => ({ long: own, takes: score.length, each: changes / Math.max(1, strokes) })) });
};
