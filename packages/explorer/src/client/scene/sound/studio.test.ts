import { describe, expect, it } from "vitest";

import { Filter, passing, Room, Spectrum } from "./studio";

let seed = 1; const noise = (n: number): Float32Array => Float32Array.from({ length: n }, () => { seed = Math.imul(seed, 1103515245) + 12345 | 0; return seed / 2 ** 31; });

describe("what a browser does to sound, done without one", () => {
  it("takes a sound apart into its pitches as the definition says", () => {
    const n = 16, re = Float64Array.from(noise(n)), im = Float64Array.from(noise(n)), was = [...re], other = [...im], turn = new Spectrum(n); turn.go(re, im);
    for (let k = 0; k < n; k++) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = -2 * Math.PI * k * i / n; a += was[i] * Math.cos(w) - other[i] * Math.sin(w); b += was[i] * Math.sin(w) + other[i] * Math.cos(w); } expect(re[k]).toBeCloseTo(a, 9); expect(im[k]).toBeCloseTo(b, 9); }
  });
  it("answers as a room does: every sample calls back the whole knock, each side its own, over as many stretches as it lasts", () => {
    const block = 64, knock = [noise(150), noise(150)] as [Float32Array, Float32Array], l = noise(5 * block), r = noise(5 * block), room = new Room(44100, knock, block), out = [l.slice(), r.slice()]; for (let at = 0; at < l.length; at += block) room.run(out[0].subarray(at, at + block), out[1].subarray(at, at + block));
    const loud = 0.00125 / Math.sqrt([...knock[0], ...knock[1]].reduce((sum, v) => sum + v * v, 0) / 300); [l, r].forEach((side, c) => { let worst = 0; for (let i = 0; i < side.length; i++) { let sum = 0; for (let k = 0; k < 150 && k <= i; k++) sum += side[i - k] * knock[c][k]; worst = Math.max(worst, Math.abs(out[c][i] - sum * loud)); } expect(worst).toBeLessThan(1e-8); });
  });
  it("lets through what is on its side and holds back what is not, however it is cut", () => {
    const rate = 8000, tone = (hertz: number): Float32Array => Float32Array.from({ length: rate }, (_, i) => Math.sin(2 * Math.PI * hertz * i / rate)), much = (x: Float32Array): number => Math.sqrt(x.subarray(rate / 2).reduce((sum, v) => sum + v * v, 0) / (rate / 2) * 2);
    const low = passing(rate, "low", 300, 0); expect(much(new Filter(low).run(tone(30)))).toBeCloseTo(1, 1); expect(much(new Filter(low).run(tone(3000)))).toBeLessThan(0.01); expect(much(new Filter(passing(rate, "high", 300, 0)).run(tone(30)))).toBeLessThan(0.02);
    const whole = new Filter(low).run(tone(200)), cut = tone(200), filter = new Filter(low); filter.run(cut.subarray(0, 333)); filter.run(cut.subarray(333)); expect(cut).toEqual(whole);
  });
});
