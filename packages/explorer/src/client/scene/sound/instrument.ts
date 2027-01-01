/**
 * @file instrument.ts
 * @description Plays what tune.ts and cadence.ts have found, and the air one is carried through. The notes of each building
 * come mixed from a worker (mixer.ts); here they get walls, a distance and a room. Every sound is made from sines and a
 * little noise, so that the page needs nothing from anywhere. Made to be soft: slow edges, no drums, the high end taken off.
 */
import { HIGH, LOW, WIDE, type Bands } from "./bands";
import type { Score, Voice } from "./cadence";
import { heightOf, Mixer, packed, voiced, within, type Playing, type Strip } from "./mixer";
import type { Asked, Mixed } from "./strips";

declare const STRIPS: string;
/** Starts one that mixes, or records, beside the page (strips.ts). */
export function besideThePage(): Worker { const code = URL.createObjectURL(new Blob([STRIPS], { type: "text/javascript" })), worker = new Worker(code); URL.revokeObjectURL(code); return worker; }

/**
 * The air one is carried through: noise through a filter that rings, which drifts about and climbs as one goes faster, as
 * wind is made on a synthesizer. How loud it is; whether the filter lets through what is low or a band; where it stands while one
 * goes slowly, how much it rings, how many octaves it climbs at full speed, how many it drifts and how often a second; how
 * uneven the air is; how much of what is low is in it beside the filter; how much speeding up swells it; and how soon it comes
 * and goes, in seconds. `pipes` is how much the packages under a room sound in it, each at its own note, as pipes do that air
 * goes over.
 */
