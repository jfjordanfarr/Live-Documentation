import { describe, expect, it } from "vitest";

import { LOUDER, SOFTEST, type Note } from "./cadence";
import type { Piece } from "./estate";
import { FIRST } from "./piece";
import { strungAt, withTies, type Link, type Wires } from "./ties";

const note = (at: number, ...files: number[]): Note => ({ at, hertz: 220, voice: "code", loud: 0.5, side: [0, 0], how: "changed", files }), HERTZ = [110, 220, 330, 392, 494, 587];
const piece = (...notes: Note[]): Piece => ({ score: { notes, rings: [], starts: [], ends: [], length: 40, pulse: [] }, slices: [0, 10, 20, 30], told: [], strokes: notes.length, changes: 1 });
const link = (slice: number, from: number, to: number, more: Partial<Link> = {}): Link => ({ slice, from, to, houses: [0, 0], far: 0.1, first: false, ...more });
/** What is added to a piece by its new connections, where those inside a building have a voice as well: by themselves they have none. */
const strings = (made: Piece, links: Link[], loud = 0.5, wires: Partial<Wires> & { loud?: number } = {}): Note[] => { const { loud: aloud = 0.5, pitch = "note", when = "great" } = wires, { voices } = FIRST; return withTies(made, links, file => HERTZ[file], new Map(), { voices: { ...voices, ties: { ...voices.ties, loud }, wires: { ...voices.wires, loud: aloud } }, wires: { pitch, when } }).score.notes.filter(({ voice }) => voice === "ties" || voice === "wires"); };

