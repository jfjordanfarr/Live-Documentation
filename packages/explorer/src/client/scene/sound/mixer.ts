/**
 * @file mixer.ts
 * @description Mixes the notes of each building into one strip of sound, a little ahead of the ear. A browser that is handed
 * every note as something of its own to play carries some two or three hundred at once, and half the time there is goes into
 * keeping them apart; the history of a large repository in three minutes asks for three thousand. All of it is known
 * beforehand, though: only where one stands is not. So the notes are added up here, beside the page, and what is left to
 * play is one strip for each building, whose walls and distance go on following whoever listens.
 */
import { isFlat, through, type Bands } from "./bands";
import { LOUDER, SOFTEST, type Fate, type Score, type Voice } from "./cadence";
import { holds, isInstrument, playedOn, type Instrumental, type Manner } from "./instruments";
import { lasts, played, type Patch } from "./patch";
import { OVERTONES } from "./tune";

/** Two that are no instrument there is: a plucked sine, and one with the overtones the tuning was reckoned with. How long the lowest rings, how much sooner each higher one is gone, how strong they are at the start, and how soft the edge is. */
export const SOUNDS = {
  Pure: { ring: 1.1, sooner: 1.5, high: 0.12, edge: 0.012 }, Pluck: { ring: 0.9, sooner: 1.1, high: 1, edge: 0.005 }
} as const;
/** The name of a sound: one of those, or an instrument. */
export type Sound = keyof typeof SOUNDS | Instrumental;
/** Whether this is the name of one of them. */
export const isSound = (name: string): name is Sound => Object.hasOwn(SOUNDS, name) || isInstrument(name);
/** How a voice sounds: one of these, or one built by hand (`patch.ts`), how loud it is, and what is taken from its low and high end or given to it. */
export interface Voiced { sound: Sound | "Own"; loud: number; patch?: Patch; bands?: Bands }
/** How each kind of thing sounds. */
export type Voices = Record<Voice, Voiced>;
/** From how low to how high notes may sound, in vibrations a second: what somebody's speakers can play, or what they like to hear. */
export interface Reach { low: number; high: number }
/** What is comfortable where nothing is in the way: from the lowest note of a bass to the highest of a piano. */
export const REACH: Reach = { low: 40, high: 4200 };
/** Puts a note that lies outside as many octaves up or down as it takes. Its name stays, and so does every chord it is part of. */
export function within({ low, high }: Reach, hertz: number): number { let f = hertz; while (f < low * 0.999) f *= 2; while (f > high * 1.001 && f / 2 >= low * 0.999) f /= 2; return f; }
/** What a mixer plays by. */
export interface Playing { voices: Voices; reach: Reach; /** How loud a figure is when it is said again, against the first time. */ echo: number }

/** Each pitch is written out by itself, up to so many: one that is read just as it stands is added up five times as fast. Past that, every third of an octave is, and between them a note is played a little faster or slower. */
const OWN = 420, GRID = 3, LOWEST = 65.4, /** For how long at most, in milliseconds, new pitches are written out for one stretch, before the nearest of those third octaves has to do. */ PATIENCE = 60;
/** The names of voices and fates by their place, so that a piece can be handed over as plain numbers. */
const VOICES: readonly Voice[] = ["code", "test", "words", "thing", "unread", "roots", "ties", "wires"], FATES: readonly Fate[] = ["came", "changed", "left"];

