import { describe, expect, it } from "vitest";

import { tune, type Pair } from "./tune";

describe("files that belong together", () => {
  const DORIAN = { steps: [0, 2, 3, 5, 7, 9, 10], home: 0 }, heights = Float64Array.from({ length: 240 }, (_, i) => 0.3 + 0.4 * ((i >> 2) % 60) / 59), fours = Array.from({ length: 60 }, (_, i) => [0, 1, 2, 3].map(k => 4 * i + k)), pairs = fours.flatMap(own => own.flatMap((a, i) => own.slice(i + 1).map((b): Pair => [a, b, 0.6])));
  const apart = (pitches: Float64Array): number[] => pairs.map(([a, b]) => Math.round(12 * Math.abs(pitches[a] - pitches[b]))), share = (list: readonly number[], from: number, to: number): number => list.filter(one => one >= from && one <= to).length / list.length;
  it("never share a note, and where they change together they go on by a step or a third more often than by a fourth or a fifth", () => {
    const changed = apart(tune(heights, [], pairs, DORIAN)), used = apart(tune(heights, pairs, [], DORIAN)); expect(share(changed, 0, 0)).toBeLessThan(0.05); expect(share(changed, 1, 4)).toBeGreaterThan(0.65); expect(share(changed, 5, 7)).toBeLessThan(0.35);
    // Those that only use one another sound well at once, as before.
    expect(share(used, 1, 2)).toBeLessThan(share(changed, 1, 2));
  });
});

describe("a scale that somebody chose", () => {
  const heights = Float64Array.from({ length: 120 }, (_, i) => i / 119), stepsIn = (steps: number[]): number[] => [...new Set([...tune(heights, [], [], { steps, home: 0 })].map(pitch => ((pitch % 1) + 1) % 1 * 12))].sort((a, b) => a - b);
  it("has all of its steps in use, also where they lie between the places a note can have", () => {
    for (const steps of [[0, 2, 3, 5, 7, 9, 10], [0, 2.4, 4.8, 7.2, 9.6], [0, 1.2, 2.6, 6.8, 7.9], Array.from({ length: 7 }, (_, i) => i * 12 / 7)]) {
      const used = stepsIn(steps); for (const step of steps) expect(used.some(one => Math.min(Math.abs(one - step), 12 - Math.abs(one - step)) < 0.13), `${step} of ${steps.join(" ")}`).toBe(true); for (const one of used) expect(steps.some(step => Math.min(Math.abs(one - step), 12 - Math.abs(one - step)) < 0.13)).toBe(true);
    }
  });
});
