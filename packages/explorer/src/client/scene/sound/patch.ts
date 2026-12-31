/**
 * @file patch.ts
 * @description A voice that somebody builds by hand, laid out as synthesizers of its kind are: three oscillators beside one
 * another, each with its shape, its pitch and how loud it is; an envelope that says how a note comes and goes; and a filter
 * with an envelope of its own. A note is worked out once for each pitch and then only added up, so a voice may be as rich as
 * one likes and costs no more to play than another.
 */

/** What an oscillator swings like. */
export const SHAPES = ["sine", "triangle", "saw", "square", "noise"] as const;
/** One of them. */
export type Shape = (typeof SHAPES)[number];
/** One of the three: its shape, how many semitones and how many hundredths of one it is off the note, how loud it is, where in its swing it begins (0 to 1), and for a square how much of the time it is up. */
export interface Oscillator { shape: Shape; coarse: number; fine: number; loud: number; phase: number; width: number }
/** What a filter lets through. */
export const FILTERS = ["low", "band", "high"] as const;
/** One of them. */
export type FilterKind = (typeof FILTERS)[number];
/**
 * A whole voice. Times are in seconds. A note comes in `attack`, stays for `hold`, falls in `decay` to the share `sustain`,
 * and from `length` on dies away in `release`. The filter stands at `cutoff` vibrations a second, follows the note by the share
 * `track`, and is pushed up by `push` octaves when the note begins, which wears off in `fall`. The note itself begins
 * `bend` hundredths of a semitone off its pitch and comes to it in `settle`, as breath does in a pipe. `shake` is a vibrato, in
 * hundredths of a semitone, `rate` times a second, which sets in over the first third of a second. `octave` puts the whole voice
 * higher or lower, for instruments have their own heights.
 */
export interface Patch {
  oscillators: [Oscillator, Oscillator, Oscillator];
  attack: number; hold: number; decay: number; sustain: number; length: number; release: number;
  filter: { kind: FilterKind; cutoff: number; resonance: number; track: number; push: number; fall: number };
  octave: number; bend: number; settle: number; shake: number; rate: number;
}
const silent: Oscillator = { shape: "sine", coarse: 0, fine: 0, loud: 0, phase: 0, width: 0.5 };
/** What a voice of one's own begins as: a sine with a little of a triangle an octave up, struck and let ring. */
export const BEGIN: Patch = { oscillators: [{ ...silent, loud: 1 }, { ...silent, shape: "triangle", coarse: 12, loud: 0.18 }, { ...silent }], attack: 0.006, hold: 0, decay: 1.4, sustain: 0, length: 0.3, release: 0.4, filter: { kind: "low", cutoff: 9000, resonance: 0.7, track: 0, push: 0, fall: 0.2 }, octave: 0, bend: 0, settle: 0.08, shake: 0, rate: 5 };
/**
 * Some voices to begin from. In a pan flute the breath goes over the end of a pipe that is shut at the other: a soft tone with
 * hardly an overtone, in noise that sounds at the pipe's own pitch. A shinobue, a bamboo flute held sideways, is brighter and is
 * slid into from below; a horn is dull while it is soft and opens as it swells; a singing bowl swells and has two tones that beat against one another; a wooden bar on two supports sounds at its pitch, at four times that and at about ten.
 */
