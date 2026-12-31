/**
 * @file cadence.ts
 * @description When each file of a change is heard, and what rings with it. Nothing here is a tune or a beat that somebody
 * wrote. Within a change one goes from file to file as they use one another, by the shortest way for the ear, and waits
 * longer where the next has nothing to do with the last. Between two changes there is the pause there was, by its logarithm.
 * And the notes draw one another into step: a pulse forms, follows what comes, and is followed by it. What rings along is
 * what is tied to the files that are struck, as strings do that are tuned alike.
 *
 * It is played as a steel tongue drum is (the owner's example, December 30): there are only so many tongues, one for each
 * pitch the files have settled on, all tuned to one another, and a tongue is struck once at a time. So a change of a
 * thousand files is no thousand notes: files that share a tongue are one stronger stroke.
 */
import type { Pair } from "./tune";
/** A change: when it was made, which files came, changed or left, and what its author called it. */
export interface Moment { at: number; came: number[]; changed: number[]; left: number[]; words?: string; /** How many lines of each were touched, in the order of those that came, changed and left. */ lines?: number[]; /** Which day it was, where `at` does not say. */ day?: number }
/** What sounds: code, tests, documents, pictures and other assets, files of a kind that no reader knows, the packages that a system stands on, and the connections between files. */
export type Voice = "code" | "test" | "words" | "thing" | "unread" | "roots" | "ties";
/** What a change did to a file. */
export type Fate = "came" | "changed" | "left";
/** Where in its building something is heard from: how far toward the east and toward the south of its middle, each from -1 to 1. Which side of an ear that is depends on which way whoever listens is turned. */
export type Side = readonly [east: number, south: number];
/** What a file sounds like: its pitch in octaves, its voice by its kind, how loud, where it stands, and how much it is used, from 0 to 1. */
export interface Tone { pitch: number; voice: Voice; loud: number; side: Side; used: number }
/**
 * The note a change begins on: that of its most used file, and of two that are used alike the lower. So the same files are heard
 * in the same order whenever they change together, and one knows them again. Until December 31, 2026 a run began wherever the
 * building had stopped last, and the same files made the same figure half the time.
 */
export const firstOf = <T extends { tone: Pick<Tone, "pitch" | "used"> }>(all: readonly T[]): T => all.reduce((a, b) => b.tone.used > a.tone.used || b.tone.used === a.tone.used && b.tone.pitch < a.tone.pitch ? b : a);
/** One note: a file, or several at one pitch, touched by a change; or packages under a building, which are no files and say which building it is. */
export interface Note { at: number; hertz: number; voice: Voice; loud: number; side: Side; how: Fate; files: number[]; house?: number; /** How long it is held, in seconds, where it is not only struck; and whether it comes in or goes out meanwhile. */ long?: number; way?: "in" | "out"; /** The two files that a connection joins, the one that uses the other first. */ link?: readonly [from: number, to: number] }
/** A file that nobody touched and that rings along, or that begins to ring before a large change reaches it. */
export interface Ring { at: number; rise: number; hertz: number; loud: number; long: number; side: Side; files: number[] }
/** A whole piece, ready to be played. */
export interface Score { notes: Note[]; rings: Ring[]; /** When each change begins and ends, in seconds. */ starts: number[]; ends: number[]; length: number; /** The pulse as it was at each change, in seconds. */ pulse: number[] }

const log2 = Math.log2, MINUTE = 60_000;
/** From how many files on those that share a tongue are struck together, and from how many a change is a large one, that one hears coming. */
const SHARED = 10;
/** From how many files on a change is a large one. */
export const LARGE = 40;
/** How far a note is drawn into the pulse, how far the pulse gives way to the notes, and the range it may have: a note as short as an ear can follow, and one that still belongs to the last. */
const YIELDS = 0.10, QUICK = 0.15, SLOW = 0.30;

