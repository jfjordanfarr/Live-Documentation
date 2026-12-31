import { describe, expect, it } from "vitest";

import { tune } from "./tune";

describe("a scale that somebody chose", () => {
  const heights = Float64Array.from({ length: 120 }, (_, i) => i / 119), stepsIn = (steps: number[]): number[] => [...new Set([...tune(heights, [], [], { steps, home: 0 })].map(pitch => ((pitch % 1) + 1) % 1 * 12))].sort((a, b) => a - b);
  it("has all of its steps in use, also where they lie between the places a note can have", () => {
    for (const steps of [[0, 2, 3, 5, 7, 9, 10], [0, 2.4, 4.8, 7.2, 9.6], [0, 1.2, 2.6, 6.8, 7.9], Array.from({ length: 7 }, (_, i) => i * 12 / 7)]) {
      const used = stepsIn(steps); for (const step of steps) expect(used.some(one => Math.min(Math.abs(one - step), 12 - Math.abs(one - step)) < 0.13), `${step} of ${steps.join(" ")}`).toBe(true); for (const one of used) expect(steps.some(step => Math.min(Math.abs(one - step), 12 - Math.abs(one - step)) < 0.13)).toBe(true);
    }
  });
});
