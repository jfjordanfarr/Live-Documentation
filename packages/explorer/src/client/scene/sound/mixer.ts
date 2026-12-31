/**
 * @file mixer.ts
 * @description Mixes the notes of each building into one strip of sound, a little ahead of the ear. A browser that is handed
 * every note as something of its own to play carries some two or three hundred at once, and half the time there is goes into
 * keeping them apart; the history of a large repository in three minutes asks for three thousand. All of it is known
 * beforehand, though: only where one stands is not. So the notes are added up here, beside the page, and what is left to
 * play is one strip for each building, whose walls and distance go on following whoever listens.
 */
import type { Fate, Score, Voice } from "./cadence";
import { OVERTONES } from "./tune";

/** Ways to begin a note and to let it die, all with the same overtones, since the tuning was reckoned with those: how long the lowest rings, how much sooner each higher one is gone, how strong they are at the start, and how soft the edge is. */
export const SOUNDS = {
  Pluck: { ring: 0.9, sooner: 1.1, high: 1, edge: 0.005 }, Glass: { ring: 0.7, sooner: 0.55, high: 0.8, edge: 0.003 }, Steel: { ring: 1.7, sooner: 0.7, high: 0.62, edge: 0.009 }, Wood: { ring: 0.24, sooner: 2.2, high: 0.6, edge: 0.004 }, Breath: { ring: 1.5, sooner: 0.35, high: 0.45, edge: 0.075 }, Pure: { ring: 1.1, sooner: 1.5, high: 0.12, edge: 0.012 }
} as const;
/** The name of a sound. */
export type Sound = keyof typeof SOUNDS;
/** How each kind of file sounds, and how loud. */
export type Voices = Record<Voice, { sound: Sound; loud: number }>;

/** Each pitch is written out by itself, up to so many: one that is read just as it stands is added up five times as fast. Past that, every third of an octave is, and between them a note is played a little faster or slower. */
const OWN = 240, GRID = 3, LOWEST = 65.4;
/** The names of voices and fates by their place, so that a piece can be handed over as plain numbers. */
const VOICES: readonly Voice[] = ["code", "test", "words", "thing"], FATES: readonly Fate[] = ["came", "changed", "left"];

/** One note written out, from a soft edge until it can no longer be heard. A damped turning point is as good as a sine and a decay, and twenty times as quick. */
export function writtenOut(rate: number, sound: Sound, f: number): Float32Array {
  const { ring: long, sooner, high, edge } = SOUNDS[sound], low = Math.max(0, Math.min(1, 1 - Math.log2(f / 65) / 5.4)), ring = long * (0.55 + 0.75 * low), n = Math.ceil(Math.min(5.5, ring * 5 + 0.1) * rate), out = new Float32Array(n + 1);
  OVERTONES.forEach((much, k) => {
    if (f * (k + 1) > 12000) return; const turn = 2 * Math.PI * f * (k + 1) / rate, fade = Math.exp(-(1 + sooner * k) / ring / rate); let x = much * (k ? high : 1), y = 0, phase = 0;
    // Breath is never quite steady, so it is worked out the long way.
    if (sound === "Breath") { for (let i = 0; i < n; i++) { phase += turn * (1 + 0.002 * Math.sin(2 * Math.PI * 4.6 * i / rate)); out[i] += x * Math.sin(phase); x *= fade; } return; }
    const c = fade * Math.cos(turn), s = fade * Math.sin(turn); for (let i = 0; i < n; i++) { const next = c * x - s * y; y = s * x + c * y; x = next; out[i] += y; }
  });
  const soft = Math.ceil(edge * rate), end = 0.03 * rate; let most = 0; for (let i = 0; i < soft && i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / soft); for (let i = Math.max(0, Math.floor(n - end)); i < n; i++) out[i] *= (n - i) / end; for (let i = 0; i < n; i++) most = Math.max(most, Math.abs(out[i])); for (let i = 0; i < n; i++) out[i] /= most || 1;
  return out;
}
/** The same for a file that leaves: it comes out of nothing and is gone. */
function backward(table: Float32Array, rate: number): Float32Array {
  const long = table.length - 1, n = Math.min(long, Math.floor(0.9 * rate)), out = new Float32Array(n + 1); for (let i = 0; i < n; i++) out[i] = table[n - 1 - i] * Math.min(1, i / (0.5 * rate)); return out;
}