/** How fast it goes, how strongly notes are drawn into a pulse, and how much of what is tied to them rings along. */
export interface Time { pace: number; pulse: number; along: number }
/** Writes the changes down as notes in time. */
export function cadence(moments: readonly Moment[], toneIn: (file: number, change: number) => Tone | null, ties: readonly Pair[], lowest: number, { pace, pulse: DRAWN, along }: Time, /** The pulse it begins in. */ begun = 0.21): Score {
  const score: Score = { notes: [], rings: [], starts: [], ends: [], length: 0, pulse: [] }, kin = new Map<number, Map<number, number>>(), join = (a: number, b: number, much: number): void => { (kin.get(a) ?? kin.set(a, new Map()).get(a)!).set(b, much); }; for (const [a, b, much] of ties) { join(a, b, much); join(b, a, much); }
  const tied = (a: number, b: number): number => kin.get(a)?.get(b) ?? 0, hertz = (pitch: number): number => lowest * 2 ** pitch; let now = 0.6, pulse = begun;
  moments.forEach((moment, k) => {
    const toneOf = (file: number): Tone | null => toneIn(file, k);
    const left: { file: number; files: number[]; how: Fate; tone: Tone }[] = [], taken = new Set<number>(); for (const [how, list] of [["left", moment.left], ["came", moment.came], ["changed", moment.changed]] as const) for (const file of list) { const tone = toneOf(file); if (tone && !taken.has(file)) { taken.add(file); left.push({ file, files: [file], how, tone }); } }
    if (k) now += 0.22 + 0.30 * log2(1 + Math.max(0, moment.at - moments[k - 1].at) / (12 * MINUTE)); const many = left.length; if (many > SHARED) { const tongues = new Map<string, (typeof left)[number]>(); for (const one of left) { const key = `${Math.round(one.tone.pitch * 40)} ${one.tone.voice} ${one.how}`, had = tongues.get(key); if (had) { had.files.push(one.file); const used = Math.max(had.tone.used, one.tone.used); if (one.tone.loud > had.tone.loud) { had.file = one.file; had.tone = one.tone; } had.tone = { ...had.tone, used }; } else tongues.set(key, one); } left.splice(0, left.length, ...tongues.values()); for (const one of left) one.tone = { ...one.tone, loud: Math.min(1, one.tone.loud * (1 + 0.16 * log2(one.files.length))) }; }
    const n = left.length; score.pulse.push(pulse); if (!n) { score.starts.push(now); score.ends.push(now); return; }
    // The way through a change: each time to the file that is nearest, by use and by ear.
    const begins = firstOf(left), way: typeof left = [begins]; left.splice(left.indexOf(begins), 1); let from = begins.tone, near = begins.file;
    while (left.length) { let best = 0, least = Infinity; for (let i = 0; i < left.length; i++) { const { file, tone } = left[i], cost = Math.abs(tone.pitch - from.pitch) - 1.1 * tied(near, file); if (cost < least) { least = cost; best = i; } } const [next] = left.splice(best, 1); way.push(next); from = next.tone; near = next.file; }
    // A few files take their time, and many come as a run, for the ear can only take so many.
    const whole = Math.min(0.27 * n, 0.8 + 0.95 * log2(n), 4.6), gaps = way.map(({ file, tone }, i) => { if (!i) return 0; const before = way[i - 1], close = Math.max(tied(before.file, file), 0.5 * Math.max(0, 1 - Math.abs(tone.pitch - before.tone.pitch))); return 0.55 + 0.9 * (1 - close); }), sum = gaps.reduce((a, b) => a + b, 0) || 1, each = n > 1 ? whole / sum : 0;
    if (many >= LARGE) now += 0.42 * log2(many);
    // Into step: each gap is drawn to a whole number of pulses, and the pulse to what the gaps would have.
    const start = now; let at = now; const times = gaps.map((gap, i) => { if (!i) return at; const free = gap * each; if (free > QUICK * 0.55) { const beats = Math.max(1, Math.round(free / pulse)), step = pulse * beats; pulse = Math.max(QUICK, Math.min(SLOW, pulse + YIELDS * (free / beats - pulse))); at += free + DRAWN * (step - free); } else at += free; return at; });
    const crowd = 1 / Math.sqrt(Math.max(1, n / Math.max(0.5, at - start) / 7)), stirred = new Map<number, { much: number; at: number }>();
    way.forEach(({ files, how, tone }, i) => { score.notes.push({ at: times[i], hertz: hertz(tone.pitch), voice: tone.voice, loud: tone.loud * crowd, side: tone.side, how, files }); for (const file of files) { const others = kin.get(file); if (others) for (const [other, much] of others) { if (taken.has(other)) continue; const one = stirred.get(other), more = tone.loud * much / Math.sqrt(others.size); if (one) one.much += more; else stirred.set(other, { much: more, at: times[i] }); } } });
    // What is tied to them rings along: the few that are stirred most.
    if (along) for (const [file, { much, at: first }] of [...stirred].sort((a, b) => b[1].much - a[1].much).slice(0, 7)) { const tone = toneOf(file); if (tone) score.rings.push({ at: first + 0.05, rise: 0.35, hertz: hertz(tone.pitch), loud: Math.min(1, 1.5 * much) * along, long: 2.4 + Math.min(3, at - start), side: tone.side, files: [file] }); }
    // Before a large one its own notes are heard coming, those first that most of the others are tied to.
    if (along && many >= LARGE) { const rise = 0.42 * log2(many) + 0.5, weight = (file: number): number => [...kin.get(file) ?? []].reduce((all, [other, much]) => all + (taken.has(other) ? much : 0), 0); for (const { file, tone } of [...way].sort((a, b) => weight(b.file) - weight(a.file)).slice(0, 6)) score.rings.push({ at: Math.max(0, start - rise), rise, hertz: hertz(tone.pitch), loud: Math.min(1, log2(many) / 9) * Math.min(1, along), long: 1.6, side: tone.side, files: [file] }); }
    score.starts.push(start); now = at + 0.12; score.ends.push(now);
  });
  score.rings.sort((a, b) => a.at - b.at); score.length = now + 5;
  if (pace !== 1) { for (const list of [score.notes, score.rings]) for (const one of list) one.at /= pace; for (const ring of score.rings) ring.rise /= pace; score.starts = score.starts.map(at => at / pace); score.ends = score.ends.map(at => at / pace); score.length = (score.length - 5) / pace + 5; }
  return score;
}
