import { describe, expect, it } from "vitest";

import { bearingOn, readable, type Own, type Window } from "./bearing";

const window: Window = { width: 1200, height: 800, distance: 100, perUnit: 800 }, middle = [0, 0, 0] as const, ahead = { turn: 0, lift: 0.5 }, DEGREE = Math.PI / 180;
/** So many balls one behind the other, as seen from a bearing. */
const row = (turn: number, lift: number, many: number): Own[] => Array.from({ length: many }, (_, i) => { const far = 14 * (i - (many - 1) / 2); return { at: [far * Math.cos(lift) * Math.sin(turn), far * Math.sin(lift), far * Math.cos(lift) * Math.cos(turn)], r: 4, letters: 8 }; });

describe("from where a folder is best seen", () => {
  it("counts a name only where its ball is not behind another", () => { const own = row(0, 0.5, 4); expect(readable(own, middle, ahead, window)).toBe(1); expect(readable(own, middle, { turn: 40 * DEGREE, lift: 0.5 }, window)).toBe(4); });
  it("turns to where more of them can be read, and by no more than thirty degrees", () => { const own = row(0, 0.5, 4), best = bearingOn(own, middle, ahead, window); expect(readable(own, middle, best, window)).toBeGreaterThan(2); expect(Math.abs(best.turn - ahead.turn)).toBeLessThanOrEqual(30 * DEGREE + 1e-9); expect(Math.abs(best.lift - ahead.lift)).toBeLessThanOrEqual(24 * DEGREE + 1e-9); });
  it("stays as it is where everything can be read already", () => { const own = row(90 * DEGREE, 0, 4); expect(bearingOn(own, middle, ahead, window)).toBe(ahead); });
  it("never looks up from below, nor straight down", () => { const best = bearingOn(row(0, 0.1, 5), middle, { turn: 0, lift: 0.1 }, window); expect(best.lift).toBeGreaterThanOrEqual(0.08); expect(bearingOn(row(0, 1.35, 5), middle, { turn: 0, lift: 1.35 }, window).lift).toBeLessThanOrEqual(1.4); });
});
