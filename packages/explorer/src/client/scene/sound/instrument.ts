/**
 * @file instrument.ts
 * @description Plays what tune.ts and cadence.ts have found, and the air one is carried through. The notes of each building
 * come mixed from a worker (mixer.ts); here they get walls, a distance and a room. Every sound is made from sines and a
 * little noise, so that the page needs nothing from anywhere. Made to be soft: slow edges, no drums, the high end taken off.
 */
import type { Score, Voice } from "./cadence";
import { Mixer, packed, type Sound, type Strip } from "./mixer";
import type { Asked, Mixed } from "./strips";

declare const STRIPS: string;

/** How loud all of it is; how each kind of file sounds and how loud, how much of the room is heard, how much of the high end is kept, and the air: how loud, how much speeding up swells it, how bright. */
export interface Voicing { voices: Record<Voice, { sound: Sound; loud: number }>; volume: number; room: number; bright: number; air: { loud: number; rush: number; bright: number } }
/** The room it sounds in: noise that dies away, darker the longer it lasts. */
function room(context: BaseAudioContext, seconds: number): AudioBuffer {
  const { sampleRate: rate } = context, n = Math.ceil(seconds * rate), buffer = context.createBuffer(2, n, rate); let seed = 7; const random = (): number => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 2 ** 31 - 1; };
  for (let c = 0; c < 2; c++) { const data = buffer.getChannelData(c); let held = 0; for (let i = 0; i < n; i++) { const t = i / n, dark = 0.06 + 0.5 * (1 - t) ** 3; held += (random() - held) * dark; data[i] = held * Math.exp(-5.2 * t) * Math.min(1, i / (0.012 * rate)); } } return buffer;
}
/** A piece that is being played, and how the mixing goes: notes at once, those let go, those this machine could keep up with, and stretches that came too late. */
export interface Player { stop(): void; readonly how: { sounding: number; dropped: number; could: number; late: number } }
/** A building as it is heard from where one stands: how far one is in it, how much of its walls is window, how near it is, and on which side. */
export interface Behind { open: number; glazed: number; near: number; side: number; /** How far one is in another building, whose walls are then between as well. */ away: number }
interface House { into: GainNode; box: GainNode; wall: BiquadFilterNode; wall2: BiquadFilterNode; far: GainNode; pan: StereoPannerNode }
const LOUD = 0.85;
/** Up to where a wall without a window lets sound through, in vibrations a second, and how much further one that is all window. */
const SHUT = 240, GLASS = 620;
/** How much of what one hears goes into the room around. */
const SENT = 0.42;
/** How strong the air is, against one: some thirty decibels under the notes. */
const AIR = 0.024;
/** Plays a piece in a room, or in several buildings heard from where one stands. */
export class Instrument {
  private readonly out: GainNode; private readonly wet: GainNode; private readonly box: ConvolverNode; private air: { gain: GainNode; body: GainNode; tone: BiquadFilterNode; water: BiquadFilterNode } | null = null;
  private readonly soft: BiquadFilterNode; /** Past what takes the high end off the notes. */ private readonly straight: AudioNode;
  constructor(readonly context: BaseAudioContext, private how: Voicing, to: AudioNode = context.destination) {
    const soft = context.createBiquadFilter(), limit = context.createDynamicsCompressor(), low = context.createBiquadFilter(); this.out = context.createGain(); this.out.gain.value = LOUD * how.volume;
    soft.type = "highshelf"; soft.frequency.value = 3600; low.type = "highpass"; low.frequency.value = 38; limit.threshold.value = -16; limit.ratio.value = 4; limit.attack.value = 0.006; limit.release.value = 0.25; limit.knee.value = 14; this.straight = limit; this.out.connect(low).connect(soft).connect(limit).connect(to); this.last = limit;
    const hall = context.createConvolver(), thin = context.createBiquadFilter(); hall.buffer = room(context, 3.2); thin.type = "highpass"; thin.frequency.value = 200; this.wet = context.createGain(); this.wet.connect(thin).connect(hall).connect(this.out); this.soft = soft;
    // What one hears of a room from outside has first gone to and fro between its walls. One small room does for all of them, since what each sends into it has its own walls and side already.
    this.box = context.createConvolver(); this.box.buffer = room(context, 0.7); const on = context.createGain(); on.gain.value = SENT; this.box.connect(this.out); this.box.connect(on).connect(this.wet); this.voicing = how;
  }
  /** How it sounds from now on. */
  set voicing(how: Voicing) { const other = JSON.stringify(how.voices) !== JSON.stringify(this.how.voices); this.how = how; const at = this.context.currentTime; this.out.gain.setTargetAtTime(LOUD * how.volume, at, 0.05); this.wet.gain.setTargetAtTime(0.95 * how.room, at, 0.1); this.soft.gain.setTargetAtTime(-24 * (1 - how.bright), at, 0.1); if (other) this.anew?.(); }
  /** Has what is still to come mixed again, once a voice has changed. */
  private anew: (() => void) | null = null;
  /** What is heard, for whoever keeps it. */
  readonly last: AudioNode;
  private readonly houses = new Map<number, House>();
  private house(which: number): House {
    let one = this.houses.get(which); if (one) return one; const { context } = this, into = context.createGain(), box = context.createGain(), wall = context.createBiquadFilter(), wall2 = context.createBiquadFilter(), far = context.createGain(), pan = context.createStereoPanner(), send = context.createGain(); for (const each of [wall, wall2]) { each.type = "lowpass"; each.frequency.value = 20000; each.Q.value = 0.4; } send.gain.value = SENT; box.gain.value = 0;
    into.connect(wall).connect(wall2).connect(far).connect(pan).connect(this.out); pan.connect(box).connect(this.box); far.connect(send).connect(this.wet); one = { into, box, wall, wall2, far, pan }; this.houses.set(which, one); return one;
  }
  /**
   * How a building is heard. Its walls take the high end, as walls do, and let through what is low, so from outside one hears
   * the large files of it; the more window there is in them, the more comes out. Once one is in it, nothing is between.
   */
  hear(which: number, { open, glazed, near, side, away }: Behind): void {
    const { box, wall, wall2, far, pan } = this.house(which), at = this.context.currentTime, shut = (SHUT + GLASS * glazed) * (1 - 0.4 * away), cut = shut * (20000 / shut) ** open;
    for (const each of [wall, wall2]) each.frequency.setTargetAtTime(cut, at, 0.12); box.gain.setTargetAtTime(1.4 * (1 - open), at, 0.12); far.gain.setTargetAtTime(Math.max(open, near * (1 - 0.6 * away)) * (0.75 + 0.25 * open), at, 0.12); pan.pan.setTargetAtTime(Math.max(-0.85, Math.min(0.85, side)) * (1 - open), at, 0.12);
  }
  private noise: AudioBuffer | null = null;
  /**
   * Air at an ear: every height of it, up to where hearing ends, and not the same in both ears. It is never quite even, for
   * moving air comes in gusts, some a tenth of a second long and some the better part of one, with hardly anything between
   * two of them; without that it is a hiss that never stops.
   */
  private hiss(): AudioBuffer {
    if (this.noise) return this.noise; const { sampleRate: rate } = this.context, n = 7 * rate, buffer = this.context.createBuffer(2, n, rate), seam = Math.floor(rate / 3), swirl = (every: number): ((i: number) => number) => { const count = Math.max(4, Math.round(n / (every * rate))), at = Array.from({ length: count }, () => Math.random()); return i => { const x = i / n * count, k = Math.floor(x), f = x - k, s = f * f * (3 - 2 * f); return at[k % count] * (1 - s) + at[(k + 1) % count] * s; }; };
    for (const c of [0, 1]) { const data = buffer.getChannelData(c), small = swirl(0.09), large = swirl(0.62); for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (0.06 + 2.1 * large(i) ** 2 * (0.35 + 0.65 * small(i))); for (let i = 0; i < seam; i++) { const k = i / seam; data[i] = data[i] * Math.sqrt(k) + data[n - seam + i] * Math.sqrt(1 - k); } }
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
  private mixer: Worker | null = null; private takes = 0;
  /** Puts a strip where it belongs, to the sample. One that comes too late is taken up in the middle. */
  private lay({ house, left, right }: Strip, at: number, into: (house: number) => GainNode): AudioBufferSourceNode | null {
    const { context } = this, { sampleRate: rate } = context, source = context.createBufferSource(), buffer = context.createBuffer(2, left.length, rate), late = Math.max(0, Math.ceil((context.currentTime + 0.005) * rate) - at); if (late >= left.length) return null;
    buffer.copyToChannel(left, 0); buffer.copyToChannel(right, 1); source.buffer = buffer; source.connect(into(house)); source.start((at + late) / rate, late / rate); return source;
  }
  /**
   * Plays a piece from a place in it, every note from the building its file stands in. Whoever gives `begins` is told, once
   * the first of it is mixed, in how many seconds it will be heard, and nothing is lost of it; without, it joins in
   * `LEAD` seconds from now, wherever that is.
   */
  play(score: Score, from: number, houseOf: (file: number) => number, begins?: (inSeconds: number) => void): Player {
    const { context } = this, { sampleRate: rate } = context, start = Math.round(from * rate); let waits = begins !== undefined, zero = Math.ceil((context.currentTime + LEAD) * rate) - start; const how = { sounding: 0, dropped: 0, could: 0, late: 0 };
    const code = this.mixer ? "" : URL.createObjectURL(new Blob([STRIPS], { type: "text/javascript" })), worker = this.mixer ??= new Worker(code); if (code) URL.revokeObjectURL(code);
    /** What is played in one go; it fades as one, and with a new voice another takes over from it. */
    const begin = (): { id: number; into: (house: number) => GainNode; end: (at: number, soft: number) => void; sources: Set<AudioBufferSourceNode> } => { const gains = new Map<number, GainNode>(), sources = new Set<AudioBufferSourceNode>(); return { id: ++this.takes, sources, into: house => { let one = gains.get(house); if (!one) { gains.set(house, one = context.createGain()); one.connect(this.house(house).into); } return one; }, end: (at, soft) => { for (const gain of gains.values()) gain.gain.setTargetAtTime(0, at, soft); for (const source of sources) source.stop(at + 6 * soft); setTimeout(() => { for (const gain of gains.values()) gain.disconnect(); }, 1000 * (at - context.currentTime + 7 * soft)); } }; };
    let take = begin(); const ask = (asked: Asked): void => worker.postMessage(asked);
    worker.onmessage = ({ data }: MessageEvent<Mixed>) => { if (data.id !== take.id) return; if (waits) { waits = false; zero = Math.ceil((context.currentTime + SOON) * rate) - start; begins?.(SOON); } Object.assign(how, { sounding: data.sounding, dropped: data.dropped, could: data.could }); const at = zero + data.at, { sources } = take; if (at < context.currentTime * rate) how.late++; for (const strip of data.strips) { const source = this.lay(strip, at, take.into); if (source) { sources.add(source); source.onended = () => { source.disconnect(); sources.delete(source); }; } } };
    ask({ id: take.id, rate, piece: packed(score, houseOf), voices: this.how.voices, from: start });
    this.anew = () => { const at = context.currentTime + 0.35; take.end(at, 0.02); take = begin(); ask({ id: take.id, voices: this.how.voices, again: Math.round(at * rate) - zero }); };
    return { how, stop: () => { this.anew = null; take.end(context.currentTime, 0.08); take = begin(); ask({ stop: true }); } };
  }
  /** Lets the mixing go, with all it has made. */
  close(): void { this.mixer?.terminate(); this.mixer = null; this.anew = null; }
  /** Puts a stretch of a piece down at once, for whoever wants all of it now. */
  put(score: Score, from: number, until: number, houseOf: (file: number) => number): void { const { sampleRate: rate } = this.context, mixer = new Mixer(rate, packed(score, houseOf), this.how.voices), start = Math.round(from * rate), end = Math.round(until * rate); mixer.seek(start, this.how.voices, true); for (let at = start; at < end; at += rate) for (const strip of mixer.next(Math.min(rate, end - at))) this.lay(strip, at - start, house => this.house(house).into); }
}
/** How long before its first note a piece is begun, in seconds, so that nothing comes late. */
export const LEAD = 0.4;
/** How soon it is heard once the first of it is there. */
const SOON = 0.12;
/** A stretch of a piece at once, faster than it plays: to look at, and to keep. */
export async function render(score: Score, how: Voicing, from: number, until: number, /** From outside a building, or in it. */ behind: Behind = { open: 1, glazed: 1, near: 1, side: 0, away: 0 }): Promise<AudioBuffer> { const context = new OfflineAudioContext(2, Math.ceil((until - from) * 44100), 44100), instrument = new Instrument(context, how); instrument.hear(0, behind); instrument.put(score, from, until, () => 0); return context.startRendering(); }
