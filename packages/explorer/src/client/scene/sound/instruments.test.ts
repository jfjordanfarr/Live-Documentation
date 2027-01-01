import { describe, expect, it } from "vitest";

import { INSTRUMENTS, playedOn, type Instrumental, type Manner } from "./instruments";

const RATE = 22050, HOW: Manner = { hard: 0.5, long: 0 }, play = (name: Instrumental, hertz: number, more: Partial<Manner> = {}): Float32Array => playedOn(RATE, name, hertz, { ...HOW, ...more });
const power = (list: Float32Array): number => list.reduce((sum, v) => sum + v * v, 0) / Math.max(1, list.length);
/** How much there is of one frequency in the first half second after the stroke. */
function much(list: Float32Array, hertz: number): number { const from = Math.round(0.02 * RATE), n = Math.min(list.length - from, RATE / 2); let x = 0, y = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n), turn = 2 * Math.PI * hertz * i / RATE; x += w * list[from + i] * Math.cos(turn); y += w * list[from + i] * Math.sin(turn); } return Math.hypot(x, y); }
/** How well a sound repeats itself after so many seconds. */
function again(list: Float32Array, seconds: number): number { const lag = seconds * RATE, k = Math.floor(lag), f = lag - k, from = Math.round(0.3 * RATE), n = Math.round(0.3 * RATE); let xy = 0, xx = 0, yy = 0; for (let i = from; i < from + n; i++) { const a = list[i], b = list[i + k] * (1 - f) + list[i + k + 1] * f; xy += a * b; xx += a * a; yy += b * b; } return xy / Math.sqrt(xx * yy); }
/** How bright it is: the share of what changes fast. */
function bright(list: Float32Array): number { let fast = 0, all = 0; for (let i = 1; i < list.length; i++) { fast += (list[i] - list[i - 1]) ** 2; all += list[i] ** 2; } return fast / all; }
const NAMES = Object.values(INSTRUMENTS).flat();

describe("the instruments", () => {
  it("all play, from a soft edge until nothing is left, as low and as high as notes go", () => {
    for (const name of NAMES) for (const hertz of [41.7, 220, 1175, 4200]) for (const long of [0, 0.6]) {
      const out = play(name, hertz, { long }), peak = out.reduce((most, v) => Math.max(most, Math.abs(v)), 0), what = `${name} at ${hertz}`; expect(Number.isFinite(peak), what).toBe(true); expect(peak, what).toBeGreaterThan(0.03); expect(peak, what).toBeLessThan(1.6); expect(Math.abs(out[0]) / peak, what).toBeLessThan(0.02); expect(Math.abs(out.at(-1)!) / peak, what).toBeLessThan(0.01); expect(out.length / RATE, what).toBeLessThan(5);
    }
  });
  it("are in tune: what is struck has its lowest overtone on the note, and what is held swings that often", () => {
    for (const name of INSTRUMENTS.Struck) for (const hertz of [262, 880]) { /* A tubular bell has nothing at its note: it has two, three and four times that, and the ear adds the rest. */ const at = name === "Tubular bell" || name === "Bells" && hertz < 560 ? (hertz < 400 ? 4 : 2) * hertz : hertz, out = play(name, hertz), own = much(out, at); for (const off of [0.94, 1.06]) expect(own / much(out, at * off), `${name} at ${hertz}`).toBeGreaterThan(4); }
    for (const name of ["Trombone", "Horn", "Pan flute", "Cellos", "Violins"] as const) for (const hertz of [110, 440]) { const out = play(name, hertz, { long: 1 }), own = again(out, 1 / hertz); for (const off of [0.944, 1.059]) expect(own, `${name} at ${hertz}`).toBeGreaterThan(again(out, off / hertz)); expect(own, name).toBeGreaterThan(0.75); }
  });
  it("grow brighter as they are played louder", () => { for (const [name, hertz] of [["Trombone", 110], ["Horn", 220], ["Cellos", 147], ["Marimba", 262], ["Vibraphone", 440]] as const) expect(bright(play(name, hertz, { hard: 0.95, long: 1 })), name).toBeGreaterThan(1.05 * bright(play(name, hertz, { hard: 0.05, long: 1 }))); });
  it("come out of nothing or go into it where something comes in or goes out", () => {
    const half = (out: Float32Array): [first: number, second: number] => { const mid = Math.round(0.6 * RATE); return [power(out.subarray(0, mid)), power(out.subarray(mid, 2 * mid))]; };
    for (const name of ["Strings", "Winds"] as const) { const [a, b] = half(play(name, 147, { long: 1.2, way: "in" })), [c, d] = half(play(name, 147, { long: 1.2, way: "out" })); expect(b, name).toBeGreaterThan(4 * a); expect(c, name).toBeGreaterThan(4 * d); }
  });
  it("are played by the large members of a family below and by the small ones above, and by both between them", () => {
    for (const [family, low, small, high] of [["Winds", "Trombone", "Horn", 880], ["Wood bars", "Marimba", "Xylophone", 1760], ["Bells", "Tubular bell", "Glockenspiel", 1760], ["Bowed strings", "Cellos", "Violins", 880]] as const) { expect(play(family, 82), family).toEqual(play(low, 82)); expect(play(family, high), family).toEqual(play(small, high)); }
    const between = play("Winds", 130); expect(between).not.toEqual(play("Trombone", 130)); expect(between).not.toEqual(play("Horn", 130));
  });
  it("bow what is largest on a double bass, and what is a little smaller on a cello", () => { expect(play("Low strings", 55, { long: 1 })).toEqual(play("Basses", 55, { long: 1 })); expect(play("Low strings", 147, { long: 1 })).toEqual(play("Cellos", 147, { long: 1 })); });
  it("have a bubble that is over at once, sooner the smaller it is, and rises a little", () => {
    const long = (hertz: number): number => play("Bubble", hertz).length / RATE, turns = (from: number, until: number): number => { const own = play("Bubble", 600); let count = 0; for (let i = Math.round(from * RATE) + 1; i < until * RATE; i++) if (own[i - 1] < 0 !== own[i] < 0) count++; return count / 2 / (until - from); }; expect(long(600)).toBeLessThan(0.25); expect(long(2400)).toBeLessThan(0.5 * long(600)); expect(turns(0, 0.02)).toBeGreaterThan(560); expect(turns(0.04, 0.08)).toBeGreaterThan(1.1 * turns(0, 0.04));
  });
  it("have pads that come up over half a second and more, one of them mostly breath", () => {
    for (const name of ["Warm pad", "Airy pad"] as const) { const out = play(name, 110, { long: 2, hard: 0.2 }), part = (from: number, until: number): number => power(out.subarray(from * RATE, until * RATE)); expect(part(0, 0.15), name).toBeLessThan(0.1 * part(1, 1.5)); } const noise = (name: Instrumental): number => 1 - again(play(name, 110, { long: 2, hard: 0.2 }), 1 / 110); expect(noise("Airy pad")).toBeGreaterThan(2 * noise("Warm pad"));
  });
  it("pluck a string that is not held, and bow one that is", () => { expect(play("Strings", 294)).toEqual(play("Plucked string", 294)); expect(play("Strings", 294, { long: 1 })).toEqual(play("Cellos", 294, { long: 1 })); });
  it("sound the same each time, so that a history can be known again by ear", () => { for (const name of ["Wood bars", "Winds", "Strings"] as const) expect(play(name, 196, { long: 0.8 })).toEqual(play(name, 196, { long: 0.8 })); });
});
