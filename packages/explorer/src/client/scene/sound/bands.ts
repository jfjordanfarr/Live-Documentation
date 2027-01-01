/**
 * @file bands.ts
 * @description Three bands of equalizer: what is low, one bell that can be put anywhere, and what is high, each in decibels. All
 * of the sound has them, and every voice has its own. A voice is written out note by note, so its bands are worked into each
 * note once and cost nothing while it plays; by the same formulas the browser uses for the whole.
 */
export interface Bands { low: number; middle: number; /** Where the bell stands, in vibrations a second. */ at: number; high: number }
/** Nothing taken and nothing given. */
export const FLAT: Bands = { low: 0, middle: 0, at: 900, high: 0 };
/** Up to where low goes, in vibrations a second. */
export const LOW = 160, /** From where on high begins, in vibrations a second. */ HIGH = 3600, /** How wide the bell is. */ WIDE = 0.9;
/** Whether these bands do nothing. */
export const isFlat = (bands: Bands | undefined): boolean => !bands || !bands.low && !bands.middle && !bands.high;
/** Takes what somebody pasted: what it says where that makes sense, and nothing done for the rest. */
export function bandsOf(given: unknown): Bands {
  const one = (typeof given === "object" && given !== null ? given : {}) as Partial<Bands>, number = (v: unknown, or: number, low: number, high: number): number => typeof v === "number" && Number.isFinite(v) ? Math.max(low, Math.min(high, v)) : or;
  return { low: number(one.low, 0, -24, 18), middle: number(one.middle, 0, -24, 18), at: number(one.at, FLAT.at, 40, 16000), high: number(one.high, 0, -24, 18) };
}
/** One band as the five numbers of a filter that looks back over two samples (Robert Bristow-Johnson's formulas, which browsers use as well). */
export function filterOf(rate: number, kind: "low" | "bell" | "high", hertz: number, decibels: number): readonly [number, number, number, number, number] {
  const A = 10 ** (decibels / 40), turn = 2 * Math.PI * Math.min(hertz, rate * 0.45) / rate, c = Math.cos(turn), s = Math.sin(turn); let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number;
  if (kind === "bell") { const x = s / (2 * WIDE); b0 = 1 + x * A; b1 = a1 = -2 * c; b2 = 1 - x * A; a0 = 1 + x / A; a2 = 1 - x / A; } else { const x = Math.sqrt(2 * A) * s, d = kind === "low" ? 1 : -1; b0 = A * (A + 1 - d * (A - 1) * c + x); b1 = 2 * d * A * (A - 1 - d * (A + 1) * c); b2 = A * (A + 1 - d * (A - 1) * c - x); a0 = A + 1 + d * (A - 1) * c + x; a1 = -2 * d * (A - 1 + d * (A + 1) * c); a2 = A + 1 + d * (A - 1) * c - x; }
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0];
}
/** A note with its bands worked in. */
export function through(note: Float32Array, rate: number, bands: Bands): Float32Array {
  const out = Float32Array.from(note); for (const [kind, hertz, much] of [["low", LOW, bands.low], ["bell", bands.at, bands.middle], ["high", HIGH, bands.high]] as const) {
    if (!much) continue; const [b0, b1, b2, a1, a2] = filterOf(rate, kind, hertz, much); let one = 0, two = 0; for (let i = 0; i < out.length; i++) { const x = out[i], y = b0 * x + one; one = b1 * x - a1 * y + two; two = b2 * x - a2 * y; out[i] = y; }
  } return out;
}
