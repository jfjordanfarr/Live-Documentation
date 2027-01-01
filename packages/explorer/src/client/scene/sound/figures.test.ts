/** What changes together again and again is one figure, and is heard as the same one wherever it comes. */
import { describe, expect, it } from "vitest";

import type { Moment, Note, Tone } from "./cadence";
import type { Pace } from "./calendar";
import { estate } from "./estate";
import { chordNear, figuresOf, inChords, Joins, tellers, type Figure } from "./figures";

const DORIAN = [0, 2, 3, 5, 7, 9, 10], HOUR = 3_600_000, pitchOf = (file: number): number => 1 + (file * 7 % 29) / 7, shape = { way: "own", give: 1 } as const;
/** Three files that change together every third time, now by themselves and now among others; the rest is different each time. */
const SET = [3, 40, 77], changes = Array.from({ length: 60 }, (_, k) => k % 3 ? [100 + k, 200 + k * 7 % 31] : k % 2 ? [...SET, 300 + k, 400 + k, 500 + k % 7] : SET);
const learnt = (list: readonly (readonly number[])[]): Joins => { const joins = new Joins(); for (const one of list) joins.learn(one); return joins; }, made = (list: readonly (readonly number[])[], how: Parameters<typeof figuresOf>[3] = shape): Figure[] => figuresOf(learnt(list), pitchOf, DORIAN, how), same = (a: readonly number[], b: readonly number[]): boolean => [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();

describe("files that change together again and again", () => {
  it("are one figure, also inside a larger change", () => {
    const joins = learnt(changes), all = figuresOf(joins, pitchOf, DORIAN, shape), whole = all.findIndex(({ files }) => same(files, SET)); expect(whole).toBeGreaterThanOrEqual(0);
    for (const change of [SET, [9, ...SET, 8]]) expect(joins.within(change).filter(one => one < 0)).toEqual([-whole - 1]); expect(joins.within([3, 200])).toEqual([3, 200]);
  });
  it("stay the figure they are, whatever comes later", () => {
    const more = [...changes, ...Array.from({ length: 40 }, (_, k) => k % 2 ? [3, 40, 91] : [77, 200 + k, 12]), ...changes.slice(0, 20)], before = made(changes), after = made(more); expect(after.length).toBeGreaterThan(before.length);
    before.forEach(({ files, beats, pitches }, i) => expect(after[i]).toMatchObject({ files, beats, pitches }));
  });
  it("need three times, and are not made of what is changed by the hundred", () => {
    expect(made([SET, [1], SET])).toEqual([]); expect(made([SET, [1], SET, SET]).length).toBeGreaterThan(0); const many = Array.from({ length: 120 }, (_, i) => i); expect(made([many, many, many, many])).toEqual([]);
  });
  it("have a tone each, near their own, and what is low stays low", () => {
    for (const { files, pitches } of made(changes)) { expect(new Set(pitches.map(p => p.toFixed(3))).size).toBe(files.length); files.forEach((file, i) => expect(Math.abs(pitches[i] - pitchOf(file))).toBeLessThanOrEqual(0.501)); const byOwn = [...files].sort((a, b) => pitchOf(a) - pitchOf(b) || a - b).map(file => pitches[files.indexOf(file)]); expect(byOwn).toEqual([...byOwn].sort((a, b) => a - b)); }
    expect(chordNear([1, 1, 1], DORIAN, 6).map(p => Math.round(12 * p))).toHaveLength(3); expect(chordNear([1, 1.1], DORIAN, 0)).toEqual([1, 1.1]);
  });
  it("go along the wires between their files: on from one that is used, back to one that two hang on, and with a breath where there is none", () => {
    const of = (wires: readonly (readonly [number, number])[]): Figure => figuresOf(learnt(changes), pitchOf, DORIAN, shape, (a, b) => wires.some(([from, to]) => from === a && to === b)).find(({ files }) => same([...new Set(files)], SET))!;
    const chain = of([[40, 3], [77, 40]]); expect([chain.files, chain.beats.slice(1)]).toEqual([[3, 40, 77], [1, 1]]);
    const two = of([[40, 3], [77, 3]]); expect(two.files).toHaveLength(4); expect([two.files[0], two.files[2]]).toEqual([3, 3]); expect(two.pitches[0]).toBe(two.pitches[2]);
    for (const beat of of([]).beats.slice(1)) expect(beat).toBeGreaterThan(1);
  });
  it("go as somebody asks: up, down, or up and down again", () => {
    const of = (way: "up" | "down" | "round"): readonly number[] => made(changes, { way, give: 1 }).find(({ files }) => files.length === 3)!.pitches, up = of("up"); expect(up).toEqual([...up].sort((a, b) => a - b)); expect(of("down")).toEqual([...up].reverse()); expect(of("round")).toEqual([up[0], up[2], up[1]]);
  });
  it("are told apart as far as the wires leave a choice: ten that hang on no wire have hardly the same form twice", () => {
    const sets = Array.from({ length: 30 }, (_, i) => [i * 4, i * 4 + 1, i * 4 + 2]), wires = (a: number, b: number): boolean => a >> 2 === b >> 2 && [[], [[1, 0], [2, 1]], [[1, 0], [2, 0]]][(a >> 2) % 3].some(([from, to]) => from === a % 4 && to === b % 4), figures = figuresOf(learnt([0, 1, 2, 3].flatMap(() => sets)), pitchOf, DORIAN, shape, wires).filter(({ files }) => new Set(files).size === 3); expect(figures).toHaveLength(30);
const heard = (list: readonly Figure[]): number => new Set(list.map(({ pitches, beats }) => `${pitches.slice(1).map((p, i) => Math.round(12 * (p - pitches[i]))).join()} ${beats.join()}`)).size; expect(heard(figures)).toBeGreaterThanOrEqual(20); expect(heard(figures.filter(({ files }) => (files[0] >> 2) % 3 === 0))).toBeGreaterThanOrEqual(8);
  });
});

describe("the chord of a bar", () => {
  const LOWEST = 41.7, note = (at: number, tone: number, file: number, sung?: number): Note => ({ at, hertz: LOWEST * 2 ** (tone / 12), voice: "code", loud: 0.5, side: [0, 0], how: "changed", files: [file], ...(sung === undefined ? {} : { sung }) }), toneOf = ({ hertz }: Note): number => Math.round(12 * Math.log2(hertz / LOWEST)), own = new Map([[1, 36], [2, 41], [3, 46], [4, 38], [5, 50]]);
  it("is kept by what is struck together; what is struck alone, and what is in a figure, keeps its own note", () => {
    // Most of the bar stands on 0, 5 and 10. The 2 lies beside all of them: by itself it stays, in a figure it stays, and with another it gives way by a step.
    const bar = [note(0, 36, 1), note(0.3, 41, 2), note(0.6, 46, 3), note(0.9, 38, 4), note(1.2, 38, 4, 7), note(1.8, 41, 2), note(1.8, 38, 4), note(2.2, 36, 1), note(2.6, 46, 3)], chords = inChords(bar, file => own.get(file)! / 12, DORIAN, LOWEST, 1, [0]); expect(chords!.tones[0].map(hertz => toneOf({ hertz } as Note)).sort((a, b) => a - b)).toEqual([0, 3, 5, 10]);
    expect([toneOf(bar[3]), toneOf(bar[4])]).toEqual([38, 38]); expect(toneOf(bar[6])).not.toBe(38); expect(Math.abs(toneOf(bar[6]) - 38)).toBeLessThanOrEqual(2);
  });
});
describe("a figure in a piece", () => {
  const moments = changes.map((files, k): Moment => ({ at: k * 30 * HOUR, came: [], changed: files, left: [] })), toneIn = (file: number): Tone => ({ pitch: pitchOf(file), voice: "code", loud: 0.3 + file % 5 / 10, side: [0, 0], used: (file * 13 % 17) / 17 }), known = tellers(changes, () => 0, 1), all = figuresOf(known.joins[0], pitchOf, DORIAN, shape), own = all.find(({ files }) => same(files, SET))!;
  const written = (pace?: Pace) => estate({ moments, slices: moments.map((_, k) => [k]), houseOf: () => 0, houses: 1, pace, figures: change => (known.told[change][0] ?? []).map(one => all[-one - 1]) }, toneIn, [], 41.7, { pace: 1.55, pulse: 0.5, along: 0, form: { swell: 1, rest: 1, full: 1, swing: 1 } });
  it("is struck whole, in its own order, notes and rhythm, each time its files change", () => {
    const { score: { notes } } = written(), forms: string[] = []; notes.forEach((note, i) => { if (note.files[0] !== own.files[0]) return; const list = notes.slice(i, i + 3); expect(list.map(one => one.files)).toEqual(own.files.map(file => [file])); list.forEach((one, j) => expect(one.hertz).toBeCloseTo(41.7 * 2 ** own.pitches[j], 3)); forms.push(((list[2].at - list[1].at) / (list[1].at - list[0].at)).toFixed(2)); });
    expect(forms).toHaveLength(20); expect(new Set(forms).size).toBe(1); expect(Number(forms[0])).toBeCloseTo(own.beats[2] / own.beats[1], 1);
  });
  it("comes back also where there is little time, and every file is still told once for each change", () => {
    const { score: { notes } } = written("weeks"); expect(notes.filter((note, i) => own.files.every((file, j) => notes[i + j]?.files[0] === file && notes[i + j].files.length === 1)).length).toBeGreaterThan(8);
    expect(notes.flatMap(note => note.files).filter(file => file === 3).length).toBeLessThanOrEqual(20); expect(new Set(notes.flatMap(note => note.files))).toEqual(new Set(changes.flat()));
  });
});
