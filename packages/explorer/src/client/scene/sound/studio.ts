/**
 * @file studio.ts
 * @description What a browser does to the mixed notes before they are heard, in plain arithmetic: filters and a room. While a piece is
 * played the browser does this itself (instrument.ts). A recording is made beside the page, or by a command that has no browser, and is to
 * sound the same; so these follow the formulas that browsers use (held against Chromium's own nodes on January 1, 2027: filters to 108 decibels, the room to 43).
 */

/** A filter that looks back over two samples, as five numbers (Robert Bristow-Johnson's formulas). */
export type Shape = readonly [b0: number, b1: number, b2: number, a1: number, a2: number];
/** One that lets through what is lower, or higher, than a pitch; how much it rings there is in decibels, as browsers have it. */
export function passing(rate: number, way: "low" | "high", hertz: number, rings: number): Shape { const turn = 2 * Math.PI * Math.min(hertz, rate / 2) / rate, c = Math.cos(turn), x = Math.sin(turn) / (2 * 10 ** (rings / 20)), a0 = 1 + x, k = way === "low" ? 1 - c : 1 + c; return [k / 2 / a0, (way === "low" ? k : -k) / a0, k / 2 / a0, -2 * c / a0, (1 - x) / a0]; }
/** Sends a stretch through a filter and remembers where it was for the next. */
export class Filter {
  private one = 0; private two = 0;
  constructor(public shape: Shape) {}
  /** Goes on with a stretch, in its place. */
  run(x: Float32Array): Float32Array { const [b0, b1, b2, a1, a2] = this.shape; let { one, two } = this; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + one; one = b1 * v - a1 * y + two; two = b2 * v - a2 * y; x[i] = y; } this.one = Math.abs(one) < 1e-20 ? 0 : one; this.two = Math.abs(two) < 1e-20 ? 0 : two; return x; }
}

/** The fast Fourier transform of a power of two many points, in place. */
export class Spectrum {
  /** The turns of each round one after another, those of a round of `half` from that place on, so that they are read as they lie. */
  private readonly c: Float64Array; private readonly s: Float64Array; private readonly swaps: Uint32Array;
  constructor(readonly n: number) { this.c = new Float64Array(n); this.s = new Float64Array(n); this.swaps = new Uint32Array(n); for (let half = 1; half < n; half *= 2) for (let k = 0; k < half; k++) { this.c[half + k] = Math.cos(Math.PI * k / half); this.s[half + k] = -Math.sin(Math.PI * k / half); } for (let i = 1; i < n; i++) this.swaps[i] = this.swaps[i >> 1] >> 1 | (i & 1 ? n / 2 : 0); }
  /** Takes as many numbers, each of two parts, and gives how much of each pitch there is, in their place. */
  go(re: Float64Array, im: Float64Array): void {
    const { n, c, s, swaps } = this; for (let i = 0; i < n; i++) { const j = swaps[i]; if (j > i) { const a = re[i], b = im[i]; re[i] = re[j]; im[i] = im[j]; re[j] = a; im[j] = b; } }
    for (let half = 1; half < n; half *= 2) for (let from = 0; from < n; from += 2 * half) for (let k = 0; k < half; k++) { const a = from + k, b = a + half, cos = c[half + k], sin = s[half + k], x = re[b] * cos - im[b] * sin, y = re[b] * sin + im[b] * cos; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; }
  }
}
/**
 * A room, from what comes back of a single knock in it, left and right. It is brought to the loudness a browser brings it to. The answer is
 * cut into parts as long as the stretches that are to go through it (a power of two): each goes in once and is answered by every part in its turn.
 */
export class Room {
  private readonly turn: Spectrum; private readonly sum: [Float64Array, Float64Array][]; private readonly off: [Float64Array, Float64Array][]; private readonly before: [Float64Array, Float64Array][] = []; private readonly last: readonly [Float32Array, Float32Array]; private readonly re: Float64Array; private readonly im: Float64Array;
  constructor(rate: number, [left, right]: readonly [Float32Array, Float32Array], private readonly block: number) {
    const n = 2 * block, parts = Math.ceil(left.length / block); this.turn = new Spectrum(n); this.last = [new Float32Array(block), new Float32Array(block)]; this.re = new Float64Array(n); this.im = new Float64Array(n); let all = 0; for (const side of [left, right]) for (const v of side) all += v * v;
    // Both sides go through as one number with two parts. What comes back of such a number is it by half the sum of the two answers, and its mirror by half their difference.
    const loud = 0.00125 * 44100 / rate / Math.max(0.000125, Math.sqrt(all / (2 * left.length))) / n / 2, of = (sign: number): [Float64Array, Float64Array][] => Array.from({ length: parts }, (_, p) => { const re = new Float64Array(n), im = new Float64Array(n); for (let i = 0; i < block && p * block + i < left.length; i++) re[i] = loud * (left[p * block + i] + sign * right[p * block + i]); this.turn.go(re, im); return [re, im]; }); this.sum = of(1); this.off = of(-1);
  }
  /** What the room answers to these two sides, in their place. */
  run(l: Float32Array, r: Float32Array): void {
    const { turn, sum, off, before, last: [ll, lr], re, im, block } = this, n = 2 * block, [xr, xi] = before.length === sum.length ? before.pop()! : [new Float64Array(n), new Float64Array(n)]; xr.set(ll); xr.set(l, block); xi.set(lr); xi.set(r, block); ll.set(l); lr.set(r); turn.go(xr, xi); before.unshift([xr, xi]); re.fill(0); im.fill(0);
    before.forEach(([ar, ai], p) => { const [sr, si] = sum[p], [dr, di] = off[p]; for (let k = 0; k < n; k++) { const j = n - k & n - 1, a = ar[k], b = ai[k], c = ar[j], d = -ai[j]; re[k] += a * sr[k] - b * si[k] + c * dr[k] - d * di[k]; im[k] += a * si[k] + b * sr[k] + c * di[k] + d * dr[k]; } });
    // Turned over, the same way there is the way back.
    for (let k = 0; k < n; k++) im[k] = -im[k]; turn.go(re, im); for (let i = 0; i < block; i++) { l[i] = re[block + i]; r[i] = -im[block + i]; }
  }
}
