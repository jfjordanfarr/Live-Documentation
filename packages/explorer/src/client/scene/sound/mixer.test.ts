import { describe, expect, it } from "vitest";

import { FLAT, through } from "./bands";
import type { Note } from "./cadence";
import { Mixer, packed, REACH, within, writtenOut, type Playing, type Strip } from "./mixer";
import { BEGIN } from "./patch";
import { answer, ask, FIRST, settingsOf, withRoots, type Turning } from "./piece";

const RATE = 8000, HOW: Playing = { voices: FIRST.voices, reach: REACH, echo: 0 }, note = (at: number, more: Partial<Note> = {}): Note => ({ at, hertz: 220, voice: "code", loud: 0.5, side: [0, 0], how: "changed", files: [0], ...more });
const power = (list: Float32Array): number => list.reduce((sum, v) => sum + v * v, 0) / list.length;
/** The whole of a piece in stretches of so many samples, for one building. */
function whole(notes: Note[], stretch: number, long: number, house = 0, most = Infinity): Float32Array { const mixer = new Mixer(RATE, packed({ notes, rings: [] }, file => file), HOW, Infinity), out = new Float32Array(long); mixer.seek(0, HOW, false); for (let at = 0; at < long; at += stretch) { const n = Math.min(stretch, long - at), strip = mixer.next(n, most).find((one: Strip) => one.house === house); if (strip) out.set(strip.all, at); } return out; }

describe("the mixer", () => {
  const some = [note(0.01), note(0.2, { hertz: 330 }), note(0.31, { how: "came", hertz: 110 }), note(0.5, { how: "left", hertz: 440 })];
  it("makes the same sound however it is cut", () => {
    const one = whole(some, 12000, 12000), many = whole(some, 777, 12000); let worst = 0; for (let i = 0; i < one.length; i++) worst = Math.max(worst, Math.abs(one[i] - many[i])); expect(power(one)).toBeGreaterThan(1e-5); expect(worst).toBeLessThan(1e-6);
  });
  it("keeps buildings apart, and says nothing of one in which nothing sounds", () => {
    const mixer = new Mixer(RATE, packed({ notes: [note(0, { files: [3] })], rings: [] }, file => file), HOW, Infinity); mixer.seek(0, HOW, false); expect(mixer.next(800).map(strip => strip.house)).toEqual([3]);
  });
  it("goes on in the middle of notes that still sound, or begins fresh", () => {
    const from = 4000, all = whole(some, 12000, 12000), mixer = new Mixer(RATE, packed({ notes: some, rings: [] }, file => file), HOW, Infinity); mixer.seek(from, HOW, true); const on = mixer.next(1000)[0].all; let worst = 0; for (let i = 0; i < 1000; i++) worst = Math.max(worst, Math.abs(on[i] - all[from + i])); expect(worst).toBeLessThan(1e-6);
    mixer.seek(2 * RATE, HOW, false); expect(mixer.next(100)).toEqual([]);
  });
  it("lets the softest go where there are more than it can do, and keeps the loud", () => {
    const crowd = [note(0, { loud: 1, hertz: 200 }), ...Array.from({ length: 60 }, (_, i) => note(0, { loud: 0, hertz: 300 + i }))], mixer = new Mixer(RATE, packed({ notes: crowd, rings: [] }, () => 0), HOW, Infinity); mixer.seek(0, HOW, false); mixer.next(400, 5); expect(mixer.dropped).toBe(56); mixer.next(400, 5); expect(mixer.sounding).toBe(5);
  });
  it("tells from which way each note comes, so that whoever turns round hears it from the other side", () => {
    const mixer = new Mixer(RATE, packed({ notes: [note(0, { side: [1, 0] }), note(0, { side: [0, -0.5], hertz: 330 })], rings: [] }, () => 0), HOW, Infinity); mixer.seek(0, HOW, false); const [{ all, east, south }] = mixer.next(2000), one = (more: Partial<Note>): Float32Array => { const alone = new Mixer(RATE, packed({ notes: [note(0, more)], rings: [] }, () => 0), HOW, Infinity); alone.seek(0, HOW, false); return alone.next(2000)[0].all; }, a = one({}), b = one({ hertz: 330 });
    for (const i of [300, 900, 1700]) { expect(all[i]).toBeCloseTo(a[i] + b[i], 5); expect(east[i]).toBeCloseTo(a[i], 5); expect(south[i]).toBeCloseTo(-0.5 * b[i], 5); }
  });
  it("plays a voice that was built by hand, and one that is silent not at all", () => {
    const own = { ...FIRST.voices, code: { sound: "Own" as const, loud: 1, patch: { ...BEGIN, oscillators: [{ ...BEGIN.oscillators[0], shape: "saw" as const }, BEGIN.oscillators[1], BEGIN.oscillators[2]] as typeof BEGIN.oscillators } } }, at = (voices: typeof own, more: Partial<Note> = {}): number => { const mixer = new Mixer(RATE, packed({ notes: [note(0, more)], rings: [] }, () => 0), { ...HOW, voices }, Infinity); mixer.seek(0, { ...HOW, voices }, false); return power(mixer.next(4000)[0]?.all ?? new Float32Array(1)); };
    expect(at(own)).toBeGreaterThan(1e-5); expect(at(own)).not.toBeCloseTo(at({ ...own, ...FIRST.voices } as typeof own), 6); expect(at(own, { voice: "unread" })).toBe(0); expect(at(own, { voice: "roots", files: [], house: 0 })).toBeGreaterThan(0);
  });
  it("leaves everything else as it was where the voice of a hidden kind is mute", () => {
    const crowd = [...some, note(0.05, { voice: "words", hertz: 262 }), note(0.33, { voice: "words", hertz: 524, how: "came" })], play = (notes: Note[], voices: Playing["voices"]): Float32Array => { const how = { ...HOW, voices }, mixer = new Mixer(RATE, packed({ notes, rings: [] }, () => 0), how, Infinity); mixer.seek(0, how, false); return mixer.next(9000)[0].all; };
    expect(play(crowd, { ...FIRST.voices, words: { ...FIRST.voices.words, loud: 0 } })).toEqual(play(some, FIRST.voices)); expect(power(play(crowd, FIRST.voices))).toBeGreaterThan(power(play(some, FIRST.voices)));
  });
  it("puts what somebody's speakers cannot play as many octaves up or down as it takes, and leaves the rest", () => {
    const small = { low: 200, high: 4200 }; expect(within(small, 41.7)).toBeCloseTo(41.7 * 8, 6); expect(within(small, 5300)).toBeCloseTo(2650, 6); expect(within(small, 200)).toBe(200); expect(within(small, 4200)).toBe(4200); expect(within(REACH, 41.7)).toBe(41.7);
    for (let f = 20; f < 16000; f *= 1.13) { const put = within({ low: 500, high: 2000 }, f), octaves = Math.log2(put / f); expect(put).toBeGreaterThan(499); expect(put).toBeLessThan(2003); expect(octaves).toBeCloseTo(Math.round(octaves), 6); }
  });
  it("writes a note out from nothing to nothing, at its pitch", () => {
    const out = writtenOut(RATE, "Pure", 200); expect(Math.abs(out[0])).toBeLessThan(0.05); expect(Math.abs(out.at(-1)!)).toBeLessThan(1e-3); expect(Math.max(...out)).toBeLessThanOrEqual(1); let crossings = 0; for (let i = 1001; i < 5001; i++) if (out[i - 1] < 0 && out[i] >= 0) crossings++; expect(crossings).toBeGreaterThan(98); expect(crossings).toBeLessThan(102);
  });
});

