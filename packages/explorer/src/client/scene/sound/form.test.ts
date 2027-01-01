import { describe, expect, it } from "vitest";

import type { Moment, Tone } from "./cadence";
import { estate, type Estate } from "./estate";

const HOUR = 3_600_000, form = { swell: 1, rest: 1, full: 1, swing: 1 }, time = { pace: 1.55, pulse: 0.5, along: 0, form };
/** Forty days, some changes on each, one large one every tenth day, and a long silence after the twentieth. */
function history(): { moments: Moment[]; slices: number[][] } {
  const moments: Moment[] = [], slices: number[][] = []; for (let day = 0; day < 40; day++) { const own: number[] = []; for (let i = 0; i < 1 + day * 7 % 5; i++) { own.push(moments.length); const files = Array.from({ length: day % 10 === 9 && !i ? 120 : 1 + (day + i) % 4 }, (_, f) => (day * 3 + i * 11 + f) % 200); moments.push({ at: (day + (day >= 20 ? 60 : 0)) * 24 * HOUR + i * HOUR, came: files.slice(0, 1), changed: files.slice(1), left: [] }); } slices.push(own); }
  return { moments, slices };
}
const toneIn = (file: number): Tone => ({ pitch: 1 + (file * 7 % 35) / 7, voice: "code", loud: 0.3 + (file % 7) / 10, side: [0, 0], used: (file * 13 % 17) / 17 });
const written = (more: Partial<Estate> = {}, shape = form) => estate({ ...history(), houseOf: file => file % 2, houses: 2, pace: "weeks", ...more }, toneIn, [], 41.7, { ...time, form: shape });

