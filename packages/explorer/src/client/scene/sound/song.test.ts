import { describe, expect, it } from "vitest";

import type { SceneData } from "../payload";
import type { Note } from "./cadence";
import { heardIn } from "./heard";
import { matterOf } from "./matter";
import { packed, REACH } from "./mixer";
import { RATE } from "./mp3";
import { FIRST } from "./piece";
import { recorded, Recording, STRETCH } from "./recording";
import { seatsOf, songOf, takeOf } from "./song";
import { writer } from "./written";

const DAY = 864e5, paths = ["shop/a.ts", "shop/b.ts", "bank/c.ts", "bank/d.ts"], at = (spots: number[]): string => btoa(String.fromCharCode(...new Uint8Array(Int16Array.from(spots).buffer)));
/** A shop in the west and a bank in the east, and a year and a half of changes: first in the shop, then in the bank, which comes to use the shop. */
const data = {
  title: "A town: east/west", regions: [], trips: [], paths, files: paths.map((path, i) => [path, "implementation", 1, [], i === 2 ? [0] : i === 1 ? [0] : [], "", -1, 0, [0, 0, 0]]),
  roads: [{ from: "bank", to: "shop", kind: "call" }], systems: [0, 1].map(house => ({ name: ["shop", "bank"][house], sealed: false, form: "box", box: [300 * house, 0, 100, 100, 100, 0], windows: [], nest: { p: ["shop", "bank"][house], n: "", h: 1, r: 10, c: 2, u: [[-5, 0, 0, 1, 2 * house], [5, 0, 0, 1, 2 * house + 1]] }, fine: 0.01, days: Array.from({ length: 80 }, () => ({ at: at([-500, 0, 0, 500, 0, 0]), room: 1 })) })),
  days: Array.from({ length: 80 }, (_, i) => ({ name: "", at: Date.UTC(2025, 0, 7) + 7 * i * DAY, came: i ? i === 40 ? [3] : [] : [0, 1, 2], left: [], changed: [], uses: i ? i === 40 ? [[3, 2], [2, 0]] : [] : [[1, 0]] })),
  moments: Array.from({ length: 80 }, (_, i) => ({ at: Date.UTC(2025, 0, 6, 12) + 7 * i * DAY, came: i ? i === 40 ? [3] : [] : [0, 1, 2], changed: i ? i < 40 ? [i % 2] : [2] : [], left: [], lines: i && i !== 40 ? [30] : i ? [90, 30] : [200, 100, 5] }))
} as unknown as SceneData;
const HOW = { ...FIRST, reach: REACH }, power = (x: Float32Array): number => x.reduce((sum, v) => sum + v * v, 0);

