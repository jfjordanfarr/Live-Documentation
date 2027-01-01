/**
 * @file recording.ts
 * @description Records a song (song.ts): mixes it from its first note until the last has died away, in the same room and with the same hand on its
 * bands as it has on the page, and hands it on as an MP3 file. It needs no browser, and it is the same file wherever it is made.
 *
 * Two things are left out that the page needs and a file does not: walls and distance, and the hand that holds loud places back, since here it is known
 * beforehand how loud the loudest is. That hand takes one decibel of the eighteen or so between quiet and loud.
 */
import { filterOf, HIGH, LOW } from "./bands";
import { ANSWERS, answersOf, HALF, LOUD, SENT, WET, type Voicing } from "./instrument";
import { Mixer, type Packed } from "./mixer";
import { filed, LOUDER, Mp3, RATE } from "./mp3";
import { RIGHT, type Seat, type Take } from "./song";
import { Filter, passing, Room } from "./studio";

/** How many samples are made in one go: some three quarters of a second. */
export const STRETCH = 32768;
/** It is over when what still sounds is so much softer than the loudest was, or after so many seconds. */
const GONE = 0.001, AT_MOST = 14;

/** Mixes a piece for a recording, stretch after stretch. */
export class Recording {
  private readonly mixer: Mixer; private readonly ways: (readonly [dry: readonly number[][], sent: readonly number[][]] | null)[]; private readonly hall = new Room(RATE, answersOf(RATE, ANSWERS), STRETCH); private readonly thin = [0, 1].map(() => new Filter(passing(RATE, "high", 200, 1))); private readonly last: Filter[][]; private readonly gain: number; private done = 0;
  /** The loudest there was so far. */
  peak = 0;
  constructor(piece: Packed, private readonly long: number, how: Voicing, seats: readonly (Seat | null)[]) {
    const { bands, reach, volume, room } = how, [east, south] = RIGHT; this.mixer = new Mixer(RATE, piece, how, Infinity); this.gain = LOUD * volume;
    // What each ear gets of a building, of what in it lies east and of what lies south; and the two ears then as one puts a pair of them to the left or the right.
    this.ways = seats.map(seat => { if (!seat) return null; const ears = [-1, 1].map(ear => [HALF, HALF * ear * seat.wide * east, HALF * ear * seat.wide * south]), x = (seat.at <= 0 ? seat.at + 1 : seat.at) * Math.PI / 2, [l, r] = ears, near = Math.cos(x), far = Math.sin(x); return [seat.at <= 0 ? [l.map((v, i) => v + r[i] * near), r.map(v => v * far)] : [l.map(v => v * near), r.map((v, i) => v + l[i] * far)], ears.map(ear => ear.map(v => SENT * WET * room * v))]; });
    this.last = [0, 1].map(() => [passing(RATE, "high", Math.max(38, 0.8 * reach.low), 1), ...([["low", LOW, bands.low], ["bell", bands.at, bands.middle], ["high", HIGH, bands.high]] as const).flatMap(([kind, hertz, much]) => much ? [filterOf(RATE, kind, hertz, much)] : [])].map(shape => new Filter(shape)));
  }
  /** How much of it there is by now, from 0 to 1. */
  get share(): number { return Math.min(1, this.done / RATE / this.long); }
  /** The next stretch, left and right; nothing once it has died away. */
  next(): [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>] | null {
    const since = this.done / RATE - this.long; if (since >= AT_MOST || since >= 0 && this.quiet) return null; const dry = [new Float32Array(STRETCH), new Float32Array(STRETCH)] as [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>], wet = [new Float32Array(STRETCH), new Float32Array(STRETCH)] as const;
    for (const { house, all, east, south } of this.mixer.next(STRETCH)) { const way = this.ways[house]; if (!way) continue; way.forEach((ears, sent) => ears.forEach(([a, b, c], ear) => { const out = (sent ? wet : dry)[ear]; for (let i = 0; i < STRETCH; i++) out[i] += a * all[i] + b * east[i] + c * south[i]; })); }
    wet.forEach((side, ear) => this.thin[ear].run(side)); this.hall.run(wet[0], wet[1]); let most = 0; dry.forEach((side, ear) => { const back = wet[ear]; for (let i = 0; i < STRETCH; i++) side[i] = this.gain * (side[i] + back[i]); for (const filter of this.last[ear]) filter.run(side); for (const v of side) most = Math.max(most, Math.abs(v)); }); this.peak = Math.max(this.peak, most); this.quiet = most < GONE * this.peak; this.done += STRETCH; return dry;
  }
  private quiet = false;
}

/** How much room is left over the loudest place, since what comes out of the format is a little other than what went in. */
const ROOM = 0.89;
/** Records a song as an MP3 file, a little more of it each time it is asked; it says how much is done, and gives the file at the end. How loud the loudest place is, is known only when all is over: then all of it is made as loud as it can be without that one being cut off, by one and the same step. */
export function* recorded({ piece, length, how, seats, tags }: Take): Generator<number, Uint8Array<ArrayBuffer>[], void> {
  const mix = new Recording(piece, length, how, seats), mp3 = new Mp3(), frames: Uint8Array<ArrayBuffer>[] = []; let long = 0; for (let sides = mix.next(); sides; sides = mix.next()) { mp3.write(...sides); frames.push(...mp3.take()); long += STRETCH / RATE; yield mix.share; } mp3.end(); frames.push(...mp3.take());
  return filed(frames, { ...tags, length: long }, mix.peak ? Math.floor(Math.log(ROOM / mix.peak) / Math.log(LOUDER)) : 0);
}