describe("a long history told in little time", () => {
  it("goes by as fast as was asked: a week of days takes as long as four weeks or three months do, and a little", () => {
    const [days, weeks, months] = (["days", "weeks", "months"] as const).map(pace => written({ pace }).score.length); expect(days).toBeGreaterThan(3 * weeks); expect(weeks).toBeGreaterThan(2 * months);
    const { bars, length } = written().score; for (let i = 2; i < bars!.length; i++) expect(bars![i] - bars![i - 1]).toBeGreaterThan(2.5); expect(bars!.at(-1)).toBeLessThan(length);
  });
  it("tells every change in its order, every file of it, and no other", () => {
    const { moments } = history(), { score, told, strokes, changes } = written(), struck = score.notes.flatMap(note => note.files).sort((a, b) => a - b), touched = moments.flatMap(({ came, changed }) => [...came, ...changed]).sort((a, b) => a - b);
    expect(struck).toEqual(touched); expect(told.map(one => one.at)).toEqual(told.map(one => one.at).sort((a, b) => a - b)); for (let i = 1; i < told.length; i++) expect(told[i].moment).toBeGreaterThan(told[i - 1].moment); expect(strokes).toBeLessThanOrEqual(changes);
  });
  it("begins each day no later than its first change, and the days in their order", () => {
    const { slices, score } = written(); expect(slices).toHaveLength(40); for (let i = 1; i < slices.length; i++) expect(slices[i]).toBeGreaterThanOrEqual(slices[i - 1]); expect(slices[0]).toBeLessThanOrEqual(score.notes[0].at); expect(slices.every(Number.isFinite)).toBe(true);
  });
  it("has a month for a phrase, and passes over a long time in which nothing was done in a few bars", () => {
    const { score, slices } = written(); expect(score.starts.length).toBeGreaterThanOrEqual(3); expect(score.starts.length).toBeLessThanOrEqual(5); expect(slices[20] - slices[19]).toBeGreaterThan(2.9); expect(slices[20] - slices[19]).toBeLessThan(5 * 2.9);
  });
  it("strikes what was done on a Monday where a bar begins, and lets it be felt", () => {
    const monday = Date.UTC(2026, 0, 5), moments = Array.from({ length: 60 }, (_, d): Moment => ({ at: monday + d * 24 * HOUR + 10 * HOUR, came: [], changed: [d % 7], left: [] })), { score } = written({ moments, slices: moments.map((_, k) => [k]), houseOf: () => 0, houses: 1 }), on = (weekday: number): number[] => score.notes.filter(({ files }) => files[0] === weekday).map(({ loud }) => loud / toneIn(weekday).loud), mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / list.length;
    for (const { at, files } of score.notes) if (files[0] === 0) expect(Math.min(...score.bars!.map(bar => Math.abs(bar - at)))).toBeLessThan(0.1); expect(mean(on(0))).toBeGreaterThan(1.1 * mean(on(1)));
  });
  it("has hardly anything louder in a phrase than its large changes, and holds no breath before it: most are not built up to", () => {
    const { moments } = history(), { score, told } = written(), large = told.filter(({ moment }) => moments[moment].came.length + moments[moment].changed.length >= 40); expect(large.length).toBeGreaterThan(0);
    for (const { at } of large) { const phrase = score.starts.findIndex((from, i) => from <= at + 1e-6 && at <= score.ends[i] + 1e-6), own = score.notes.filter(note => note.at >= score.starts[phrase] - 0.1 && note.at <= score.ends[phrase] + 1), most = Math.max(...own.map(note => note.loud)), here = Math.max(...own.filter(note => Math.abs(note.at - at) < 0.12).map(note => note.loud)); expect(here).toBeGreaterThan(0.75 * most); }
  });
  it("tells of a quiet time quietly, and of a busy one louder", () => {
    const from = Date.UTC(2026, 0, 5), busy = (month: number): boolean => month % 2 === 1, moments = Array.from({ length: 300 }, (_, d) => ({ d, month: Math.floor(d / 30) })).flatMap(({ d, month }) => Array.from({ length: busy(month) ? 4 : d % 3 ? 0 : 1 }, (_, i): Moment => ({ at: from + d * 24 * HOUR + (9 + 2 * i) * HOUR, came: [], changed: [d * 5 % 40 + i], left: [] }))), same = (): Tone => ({ pitch: 3, voice: "code", loud: 0.5, side: [0, 0], used: 0.5 }), { score } = estate({ moments, slices: moments.map((_, k) => [k]), houseOf: () => 0, houses: 1, pace: "weeks" }, same, [], 41.7, { ...time, form: { ...form, swell: 0 } });
    const loud: number[][] = [[], []]; for (const { at, loud: much } of score.notes) { const phrase = score.starts.filter(start => start <= at + 0.01).length - 1, work = score.notes.filter(one => one.at >= score.starts[phrase] && one.at < score.ends[phrase]).flatMap(one => one.files).length; loud[work > 40 ? 1 : 0].push(much); }
    const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / list.length; expect(mean(loud[1])).toBeGreaterThan(1.2 * mean(loud[0]));
  });
  it("is as loud, as bright and as full as the map moved, by the number that makes the marks on the bar of time tall", () => {
    const monday = Date.UTC(2026, 0, 5), weeks = 30, great = (week: number): boolean => week % 10 === 6, moments = Array.from({ length: weeks }, (_, week): Moment => ({ at: monday + 7 * week * 24 * HOUR + 10 * HOUR, came: [], changed: Array.from({ length: 60 }, (_, f) => f * 2), left: [] })), slices = moments.map((_, k) => [k]), stirs = moments.map((_, week) => great(week) ? 40 : 3 + week % 4);
    // The same sixty files are touched every week: only how much of the map moved tells one week from another.
    const { score } = written({ moments, slices, stirs, houseOf: () => 0, houses: 1 }, { ...form, rest: 0, swell: 0 }), bars = score.bars!.slice(0, weeks).map((at, i) => score.notes.filter(note => note.at >= at - 0.05 && note.at < (score.bars![i + 1] ?? Infinity) - 0.05)), mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / list.length, of = (which: boolean, much: (bar: typeof bars[number]) => number): number => mean(bars.filter((_, i) => great(i) === which).map(much));
    expect(of(true, bar => mean(bar.map(({ loud }) => loud)) * Math.sqrt(bar.length))).toBeGreaterThan(1.6 * of(false, bar => mean(bar.map(({ loud }) => loud)) * Math.sqrt(bar.length))); expect(of(true, bar => mean(bar.map(({ hard }) => hard!)))).toBeGreaterThan(0.2 + of(false, bar => mean(bar.map(({ hard }) => hard!)))); expect(of(true, bar => bar.length)).toBeGreaterThan(of(false, bar => bar.length));
  });
  it("ends every phrase on a tone of rest where a note has one within its reach, and no two of a stroke on the same", () => {
    const ends = { tones: [0, 7, 3], reach: 2.1 / 12 }, { score } = written({ ends, houseOf: () => 0, houses: 1 }), last = score.notes.filter(note => note.ends), tone = (hertz: number): number => 12 * Math.log2(hertz / 41.7); expect(last.length).toBeGreaterThanOrEqual(score.starts.length);
    const rests = last.filter(({ hertz }) => ends.tones.some(one => Math.abs(((tone(hertz) - one) % 12 + 18) % 12 - 6) < 0.01)); expect(rests.length).toBeGreaterThan(0.75 * last.length); for (const { files, hertz } of last) expect(Math.abs(tone(hertz) - 12 * toneIn(files[0]).pitch)).toBeLessThan(2.11);
    for (const at of new Set(last.map(note => Math.round(note.at)))) { const own = rests.filter(note => Math.round(note.at) === at).map(({ hertz }) => Math.round(tone(hertz))); expect(new Set(own).size).toBe(own.length); }
  });
  it("strikes the same files in the same order whenever they change together, whatever came before", () => {
    const set = [3, 40, 77], others = [[8], [190, 22], [61, 100, 5]], moments = Array.from({ length: 24 }, (_, k): Moment => ({ at: k * 30 * HOUR, came: [], changed: k % 2 ? set : others[(k / 2) % 3], left: [] })), slices = moments.map((_, k) => [k]);
    for (const pace of ["days", undefined] as const) {
      const { score } = written({ moments, slices, houseOf: () => 0, houses: 1, pace }, { ...form, rest: 0 }), runs = new Map<string, number>(), struck = score.notes.flatMap(({ files }) => files);
      struck.forEach((file, i) => { if (!set.includes(file) || set.includes(struck[i - 1])) return; const run = struck.slice(i, i + 3).join(); runs.set(run, (runs.get(run) ?? 0) + 1); });
      expect([...runs.keys()], String(pace)).toHaveLength(1); expect([...runs.values()][0]).toBeGreaterThan(5); expect([...runs.keys()][0].split(",")[0]).toBe(String(set.reduce((a, b) => toneIn(b).used > toneIn(a).used ? b : a)));
    }
  });
  it("goes by one grid in all buildings, also after a figure's breath, and never so fast that an ear loses the beat", () => {
    const moments = Array.from({ length: 200 }, (_, k): Moment => ({ at: Date.UTC(2026, 0, 1) + k * 31 * HOUR, came: [], changed: Array.from({ length: 1 + k % 7 }, (_, f) => (k * 5 + f * 3) % 60), left: [] })), figure = (k: number, house: number) => { const files = moments[k].changed.filter(file => file % 2 === house).slice(0, 3); return files.length === 3 ? [{ files, beats: [0, 1, 2], pitches: files.map(file => toneIn(file).pitch), times: 5 }] : []; };
    for (const pace of ["years", "months"] as const) {
      const { score } = written({ moments, slices: moments.map((_, k) => [k]), pace, figures: figure }, { ...form, rest: 0 }), [pulse] = score.pulse, off = score.notes.map(({ at }) => { const place = (at - score.bars!.filter(begins => begins <= at + 0.02).at(-1)!) / pulse; return Math.min(...[0, 4 / 3, 2].map(one => Math.abs(((place - one + 3) % 2) - 1))); });
      // What is left is how far a hand is off on purpose, a sixteenth of a pulse.
      expect(Math.max(...off), pace).toBeLessThan(0.07); expect(Math.min(...score.notes.slice(1).map(({ at }, i) => at - score.notes[i].at).filter(wait => wait > 0.03)), pace).toBeGreaterThan(0.07);
    }
  });
  it("has no note before its beginning where clocks differ and a later change is the older one", () => {
    const at = Date.UTC(2026, 0, 5, 12), moments: Moment[] = [{ at: at + 5 * HOUR, came: [], changed: [2], left: [] }, { at, came: [], changed: [1], left: [] }, { at: at + 30 * HOUR, came: [], changed: [4, 3], left: [] }]; for (const pace of [undefined, "weeks"] as const) { const { score, told } = written({ moments, slices: [[0, 1], [2]], ...(pace ? { pace } : { pace: undefined }) }); expect(score.notes).toHaveLength(4); for (const one of [...score.notes, ...told]) { expect(one.at).toBeGreaterThan(0); expect(one.at).toBeLessThan(score.length); } }
  });
  it("is a tune note for note where somebody commits one: a file for each note, and eight changes a day", () => {
    // "I'm curious if you could produce a set of commits which reproduce patterns or melodies or motifs deterministically as a means of testing such a process?" (the owner, January 1, 2027) This is the Ode to Joy, in semitones from its lowest note.
    const tune = [4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 4, 2, 2, 2, 4, 4, 5, 7, 7, 5, 4, 2, 0, 0, 2, 4, 2, 0, 0, 0], monday = Date.UTC(2026, 0, 5), moments = tune.map((file, i): Moment => ({ at: monday + Math.floor(i / 8) * 24 * HOUR + (9 + i % 8) * HOUR, came: [], changed: [file], left: [] }));
    const sung = (file: number): Tone => ({ ...toneIn(file), pitch: 2 + file / 12 }), { score: { notes } } = estate({ moments, slices: moments.map((_, k) => [k]), houseOf: () => 0, houses: 1, pace: "days" }, sung, [], 41.7, { ...time, form: { ...form, rest: 0, swing: 0 } });
    expect(notes.map(({ hertz }) => Math.round(12 * Math.log2(hertz / 41.7)) - 24)).toEqual(tune); const waits = notes.slice(1).map(({ at }, i) => at - notes[i].at), even = waits.reduce((a, b) => a + b, 0) / waits.length; for (const wait of waits) expect(Math.abs(wait - even)).toBeLessThan(0.15 * even);
  });
  it("strikes a file that comes back between others between them, in the order in which that was done, and no longer than there is time", () => {
    // Four changes in one afternoon of every other week, and the first file is in all of them. In Months they all have one place.
    const moments = Array.from({ length: 12 }, (_, week) => [11, 12, 13, 14].map((file, i): Moment => ({ at: Date.UTC(2026, 0, 6 + 14 * week, 14) + i * 0.1 * HOUR, came: [], changed: [1, file], left: [] }))).flat(), { score } = written({ moments, slices: moments.map((_, k) => [k]), houseOf: () => 0, houses: 1, pace: "months" }, { ...form, rest: 0 }), struck = score.notes.map(({ files }) => files.join());
    expect(struck.slice(0, 56)).toEqual(Array.from({ length: 7 }, () => ["11", "1", "12", "1", "13", "1", "14", "1"]).flat()); const waits = score.notes.slice(1, 56).map(({ at }, i) => at - score.notes[i].at); expect(Math.min(...waits), "one after another, and none into the next").toBeGreaterThan(0.06);
    // Where nothing comes back each is told once.
    const other = moments.map((moment, k) => ({ ...moment, changed: [20 + k % 4 * 2, 21 + k % 4 * 2] })), all = written({ moments: other, slices: other.map((_, k) => [k]), houseOf: () => 0, houses: 1, pace: "months" }, { ...form, rest: 0 }).score.notes.flatMap(({ files }) => files); expect(all).toHaveLength(96);
  });
  it("tells a file for which there is no time by a note of its own kind", () => {
    const kindOf = (file: number): Tone["voice"] => file % 2 ? "code" : "words", files = Array.from({ length: 24 }, (_, i) => i), moments = Array.from({ length: 12 }, (_, k): Moment => ({ at: k * 24 * HOUR, came: [], changed: files, left: [] }));
    const { score } = estate({ moments, slices: moments.map((_, k) => [k]), houseOf: () => 0, houses: 1, pace: "weeks" }, file => ({ pitch: 1 + file / 10, voice: kindOf(file), loud: 1 - 0.03 * Math.floor(file / 2), side: [0, 0], used: 0.5 }), [], 41.7, time);
    expect(score.notes.some(note => note.files.length > 1)).toBe(true); for (const note of score.notes) for (const file of note.files) expect(kindOf(file)).toBe(note.voice);
  });
  it("strikes more notes where somebody asks for more, and has nothing to say where nothing was done", () => {
    expect(written({}, { ...form, full: 0.4 }).score.notes.length).toBeLessThan(written().score.notes.length);
    const none = written({ moments: [], slices: [[], []] }); expect(none.score.notes).toEqual([]); expect(none.slices.every(Number.isFinite)).toBe(true);
    const one = written({ moments: [{ at: 0, came: [1], changed: [], left: [] }], slices: [[0]] }); expect(one.score.notes.length).toBeGreaterThan(0);
  });
});