/** A piece as plain numbers, which can be handed to a worker: its notes, and what rings along, each with the building it is heard from. */
export interface Packed { notes: { at: Float64Array; hertz: Float32Array; loud: Float32Array; side: Float32Array; voice: Uint8Array; how: Uint8Array; house: Int16Array }; rings: { at: Float64Array; rise: Float32Array; hertz: Float32Array; loud: Float32Array; long: Float32Array; side: Float32Array; house: Int16Array } }
/** Packs a piece. `houseOf` says in which building a file stands. */
export function packed({ notes, rings }: Pick<Score, "notes" | "rings">, houseOf: (file: number) => number): Packed {
  return {
    notes: { at: Float64Array.from(notes, one => one.at), hertz: Float32Array.from(notes, one => one.hertz), loud: Float32Array.from(notes, one => one.loud), side: Float32Array.from(notes, one => one.side), voice: Uint8Array.from(notes, one => VOICES.indexOf(one.voice)), how: Uint8Array.from(notes, one => FATES.indexOf(one.how)), house: Int16Array.from(notes, one => houseOf(one.files[0])) },
    rings: { at: Float64Array.from(rings, one => one.at), rise: Float32Array.from(rings, one => one.rise), hertz: Float32Array.from(rings, one => one.hertz), loud: Float32Array.from(rings, one => one.loud), long: Float32Array.from(rings, one => one.long), side: Float32Array.from(rings, one => one.side), house: Int16Array.from(rings, one => houseOf(one.files[0])) }
  };
}
/** A stretch of sound from one building, left and right. */
export interface Strip { house: number; left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer> }
/** A note that is sounding: what is read, from where, how fast, how loud on each side, and how quickly it dies. */
interface Voiced { table: Float32Array; at: number; step: number; left: number; right: number; house: number; dies: number }
/** What rings along, as a turning point with its loudness. */
interface Ringing { from: number; rise: number; long: number; much: number; hertz: number; left: number; right: number; house: number }