export const BEGINNINGS: Readonly<Record<string, Patch>> = {
  Struck: BEGIN,
  "Pan flute": { oscillators: [{ ...silent, loud: 0.42 }, { ...silent, shape: "triangle", coarse: 12, loud: 0.05 }, { ...silent, shape: "noise", loud: 1 }], attack: 0.07, hold: 0.05, decay: 0.5, sustain: 0.6, length: 0.9, release: 0.5, filter: { kind: "band", cutoff: 275, resonance: 3.2, track: 1, push: 1.1, fall: 0.09 }, octave: 0, bend: -35, settle: 0.09, shake: 9, rate: 4.6 },
  Shinobue: { oscillators: [{ ...silent, coarse: 12, loud: 0.5 }, { ...silent, coarse: 24, loud: 0.16 }, { ...silent, shape: "noise", loud: 0.8 }], attack: 0.04, hold: 0.1, decay: 0.6, sustain: 0.7, length: 1.2, release: 0.35, filter: { kind: "band", cutoff: 620, resonance: 1.6, track: 1, push: 0.8, fall: 0.06 }, octave: 0, bend: -120, settle: 0.12, shake: 22, rate: 5.2 },
  "Bowed string": { oscillators: [{ ...silent, shape: "saw", fine: -4, loud: 0.6 }, { ...silent, shape: "saw", fine: 5, phase: 0.37, loud: 0.5 }, { ...silent, shape: "noise", loud: 0.05 }], attack: 0.09, hold: 0.05, decay: 0.8, sustain: 0.8, length: 1.6, release: 0.3, filter: { kind: "low", cutoff: 1300, resonance: 0.8, track: 0.6, push: -1.3, fall: 0.3 }, octave: 0, bend: 0, settle: 0.08, shake: 11, rate: 5.4 },
  "Plucked string": { oscillators: [{ ...silent, shape: "saw", loud: 0.7 }, { ...silent, shape: "triangle", loud: 0.5 }, { ...silent, shape: "noise", loud: 0.06 }], attack: 0.002, hold: 0, decay: 0.55, sustain: 0, length: 0.1, release: 0.15, filter: { kind: "low", cutoff: 700, resonance: 0.9, track: 0.7, push: 2.3, fall: 0.09 }, octave: 0, bend: 0, settle: 0.08, shake: 0, rate: 5 },
  "Low horn": { oscillators: [{ ...silent, shape: "saw", fine: -4, loud: 0.7 }, { ...silent, shape: "saw", fine: 4, phase: 0.4, loud: 0.7 }, { ...silent, coarse: -12, loud: 0.25 }], attack: 0.16, hold: 0.1, decay: 1.2, sustain: 0.75, length: 2.6, release: 0.9, filter: { kind: "low", cutoff: 640, resonance: 0.8, track: 0.6, push: -1.7, fall: 0.5 }, octave: 0, bend: -20, settle: 0.12, shake: 6, rate: 4.4 },
  "Wooden bar": { oscillators: [{ ...silent, loud: 1 }, { ...silent, coarse: 24, loud: 0.2 }, { ...silent, coarse: 40, loud: 0.07 }], attack: 0.002, hold: 0, decay: 0.75, sustain: 0, length: 0.1, release: 0.2, filter: { kind: "low", cutoff: 1400, resonance: 0.7, track: 0.8, push: 2.4, fall: 0.07 }, octave: 0, bend: 0, settle: 0.08, shake: 0, rate: 5 },
  Bowl: { oscillators: [{ ...silent, loud: 0.8 }, { ...silent, fine: 6, loud: 0.5 }, { ...silent, coarse: 19, fine: 2, loud: 0.12 }], attack: 0.25, hold: 0, decay: 5, sustain: 0, length: 0.3, release: 0.4, filter: { kind: "low", cutoff: 6000, resonance: 0.7, track: 0, push: 0, fall: 0.2 }, octave: 0, bend: 0, settle: 0.08, shake: 0, rate: 5 }
};

const hold = (v: number, low: number, high: number): number => Math.max(low, Math.min(high, v));
/** How loud a note is at a time after its beginning: what the envelope alone says. */
export function envelope({ attack, hold: stay, decay, sustain, length, release }: Patch, t: number): number {
  const on = (at: number): number => at < attack ? at / Math.max(1e-4, attack) : at < attack + stay ? 1 : sustain + (1 - sustain) * Math.exp(-5 * (at - attack - stay) / Math.max(1e-3, decay)), end = Math.max(length, attack + stay); // A decay that ends in silence rings on by itself, as what is struck does.
  return t < end || sustain < 0.001 ? on(t) : on(end) * Math.exp(-5 * (t - end) / Math.max(1e-3, release));
}
/** After how long a note can no longer be heard, in seconds, and no more than the longest that is kept. */
export const LONGEST = 5.5;
/** How long a note of this voice can be heard, in seconds. */
export function lasts(patch: Patch): number { const { attack, hold: stay, decay, sustain, length, release } = patch, end = Math.max(length, attack + stay); return hold(sustain < 0.001 ? attack + stay + 1.5 * decay : end + 1.5 * release, 0.03, LONGEST); }

/** Rounds the corner where a saw or a square leaps, so that it has no more of the high end than there is room for (PolyBLEP). */
const corner = (t: number, step: number): number => { if (t < step) { const x = t / step; return x + x - x * x - 1; } if (t > 1 - step) { const x = (t - 1) / step; return x * x + x + x + 1; } return 0; };

