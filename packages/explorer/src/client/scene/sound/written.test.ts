/** Writing a piece for a whole history: where its files lie, how a file that grows is heard, and that nobody waits for a speed they did not ask for. */
import { describe, expect, it } from "vitest";

import type { Moment } from "./cadence";
import { ask, FIRST, type Heard, write, answer } from "./piece";
import { type Matter, writer } from "./written";

const DAY = 864e5, MONDAY = Date.UTC(2025, 0, 6, 10);
/** Two hundred files of which most are small, as in most projects, and three years of work on them, mostly on the small ones. */
const files = new Map(Array.from({ length: 200 }, (_, i): [number, Heard] => { const ball = 0.05 + 0.9 * (i / 200) ** 3; return [i, { kind: "code", place: 0.5, size: ball, ball, used: i % 9 / 9, side: [0, 0], uses: [] }]; }));
const moments = Array.from({ length: 700 }, (_, k): Moment => ({ at: MONDAY + k * 1.6 * DAY, came: k < 200 ? [k] : [], changed: [(k * 37) % Math.min(200, k + 1), (k * k) % Math.min(60, k + 1)], left: [], lines: [40, 20, 10].slice(k < 200 ? 0 : 1) })), slices = moments.map((_, k) => [k]);
const matter = (more: Partial<Matter> = {}): Matter => ({ files, paths: [...files.keys()].map(i => `src/f${i}.ts`), moments, slices, houseBy: [...files.keys()].map(() => 0), houses: 1, shorter: true, turnings: [], links: [], ...more }) as Matter;
const octaveOf = (hertz: number): number => Math.log2(hertz / FIRST.range.lowest);

describe("where the files of a project lie", () => {
  const question = ask(files, moments, FIRST), strokes = moments.flatMap(({ came, changed }) => [...came, ...changed]).map(file => question.lies(1 - files.get(file)!.size) * FIRST.range.octaves).sort((a, b) => a - b), middle = Math.log2(FIRST.middle / FIRST.range.lowest);
  it("is round the middle that is wished for, also where nearly all of them are small", () => { expect(Math.abs(strokes[strokes.length >> 1] - middle)).toBeLessThan(0.6); expect(strokes[Math.floor(0.9 * strokes.length)] - strokes[Math.floor(0.1 * strokes.length)]).toBeGreaterThan(1.5); expect(strokes[Math.floor(0.97 * strokes.length)] - middle).toBeLessThan(3); });
  it("is lower for a larger file, always", () => { const at = Array.from({ length: 50 }, (_, i) => question.lies(1 - i / 49)); for (let i = 1; i < at.length; i++) expect(at[i]).toBeLessThanOrEqual(at[i - 1]); expect(at[0]).toBeGreaterThan(at[49] + 0.3); });
});

describe("a file that grows", () => {
  const large = 199, often = moments.map((moment, k) => k % 10 ? moment : { ...moment, changed: [...moment.changed, large] }), question = ask(files, often, FIRST), notes = answer(question), piece = (grown?: (file: number, change: number) => number) => write(files, often, question, notes, { slices, houseOf: () => 0, houses: 1 }, grown), heard = (from: ReturnType<typeof piece>): number[] => from.score.notes.filter(note => note.files.length === 1 && note.files[0] === large).map(({ hertz }) => octaveOf(hertz));
  it("has its own note, whole octaves higher while it is small", () => {
    const end = heard(piece()), grows = heard(piece((file, change) => file === large ? Math.min(1, 0.02 + change / 500) : 1)); expect(end.length).toBeGreaterThan(20); expect(grows).toHaveLength(end.length);
    const over = grows.map((pitch, i) => pitch - end[i]); for (const by of over) expect(Math.abs(by - Math.round(by))).toBeLessThan(0.2); expect(Math.round(over[0])).toBeGreaterThanOrEqual(1); expect(Math.round(over.at(-1)!)).toBe(0); for (let i = 1; i < over.length; i++) expect(Math.round(over[i])).toBeLessThanOrEqual(Math.round(over[i - 1]));
  });
  it("has its note lower for as long as it was larger than in the end, and in a project where all are of one size nothing falls to the bottom", () => {
    const once = heard(piece((file, change) => file === 150 && change < 400 ? 2.2 : 1)), low = (from: ReturnType<typeof piece>): number[] => from.score.notes.filter(note => note.files.length === 1 && note.files[0] === 150).map(({ hertz }) => octaveOf(hertz)), was = low(piece((file, change) => file === 150 && change < 400 ? 2.2 : 1)), is = low(piece()); expect(once).toEqual(heard(piece())); expect(was[0]).toBeLessThan(is[0] - 0.8); expect(was.at(-1)).toBeCloseTo(is.at(-1)!, 1);
  });
  it("is told of by what the map keeps of its days", () => { const sizes = slices.map((_, s) => s === 0 ? [large, 3] : s === 400 ? [large, 100] : []), grows = heard(writer(matter({ moments: often, sizes }))({ id: 0, settings: FIRST, speed: "each", retune: true }).piece), same = heard(writer(matter({ moments: often }))({ id: 0, settings: FIRST, speed: "each", retune: true }).piece); expect(grows[0]).toBeGreaterThan(same[0] + 0.8); expect(grows.at(-1)).toBeCloseTo(same.at(-1)!, 1); });
});

describe("the speeds of a piece", () => {
  const write_ = writer(matter()), first = write_({ id: 1, settings: FIRST, speed: "months", retune: true });
  it("says of each how long it takes before it is written, nearly", () => {
    const said = new Map(first.lengths.map(({ speed, takes }) => [speed, takes])); expect(first.speed).toBe("months"); expect(said.size).toBeGreaterThan(2);
    for (const { speed } of first.lengths) { const { piece } = write_({ id: 2, settings: FIRST, speed, retune: false }); expect(Math.abs(piece.score.length - said.get(speed)!), speed).toBeLessThan(0.15 * piece.score.length + 2); }
  });
  it("gives nobody a piece that was written for other settings", () => {
    const own = writer(matter()), at = (settings: typeof FIRST): number => own({ id: 0, settings, speed: "months", retune: false }).piece.score.notes.length; own({ id: 0, settings: FIRST, speed: "months", retune: true }); while (own.ahead()); const one = at(FIRST), other = at({ ...FIRST, form: { ...FIRST.form, full: 3 } }); expect(other).toBeGreaterThan(1.2 * one); expect(at(FIRST)).toBe(one);
  });
  it("writes the others ahead one by one while nobody waits, until there is none left, and has them then at once", () => {
    const own = writer(matter()); expect(own.ahead()).toBe(false); const { lengths } = own({ id: 1, settings: FIRST, speed: "months", retune: true }); expect(lengths.filter(({ each }) => each !== undefined).map(({ speed }) => speed)).toEqual(["months"]); let more = 0; while (own.ahead()) more++;
    expect(more).toBe(lengths.filter(({ speed }) => speed !== "each" && speed !== "months").length); const again = own({ id: 2, settings: FIRST, speed: "weeks", retune: false }); expect(again.lengths.filter(({ each }) => each === undefined).map(({ speed }) => speed)).toEqual(again.lengths.filter(({ speed }) => speed === "each").map(({ speed }) => speed));
  });
});
