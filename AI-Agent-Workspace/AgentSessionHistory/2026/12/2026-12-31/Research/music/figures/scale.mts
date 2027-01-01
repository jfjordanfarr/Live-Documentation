/**
 * Can a codebase choose its own scale? Its files find their notes freely, with no scale given, from who uses whom and who changes with whom; then
 * the six scales are asked which of them takes in most of what was found, on any of the twelve home notes. Reliable is what two halves of one history (every
 * second change) agree on. Run: npx tsx scale.mts <project…>
 */
import { load } from "./lib.mts"; import { ask, answer, FIRST } from "./now/piece.ts"; import { heardIn } from "./now/heard.ts";
const SCALES: Record<string, number[]> = { Mixolydian: [0, 2, 4, 5, 7, 9, 10], Lydian: [0, 2, 4, 6, 7, 9, 11], Phrygian: [0, 1, 3, 5, 7, 8, 10], Akebono: [0, 2, 3, 7, 8], Hirajoshi: [0, 4, 6, 7, 11], Dorian: [0, 2, 3, 5, 7, 9, 10] };
const files = (l: any) => heardIn(l.data); const print = (l: any, moments: any[]) => { const a = answer(ask(files(l), moments, { ...structuredClone(FIRST), steps: null }, [], l.data.tuned)); return a.twelfths; };
/** How much of what is played each scale takes in with its first note on the piece's own home, against what a scale of so many notes takes in on an average home. */
const fits = (t: number[]): Record<string, number> => Object.fromEntries(Object.entries(SCALES).map(([n, s]) => { const at = (home: number): number => s.reduce((sum, x) => sum + t[(x + home) % 12], 0); return [n, at(0) - s.length / 12]; }));
const best = (f: Record<string, number>): string => Object.entries(f).sort((a, b) => b[1] - a[1])[0][0];
for (const n of process.argv.slice(2)) { const begun = performance.now(), l = load(n), all = print(l, l.moments), took = performance.now() - begun, one = print(l, l.moments.filter((_: any, i: number) => i % 2 === 0)), two = print(l, l.moments.filter((_: any, i: number) => i % 2 === 1)), early = print(l, l.moments.slice(0, Math.ceil(0.8 * l.moments.length))), cos = (a: number[], b: number[]): number => a.reduce((s, v, i) => s + v * b[i], 0) / Math.hypot(...a) / Math.hypot(...b);
  console.log(`${n.padEnd(16)} ${best(fits(all)).padEnd(10)} halves ${best(fits(one)).padEnd(10)} ${best(fits(two)).padEnd(10)} first four fifths ${best(fits(early)).padEnd(10)} alike ${cos(one, two).toFixed(2)}  ${all.map(v => (100 * v).toFixed(0)).join(" ")}  ${took.toFixed(0)} ms`); }