describe("all there is to hear of a scene", () => {
  const matter = matterOf(data);
  it("is taken from its data alone: who stands where, what was done when, and what came to use what", () => {
    expect([...matter.houseBy]).toEqual([0, 0, 1, 1]); expect(matter.slices.flat()).toEqual(matter.moments.map((_, k) => k)); expect(matter.slices.length).toBe(80);
    // What was there on the first day is no news. Of two in one building it is told how far they are apart in their room, of two buildings how far those are on the board.
    expect(matter.links.map(({ slice, from, to, houses, first, far }) => [slice, from, to, houses, first, +far.toFixed(2)])).toEqual([[40, 3, 2, [1, 1], false, 0.59], [40, 2, 0, [1, 0], true, 1]]);
  });
});
describe("a project whose files are all of one size", () => { it("has a measure for how much one of them was larger once", () => { for (const { size, ball } of heardIn(data).values()) { expect(size).toBe(0); expect(ball).toBeLessThanOrEqual(2); } }); });
describe("notes that were found ahead of time", () => {
  const pitches = [0, 1, 2, 3].map(file => [file, 1 + file / 12] as const), matter = { ...matterOf(data), pitches }, heard = (steps: readonly number[]): number[] => [...writer(matter)({ id: 0, settings: { ...FIRST, steps }, speed: "each", retune: true }).answer.pitches];
  it("are taken for the tuning a map begins with, and for no other, whoever asks first", () => { expect(heard(FIRST.steps!)).toEqual(pitches.map(([, pitch]) => pitch)); const other = heard([0, 4, 6, 7, 11]); for (const pitch of other) expect([0, 4, 6, 7, 11]).toContain(Math.round(12 * pitch) % 12); });
});
describe("a history as a song", () => {
  const matter = matterOf(data), write = writer(matter), written = write({ id: 0, settings: FIRST, speed: "each", retune: false }), song = songOf(data, matter, written, { ...HOW, volume: 0.1, reach: { low: 500, high: 4200 } });
  it("is called after its span, in letters that every disk takes, and says what each of its chapters is about", () => { expect(song.name).toBe("A town east west 2025-01 to 2026-07 each"); expect(song.tags.title).toBe("A town: east/west, January 2025 to July 2026"); expect(song.tags.chapters.map(({ name }) => name.split(": ")[1])[0]).toBe("shop"); expect(song.tags.chapters.at(-1)!.name).toContain("bank"); });
  it("sounds as it was written, whatever speakers and whatever volume whoever made it has", () => { expect(song.how.reach).toEqual(REACH); expect(song.how.volume).toBe(1); });
  it("puts what stands in the west to the left and in the east to the right, and a building that stands alone in the middle", () => {
    const seats = seatsOf([{ east: 0, south: 0 }, null, { east: 300, south: 0 }]); expect(seats[0]!.at).toBe(-seats[2]!.at); expect(seats[0]!.at).toBeLessThan(-0.5); expect(seats[1]).toBeNull(); expect(seatsOf([null, { east: 70, south: 9 }])[1]).toEqual({ at: 0, wide: 0.8 });
    const note = (file: number): Note => ({ at: 0.1, hertz: 330, voice: "code", loud: 0.5, side: [0, 0], how: "changed", files: [file] }), heard = (file: number): [number, number] => { const [l, r] = new Recording(packed({ notes: [note(file)], rings: [] }, one => matter.houseBy[one]), 1, { ...HOW, room: 0 }, song.seats).next()!; return [power(l), power(r)]; }, [west, east] = [heard(0), heard(2)]; expect(west[0]).toBeGreaterThan(4 * west[1]); expect(east[1]).toBeGreaterThan(4 * east[0]); expect(west[0] + west[1]).toBeCloseTo(east[0] + east[1], 4);
  });
  it("lasts until the last note has died away, and no longer", () => {
    const one: Note = { at: 0.2, hertz: 220, voice: "code", loud: 0.9, side: [0, 0], how: "changed", files: [0] }, mix = new Recording(packed({ notes: [one], rings: [] }, () => 0), 0.5, HOW, song.seats), all: number[] = []; for (let sides = mix.next(); sides; sides = mix.next()) all.push(Math.max(...sides.map(side => side.reduce((most, v) => Math.max(most, Math.abs(v)), 0)))); const long = all.length * STRETCH / RATE; expect(long).toBeGreaterThan(2.5); expect(long).toBeLessThan(8); expect(all.at(-1)!).toBeLessThan(0.001 * mix.peak); expect(all.at(-2)!).toBeGreaterThanOrEqual(0.001 * mix.peak);
  });
  it("is the same file whoever asks for it, and says how far it is", () => {
    const short = { ...song, piece: { ...song.piece, score: { ...song.piece.score, notes: song.piece.score.notes.slice(0, 2), length: 1 } }, how: { ...song.how, room: 0 } }, make = (): { shares: number[]; file: Buffer } => { const more = recorded(takeOf(short)), shares: number[] = []; for (;;) { const step = more.next(); if (step.done) return { shares, file: Buffer.concat(step.value) }; shares.push(step.value); } }, one = make(); expect(make().file.equals(one.file)).toBe(true); expect(one.shares).toEqual([...one.shares].sort((a, b) => a - b)); expect(one.shares.at(-1)).toBe(1);
  });
});