/** One note written out, from a soft edge until it can no longer be heard. A damped turning point is as good as a sine and a decay, and twenty times as quick. */
export function writtenOut(rate: number, sound: keyof typeof SOUNDS, f: number): Float32Array {
  const { ring: long, sooner, high, edge } = SOUNDS[sound], low = Math.max(0, Math.min(1, 1 - Math.log2(f / 65) / 5.4)), ring = long * (0.55 + 0.75 * low), n = Math.ceil(Math.min(5.5, ring * 5 + 0.1) * rate), out = new Float32Array(n + 1);
  OVERTONES.forEach((much, k) => {
    if (f * (k + 1) > 12000) return; const turn = 2 * Math.PI * f * (k + 1) / rate, fade = Math.exp(-(1 + sooner * k) / ring / rate); let x = much * (k ? high : 1), y = 0;
    const c = fade * Math.cos(turn), s = fade * Math.sin(turn); for (let i = 0; i < n; i++) { const next = c * x - s * y; y = s * x + c * y; x = next; out[i] += y; }
  });
  const soft = Math.ceil(edge * rate), end = 0.03 * rate; let most = 0; for (let i = 0; i < soft && i < n; i++) out[i] *= 0.5 - 0.5 * Math.cos(Math.PI * i / soft); for (let i = Math.max(0, Math.floor(n - end)); i < n; i++) out[i] *= (n - i) / end; for (let i = 0; i < n; i++) most = Math.max(most, Math.abs(out[i])); for (let i = 0; i < n; i++) out[i] /= most || 1;
  return out;
}
/** A note of any voice, as it is to be played. */
export function voiced(rate: number, { sound, patch, bands }: Voiced, hertz: number, manner: Manner = { hard: 0.4, long: 0 }): Float32Array { const plain = sound === "Own" && patch ? played(rate, patch, hertz) : isInstrument(sound) ? playedOn(rate, sound, hertz, manner) : writtenOut(rate, sound === "Own" ? "Pure" : sound, hertz); return bands && !isFlat(bands) ? through(plain, rate, bands) : plain; }
/** How high a voice plays a note that is written at this height. */
export const heightOf = ({ sound, patch }: Voiced, { hertz, reach }: { hertz: number; reach: Reach }): number => within(reach, hertz * (sound === "Own" && patch ? 2 ** patch.octave : 1));
/** The same for a file that leaves: it comes out of nothing and is gone. */
function backward(table: Float32Array, rate: number): Float32Array {
  const long = table.length - 1, n = Math.min(long, Math.floor(0.9 * rate)), out = new Float32Array(n + 1); for (let i = 0; i < n; i++) out[i] = table[n - 1 - i] * Math.min(1, i / (0.5 * rate)); return out;
}

/** A piece as plain numbers, which can be handed to a worker: its notes, and what rings along, each with the building it is heard from. */
export interface Packed { notes: { at: Float64Array; hertz: Float32Array; loud: Float32Array; side: Float32Array; fore: Float32Array; voice: Uint8Array; how: Uint8Array; house: Int16Array; long: Float32Array; way: Uint8Array; again: Float32Array; /** How hard, from 0 to 1; less than nothing where it is as hard as it is loud. */ hard: Float32Array }; rings: { at: Float64Array; rise: Float32Array; hertz: Float32Array; loud: Float32Array; long: Float32Array; side: Float32Array; fore: Float32Array; house: Int16Array } }
/** Packs a piece. `houseOf` says in which building a file stands. */
export function packed({ notes: all, rings }: Pick<Score, "notes" | "rings">, houseOf: (file: number) => number): Packed {
  const notes = all.filter(({ silent }) => !silent); return {
    notes: { at: Float64Array.from(notes, one => one.at), hertz: Float32Array.from(notes, one => one.hertz), loud: Float32Array.from(notes, one => one.loud), side: Float32Array.from(notes, one => one.side[0]), fore: Float32Array.from(notes, one => one.side[1]), voice: Uint8Array.from(notes, one => VOICES.indexOf(one.voice)), how: Uint8Array.from(notes, one => FATES.indexOf(one.how)), house: Int16Array.from(notes, one => one.house ?? houseOf(one.files[0])), long: Float32Array.from(notes, one => one.long ?? 0), way: Uint8Array.from(notes, one => one.way === "in" ? 1 : one.way === "out" ? 2 : 0), again: Float32Array.from(notes, one => one.again ?? 0), hard: Float32Array.from(notes, one => one.hard ?? -1) },
    rings: { at: Float64Array.from(rings, one => one.at), rise: Float32Array.from(rings, one => one.rise), hertz: Float32Array.from(rings, one => one.hertz), loud: Float32Array.from(rings, one => one.loud), long: Float32Array.from(rings, one => one.long), side: Float32Array.from(rings, one => one.side[0]), fore: Float32Array.from(rings, one => one.side[1]), house: Int16Array.from(rings, one => houseOf(one.files[0])) }
  };
}
/**
 * A stretch of sound from one building: all of it, and how much of it comes from the east and from the south of its middle
 * (less, where it comes from the other way). What of that is left or right is found when it is heard, for whoever listens may
 * turn round in the meantime.
 */
export interface Strip { house: number; all: Float32Array<ArrayBuffer>; east: Float32Array<ArrayBuffer>; south: Float32Array<ArrayBuffer> }
/** A note that is sounding: what is read, from where, how fast, how loud, how much of that from which way, and how quickly it dies. */
interface Sounding { table: Float32Array; at: number; step: number; much: number; east: number; south: number; house: number; dies: number }
/** What rings along, as a turning point with its loudness. */
interface Ringing { from: number; rise: number; long: number; much: number; hertz: number; east: number; south: number; house: number }