describe("three bands", () => {
  const rate = 44100, tone = (hertz: number): Float32Array => Float32Array.from({ length: rate }, (_, i) => Math.sin(2 * Math.PI * hertz * i / rate)), gain = (hertz: number, bands: Partial<typeof FLAT>): number => 10 * Math.log10(power(through(tone(hertz), rate, { ...FLAT, ...bands }).subarray(rate / 2)) / power(tone(hertz).subarray(rate / 2)));
  it("give and take as many decibels as they say, where they say it", () => {
    expect(gain(30, { low: 9 })).toBeCloseTo(9, 0); expect(gain(2000, { low: 9 })).toBeCloseTo(0, 1); expect(gain(14000, { high: -12 })).toBeCloseTo(-12, 0); expect(gain(300, { high: -12 })).toBeCloseTo(0, 1); expect(gain(1000, { middle: 6, at: 1000 })).toBeCloseTo(6, 1); expect(gain(8000, { middle: 6, at: 500 })).toBeCloseTo(0, 0);
  });
  it("leave a note alone where nothing is turned", () => { expect(through(tone(440), rate, FLAT)).toEqual(tone(440)); });
});

describe("a note that is only drawn", () => { it("is no part of what is played", () => { const { notes } = packed({ notes: [note(1), { ...note(2), silent: true as const }, note(3)], rings: [] }, () => 0); expect([...notes.at]).toEqual([1, 3]); }); });
describe("the settings", () => {
  it("take what was kept before there was all that there is now, and fill in the rest", () => {
    const old = JSON.parse('{"by":"file","voices":{"code":{"sound":"Steel","loud":0.5},"words":{"sound":"Kazoo","loud":-3}},"air":{"loud":2,"rush":1,"bright":1},"pace":2}') as Parameters<typeof settingsOf>[0], all = settingsOf(old);
    expect(all.voices.code).toEqual({ sound: "Vibraphone", loud: 0.5 }); expect(all.voices.words).toEqual(FIRST.voices.words); expect(all.voices.roots).toEqual(FIRST.voices.roots); expect(all.voices.ties).toEqual(FIRST.voices.ties); expect(all.air.loud).toBe(2); expect(all.air.cutoff).toBe(FIRST.air.cutoff); expect(all.pace).toBe(2); expect(settingsOf(JSON.parse(JSON.stringify(FIRST)) as typeof FIRST)).toEqual(FIRST);
    expect(settingsOf({ bright: 0.5 }).bands).toEqual({ ...FLAT, high: -12 });
  });
  it("are never such that no piece can be written with them, whatever somebody pastes", () => {
    const odd = JSON.parse('{"by":"smell","loudBy":7,"steps":"dorian","pace":"fast","middle":null,"range":{"octaves":0,"lowest":0},"pulls":{"use":"x"},"form":{"swing":"x","full":null},"figures":{"way":"sideways","give":[]},"air":{"kind":"gas","loud":"loud"}}') as Parameters<typeof settingsOf>[0], all = settingsOf(odd);
    expect(all).toEqual({ ...FIRST, range: { octaves: 1, lowest: 15 } }); for (const pace of [0, -1, 1e9]) expect(settingsOf({ pace }).pace).toBeGreaterThan(0); expect(settingsOf({ steps: [7, 0, 7, 3.5, 99] }).steps).toEqual([0, 7]); expect(settingsOf({ steps: null }).steps).toBeNull();
  });
});
describe("what a system stands on, for the ear", () => {
  const piece = (): Parameters<typeof withRoots>[0] => ({ score: { notes: [note(0.6), note(3)], rings: [], starts: [], ends: [], length: 6, pulse: [] }, slices: [0.6, 2, 3], told: [], strokes: 2, changes: 2 }), heard = answer(ask(new Map(), [], FIRST)), turnings: Turning[] = [{ slice: 1, house: 2, weight: 1, loud: 1, how: "came" }, { slice: 1, house: 2, weight: 0, loud: 0.5, how: "left" }, { slice: 2, house: 0, weight: 1, loud: 1, how: "changed" }, { slice: 2, house: 0, weight: 0.4, loud: 1, how: "changed" }], loud = { ...FIRST, voices: { ...FIRST.voices, roots: { ...FIRST.voices.roots, loud: 1 } } };
  it("adds nothing where it is turned down", () => { expect(withRoots(piece(), turnings, { ...loud, voices: { ...loud.voices, roots: { ...FIRST.voices.roots, loud: 0 } } }, heard).score.notes).toHaveLength(2); });
  it("is one breath where its day begins and under its building, that of the package which brings the most, and always the same note", () => {
    const { notes } = withRoots(piece(), turnings, loud, heard).score, roots = notes.filter(({ voice }) => voice === "roots"); expect(notes.map(({ at }) => at)).toEqual([...notes.map(({ at }) => at)].sort((a, b) => a - b)); expect(roots.map(({ at, house, how, way }) => [at, house, how, way])).toEqual([[2, 2, "came", undefined]]);
    const other = withRoots(piece(), [{ slice: 2, house: 2, weight: 1, loud: 0.2, how: "left" }], loud, heard).score.notes.find(({ voice }) => voice === "roots")!; expect(other.hertz).toBe(roots[0].hertz); expect(other.way).toBe("out"); const small = withRoots(piece(), [{ slice: 1, house: 2, weight: 0.1, loud: 1, how: "came" }], loud, heard).score.notes.find(({ voice }) => voice === "roots")!; expect(small.hertz).toBeGreaterThan(roots[0].hertz); expect(small.long).toBeLessThan(roots[0].long!);
  });
  it("says nothing of a package that is only at another version", () => { expect(withRoots(piece(), [0, 1, 2].map((slice): Turning => ({ slice, house: 1, weight: 0.5, loud: 1, how: "changed" })), loud, heard).score.notes.filter(({ voice }) => voice === "roots")).toEqual([]); });
  it("is heard from one building at a time, with a rest after it, the largest first", () => {
    const many = Array.from({ length: 8 }, (_, house): Turning => ({ slice: house % 3, house, weight: house / 8, loud: 1, how: "came" })), breaths = withRoots(piece(), many, loud, heard).score.notes.filter(({ voice }) => voice === "roots"); expect(breaths.map(({ house }) => house)).toEqual([7]);
    const far = { ...piece(), slices: [0.6, 20, 40] }; expect(withRoots(far, many, loud, heard).score.notes.filter(({ voice }) => voice === "roots").map(({ house }) => house)).toEqual([6, 7, 5]);
  });
});
