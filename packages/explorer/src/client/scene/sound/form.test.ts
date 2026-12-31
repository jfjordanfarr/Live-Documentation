import { describe, expect, it } from "vitest";

import type { Moment, Tone } from "./cadence";
import { estate, type Estate } from "./estate";

const HOUR = 3_600_000, form = { bars: 5, swell: 1, rest: 1, full: 1 }, time = { pace: 1.55, pulse: 0.5, along: 0, form };
/** Forty days, some changes on each, one large one every tenth day, and a long silence after the twentieth. */
function history(): { moments: Moment[]; slices: number[][] } {
  const moments: Moment[] = [], slices: number[][] = []; for (let day = 0; day < 40; day++) { const own: number[] = []; for (let i = 0; i < 1 + day * 7 % 5; i++) { own.push(moments.length); const files = Array.from({ length: day % 10 === 9 && !i ? 120 : 1 + (day + i) % 4 }, (_, f) => (day * 3 + i * 11 + f) % 200); moments.push({ at: (day + (day >= 20 ? 60 : 0)) * 24 * HOUR + i * HOUR, came: files.slice(0, 1), changed: files.slice(1), left: [] }); } slices.push(own); }
  return { moments, slices };
}
const toneIn = (file: number): Tone => ({ pitch: 1 + (file * 7 % 35) / 7, voice: "code", loud: 0.3 + (file % 7) / 10, side: [0, 0], used: (file * 13 % 17) / 17 });
const written = (more: Partial<Estate> = {}, shape = form) => estate({ ...history(), houseOf: file => file % 2, houses: 2, long: 90, ...more }, toneIn, [], 41.7, { ...time, form: shape });

describe("a long history told in little time", () => {
  it("takes the time it was given, however long that is", () => {
    for (const long of [40, 90, 300]) expect(written({ long }).score.length, String(long)).toBeCloseTo(long, 0);
  });
  it("tells every change in its order, every file of it, and no other", () => {
    const { moments } = history(), { score, told, strokes, changes } = written(), struck = score.notes.flatMap(note => note.files).sort((a, b) => a - b), touched = moments.flatMap(({ came, changed }) => [...came, ...changed]).sort((a, b) => a - b);
    expect(struck).toEqual(touched); expect(told.map(one => one.at)).toEqual(told.map(one => one.at).sort((a, b) => a - b)); for (let i = 1; i < told.length; i++) expect(told[i].moment).toBeGreaterThan(told[i - 1].moment); expect(strokes).toBeLessThanOrEqual(changes);
  });
  it("begins each day no later than its first change, and the days in their order", () => {
    const { slices, score } = written(); expect(slices).toHaveLength(40); for (let i = 1; i < slices.length; i++) expect(slices[i]).toBeGreaterThanOrEqual(slices[i - 1]); expect(slices[0]).toBeLessThanOrEqual(score.notes[0].at); expect(slices.every(Number.isFinite)).toBe(true);
  });
  it("falls into phrases of different lengths, one of which ends at the long silence", () => {
    const { score, slices } = written(), lengths = score.starts.map((at, i) => score.ends[i] - at); expect(lengths.length).toBeGreaterThan(3); expect(Math.max(...lengths) / Math.min(...lengths)).toBeGreaterThan(1.1);
    expect(score.starts.some(at => Math.abs(at - slices[20]) < 0.1)).toBe(true);
  });
  it("goes toward its large changes: silence before one, and nothing in its phrase louder", () => {
    const { moments } = history(), { score, told } = written(), large = told.filter(({ moment }) => moments[moment].came.length + moments[moment].changed.length >= 40); expect(large.length).toBeGreaterThan(0);
    for (const { at } of large) { const phrase = score.starts.findIndex((from, i) => from <= at + 1e-6 && at <= score.ends[i] + 1e-6), own = score.notes.filter(note => note.at >= score.starts[phrase] - 0.1 && note.at <= score.ends[phrase] + 1), most = Math.max(...own.map(note => note.loud)), here = Math.max(...own.filter(note => Math.abs(note.at - at) < 0.12).map(note => note.loud)); expect(here).toBeCloseTo(most, 5); const last = Math.max(...own.filter(note => note.at < at - 0.05).map(note => note.at), -Infinity); if (last > -Infinity) expect(at - last).toBeGreaterThan(0.3); }
  });
  it("strikes the same files in the same order whenever they change together, whatever came before", () => {
    const set = [3, 40, 77], others = [[8], [190, 22], [61, 100, 5]], moments = Array.from({ length: 24 }, (_, k): Moment => ({ at: k * 30 * HOUR, came: [], changed: k % 2 ? set : others[(k / 2) % 3], left: [] })), slices = moments.map((_, k) => [k]);
    for (const long of [300, undefined]) {
      // The end of a phrase is a chord from the bottom up, and no run.
      const { score } = written({ moments, slices, houseOf: () => 0, houses: 1, long }), runs = new Map<string, number>(), struck = score.notes.filter(({ at }) => long === undefined || !score.ends.some(end => at > end - 0.05 && at < end + 1)).flatMap(({ files }) => files);
      struck.forEach((file, i) => { if (!set.includes(file) || set.includes(struck[i - 1])) return; const run = struck.slice(i, i + 3).join(); runs.set(run, (runs.get(run) ?? 0) + 1); });
      expect([...runs.keys()], String(long)).toHaveLength(1); expect([...runs.values()][0]).toBeGreaterThan(5); expect([...runs.keys()][0].split(",")[0]).toBe(String(set.reduce((a, b) => toneIn(b).used > toneIn(a).used ? b : a)));
    }
  });
  it("tells a file for which there is no time by a note of its own kind", () => {
    const kindOf = (file: number): Tone["voice"] => file % 2 ? "code" : "words", files = Array.from({ length: 24 }, (_, i) => i), moments = Array.from({ length: 12 }, (_, k): Moment => ({ at: k * 24 * HOUR, came: [], changed: files, left: [] }));
    const { score } = estate({ moments, slices: moments.map((_, k) => [k]), houseOf: () => 0, houses: 1, long: 40 }, file => ({ pitch: 1 + file / 10, voice: kindOf(file), loud: 1 - 0.03 * Math.floor(file / 2), side: [0, 0], used: 0.5 }), [], 41.7, time);
    expect(score.notes.some(note => note.files.length > 1)).toBe(true); for (const note of score.notes) for (const file of note.files) expect(kindOf(file)).toBe(note.voice);
  });
  it("strikes more notes where somebody asks for more, and has nothing to say where nothing was done", () => {
    expect(written({}, { ...form, full: 0.4 }).score.notes.length).toBeLessThan(written().score.notes.length);
    const none = written({ moments: [], slices: [[], []] }); expect(none.score.notes).toEqual([]); expect(none.slices.every(Number.isFinite)).toBe(true);
    const one = written({ moments: [{ at: 0, came: [1], changed: [], left: [] }], slices: [[0]] }); expect(one.score.notes.length).toBeGreaterThan(0);
  });
});