export interface Air { loud: number; pipes: number; kind: "low" | "band"; cutoff: number; resonance: number; follow: number; wander: number; pace: number; gusts: number; body: number; rush: number; attack: number; release: number }
/** How what is far off is heard: how loud the farthest still is against what is near, how steeply it falls off on the way there, how many octaves more or less the walls let through, how far apart left and right are, and how much one hears of the other buildings from inside one. */
export interface Distance { least: number; fall: number; walls: number; wide: number; others: number }
/** How loud all of it is; how each kind of file sounds and how loud, and from how low to how high; what is taken from the whole or given to it in three bands; how much of the room is heard, what is far off, and the air. */
export interface Voicing extends Playing { volume: number; bands: Bands; room: number; distance: Distance; air: Air }
/** What comes back of a knock in the room it sounds in, left and right: noise that dies away, darker the longer it lasts. */
export function answersOf(rate: number, seconds: number): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] {
  const n = Math.ceil(seconds * rate), sides: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] = [new Float32Array(n), new Float32Array(n)]; let seed = 7; const random = (): number => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; return ((seed ^ seed >>> 13) >>> 0) / 2 ** 31 - 1; };
  for (const data of sides) { let held = 0; for (let i = 0; i < n; i++) { const t = i / n, dark = 0.06 + 0.5 * (1 - t) ** 3; held += (random() - held) * dark; data[i] = held * Math.exp(-5.2 * t) * Math.min(1, i / (0.012 * rate)); } } return sides;
}
const room = (context: BaseAudioContext, seconds: number): AudioBuffer => { const sides = answersOf(context.sampleRate, seconds), buffer = context.createBuffer(2, sides[0].length, context.sampleRate); sides.forEach((side, c) => buffer.copyToChannel(side, c)); return buffer; };
/** A piece that is being played, and how the mixing goes: notes at once, those let go, those this machine could keep up with, and stretches that came too late. */
export interface Player { stop(): void; readonly how: { sounding: number; dropped: number; could: number; late: number } }
/** A building as it is heard from where one stands: how far one is in it, how much of its walls is window, how near it is (1 where it fills a good part of the picture, 0 where it is lost in it), on which side, and which way one is turned: where one's right is, toward the east and toward the south, and how far to the right of its middle one stands, against how far it reaches. */
export interface Behind { open: number; glazed: number; near: number; side: number; right: readonly [east: number, south: number]; off: number; /** How far one is in another building, whose walls are then between as well. */ away: number }
interface House { into: GainNode; /** How much of what comes from the middle, the east and the south goes to the left ear, and how much to the right. */ ears: readonly (readonly [GainNode, GainNode])[]; box: GainNode; wall: BiquadFilterNode; wall2: BiquadFilterNode; far: GainNode; pan: StereoPannerNode }
/** How loud all of it is, before whoever listens turns it. */
export const LOUD = 0.85;
/** Up to where a wall without a window lets sound through, in vibrations a second, and how much further one that is all window. */
const SHUT = 240, GLASS = 620;
/** How loud places are held back: from how many decibels on, over how many that sets in, to what part, and how soon. */
export const HOLDS = { threshold: -16, knee: 14, ratio: 4, attack: 0.006, release: 0.25 } as const;
/** How loud the room is, before whoever listens turns it. */
export const WET = 0.95;
/** For how many seconds the room answers. */
export const ANSWERS = 3.2;
/** How much of what one hears goes into the room around. */
export const SENT = 0.42;
/** How strong the air is, against one: some thirty decibels under the notes. */
const AIR = 0.024;
/** How many pipes the air goes over at once. */
export const PIPES = 6;
/** What one hears of a voice by itself: after how many seconds, how high, how long held, and whether it goes out or comes in. */
const HEARD: Readonly<Partial<Record<Voice, readonly (readonly [after: number, hertz: number, long: number, way?: "in" | "out"])[]>>> & { code: readonly (readonly [number, number, number])[] } = {
  code: [[0, 147, 0], [0.32, 330, 0], [0.58, 880, 0]], roots: [[0, 73, 1.7], [1.5, 196, 1.1], [2.5, 659, 0.45]], ties: [[0, 104, 1.8, "out"], [0.9, 62, 2.2, "in"]], wires: [[0, 760, 0], [0.22, 1490, 0], [0.36, 1060, 0], [0.7, 560, 0]]
};
/** What each ear gets of a sound that comes from straight ahead. */
export const HALF = Math.SQRT1_2;
/** Has a gain hand on the three parts of a strip as they are, and not mix them down as if they were left, right and middle. */
const threeWays = (gain: GainNode): GainNode => { gain.channelCount = 3; gain.channelCountMode = "explicit"; gain.channelInterpretation = "discrete"; return gain; };
/** Plays a piece in a room, or in several buildings heard from where one stands. */
export class Instrument {
  private readonly out: GainNode; private readonly wet: GainNode; private readonly box: ConvolverNode; private air: { gain: GainNode; body: GainNode; level: GainNode; tones: BiquadFilterNode[]; drift: GainNode; drifting: AudioBufferSourceNode; gust: GainNode; still: GainNode; water: BiquadFilterNode; pipes: { tone: BiquadFilterNode; gain: GainNode }[] } | null = null;
  /** What no speaker is to be troubled with, and the three bands. */
  private readonly deepest: BiquadFilterNode; private readonly bands: readonly [BiquadFilterNode, BiquadFilterNode, BiquadFilterNode];
  constructor(readonly context: BaseAudioContext, private how: Voicing, to: AudioNode = context.destination) {
    const limit = context.createDynamicsCompressor(), low = context.createBiquadFilter(), bands = [context.createBiquadFilter(), context.createBiquadFilter(), context.createBiquadFilter()] as const; this.out = context.createGain(); this.out.gain.value = LOUD * how.volume;
    bands[0].type = "lowshelf"; bands[0].frequency.value = LOW; bands[1].type = "peaking"; bands[1].Q.value = WIDE; bands[2].type = "highshelf"; bands[2].frequency.value = HIGH; low.type = "highpass"; low.frequency.value = 38; for (const key of Object.keys(HOLDS) as (keyof typeof HOLDS)[]) limit[key].value = HOLDS[key]; this.out.connect(low).connect(bands[0]).connect(bands[1]).connect(bands[2]).connect(limit).connect(to); this.deepest = low; this.bands = bands; this.last = limit;
    const hall = context.createConvolver(), thin = context.createBiquadFilter(); hall.buffer = room(context, ANSWERS); thin.type = "highpass"; thin.frequency.value = 200; this.wet = context.createGain(); this.wet.connect(thin).connect(hall).connect(this.out);
    // What one hears of a room from outside has first gone to and fro between its walls. One small room does for all of them, since what each sends into it has its own walls and side already.
    this.box = context.createConvolver(); this.box.buffer = room(context, 0.7); const on = context.createGain(); on.gain.value = SENT; this.box.connect(this.out); this.box.connect(on).connect(this.wet); this.voicing = how;
  }
  /** How it sounds from now on. */
  set voicing(how: Voicing) { const played = ({ voices, reach, echo }: Playing): string => JSON.stringify([voices, reach, echo]), other = played(how) !== played(this.how), { bands: { low, middle, at: bell, high }, reach } = how; this.how = how; const at = this.context.currentTime; this.out.gain.setTargetAtTime(LOUD * how.volume * this.stands, at, 0.05); this.wet.gain.setTargetAtTime(WET * how.room, at, 0.1); [low, middle, high].forEach((much, i) => this.bands[i].gain.setTargetAtTime(much, at, 0.05)); this.bands[1].frequency.setTargetAtTime(bell, at, 0.05); this.deepest.frequency.setTargetAtTime(Math.max(38, 0.8 * reach.low), at, 0.05); if (other) { clearTimeout(this.later); this.later = setTimeout(() => this.anew?.(), 140); } }
  /** How much is left of it while it stands back. */
  private stands = 1;
  /** Stands back while something else is being written, so that one hears at once that it was asked for, and comes forward again with that. */
  yields(on: boolean): void { const to = on ? 0.25 : 1; if (to === this.stands) return; this.stands = to; this.out.gain.setTargetAtTime(LOUD * this.how.volume * to, this.context.currentTime, on ? 0.12 : 0.04); }
  private later: ReturnType<typeof setTimeout> | undefined;
  /** Has what is still to come mixed again, once a voice has changed. */
  private anew: (() => void) | null = null;
  /** What is heard, for whoever keeps it. */
  readonly last: AudioNode;
  private readonly houses = new Map<number, House>();
  private house(which: number): House {
    let one = this.houses.get(which); if (one) return one; const { context } = this, into = context.createGain(), parts = context.createChannelSplitter(3), both = context.createChannelMerger(2), ears = [0, 1, 2].map(way => { const pair = [context.createGain(), context.createGain()] as const; pair.forEach((gain, ear) => { gain.gain.value = way ? 0 : HALF; parts.connect(gain, way); gain.connect(both, 0, ear); }); return pair; }), box = context.createGain(), wall = context.createBiquadFilter(), wall2 = context.createBiquadFilter(), far = context.createGain(), pan = context.createStereoPanner(), send = context.createGain(); for (const each of [wall, wall2]) { each.type = "lowpass"; each.frequency.value = 20000; each.Q.value = 0.4; } send.gain.value = SENT; box.gain.value = 0;
    threeWays(into); into.connect(parts); both.connect(wall).connect(wall2).connect(far).connect(pan).connect(this.out); pan.connect(box).connect(this.box); far.connect(send).connect(this.wet); one = { into, ears, box, wall, wall2, far, pan }; this.houses.set(which, one); return one;
  }
  /**
   * How a building is heard. Its walls take the high end, as walls do, and let through what is low, so from outside one hears
   * the large files of it; the more window there is in them, the more comes out. Once one is in it, nothing is between.
   */
  hear(which: number, { open, glazed, near, side, right, off, away }: Behind): void {
    const { ears, box, wall, wall2, far, pan } = this.house(which), at = this.context.currentTime, { least, fall, walls, wide: apart, others } = this.how.distance, shut = Math.min(18000, (SHUT + GLASS * glazed) * 2 ** walls * (1 - 0.4 * away)), cut = shut * (20000 / shut) ** open;
    for (const each of [wall, wall2]) each.frequency.setTargetAtTime(cut, at, 0.12); box.gain.setTargetAtTime(1.4 * (1 - open), at, 0.12); far.gain.setTargetAtTime(Math.max(open, (least + (1 - least) * near ** fall) * (1 - (1 - others) * away)) * (0.75 + 0.25 * open), at, 0.12); pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, Math.max(-0.85, Math.min(0.85, side)) * apart)) * (1 - open), at, 0.12);
    // From outside all of it comes from about one place; the farther one is in it, the more is all round.
    const wide = Math.min(1, 0.8 * apart) * (0.3 + 0.7 * open), shift = [-wide * open * Math.max(-1, Math.min(1, off)), wide * right[0], wide * right[1]]; ears.forEach((pair, way) => pair.forEach((gain, ear) => gain.gain.setTargetAtTime(HALF * ((way ? 0 : 1) + (ear ? 1 : -1) * shift[way]), at, 0.12)));
  }
  /** Noise as even as it can be, not the same in both ears, and without a seam. */
  private hiss(): AudioBuffer {
    const { sampleRate: rate } = this.context, n = 6 * rate, buffer = this.context.createBuffer(2, n, rate), seam = Math.floor(rate / 3); for (const c of [0, 1]) { const data = buffer.getChannelData(c); for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1; for (let i = 0; i < seam; i++) { const k = i / seam; data[i] = data[i] * Math.sqrt(k) + data[n - seam + i] * Math.sqrt(1 - k); } } return buffer;
  }
  /** A curve that goes up and down as it likes, between -1 and 1, once a second: a slow swing with a quicker one on it, and no two alike. */
  private roaming(): AudioBuffer {
    const { sampleRate: rate } = this.context, SECONDS = 47, buffer = this.context.createBuffer(1, SECONDS * rate, rate), data = buffer.getChannelData(0), swing = (every: number): ((t: number) => number) => { const count = Math.round(SECONDS / every), at = Array.from({ length: count }, () => Math.random() * 2 - 1); return t => { const x = t / SECONDS * count, k = Math.floor(x), f = x - k, s = f * f * (3 - 2 * f); return at[k % count] * (1 - s) + at[(k + 1) % count] * s; }; }, slow = swing(1), quick = swing(0.31); for (let i = 0; i < data.length; i++) data[i] = 0.75 * slow(i / rate) + 0.25 * quick(i / rate); return buffer;
  }
  /**
   * The air one is carried through, hardly to be heard. It swells while one speeds up and lets go as soon as one slows down,
   * so it is gone before one arrives; under water it is dull and close. Each call says what is to be heard for a moment only:
   * whoever stops calling hears nothing, whatever the reason.
   */
  wind(speed: number, push: number, under: number, /** The notes of the pipes that are near, and how near. */ pipes: readonly { hertz: number; near: number }[] = []): void {
    const { context, how: { air } } = this; if (!this.air) {
      if (!speed || !air.loud) return; const source = context.createBufferSource(), tones = [0, 1].map(() => context.createBiquadFilter()), level = context.createGain(), deep = context.createBiquadFilter(), body = context.createGain(), water = context.createBiquadFilter(), gust = context.createGain(), still = context.createGain(), gain = context.createGain(), drift = context.createGain(), drifting = context.createBufferSource(); source.buffer = this.hiss(); drifting.buffer = this.roaming(); for (const each of [source, drifting]) { each.loop = true; } source.loopEnd = source.buffer.duration - 1 / 3;
      // The filter drifts, and with the same curve the air grows and falls: a gust is higher and louder at once.
      deep.type = "lowpass"; deep.frequency.value = 220; deep.Q.value = 0.3; water.type = "lowpass"; water.Q.value = 0.8; gain.gain.value = 0; still.gain.value = 1; drifting.connect(drift); for (const tone of tones) drift.connect(tone.detune); drifting.connect(gust).connect(still.gain); source.connect(tones[0]).connect(tones[1]).connect(level).connect(still); source.connect(deep).connect(body).connect(still); still.connect(water).connect(gain).connect(this.bands[0]); const reeds = Array.from({ length: PIPES }, () => { const tone = context.createBiquadFilter(), own = context.createGain(); tone.type = "bandpass"; tone.Q.value = 45; own.gain.value = 0; source.connect(tone).connect(own).connect(still); return { tone, gain: own }; }); source.start(); drifting.start(0, Math.random() * 40); this.air = { gain, body, level, tones, drift, drifting, gust, still, water, pipes: reeds };
    }
    const { gain, body, level, tones, drift, drifting, gust, still, water, pipes: reeds } = this.air, at = context.currentTime, much = Math.min(1.3, speed / 3), rush = Math.max(-0.95, Math.min(1.5, air.rush * push / 2.5)), loud = air.loud * much ** 1.3 * (1 + 0.7 * rush), cut = Math.max(40, Math.min(16000, air.cutoff * 2 ** (air.follow * much + 0.4 * rush)));
    gain.gain.cancelScheduledValues(at); gain.gain.setTargetAtTime(loud * AIR, at, air.attack); gain.gain.setTargetAtTime(0, at + 0.2, air.release); water.frequency.setTargetAtTime(20000 * (330 / 20000) ** under, at, 0.10);
    // The narrower it is the less comes through: it is as loud wherever the filter is turned.
    const through = air.kind === "band" ? cut / Math.max(0.7, air.resonance) : cut; level.gain.setTargetAtTime(Math.min(14, Math.sqrt(9000 / through)), at, 0.1); body.gain.setTargetAtTime(6 * air.body * (1 + under), at, 0.1);
    tones.forEach((tone, i) => { tone.type = air.kind === "band" && !i ? "bandpass" : "lowpass"; tone.Q.value = i ? 0.5 : air.kind === "band" ? air.resonance : 20 * Math.log10(Math.max(0.5, air.resonance)); tone.frequency.setTargetAtTime(i && air.kind === "band" ? Math.min(18000, cut * 2.5) : cut, at, 0.09); }); // What comes through so narrow a filter is little, and the less the lower it stands.
    reeds.forEach(({ tone, gain: own }, i) => { const pipe = pipes[i]; if (pipe) tone.frequency.setTargetAtTime(within(this.how.reach, pipe.hertz), at, 0.05); own.gain.setTargetAtTime(pipe ? air.pipes * pipe.near * Math.min(60, Math.sqrt(9000 * 45 / pipe.hertz)) / Math.sqrt(Math.max(1, pipes.length)) : 0, at, 0.15); }); drift.gain.setTargetAtTime(1200 * air.wander, at, 0.1); drifting.playbackRate.setTargetAtTime(Math.max(0.02, air.pace), at, 0.1); gust.gain.setTargetAtTime(0.9 * air.gusts, at, 0.1); still.gain.setTargetAtTime(1, at, 0.1);
  }
  private blowing: ReturnType<typeof setInterval> | undefined;
  /** Lets one hear the air by itself, as it is on a way of some seconds. */
  blow(blown: readonly { hertz: number; near: number }[] = []): void { clearInterval(this.blowing); const begun = this.context.currentTime, LONG = 3.2; let was = 0; this.blowing = setInterval(() => { const t = (this.context.currentTime - begun) / LONG; if (t >= 1) { clearInterval(this.blowing); return; } const speed = 3.4 * Math.sin(Math.PI * t) ** 2; this.wind(speed, (speed - was) / 0.05, 0, blown); was = speed; }, 50); }
  private tapped: GainNode | null = null;
  /** Lets one hear a voice by itself: a large one of its kind, a middle one and a small one; and of strings, which are bowed as well, the way they go out and come in. */
  tap(voice: Voice): void {
    const { context, how: { voices, reach } } = this, { sampleRate: rate } = context, own = voices[voice], gain = context.createGain(), begins = context.currentTime + 0.02; this.tapped?.gain.setTargetAtTime(0, begins, 0.02); this.tapped = gain; gain.gain.value = 0.3 * Math.max(0.3, own.loud); gain.connect(this.out); gain.connect(this.wet);
    for (const [after, hertz, long, way] of HEARD[voice] ?? HEARD.code) { const table = voiced(rate, own, heightOf(own, { hertz, reach }), { hard: 0.4, long, ...(way ? { way } : {}) }), buffer = context.createBuffer(1, table.length, rate), source = context.createBufferSource(); buffer.copyToChannel(table as Float32Array<ArrayBuffer>, 0); source.buffer = buffer; source.connect(gain); source.start(begins + after); }
  }
  private mixer: Worker | null = null; private takes = 0;
  private get playing(): Playing { const { voices, reach, echo } = this.how; return { voices, reach, echo }; }
  /** Puts a strip where it belongs, to the sample. One that comes too late is taken up in the middle. */
  private lay({ house, all, east, south }: Strip, at: number, into: (house: number) => GainNode): AudioBufferSourceNode | null {
    const { context } = this, { sampleRate: rate } = context, source = context.createBufferSource(), buffer = context.createBuffer(3, all.length, rate), late = Math.max(0, Math.ceil((context.currentTime + 0.005) * rate) - at); if (late >= all.length) return null;
    [all, east, south].forEach((part, i) => buffer.copyToChannel(part, i)); source.buffer = buffer; source.connect(into(house)); source.start((at + late) / rate, late / rate); return source;
  }
  /**
   * Plays a piece from a place in it, every note from the building its file stands in. Whoever gives `begins` is told, once
   * the first of it is mixed, in how many seconds it will be heard, and nothing is lost of it; without, it joins in
   * `LEAD` seconds from now, wherever that is.
   */
  play(score: Score, from: number, houseOf: (file: number) => number, begins?: (inSeconds: number) => void): Player {
    const { context } = this, { sampleRate: rate } = context, start = Math.round(from * rate); let waits = begins !== undefined, zero = Math.ceil((context.currentTime + LEAD) * rate) - start; const how = { sounding: 0, dropped: 0, could: 0, late: 0 };
    const worker = this.mixer ??= besideThePage();
    /** What is played in one go; it fades as one, and with a new voice another takes over from it. */
    const begin = (): { id: number; into: (house: number) => GainNode; end: (at: number, soft: number) => void; sources: Set<AudioBufferSourceNode> } => { const gains = new Map<number, GainNode>(), sources = new Set<AudioBufferSourceNode>(); return { id: ++this.takes, sources, into: house => { let one = gains.get(house); if (!one) { gains.set(house, one = threeWays(context.createGain())); one.connect(this.house(house).into); } return one; }, end: (at, soft) => { for (const gain of gains.values()) gain.gain.setTargetAtTime(0, at, soft); for (const source of sources) source.stop(at + 6 * soft); setTimeout(() => { for (const gain of gains.values()) gain.disconnect(); }, 1000 * (at - context.currentTime + 7 * soft)); } }; };
    let take = begin(); const ask = (asked: Asked): void => worker.postMessage(asked);
    worker.onmessage = ({ data }: MessageEvent<Mixed>) => { if (data.id !== take.id) return; if (waits) { waits = false; zero = Math.ceil((context.currentTime + SOON) * rate) - start; begins?.(SOON); } Object.assign(how, { sounding: data.sounding, dropped: data.dropped, could: data.could }); const at = zero + data.at, { sources } = take; if (at < context.currentTime * rate) how.late++; for (const strip of data.strips) { const source = this.lay(strip, at, take.into); if (source) { sources.add(source); source.onended = () => { source.disconnect(); sources.delete(source); }; } } };
    ask({ id: take.id, rate, piece: packed(score, houseOf), how: this.playing, from: start });
    this.anew = () => { const at = context.currentTime + 0.35; take.end(at, 0.02); take = begin(); ask({ id: take.id, how: this.playing, again: Math.round(at * rate) - zero }); };
    return { how, stop: () => { this.anew = null; take.end(context.currentTime, 0.08); take = begin(); ask({ stop: true }); } };
  }
  /** Lets the mixing go, with all it has made. */
  close(): void { clearInterval(this.blowing); clearTimeout(this.later); this.mixer?.terminate(); this.mixer = null; this.anew = null; }
  /** Puts a stretch of a piece down at once, for whoever wants all of it now. */
  put(score: Score, from: number, until: number, houseOf: (file: number) => number): void { const { sampleRate: rate } = this.context, mixer = new Mixer(rate, packed(score, houseOf), this.how, Infinity), start = Math.round(from * rate), end = Math.round(until * rate); mixer.seek(start, this.how, true); for (let at = start; at < end; at += rate) for (const strip of mixer.next(Math.min(rate, end - at))) this.lay(strip, at - start, house => this.house(house).into); }
}
/** How long before its first note a piece is begun, in seconds, so that nothing comes late. */
export const LEAD = 0.4;
/** How soon it is heard once the first of it is there. */
const SOON = 0.12;
/** A stretch of a piece at once, faster than it plays: to look at, and to keep. */
export async function render(score: Score, how: Voicing, from: number, until: number, /** From outside a building, or in it. */ behind: Behind = { open: 1, glazed: 1, near: 1, side: 0, right: [HALF, -HALF], off: 0, away: 0 }): Promise<AudioBuffer> { const context = new OfflineAudioContext(2, Math.ceil((until - from) * 44100), 44100), instrument = new Instrument(context, how); instrument.hear(0, behind); instrument.put(score, from, until, () => 0); return context.startRendering(); }
