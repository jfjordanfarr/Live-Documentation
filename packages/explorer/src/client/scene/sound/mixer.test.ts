import { describe, expect, it } from "vitest";

import type { Note } from "./cadence";
import { Mixer, packed, writtenOut, type Strip } from "./mixer";
import { FIRST } from "./piece";

const RATE = 8000, note = (at: number, more: Partial<Note> = {}): Note => ({ at, hertz: 220, voice: "code", loud: 0.5, side: 0, how: "changed", files: [0], ...more });
const power = (list: Float32Array): number => list.reduce((sum, v) => sum + v * v, 0) / list.length;
/** The whole of a piece in stretches of so many samples, for one building. */
function whole(notes: Note[], stretch: number, long: number, house = 0, most = Infinity): Float32Array { const mixer = new Mixer(RATE, packed({ notes, rings: [] }, file => file), FIRST.voices), out = new Float32Array(long); mixer.seek(0, FIRST.voices, false); for (let at = 0; at < long; at += stretch) { const n = Math.min(stretch, long - at), strip = mixer.next(n, most).find((one: Strip) => one.house === house); if (strip) out.set(strip.left, at); } return out; }

describe("the mixer", () => {
  const some = [note(0.01), note(0.2, { hertz: 330 }), note(0.31, { how: "came", hertz: 110 }), note(0.5, { how: "left", hertz: 440 })];
  it("makes the same sound however it is cut", () => {
    const one = whole(some, 12000, 12000), many = whole(some, 777, 12000); let worst = 0; for (let i = 0; i < one.length; i++) worst = Math.max(worst, Math.abs(one[i] - many[i])); expect(power(one)).toBeGreaterThan(1e-5); expect(worst).toBeLessThan(1e-6);
  });
  it("keeps buildings apart, and says nothing of one in which nothing sounds", () => {
    const mixer = new Mixer(RATE, packed({ notes: [note(0, { files: [3] })], rings: [] }, file => file), FIRST.voices); mixer.seek(0, FIRST.voices, false); expect(mixer.next(800).map(strip => strip.house)).toEqual([3]);
  });
  it("goes on in the middle of notes that still sound, or begins fresh", () => {
    const from = 4000, all = whole(some, 12000, 12000), mixer = new Mixer(RATE, packed({ notes: some, rings: [] }, file => file), FIRST.voices); mixer.seek(from, FIRST.voices, true); const on = mixer.next(1000)[0].left; let worst = 0; for (let i = 0; i < 1000; i++) worst = Math.max(worst, Math.abs(on[i] - all[from + i])); expect(worst).toBeLessThan(1e-6);
    mixer.seek(2 * RATE, FIRST.voices, false); expect(mixer.next(100)).toEqual([]);
  });
  it("lets the softest go where there are more than it can do, and keeps the loud", () => {
    const crowd = [note(0, { loud: 1, hertz: 200 }), ...Array.from({ length: 60 }, (_, i) => note(0, { loud: 0, hertz: 300 + i }))], mixer = new Mixer(RATE, packed({ notes: crowd, rings: [] }, () => 0), FIRST.voices); mixer.seek(0, FIRST.voices, false); mixer.next(400, 5); expect(mixer.dropped).toBe(56); mixer.next(400, 5); expect(mixer.sounding).toBe(5);
  });
  it("writes a note out from nothing to nothing, at its pitch", () => {
    const out = writtenOut(RATE, "Pure", 200); expect(Math.abs(out[0])).toBeLessThan(0.05); expect(Math.abs(out.at(-1)!)).toBeLessThan(1e-3); expect(Math.max(...out)).toBeLessThanOrEqual(1); let crossings = 0; for (let i = 1001; i < 5001; i++) if (out[i - 1] < 0 && out[i] >= 0) crossings++; expect(crossings).toBeGreaterThan(98); expect(crossings).toBeLessThan(102);
  });
});
