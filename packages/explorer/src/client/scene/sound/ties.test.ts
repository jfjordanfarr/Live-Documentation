import { describe, expect, it } from "vitest";

import type { Note } from "./cadence";
import type { Piece } from "./estate";
import { strungAt, withTies, type Link } from "./ties";

const note = (at: number, ...files: number[]): Note => ({ at, hertz: 220, voice: "code", loud: 0.5, side: [0, 0], how: "changed", files }), HERTZ = [110, 220, 330, 392, 494, 587];
const piece = (...notes: Note[]): Piece => ({ score: { notes, rings: [], starts: [], ends: [], length: 40, pulse: [] }, slices: [0, 10, 20, 30], told: [], strokes: notes.length, changes: 1 });
const link = (slice: number, from: number, to: number, more: Partial<Link> = {}): Link => ({ slice, from, to, houses: [0, 0], far: 0.1, first: false, ...more });
const strings = (made: Piece, links: Link[], loud = 0.5): Note[] => withTies(made, links, file => HERTZ[file], new Map(), loud).score.notes.filter(({ voice }) => voice === "ties");

describe("new connections, for the ear", () => {
  it("are one pluck just after the file that reaches out is struck, however many it reaches for: that of the farthest", () => {
    const [one, ...more] = strings(piece(note(1, 0), note(11, 0), note(12, 1)), [link(1, 0, 1), link(1, 0, 2, { far: 0.8 }), link(1, 0, 3, { far: 0.3 })]); expect(more).toEqual([]); expect(one.at).toBeCloseTo(11.07, 6); expect(one.link).toEqual([0, 2]); expect(one.long).toBeUndefined(); expect(one.house).toBe(0);
  });
  it("have the note of the file that is used, the lower the farther it is", () => {
    const pitch = (far: number): number => strings(piece(note(11, 0)), [link(1, 0, 2, { far })])[0].hertz; for (const far of [0, 0.5, 1]) { const octaves = Math.log2(pitch(far) / HERTZ[2]); expect(octaves).toBeCloseTo(Math.round(octaves), 6); } expect(pitch(0)).toBeGreaterThan(pitch(0.6)); expect(pitch(0.6)).toBeGreaterThan(pitch(1));
    expect(strungAt(330, 0, [1175, 220])).toBe(1320); expect(strungAt(330, 1, [1175, 220])).toBe(165);
  });
  it("are bowed from building to building: out of the one, and then into the other", () => {
    const [out, into, ...more] = strings(piece(note(11, 0)), [link(1, 0, 4, { houses: [0, 1], far: 0.5 })]); expect(more).toEqual([]); expect([out.way, out.house, into.way, into.house]).toEqual(["out", 0, "in", 1]); expect(into.at).toBeGreaterThan(out.at); expect(into.hertz).toBe(out.hertz); expect(out.long).toBeCloseTo(2.2, 6);
  });
  it("are cut short where one of their files is struck again, and are never more than three bows at once", () => {
    expect(strings(piece(note(11, 0), note(12, 4)), [link(1, 0, 4, { houses: [0, 1], far: 1 })])[0].long).toBeCloseTo(0.95, 6);
    const crowd = Array.from({ length: 6 }, (_, k) => link(1, k, (k + 1) % 6, { houses: [k, k + 1], far: 1 })), notes = crowd.map((_, k) => note(11 + 0.3 * k, k)), bows = strings(piece(...notes), crowd).filter(({ way }) => way === "out"); expect(bows.length).toBeGreaterThan(0); for (const one of bows) expect(bows.filter(other => other.at <= one.at && other.at + other.long! > one.at).length).toBeLessThanOrEqual(3);
  });
  it("tell of the first between two buildings before any other", () => {
    const made = strings(piece(note(11, 0), note(11.1, 2)), [link(1, 0, 4, { houses: [0, 1] }), link(1, 2, 5, { houses: [2, 3], first: true })]); expect(made).toHaveLength(2); expect(made[0].link).toEqual([2, 5]);
  });
  it("lean to what a phrase ends on, by a step at most, and are their own everywhere else", () => {
    // 392 lies two semitones over 349, and a fifth under 587.
    const last = (hertz: number, ends?: true): number => strings(piece({ ...note(11, 0), hertz, ...(ends ? { ends } : {}) }), [link(1, 0, 3)])[0].hertz, off = (a: number, b: number): number => { const up = Math.log2(a / b); return 12 * Math.abs(up - Math.round(up)); };
    expect(off(last(349.2, true), 349.2)).toBeCloseTo(0, 6); expect(off(last(349.2), 392)).toBeCloseTo(0, 6); expect(off(last(587, true), 392)).toBeCloseTo(0, 6);
  });
  it("say nothing where the voice is turned down, or where the file was not heard", () => { expect(strings(piece(note(11, 0)), [link(1, 0, 1)], 0)).toEqual([]); expect(strings(piece(note(1, 0)), [link(1, 0, 1)])).toEqual([]); });
});
