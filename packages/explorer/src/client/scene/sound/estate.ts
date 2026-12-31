/**
 * @file estate.ts
 * @description Many buildings, each with the changes made in it as a piece of its own, on one calendar. What was done on the
 * same day is heard at the same time, each from its own building, and all of them are drawn into one pulse: a day begins in
 * every building with the pulse in which the last one ended in all of them. How long the whole takes is for whoever
 * listens to say. Every change by itself is the longest; the shorter it is, the more changes are struck as one.
 */
import { cadence, type Moment, type Score, type Time, type Tone } from "./cadence";
import type { Pair } from "./tune";

/** A piece, and what is told while it plays: when each stretch of the calendar begins, and when each change, by its place in the list of changes. */
export interface Piece { score: Score; slices: number[]; told: { at: number; moment: number }[] }
/** Which changes belong to each stretch of the calendar, how long the whole may take in seconds (as long as it likes where it says nothing), and in which building a file stands. */
export interface Estate { moments: readonly Moment[]; slices: readonly (readonly number[])[]; houseOf: (file: number) => number; houses: number; long?: number }

/** The part of a change that was made in one building, or nothing. */
function within(moment: Moment, inIt: (file: number) => boolean): Moment | null {
  const lines: number[] = []; let k = 0; const own = (list: readonly number[]): number[] => list.filter(file => { const much = moment.lines?.[k++] ?? 0; if (!inIt(file)) return false; lines.push(much); return true; });
  const came = own(moment.came), changed = own(moment.changed), left = own(moment.left); return lines.length ? { at: moment.at, day: moment.day, words: moment.words, came, changed, left, ...(moment.lines ? { lines } : {}) } : null;
}
/** Several changes as one: every file once, as what became of it in the end, and with all lines together. */
function asOne(list: readonly Moment[]): Moment {
  if (list.length === 1) return list[0]; const fate = new Map<number, { how: "came" | "changed" | "left"; lines: number }>();
  for (const moment of list) { let k = 0; for (const how of ["came", "changed", "left"] as const) for (const file of moment[how]) { const lines = moment.lines?.[k++] ?? 0, had = fate.get(file); if (!had) fate.set(file, { how, lines }); else { had.lines += lines; had.how = how === "left" ? "left" : had.how === "came" ? "came" : how; } } }
  const of = (how: string): [number, number][] => [...fate].filter(([, one]) => one.how === how).map(([file, one]) => [file, one.lines]), came = of("came"), changed = of("changed"), left = of("left");
  return { at: list[0].at, day: list[0].day, words: list[0].words, came: came.map(one => one[0]), changed: changed.map(one => one[0]), left: left.map(one => one[0]), lines: [...came, ...changed, ...left].map(one => one[1]) };
}
/** Between two stretches of the calendar, in seconds; and how long one change takes at least where many are struck as one. */
const BREATH = 0.30, EACH = 0.62;
/** Writes the piece of a whole board. `toneIn` says how a file sounds in a change, by that change's place in the list. */
export function estate({ moments, slices, houseOf, houses, long }: Estate, toneIn: (file: number, change: number) => Tone | null, ties: readonly Pair[], lowest: number, time: Time): Piece {
  const score: Score = { notes: [], rings: [], starts: [], ends: [], length: 0, pulse: [] }, piece: Piece = { score, slices: [], told: [] }, inHouse = Array.from({ length: houses }, (_, house) => (file: number): boolean => houseOf(file) === house), last = new Array<number | null>(houses).fill(null);
  const lively = slices.filter(slice => slice.length).length || 1, share = long === undefined ? Infinity : Math.max(0.45, long / lively - BREATH), most = Number.isFinite(share) ? Math.max(1, Math.ceil(share / EACH)) : Infinity, own = new Array<Pair[]>(houses); let now = 0.6, pulse = 0.21;
  if (houses > 1) { for (let house = 0; house < houses; house++) own[house] = []; for (const tie of ties) { const a = houseOf(tie[0]); if (a >= 0 && a === houseOf(tie[1])) own[a].push(tie); } } else own[0] = [...ties];
  slices.forEach((slice, s) => {
    piece.slices.push(now); score.starts.push(now); if (!slice.length) { now += long === undefined ? 0.05 : Math.min(0.3, share * 0.35); score.ends.push(now); return; }
    const parts = inHouse.flatMap((inIt, house) => {
      const list = slice.flatMap(k => { const part = houses === 1 ? moments[k] : within(moments[k], inIt); return part ? [{ part, k }] : []; }); if (!list.length) return [];
      // As many strokes as there is time for: neighbours in time go together.
      const groups: { part: Moment; k: number }[] = []; if (list.length <= most) groups.push(...list); else for (let g = 0; g < most; g++) { const some = list.slice(Math.floor(g * list.length / most), Math.floor((g + 1) * list.length / most)); if (some.length) groups.push({ part: asOne(some.map(one => one.part)), k: some[0].k }); }
      const written = cadence(groups.map(one => one.part), (file, k) => toneIn(file, groups[k].k), own[house], lowest, { ...time, pace: 1 }, { pulse, last: last[house] }); last[house] = groups.at(-1)!.part.changed.at(-1) ?? groups.at(-1)!.part.came.at(-1) ?? last[house];
      return [{ groups, written, whole: Math.max(0.2, written.ends.at(-1)! - 0.6) }];
    });
    const whole = Math.min(share, Math.max(0, ...parts.map(part => part.whole))), from = slice.length ? moments[slice[0]].at : 0, until = moments[slice.at(-1)!].at, span = Math.max(1, until - from);
    for (const { groups, written, whole: natural } of parts) {
      // One that did less that day begins where in the day it began, and none runs over the end of it.
      const less = Math.min(1, whole / natural), wait = Math.max(0, whole - natural * less) * Math.min(1, (groups[0].part.at - from) / span), put = (at: number): number => now + wait + (at - 0.6) * less;
      for (const note of written.notes) score.notes.push({ ...note, at: put(note.at) }); for (const ring of written.rings) score.rings.push({ ...ring, at: Math.max(0, put(ring.at)), rise: ring.rise * less }); written.starts.forEach((at, g) => piece.told.push({ at: put(at), moment: groups[g].k }));
    }
    if (parts.length) pulse = parts.reduce((sum, { written }) => sum + written.pulse.at(-1)!, 0) / parts.length; score.pulse.push(pulse); now += whole; score.ends.push(now);
    // Between two of them the pause there was, by its logarithm.
    const next = slices.slice(s + 1).find(one => one.length); now += long === undefined && next ? 0.22 + 0.30 * Math.log2(1 + Math.max(0, moments[next[0]].at - until) / 720_000) : BREATH;
  });
  score.notes.sort((a, b) => a.at - b.at); score.rings.sort((a, b) => a.at - b.at); piece.told.sort((a, b) => a.at - b.at); score.length = now + 2.5;
  // How fast it goes is part of how it sounds, unless somebody has said how long it is to take.
  if (time.pace !== 1 && long === undefined) { const quicker = (at: number): number => at / time.pace; for (const one of [...score.notes, ...score.rings, ...piece.told]) one.at = quicker(one.at); for (const ring of score.rings) ring.rise /= time.pace; score.starts = score.starts.map(quicker); score.ends = score.ends.map(quicker); piece.slices = piece.slices.map(quicker); score.length = quicker(now) + 2.5; }
  return piece;
}