/** A note of a voice at a pitch, written out from its first sample to its last, as loud at its loudest as one. */
export function played(rate: number, patch: Patch, hertz: number): Float32Array {
  const long = Math.ceil(lasts(patch) * rate), out = new Float32Array(long + 1), { filter, bend, settle, shake, rate: shakes } = patch, EVERY = 16; let seed = 1 + Math.round(hertz * 7);
  for (const { shape, coarse, fine, loud, phase, width } of patch.oscillators) {
    if (loud < 0.001) continue; const f = hertz * 2 ** ((coarse + fine / 100) / 12); if (shape !== "noise" && f > rate * 0.45) continue; let at = phase % 1, step = f / rate; const up = hold(width, 0.03, 0.97);
    for (let i = 0; i < long; i++) {
      if ((shake || bend) && i % EVERY === 0) { const t = i / rate; step = f * 2 ** ((shake * Math.min(1, 3 * t) * Math.sin(2 * Math.PI * shakes * t) + bend * Math.exp(-5 * t / Math.max(1e-3, settle))) / 1200) / rate; } let v: number;
      if (shape === "sine") v = Math.sin(2 * Math.PI * at); else if (shape === "triangle") v = 1 - 4 * Math.abs((at + 0.25) % 1 - 0.5); else if (shape === "saw") v = 2 * ((at + 0.5) % 1) - 1 - corner((at + 0.5) % 1, step); else if (shape === "square") v = (at < up ? 1 : -1) + corner(at, step) - corner((at + 1 - up) % 1, step); else { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; v = ((seed ^ seed >>> 13) >>> 0) / 2 ** 31 - 1; }
      out[i] += loud * v; at += step; if (at >= 1) at -= 1;
    }
  }
  // Two of these filters one after the other fall off by twenty-four decibels an octave; only the first of them rings. (Andrew Simper's form of the state-variable filter, which stays whole while it is being moved.)
  const open = filter.kind === "low" && filter.cutoff > 19000 && !filter.push, state = [0, 0, 0, 0]; let g = 0, k = [1.4, 1.4], a1 = [0, 0], a2 = [0, 0], a3 = [0, 0], most = 0;
  for (let i = 0; i < long; i++) {
    let v = out[i]; if (!open) {
      if (i % EVERY === 0) { const cut = hold(filter.cutoff * (hertz / 261.6) ** filter.track * 2 ** (filter.push * Math.exp(-5 * i / rate / Math.max(1e-3, filter.fall))), 20, rate * 0.45); g = Math.tan(Math.PI * cut / rate); k = [1 / hold(filter.resonance, 0.3, 24), 1.4]; a1 = k.map(q => 1 / (1 + g * (g + q))); a2 = a1.map(a => g * a); a3 = a2.map(a => g * a); }
      for (let j = 0; j < 2; j++) { const u1 = state[2 * j], u2 = state[2 * j + 1], v3 = v - u2, v1 = a1[j] * u1 + a2[j] * v3, v2 = u2 + a2[j] * u1 + a3[j] * v3; state[2 * j] = 2 * v1 - u1; state[2 * j + 1] = 2 * v2 - u2; v = filter.kind === "low" ? v2 : filter.kind === "band" ? k[j] * v1 : v - k[j] * v1 - v2; }
    }
    out[i] = v * envelope(patch, i / rate) * Math.min(1, i / 32, (long - i) / (0.01 * rate)); most = Math.max(most, Math.abs(out[i]));
  }
  for (let i = 0; i < long; i++) out[i] /= most || 1; return out;
}
/** Takes what somebody pasted for a voice: what it says where that makes sense, and the beginning for the rest. */
export function patchOf(given: unknown): Patch {
  const one = (typeof given === "object" && given !== null ? given : {}) as Partial<Patch>, number = (v: unknown, or: number, low: number, high: number): number => typeof v === "number" && Number.isFinite(v) ? hold(v, low, high) : or, filter = (typeof one.filter === "object" && one.filter !== null ? one.filter : {}) as Partial<Patch["filter"]>, list: unknown[] = Array.isArray(one.oscillators) ? one.oscillators : [];
  const oscillator = (i: number): Oscillator => { const own = (list[i] ?? {}) as Partial<Oscillator>, base = list.length ? silent : BEGIN.oscillators[i]; return { shape: SHAPES.includes(own.shape as Shape) ? own.shape as Shape : base.shape, coarse: number(own.coarse, base.coarse, -48, 48), fine: number(own.fine, base.fine, -100, 100), loud: number(own.loud, base.loud, 0, 1), phase: number(own.phase, base.phase, 0, 1), width: number(own.width, base.width, 0.03, 0.97) }; };
  return { oscillators: [oscillator(0), oscillator(1), oscillator(2)], attack: number(one.attack, BEGIN.attack, 0, 4), hold: number(one.hold, BEGIN.hold, 0, 4), decay: number(one.decay, BEGIN.decay, 0.005, 6), sustain: number(one.sustain, BEGIN.sustain, 0, 1), length: number(one.length, BEGIN.length, 0, 4), release: number(one.release, BEGIN.release, 0.005, 6),
    filter: { kind: FILTERS.includes(filter.kind as FilterKind) ? filter.kind as FilterKind : BEGIN.filter.kind, cutoff: number(filter.cutoff, BEGIN.filter.cutoff, 20, 20000), resonance: number(filter.resonance, BEGIN.filter.resonance, 0.3, 24), track: number(filter.track, BEGIN.filter.track, 0, 1), push: number(filter.push, BEGIN.filter.push, -6, 6), fall: number(filter.fall, BEGIN.filter.fall, 0.005, 6) }, octave: Math.round(number(one.octave, BEGIN.octave, -3, 4)), bend: number(one.bend, BEGIN.bend, -1200, 1200), settle: number(one.settle, BEGIN.settle, 0.005, 2), shake: number(one.shake, BEGIN.shake, 0, 200), rate: number(one.rate, BEGIN.rate, 0.1, 20) };
}