describe("new connections, for the ear", () => {
  it("are one pluck just after the file that reaches out is struck, however many it reaches for: that of the farthest", () => {
    const [one, ...more] = strings(piece(note(1, 0), note(11, 0), note(12, 1)), [link(1, 0, 1), link(1, 0, 2, { far: 0.8 }), link(1, 0, 3, { far: 0.3 })]); expect(more).toEqual([]); expect(one.at).toBeCloseTo(11.07, 6); expect(one.link).toEqual([0, 2]); expect(one.long).toBeUndefined(); expect(one.house).toBe(0);
  });
  it("have the note of the file that is used, the lower the farther it is", () => {
    const pitch = (far: number): number => strings(piece(note(11, 0)), [link(1, 0, 2, { far })])[0].hertz; for (const far of [0, 0.5, 1]) { const octaves = Math.log2(pitch(far) / HERTZ[2]); expect(octaves).toBeCloseTo(Math.round(octaves), 6); } expect(pitch(0)).toBeGreaterThan(pitch(0.6)); expect(pitch(0.6)).toBeGreaterThan(pitch(1));
    expect(strungAt(330, 0, [1175, 220])).toBe(1320); expect(strungAt(330, 1, [1175, 220])).toBe(165);
  });
  it("are bowed from building to building: out of the one, and then into the other", () => {
    const [out, into, ...more] = strings(piece(note(11, 0)), [link(1, 0, 4, { houses: [0, 1], far: 0.5 })]); expect(more).toEqual([]); expect([out.way, out.house, into.way, into.house]).toEqual(["out", 0, "in", 1]); expect(into.at).toBeGreaterThan(out.at); expect(into.hertz).toBe(out.hertz); expect(out.long).toBeCloseTo(2.8, 6);
  });
  it("are one bow at a time with a rest after it, and of the others a few are drawn and make no sound", () => {
    const crowd = Array.from({ length: 6 }, (_, k) => link(1, k, (k + 1) % 6, { houses: [k, k + 1], far: 1 })), notes = crowd.map((_, k) => note(11 + 0.3 * k, k)), all = strings(piece(...notes), crowd), bows = all.filter(({ silent, way }) => !silent && way === "out"), drawn = all.filter(({ silent }) => silent); expect(bows).toHaveLength(1); expect(drawn).toHaveLength(2); expect(drawn.every(({ loud }) => loud === 0)).toBe(true);
  });
  it("tell of the first between two buildings before any other", () => {
    const made = strings(piece(note(11, 0), note(11.1, 2)), [link(1, 0, 4, { houses: [0, 1] }), link(1, 2, 5, { houses: [2, 3], first: true })]).filter(({ silent }) => !silent); expect(made).toHaveLength(2); expect(made[0].link).toEqual([2, 5]);
  });
  it("lean to what a phrase ends on, by a step at most, and are their own everywhere else", () => {
    // 392 lies two semitones over 349, and a fifth under 587.
    const last = (hertz: number, ends?: true): number => strings(piece({ ...note(11, 0), hertz, ...(ends ? { ends } : {}) }), [link(1, 0, 3)])[0].hertz, off = (a: number, b: number): number => { const up = Math.log2(a / b); return 12 * Math.abs(up - Math.round(up)); };
    expect(off(last(349.2, true), 349.2)).toBeCloseTo(0, 6); expect(off(last(349.2), 392)).toBeCloseTo(0, 6); expect(off(last(587, true), 392)).toBeCloseTo(0, 6);
  });
  it("are as loud as their time, by how much the map moved in it", () => {
    const at = (moved: number[], across: boolean): number => { const made = piece(note(11, 0)); made.score.bars = [0, 10, 20]; made.score.moved = moved; return strings(made, [link(1, 0, 4, across ? { houses: [0, 1] } : {})])[0].loud; }, strong = (loud: number): number => SOFTEST + LOUDER * loud;
    for (const across of [true, false]) { expect(strong(at([1, 0.3, 1], across)) / strong(at([0.3, 1, 0.3], across))).toBeCloseTo(0.3, 6); expect(at([1, 1, 1], across)).toBeCloseTo(strings(piece(note(11, 0)), [link(1, 0, 4, across ? { houses: [0, 1] } : {})])[0].loud, 6); }
  });
  it("are plucked aloud only in the bars in which most moved, and drawn in all of them", () => {
    const at = (moved?: number[]): Note => { const made = piece(note(11, 0)); made.score.bars = [0, 10, 20]; made.score.moved = moved; return strings(made, [link(1, 0, 2)])[0]; }; expect(at([0.3, 1, 0.3]).silent).toBeUndefined(); expect(at([1, 0.9, 1]).silent).toBe(true); expect(at().silent).toBe(true); expect(at([1, 0.9, 1]).link).toEqual([0, 2]);
  });
  it("lean to the chord of their bar where they are held, as far as a file does", () => {
    const made = (reach: number): Piece => { const one = piece(note(11, 0)); one.score.chords = { at: [0, 10, 20], tones: [[300], [440, 300], [587]], reach }; return one; }, across = link(1, 0, 4, { houses: [0, 1] }), off = (a: number, b: number): number => { const up = Math.log2(a / b); return 12 * Math.abs(up - Math.round(up)); };
    expect(off(strings(made(2.1 / 12), [across])[0].hertz, 440)).toBeCloseTo(0, 6); expect(off(strings(made(1 / 12), [across])[0].hertz, 494)).toBeCloseTo(0, 6); expect(off(strings(made(2.1 / 12), [link(1, 0, 4)])[0].hertz, 494), "a pluck is over before it could rub").toBeCloseTo(0, 6);
  });
  it("are as low as what is that large: between the lowest string of a double bass and the highest but one of a cello", () => { for (const far of [0, 0.3, 0.6, 1]) for (const to of [0, 1, 2, 3, 4, 5]) { const { hertz } = strings(piece(note(11, 0)), [link(1, 0, to, { houses: [0, 1], far })])[0]; expect(hertz).toBeGreaterThan(28); expect(hertz).toBeLessThan(210); } });
  it("leave the depth to a package while one is heard, and are drawn beside it", () => {
    const across = link(1, 0, 4, { houses: [0, 1], far: 0.5 }), breath = (at: number): Note => ({ ...note(at), voice: "roots", long: 2 }); expect(strings(piece(breath(10.5), note(11, 0)), [across]).map(({ silent }) => silent)).toEqual([true]); expect(strings(piece(breath(6), note(11, 0)), [across]).map(({ silent }) => silent)).toEqual([undefined, undefined]);
  });
  it("make no sound inside a building until somebody gives them a voice, and are drawn all the same", () => { const { voices, wires } = FIRST, own = withTies(piece(note(11, 0)), [link(1, 0, 2)], file => HERTZ[file], new Map(), { voices, wires }).score.notes.filter(({ voice }) => voice === "wires"); expect(own).toHaveLength(1); expect(own[0].silent).toBe(true); expect(own[0].link).toEqual([0, 2]); });
  it("are pitched by chance there, the same for the same two whenever it is written, or the lower the longer they are", () => {
    const at = (pitch: Wires["pitch"], to: number, far = 0.1): number => strings(piece(note(11, 0)), [link(1, 0, to, { far })], 0.5, { pitch, when: "all" })[0].hertz, all = [1, 2, 3, 4, 5].map(to => at("chance", to)); expect(new Set(all).size).toBe(5); expect([1, 2, 3, 4, 5].map(to => at("chance", to, 0.9))).toEqual(all); for (const hertz of all) { expect(hertz).toBeGreaterThan(470); expect(hertz).toBeLessThan(2610); }
    expect(at("far", 1, 0)).toBeGreaterThan(at("far", 1, 0.5)); expect(at("far", 1, 0.5)).toBeGreaterThan(at("far", 1, 1)); expect(at("far", 1, 0.5)).toBe(at("far", 2, 0.5));
  });
  it("say nothing where the voice is turned down, or where the file was not heard", () => { expect(strings(piece(note(11, 0)), [link(1, 0, 1, { houses: [0, 1] })], 0)).toEqual([]); expect(strings(piece(note(1, 0)), [link(1, 0, 1)])).toEqual([]); });
});