/** Mixes one piece, stretch after stretch. */
export class Mixer {
  private readonly tables = new Map<string, Float32Array>(); private voices: Voiced[] = []; private ringing: Ringing[] = []; private note = 0; private ring = 0; private now = 0;
  /** How many notes sounded at once in the last stretch, and how many too soft to be missed were let go. */
  sounding = 0; dropped = 0;
  constructor(private readonly rate: number, private readonly piece: Packed, private how: Voices) {}
  /** A pitch written out, and how fast it is to be read. */
  private table(sound: Sound, f: number, back: boolean): { table: Float32Array; step: number } {
    const own = `${sound} ${f.toFixed(2)} ${back}`, known = this.tables.get(own); if (known) return { table: known, step: 1 };
    const k = Math.round(Math.log2(f / LOWEST) * GRID), near = LOWEST * 2 ** (k / GRID), one = this.tables.size < OWN, key = one ? own : `${sound} ${near.toFixed(2)} ${back}`; let table = this.tables.get(key); if (!table) { table = back ? backward(this.table(sound, one ? f : near, false).table, this.rate) : writtenOut(this.rate, sound, one ? f : near); this.tables.set(key, table); } return { table, step: one ? 1 : f / near };
  }
  /** Goes to a place in the piece, in samples; with those that began before it and still sound, or without. */
  seek(from: number, how: Voices, still: boolean): void {
    this.how = how; this.now = from; this.voices = []; this.ringing = []; const { notes, rings } = this.piece, start = (at: number): number => Math.round(at * this.rate), first = (list: Float64Array): number => { let low = 0, high = list.length; while (low < high) { const mid = (low + high) >> 1; if (start(list[mid]) < from) low = mid + 1; else high = mid; } return low; };
    this.note = first(notes.at); this.ring = first(rings.at); if (!still) return;
    for (let i = this.note - 1; i >= 0 && from - start(notes.at[i]) < 6.2 * this.rate; i--) this.strike(i); for (let i = this.ring - 1; i >= 0 && from - start(rings.at[i]) < 12 * this.rate; i--) this.along(i);
  }
  /** Puts a note among those that sound. */
  private strike(i: number): void {
    const { at, hertz, loud, side, voice, how, house } = this.piece.notes, { sound, loud: share } = this.how[VOICES[voice[i]]], f = hertz[i], left = how[i] === 2; if (share < 0.02) return;
    // An ear is keenest at two to four thousand and dull low down.
    const ear = f > 700 ? (700 / f) ** 0.42 : f < 160 ? (160 / f) ** 0.3 : 1, much = (0.09 + 0.23 * loud[i]) * share * ear * (left ? 0.6 : 1), across = (0.8 * side[i] + 1) / 2 * Math.PI / 2;
    const put = (h: number, m: number, late: number): void => { const { table, step } = this.table(sound, h, left), from = Math.round((at[i] + late) * this.rate), place = (this.now - from) * step; if (place < table.length - 1) this.voices.push({ table, at: place, step, left: m * Math.cos(across), right: m * Math.sin(across), house: house[i], dies: 1 / (SOUNDS[sound].ring * this.rate) }); };
    // One that is new has its octave above it, softly.
    put(f, much, 0); if (how[i] === 0 && f < 1000) put(2 * f, 0.22 * much, 0.09);
  }
  private along(i: number): void {
    const { at, rise, hertz, loud, long, side, house } = this.piece.rings, across = (0.8 * side[i] + 1) / 2 * Math.PI / 2, one = { from: Math.round(at[i] * this.rate), rise: Math.max(1, rise[i] * this.rate), long: long[i] * this.rate, much: 0.055 * loud[i] * Math.min(1, (330 / hertz[i]) ** 0.35), hertz: hertz[i], left: Math.cos(across), right: Math.sin(across), house: house[i] }; if (one.from + one.rise + one.long > this.now) this.ringing.push(one);
  }
  /**
   * The next stretch of so many samples, one strip for each building that is heard in it. Where there are more notes than
   * `most`, the softest fade out within the stretch: under so many others nobody hears them go.
   */
  next(n: number, most = Infinity): Strip[] {
    const { notes, rings } = this.piece, until = this.now + n, strips = new Map<number, Strip>(), of = (house: number): Strip => { let one = strips.get(house); if (!one) strips.set(house, one = { house, left: new Float32Array(n), right: new Float32Array(n) }); return one; };
    for (; this.note < notes.at.length && Math.round(notes.at[this.note] * this.rate) < until; this.note++) this.strike(this.note); for (; this.ring < rings.at.length && Math.round(rings.at[this.ring] * this.rate) < until; this.ring++) this.along(this.ring);
    if (this.voices.length > most) { const loud = new Map(this.voices.map(one => [one, Math.max(one.left, one.right) * Math.exp(-Math.max(0, one.at) * one.dies)])), over = this.voices.length - most; this.dropped += over; for (const one of [...this.voices].sort((a, b) => loud.get(a)! - loud.get(b)!).slice(0, over)) one.dies = -1; }
    const kept: Voiced[] = []; this.sounding = this.voices.length;
    for (const one of this.voices) {
      const { table, step, house, dies } = one, { left, right } = of(house), last = table.length - 1, begins = one.at < 0 ? Math.min(n, Math.ceil(-one.at / step)) : 0; let at = one.at + begins * step, l = one.left, r = one.right; const end = Math.min(n, begins + Math.ceil((last - at) / step));
      if (dies < 0) { const less = 1 / Math.max(1, end - begins), dl = l * less, dr = r * less; for (let i = begins; i < end; i++) { const k = at | 0, v = table[k] + (table[k + 1] - table[k]) * (at - k); left[i] += v * l; right[i] += v * r; l -= dl; r -= dr; at += step; } continue; }
      if (step === 1) { for (let i = begins, k = at; i < end; i++, k++) { const v = table[k]; left[i] += v * l; right[i] += v * r; } at += end - begins; } else for (let i = begins; i < end; i++) { const k = at | 0, v = table[k] + (table[k + 1] - table[k]) * (at - k); left[i] += v * l; right[i] += v * r; at += step; }
      one.at = at; if (at < last) kept.push(one);
    }
    this.voices = kept;
    for (const one of this.ringing) { const { left, right } = of(one.house); for (let i = Math.max(0, one.from - this.now); i < n; i++) { const t = this.now + i - one.from; if (t > one.rise + one.long) break; const much = t < one.rise ? one.much * t / one.rise : one.much * (0.0002 / one.much) ** ((t - one.rise) / one.long), turn = 2 * Math.PI * one.hertz * t / this.rate, v = much * (Math.sin(turn) + 0.22 * Math.sin(2 * turn)); left[i] += v * one.left; right[i] += v * one.right; } }
    this.now = until; this.ringing = this.ringing.filter(one => one.from + one.rise + one.long > until); return [...strips.values()];
  }
}