/** How hard a note can be struck: few steps, since each is a wave of its own. */
const HARD = [0.1, 0.3, 0.55, 0.85] as const;
/** Mixes one piece, stretch after stretch. */
export class Mixer {
  private readonly tables = new Map<string, Float32Array>(); private voices: Sounding[] = []; private ringing: Ringing[] = []; private note = 0; private ring = 0; private now = 0;
  /** How many notes sounded at once in the last stretch, and how many too soft to be missed were let go. */
  sounding = 0; dropped = 0;
  constructor(private readonly rate: number, private readonly piece: Packed, private how: Playing, /** Where nobody is waiting, as when a piece is written to a file, every pitch may be written out: `Infinity`. */ private readonly patience = PATIENCE) {}
  /** A pitch written out, and how fast it is to be read. */
  private table(voice: Voiced, f: number, back: boolean, manner: Manner): { table: Float32Array; step: number } {
    const sound = this.nameOf(voice), as = isInstrument(voice.sound) ? `${manner.hard} ${manner.long} ${manner.way ?? ""}` : "", own = `${sound} ${f.toFixed(2)} ${back} ${as}`, known = this.tables.get(own); if (known) return { table: known, step: 1 };
    const k = Math.round(Math.log2(f / LOWEST) * GRID), near = LOWEST * 2 ** (k / GRID), one = this.tables.size < OWN && this.spent < this.patience, key = one ? own : `${sound} ${near.toFixed(2)} ${back} ${as}`; let table = this.tables.get(key); if (!table) { const begun = performance.now(); table = back ? backward(this.table(voice, one ? f : near, false, manner).table, this.rate) : voiced(this.rate, voice, one ? f : near, manner); this.tables.set(key, table); this.spent += performance.now() - begun; } return { table, step: one ? 1 : f / near };
  }
  /** How long writing out new pitches has taken for this stretch. */
  private spent = 0; private readonly names = new Map<Voiced, string>();
  private nameOf(voice: Voiced): string { const { sound, patch, bands } = voice, built = sound === "Own" && patch; if (!built && isFlat(bands)) return sound; let name = this.names.get(voice); if (name === undefined) this.names.set(voice, name = `own:${JSON.stringify([built ? patch : sound, bands])}`); return name; }
  /** Goes to a place in the piece, in samples; with those that began before it and still sound, or without. */
  seek(from: number, how: Playing, still: boolean): void {
    this.how = how; this.names.clear(); const used = new Set(Object.values(how.voices).map(voice => this.nameOf(voice))); for (const key of this.tables.keys()) if (key.startsWith("own:") && !used.has(key.split(" ")[0])) this.tables.delete(key); this.now = from; this.voices = []; this.ringing = []; const { notes, rings } = this.piece, start = (at: number): number => Math.round(at * this.rate), first = (list: Float64Array): number => { let low = 0, high = list.length; while (low < high) { const mid = (low + high) >> 1; if (start(list[mid]) < from) low = mid + 1; else high = mid; } return low; };
    this.note = first(notes.at); this.ring = first(rings.at); if (!still) return;
    for (let i = this.note - 1; i >= 0 && from - start(notes.at[i]) < 6.2 * this.rate; i--) this.strike(i); for (let i = this.ring - 1; i >= 0 && from - start(rings.at[i]) < 12 * this.rate; i--) this.along(i);
  }
  /** Puts a note among those that sound. */
  private strike(i: number): void {
    const { at, hertz, loud, side, fore, voice, how, house, long, way, again, hard } = this.piece.notes, { voices, reach, echo } = this.how, own = voices[VOICES[voice[i]]], { sound, loud: share, patch } = own, f = heightOf(own, { hertz: hertz[i], reach }); if (share < 0.02) return;
    // What can be held is held as long as the note is, by steps an ear hardly hears, so that few have to be written out; and it goes out where a thing goes, and is not heard backward.
    const held = isInstrument(sound) && holds(sound) && long[i] > 0, left = how[i] === 2 && !held, manner: Manner = { hard: hard[i] >= 0 ? HARD[Math.min(HARD.length - 1, Math.floor(hard[i] * HARD.length))] : loud[i] < 0.28 ? 0.15 : loud[i] < 0.55 ? 0.4 : 0.75, long: held ? +(0.3 * 1.25 ** Math.round(Math.log(Math.max(0.3, long[i]) / 0.3) / Math.log(1.25))).toFixed(2) : 0, ...(held && way[i] ? { way: way[i] === 1 ? "in" : "out" } : {}) };
    // An ear is keenest at two to four thousand and dull low down.
    const ear = f > 700 ? (700 / f) ** 0.42 : f < 160 ? (160 / f) ** 0.3 : 1, much = (SOFTEST + LOUDER * loud[i]) * share * ear * (left ? 0.6 : 1);
    const put = (h: number, m: number, late: number, wide = 1): void => { const { table, step } = this.table(own, h, left, manner), from = Math.round((at[i] + late) * this.rate), place = (this.now - from) * step; if (place < table.length - 1) this.voices.push({ table, at: place, step, much: m, east: m * side[i] * wide, south: m * fore[i] * wide, house: house[i], dies: 1 / ((sound === "Own" ? patch ? lasts(patch) / 4 : 1 : isInstrument(sound) ? Math.max(0.12, held ? manner.long : table.length / this.rate / 5) : SOUNDS[sound].ring) * this.rate) }); };
    // One that is new has its octave above it, softly.
    put(f, much, 0); if (how[i] === 0 && voice[i] < 5 && f < Math.min(1000, reach.high / 2)) put(2 * f, 0.22 * much, 0.09);
    // An echo comes back from the other side.
    if (again[i] && echo > 0.02) put(f, echo * much, again[i], -0.7);
  }
  private along(i: number): void {
    const { at, rise, hertz, loud, long, side, fore, house } = this.piece.rings, one = { from: Math.round(at[i] * this.rate), rise: Math.max(1, rise[i] * this.rate), long: long[i] * this.rate, much: 0.055 * loud[i] * Math.min(1, (330 / hertz[i]) ** 0.35), hertz: hertz[i], east: side[i], south: fore[i], house: house[i] }; if (one.from + one.rise + one.long > this.now) this.ringing.push(one);
  }
  /**
   * The next stretch of so many samples, one strip for each building that is heard in it. Where there are more notes than
   * `most`, the softest fade out within the stretch: under so many others nobody hears them go.
   */
  next(n: number, most = Infinity): Strip[] {
    this.spent = 0; const { notes, rings } = this.piece, until = this.now + n, strips = new Map<number, Strip>(), of = (house: number): Strip => { let one = strips.get(house); if (!one) strips.set(house, one = { house, all: new Float32Array(n), east: new Float32Array(n), south: new Float32Array(n) }); return one; };
    for (; this.note < notes.at.length && Math.round(notes.at[this.note] * this.rate) < until; this.note++) this.strike(this.note); for (; this.ring < rings.at.length && Math.round(rings.at[this.ring] * this.rate) < until; this.ring++) this.along(this.ring);
    if (this.voices.length > most) { const loud = new Map(this.voices.map(one => [one, one.much * Math.exp(-Math.max(0, one.at) * one.dies)])), over = this.voices.length - most; this.dropped += over; for (const one of [...this.voices].sort((a, b) => loud.get(a)! - loud.get(b)!).slice(0, over)) one.dies = -1; }
    const kept: Sounding[] = []; this.sounding = this.voices.length;
    for (const one of this.voices) {
      const { table, step, house, dies } = one, { all, east, south } = of(house), last = table.length - 1, begins = one.at < 0 ? Math.min(n, Math.ceil(-one.at / step)) : 0; const { much, east: e, south: s } = one; let at = one.at + begins * step; const end = Math.min(n, begins + Math.ceil((last - at) / step));
      if (dies < 0) { const less = 1 / Math.max(1, end - begins); for (let i = begins; i < end; i++) { const k = at | 0, v = (table[k] + (table[k + 1] - table[k]) * (at - k)) * (1 - (i - begins) * less); all[i] += v * much; east[i] += v * e; south[i] += v * s; at += step; } continue; }
      if (step === 1) { for (let i = begins, k = at; i < end; i++, k++) { const v = table[k]; all[i] += v * much; east[i] += v * e; south[i] += v * s; } at += end - begins; } else for (let i = begins; i < end; i++) { const k = at | 0, v = table[k] + (table[k + 1] - table[k]) * (at - k); all[i] += v * much; east[i] += v * e; south[i] += v * s; at += step; }
      one.at = at; if (at < last) kept.push(one);
    }
    this.voices = kept;
    for (const one of this.ringing) { const { all, east, south } = of(one.house); for (let i = Math.max(0, one.from - this.now); i < n; i++) { const t = this.now + i - one.from; if (t > one.rise + one.long) break; const much = t < one.rise ? one.much * t / one.rise : one.much * (0.0002 / one.much) ** ((t - one.rise) / one.long), turn = 2 * Math.PI * one.hertz * t / this.rate, v = much * (Math.sin(turn) + 0.22 * Math.sin(2 * turn)); all[i] += v; east[i] += v * one.east; south[i] += v * one.south; } }
    this.now = until; this.ringing = this.ringing.filter(one => one.from + one.rise + one.long > until); return [...strips.values()];
  }
}
