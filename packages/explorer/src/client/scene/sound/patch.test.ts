import { describe, expect, it } from "vitest";

import { BEGIN, BEGINNINGS, envelope, FILTERS, lasts, patchOf, played, SHAPES, type Oscillator, type Patch } from "./patch";

const RATE = 24000, NONE: Oscillator = { shape: "sine", coarse: 0, fine: 0, loud: 0, phase: 0, width: 0.5 };
const voice = (first: Partial<Oscillator>, more: Partial<Patch> = {}): Patch => ({ ...BEGIN, oscillators: [{ ...NONE, loud: 1, ...first }, NONE, NONE], attack: 0.01, hold: 1, decay: 1, sustain: 1, length: 1, release: 0.05, filter: { ...BEGIN.filter, cutoff: 20000 }, ...more });
/** How much there is at a pitch in the middle of a note. */
const at = (sound: Float32Array, hertz: number): number => { let a = 0, b = 0; const from = 2400, n = 12000; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), turn = 2 * Math.PI * hertz * i / RATE; a += w * sound[from + i] * Math.cos(turn); b += w * sound[from + i] * Math.sin(turn); } return 4 * Math.hypot(a, b) / n; };

describe("a voice built by hand", () => {
  it("has the overtones of its shapes: none in a sine, every other in a square and all in a saw", () => {
    const [sine, square, saw] = (["sine", "square", "saw"] as const).map(shape => played(RATE, voice({ shape }), 200));
    expect(at(sine, 200)).toBeCloseTo(1, 1); expect(at(sine, 400)).toBeLessThan(0.01); expect(at(square, 400) / at(square, 200)).toBeLessThan(0.02); expect(at(square, 600) / at(square, 200)).toBeCloseTo(1 / 3, 1); expect(at(saw, 400) / at(saw, 200)).toBeCloseTo(1 / 2, 1); expect(at(saw, 600) / at(saw, 200)).toBeCloseTo(1 / 3, 1);
  });
  it("puts an oscillator as many semitones and hundredths away as is said", () => { expect(at(played(RATE, voice({ coarse: 12 }), 200), 400)).toBeCloseTo(1, 1); expect(at(played(RATE, voice({ coarse: 7, fine: 50 }), 200), 200 * 2 ** (7.5 / 12))).toBeCloseTo(1, 1); });
  it("comes, stays, falls and dies away when it is told to", () => {
    const one: Patch = { ...BEGIN, attack: 0.1, hold: 0.1, decay: 0.2, sustain: 0.5, length: 1, release: 0.3 }; expect([0, 0.05, 0.1, 0.19].map(t => envelope(one, t))).toEqual([0, 0.5, 1, 1]); expect(envelope(one, 0.9)).toBeCloseTo(0.5, 2); expect(envelope(one, 1.3)).toBeLessThan(0.01); expect(lasts(one)).toBeCloseTo(1.45);
    // With nothing to stay at it is struck, and rings until its decay is over, however short the note is.
    expect(envelope({ ...one, sustain: 0, decay: 2, length: 0.1 }, 1)).toBeGreaterThan(0.1);
  });
  it("lets through what its filter lets through, and rings where that stands", () => {
    const filter = (kind: (typeof FILTERS)[number], resonance = 0.7): Patch => voice({ shape: "saw" }, { filter: { ...BEGIN.filter, kind, cutoff: 1000, resonance } }), share = (patch: Patch, hertz: number): number => { const sound = played(RATE, patch, 200); return at(sound, hertz) / at(sound, 1000); };
    expect(share(filter("low"), 4000)).toBeLessThan(0.05); expect(share(filter("low"), 200)).toBeGreaterThan(3); expect(share(filter("high"), 200)).toBeLessThan(0.3); expect(share(filter("band"), 200)).toBeLessThan(share(filter("low"), 200) / 3); expect(share(filter("low", 12), 200)).toBeLessThan(share(filter("low"), 200) / 5);
  });
  it("begins and ends in silence, is as loud as any other, and holds no number that is none, whatever is turned to its end", () => {
    const wild: Patch[] = SHAPES.flatMap(shape => FILTERS.map((kind): Patch => ({ ...voice({ shape, coarse: 24, width: 0.03 }), attack: 0, hold: 0, decay: 0.005, release: 0.005, sustain: 0, filter: { kind, cutoff: 20, resonance: 24, track: 1, push: 6, fall: 0.005 }, shake: 200, rate: 20 })));
    for (const patch of [...wild, ...Object.values(BEGINNINGS)]) for (const hertz of [42, 440, 5300]) { const sound = played(RATE, patch, hertz); expect(sound.every(Number.isFinite)).toBe(true); expect(Math.abs(sound[0]) + Math.abs(sound.at(-1)!)).toBe(0); expect(sound.reduce((most, v) => Math.max(most, Math.abs(v)), 0)).toBeLessThanOrEqual(1.0001); }
  });
  it("slides into its pitch when it is told to, and has settled there", () => { const slid = played(RATE, voice({}, { bend: -1200, settle: 0.05 }), 400); expect(at(slid, 400)).toBeGreaterThan(0.9); let early = 0; for (let i = 1; i < 240; i++) if (slid[i - 1] < 0 && slid[i] >= 0) early++; expect(early).toBeLessThan(3.6); });
  it("has a flute whose breath sounds at its own pitch and hardly beside it", () => { const flute = played(RATE, BEGINNINGS["Pan flute"], 330), noise = [1.7, 2.3, 2.7].map(k => at(flute, 330 * k)); expect(at(flute, 330)).toBeGreaterThan(6 * Math.max(...noise)); });
  it("takes from what is pasted what makes sense, and nothing else", () => {
    expect(patchOf(null)).toEqual(BEGIN); expect(patchOf(JSON.parse(JSON.stringify(BEGIN)))).toEqual(BEGIN);
    const odd = patchOf({ attack: "soon", decay: 1e9, oscillators: [{ shape: "bagpipe", loud: 7 }], filter: { cutoff: NaN, kind: "band" } }); expect(odd.attack).toBe(BEGIN.attack); expect(odd.decay).toBe(6); expect(odd.oscillators[0]).toEqual({ ...NONE, loud: 1 }); expect(odd.oscillators[1].loud).toBe(0); expect(odd.filter).toEqual({ ...BEGIN.filter, kind: "band" });
  });
});
