/**
 * @file instrument.ts
 * @description Plays what tune.ts and cadence.ts have found, and the air one is carried through. Every sound is made here from
 * sines and a little noise, so that the page needs nothing from anywhere. Made to be soft: slow edges, no drums, the high
 * end taken off.
 */
import type { Note, Ring, Score, Voice } from "./cadence";
import { OVERTONES } from "./tune";

/** Ways to begin a note and to let it die, all with the same overtones, since the tuning was reckoned with those: how long the lowest rings, how much sooner each higher one is gone, how strong they are at the start, and how soft the edge is. */
export const SOUNDS = {
  Pluck: { ring: 0.9, sooner: 1.1, high: 1, edge: 0.005 }, Glass: { ring: 0.7, sooner: 0.55, high: 0.8, edge: 0.003 }, Steel: { ring: 1.7, sooner: 0.7, high: 0.62, edge: 0.009 }, Wood: { ring: 0.24, sooner: 2.2, high: 0.6, edge: 0.004 }, Breath: { ring: 1.5, sooner: 0.35, high: 0.45, edge: 0.075 }, Pure: { ring: 1.1, sooner: 1.5, high: 0.12, edge: 0.012 }
} as const;
/** The name of a sound. */
export type Sound = keyof typeof SOUNDS;
/** How each kind of file sounds and how loud, how much of the room is heard, how much of the high end is kept, and the air: how loud, how much speeding up swells it, how bright. */
export interface Voicing { voices: Record<Voice, { sound: Sound; loud: number }>; room: number; bright: number; air: { loud: number; rush: number; bright: number } }
function pluck(rate: number, sound: Sound, f: number): Float32Array<ArrayBuffer> {
  const { ring: long, sooner, high, edge } = SOUNDS[sound], low = Math.max(0, Math.min(1, 1 - Math.log2(f / 65) / 5.4)), ring = long * (0.55 + 0.75 * low), n = Math.ceil(Math.min(5.5, ring * 5 + 0.1) * rate), out = new Float32Array(n), phase = OVERTONES.map(() => 0); let most = 0;
  for (let i = 0; i < n; i++) { const t = i / rate, rise = t < edge ? 0.5 - 0.5 * Math.cos(Math.PI * t / edge) : 1, sway = sound === "Breath" ? 1 + 0.002 * Math.sin(2 * Math.PI * 4.6 * t) : 1; let v = 0; for (let k = 0; k < OVERTONES.length; k++) { if (f * (k + 1) > 12000) break; phase[k] += 2 * Math.PI * f * (k + 1) * sway / rate; v += OVERTONES[k] * (k ? high : 1) * Math.exp(-t * (1 + sooner * k) / ring) * Math.sin(phase[k]); } out[i] = v * rise * Math.min(1, (n - i) / (0.03 * rate)); most = Math.max(most, Math.abs(out[i])); }
  for (let i = 0; i < n; i++) out[i] /= most; return out;
}
/** The room it sounds in: noise that dies away, darker the longer it lasts. */
function room(context: BaseAudioContext, seconds: number): AudioBuffer {
  const { sampleRate: rate } = context, n = Math.ceil(seconds * rate), buffer = context.createBuffer(2, n, rate); let seed = 7; const random = (): number => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 2 ** 31 - 1; };
  for (let c = 0; c < 2; c++) { const data = buffer.getChannelData(c); let held = 0; for (let i = 0; i < n; i++) { const t = i / n, dark = 0.06 + 0.5 * (1 - t) ** 3; held += (random() - held) * dark; data[i] = held * Math.exp(-5.2 * t) * Math.min(1, i / (0.012 * rate)); } } return buffer;
}
/** A piece that is being played. */
export interface Player { stop(): void }
/** A building as it is heard from where one stands: how far one is in it, how much of its walls is window, how near it is, and on which side. */
export interface Behind { open: number; glazed: number; near: number; side: number; /** How far one is in another building, whose walls are then between as well. */ away: number }
interface House { into: GainNode; box: GainNode; wall: BiquadFilterNode; wall2: BiquadFilterNode; far: GainNode; pan: StereoPannerNode }
/** Every third of an octave a pluck is written out; between, it is played a little faster or slower. */
const GRID = 3, LOUD = 0.85;
/** Up to where a wall without a window lets sound through, in vibrations a second, and how much further one that is all window. */
const SHUT = 240, GLASS = 620;
/** How strong the air is, against one: some thirty decibels under the notes. */
const AIR = 0.024;
/** Plays a piece in a room, or in several buildings heard from where one stands. */
export class Instrument {
  private readonly out: GainNode; private readonly wet: GainNode; private readonly kept = new Map<string, AudioBuffer>(); private air: { gain: GainNode; body: GainNode; tone: BiquadFilterNode; water: BiquadFilterNode } | null = null;
  private readonly soft: BiquadFilterNode; /** Past what takes the high end off the notes. */ private readonly straight: AudioNode;
  constructor(readonly context: BaseAudioContext, private how: Voicing, to: AudioNode = context.destination) {
    const soft = context.createBiquadFilter(), limit = context.createDynamicsCompressor(), low = context.createBiquadFilter(); this.out = context.createGain(); this.out.gain.value = LOUD;
    soft.type = "highshelf"; soft.frequency.value = 3600; low.type = "highpass"; low.frequency.value = 38; limit.threshold.value = -16; limit.ratio.value = 4; limit.attack.value = 0.006; limit.release.value = 0.25; limit.knee.value = 14; this.straight = limit; this.out.connect(low).connect(soft).connect(limit).connect(to); this.last = limit;
    const hall = context.createConvolver(), thin = context.createBiquadFilter(); hall.buffer = room(context, 3.2); thin.type = "highpass"; thin.frequency.value = 200; this.wet = context.createGain(); this.wet.connect(thin).connect(hall).connect(this.out); this.soft = soft; this.voicing = how;
  }
  /** How it sounds from now on. */
  set voicing(how: Voicing) { this.how = how; const at = this.context.currentTime; this.wet.gain.setTargetAtTime(0.95 * how.room, at, 0.1); this.soft.gain.setTargetAtTime(-24 * (1 - how.bright), at, 0.1); }
  /** What is heard, for whoever keeps it. */
  readonly last: AudioNode;
  private buffer(sound: Sound, k: number, back: boolean): AudioBuffer { const key = `${sound} ${k} ${back}`; let one = this.kept.get(key); if (one) return one; const { sampleRate: rate } = this.context; let data = pluck(rate, sound, 65.4 * 2 ** (k / GRID)); if (back) { data.reverse(); data = data.slice(Math.max(0, data.length - Math.floor(0.9 * rate))); for (let i = 0; i < 0.5 * rate && i < data.length; i++) data[i] *= i / (0.5 * rate); } one = this.context.createBuffer(1, data.length, rate); one.copyToChannel(data, 0); this.kept.set(key, one); return one; }
  private readonly houses = new Map<number, House>();
  private boxed: AudioBuffer | null = null;
  private house(which: number): House {
    let one = this.houses.get(which); if (one) return one; const { context } = this, into = context.createGain(), box = context.createGain(), hall = context.createConvolver(), wall = context.createBiquadFilter(), wall2 = context.createBiquadFilter(), far = context.createGain(), pan = context.createStereoPanner(), send = context.createGain(); for (const each of [wall, wall2]) { each.type = "lowpass"; each.frequency.value = 20000; each.Q.value = 0.4; } send.gain.value = 0.42; box.gain.value = 0; hall.buffer = this.boxed ??= room(context, 0.7);
    // What one hears of a room from outside has first gone to and fro between its walls.
    into.connect(wall); into.connect(box).connect(hall).connect(wall); wall.connect(wall2).connect(far).connect(pan).connect(this.out); far.connect(send).connect(this.wet); one = { into, box, wall, wall2, far, pan }; this.houses.set(which, one); return one;
  }
  /**
   * How a building is heard. Its walls take the high end, as walls do, and let through what is low, so from outside one hears
   * the large files of it; the more window there is in them, the more comes out. Once one is in it, nothing is between.
   */
  hear(which: number, { open, glazed, near, side, away }: Behind): void {
    const { box, wall, wall2, far, pan } = this.house(which), at = this.context.currentTime, shut = (SHUT + GLASS * glazed) * (1 - 0.4 * away), cut = shut * (20000 / shut) ** open;
    for (const each of [wall, wall2]) each.frequency.setTargetAtTime(cut, at, 0.12); box.gain.setTargetAtTime(1.4 * (1 - open), at, 0.12); far.gain.setTargetAtTime(Math.max(open, near * (1 - 0.6 * away)) * (0.75 + 0.25 * open), at, 0.12); pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, side)) * (1 - open), at, 0.12);
  }
  /** A file that is struck. One that is new has its octave above it, softly; one that leaves comes from nothing and is gone. */
  note({ hertz, voice, loud, side, how }: Note, at: number, house?: number): void {
    const { context } = this, { sound, loud: share } = this.how.voices[voice], strike = (f: number, much: number, late: number): void => { const k = Math.round(Math.log2(f / 65.4) * GRID), source = context.createBufferSource(), gain = context.createGain(), pan = context.createStereoPanner(), far = context.createGain(); source.buffer = this.buffer(sound, k, how === "left"); source.playbackRate.value = f / (65.4 * 2 ** (k / GRID)); gain.gain.value = much; pan.pan.value = 0.8 * side; far.gain.value = sound === "Breath" ? 0.55 : 0.34; source.connect(gain).connect(pan); if (house === undefined) { pan.connect(this.out); pan.connect(far).connect(this.wet); } else pan.connect(this.house(house).into); source.start(at + late); };
    /* An ear is keenest at two to four thousand and dull low down. */ const ear = hertz > 700 ? (700 / hertz) ** 0.42 : hertz < 160 ? (160 / hertz) ** 0.3 : 1, much = (0.09 + 0.23 * loud) * share * ear * (how === "left" ? 0.6 : 1); if (share < 0.02) return; strike(hertz, much, 0); if (how === "came" && hertz < 1000) strike(2 * hertz, 0.22 * much, 0.09);
  }
  /** What rings along with it, untouched: a tone without an edge. */
  ring({ rise, hertz, loud, long, side }: Ring, at: number, house?: number): void {
    const { context } = this, gain = context.createGain(), pan = context.createStereoPanner(), much = 0.055 * loud * Math.min(1, (330 / hertz) ** 0.35); gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(much, at + rise); gain.gain.exponentialRampToValueAtTime(0.0002, at + rise + long); pan.pan.value = 0.8 * side; gain.connect(pan); if (house === undefined) { pan.connect(this.out); pan.connect(this.wet); } else pan.connect(this.house(house).into);
    for (const [k, share] of [[1, 1], [2, 0.22]] as const) { const source = context.createOscillator(), own = context.createGain(); source.frequency.value = hertz * k; own.gain.value = share; source.connect(own).connect(gain); source.start(at); source.stop(at + rise + long + 0.05); }
  }
  private noise: AudioBuffer | null = null;
  /**
   * Air at an ear: every height of it, up to where hearing ends, and not the same in both ears. It is never quite even, for
   * moving air comes in small swirls, some a tenth of a second long and some a whole one; without them it is a hiss.
   */
  private hiss(): AudioBuffer {
    if (this.noise) return this.noise; const { sampleRate: rate } = this.context, n = 7 * rate, buffer = this.context.createBuffer(2, n, rate), seam = Math.floor(rate / 3), swirl = (every: number): ((i: number) => number) => { const count = Math.max(4, Math.round(n / (every * rate))), at = Array.from({ length: count }, () => Math.random()); return i => { const x = i / n * count, k = Math.floor(x), f = x - k, s = f * f * (3 - 2 * f); return at[k % count] * (1 - s) + at[(k + 1) % count] * s; }; };
    for (const c of [0, 1]) { const data = buffer.getChannelData(c), small = swirl(0.09), large = swirl(0.8); for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (0.35 + 0.45 * small(i) + 0.55 * large(i)); for (let i = 0; i < seam; i++) { const k = i / seam; data[i] = data[i] * Math.sqrt(k) + data[n - seam + i] * Math.sqrt(1 - k); } }
    return this.noise = buffer;
  }
  /**
   * The air one is carried through, hardly to be heard. It swells while one speeds up and lets go as soon as one slows down,
   * so it is gone before one arrives; under water it is dull and close. Each call says what is to be heard for a moment only:
   * whoever stops calling hears nothing, whatever the reason.
   */
  wind(speed: number, push: number, under: number): void {
    const { context, how: { air } } = this; if (!this.air) {
      if (!speed) return; const source = context.createBufferSource(), fine = context.createBiquadFilter(), tone = context.createBiquadFilter(), deep = context.createBiquadFilter(), body = context.createGain(), water = context.createBiquadFilter(), gain = context.createGain(); source.buffer = this.hiss(); source.loop = true; source.loopStart = 0; source.loopEnd = source.buffer.duration - 1 / 3;
      // What tickles is over two thousand; what gives it a body is under six hundred, and is all that is left of it under water.
      fine.type = "highpass"; fine.frequency.value = 1900; fine.Q.value = 0.4; tone.type = "lowpass"; tone.Q.value = 0.3; deep.type = "lowpass"; deep.frequency.value = 520; deep.Q.value = 0.3; water.type = "lowpass"; water.Q.value = 0.8; gain.gain.value = 0; source.connect(fine).connect(tone).connect(water); source.connect(deep).connect(body).connect(water); water.connect(gain).connect(this.straight); source.start(); this.air = { gain, body, tone, water };
    }
    const { gain, body, tone, water } = this.air, at = context.currentTime, much = Math.min(1.3, speed / 3), rush = Math.max(-0.95, Math.min(1.5, air.rush * push / 2.5)), level = air.loud * much ** 1.3 * (1 + 0.7 * rush);
    gain.gain.cancelScheduledValues(at); gain.gain.setTargetAtTime(level * AIR, at, 0.08); gain.gain.setTargetAtTime(0, at + 0.2, 0.1); body.gain.setTargetAtTime(0.7 + 4.3 * under, at, 0.1); tone.frequency.setTargetAtTime(Math.min(18000, (2600 + 11000 * air.bright * much) * 2 ** (0.6 * rush)), at, 0.09); water.frequency.setTargetAtTime(20000 * (330 / 20000) ** under, at, 0.10);
  }
  /** Plays a piece from a place in it, a little ahead of the ear, every note from the building its file stands in. */
  play(score: Score, from: number, houseOf: (file: number) => number): Player {
    const { context } = this, zero = context.currentTime + LEAD - from, after = <T,>(list: readonly T[], at: (one: T) => number): number => { const i = list.findIndex(one => at(one) >= from - 0.01); return i < 0 ? list.length : i; }; let note = after(score.notes, one => one.at), ring = after(score.rings, one => one.at), stopped = false;
    const ahead = (): void => { if (stopped) return; const until = context.currentTime - zero + 0.4; while (note < score.notes.length && score.notes[note].at < until) { const one = score.notes[note++]; if (zero + one.at > context.currentTime - 0.2) this.note(one, Math.max(context.currentTime, zero + one.at), houseOf(one.files[0])); } while (ring < score.rings.length && score.rings[ring].at < until) { const one = score.rings[ring++]; if (zero + one.at > context.currentTime - 0.2) this.ring(one, Math.max(context.currentTime, zero + one.at), houseOf(one.files[0])); } };
    this.out.gain.cancelScheduledValues(context.currentTime); this.out.gain.setTargetAtTime(LOUD, context.currentTime, 0.05); ahead(); const timer = setInterval(ahead, 120);
    return { stop: () => { stopped = true; clearInterval(timer); this.out.gain.setTargetAtTime(0, context.currentTime, 0.18); setTimeout(() => { if (stopped) this.out.gain.setTargetAtTime(LOUD, context.currentTime, 0.05); }, 1600); } };
  }
}
/** How long before its first note a piece is begun, in seconds, so that nothing comes late. */
export const LEAD = 0.12;
/** A stretch of a piece at once, faster than it plays: to look at, and to keep. */
export async function render(score: Score, how: Voicing, from: number, until: number, /** From outside a building, or in it. */ behind?: Behind): Promise<AudioBuffer> { const context = new OfflineAudioContext(2, Math.ceil((until - from) * 44100), 44100), instrument = new Instrument(context, how), house = behind ? 0 : undefined; if (behind) instrument.hear(0, behind); for (const one of score.notes) if (one.at >= from && one.at < until) instrument.note(one, one.at - from, house); for (const one of score.rings) if (one.at >= from && one.at < until) instrument.ring(one, one.at - from, house); return context.startRendering(); }
