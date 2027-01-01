/** A history is struck where on the calendar it was made. */
import { describe, expect, it } from "vitest";

import { felt, groupAt, layOut, nextOn, nightOf, onward, PACES, restsFor } from "./calendar";

const HOUR = 3_600_000, DAY = 24 * HOUR, monday = Date.UTC(2026, 0, 5), at = (day: number, hour = 12): number => monday + day * DAY + hour * HOUR;
/** Weeks of work from Monday to Friday, in the morning and in the afternoon. */
const weeks = (count: number): number[] => Array.from({ length: count }, (_, w) => [0, 1, 2, 3, 4].flatMap(d => [at(7 * w + d, 10), at(7 * w + d, 16)])).flat();

describe("the calendar as a beat", () => {
  it("finds the night of whoever worked, in whatever part of the world", () => { for (const zone of [0, 8, -7]) expect((nightOf(weeks(8).map(t => t + zone * HOUR)) - zone + 48) % 24).toBeCloseTo(1, 5); });
  it("has a week in seven, whose days swing, and whose weekend is a rest", () => {
    const { slot, bars, phrases } = layOut(weeks(9), "weeks", 1); expect(bars).toHaveLength(9); for (const { long, groups } of bars) { expect(long).toBe(21); expect(groups).toEqual([3, 2, 2]); }
    slot.slice(0, 10).forEach((s, i) => expect(s).toBeCloseTo(3 * Math.floor(i / 2) + (i % 2 ? 2 : 0))); expect(slot[10]).toBe(21); expect(phrases.length).toBe(3); expect(layOut(weeks(1), "weeks", 0).slot[1]).toBeCloseTo(1.5);
    for (const zone of [9, -8]) expect(layOut(weeks(3).map(t => t + zone * HOUR), "weeks", 1).slot[0]).toBe(0);
  });
  it("has a month in four or five, by the Thursdays in it, and a quarter as a phrase", () => { const { bars, phrases } = layOut(weeks(52), "months", 0); expect(bars).toHaveLength(12); /* The first of January 2026 is a Thursday, so the week before belongs to that January. */ expect(bars.reduce((sum, { groups }) => sum + groups[0] + groups[1], 0)).toBe(53); expect(new Set(bars.map(({ long }) => long))).toEqual(new Set([16, 20])); expect(phrases).toHaveLength(4); });
  it("has a year in twelve, four times three", () => { const { bars, phrases } = layOut(weeks(104), "years", 0); expect(phrases).toHaveLength(2); for (const { at: from, end } of phrases) expect(end - from).toBe(72); for (const { long, groups } of bars) { expect(long).toBe(18); expect(groups).toEqual([3]); } });
  it("strikes a change on every second pulse only, in a month at three places and in a week of months at two, and leaves the pulses between to what goes on from it", () => {
    for (const [pace, places] of [["years", [0, 2, 4, 6, 8, 10, 12, 14, 16]], ["months", [0, 2, 4, 6, 8, 10, 12, 14, 16, 18]], ["days", [0, 2, 4, 6, 8, 10, 12, 14]]] as const) { const { slot, bars } = layOut(Array.from({ length: 400 }, (_, i) => at(i, 7 + i * 7 % 15)), pace, 1), had = new Set(slot.map(s => Math.round(100 * (s - bars.filter(bar => bar.at <= s + 1e-6).at(-1)!.at)) / 100)); expect([...had].sort((a, b) => a - b), pace).toEqual([...places]); }
    // Every second pulse is late by the swing, from wherever one counts; a beat of weeks is three, and only its afternoon swings.
    expect([1, 2, 3, 4, 5].map(n => onward(4, n, "years", 1)).map(s => Math.round(100 * s) / 100)).toEqual([5.33, 6, 7.33, 8, 9.33]); expect(onward(4, 1, "years", 0)).toBe(5); expect(onward(3, 1, "weeks", 1)).toBe(4); expect([1, 2, 3].map(n => nextOn(n, "years"))).toEqual([2, 4, 4]); expect(nextOn(2, "weeks")).toBe(3);
  });
  it("keeps the order, and makes a long time in which nothing was done a longer silence than a short one, but not as long as it was", () => {
    for (const pace of PACES) { const gone = [...weeks(6), ...weeks(6).map(t => t + 900 * DAY)], { slot, bars, long } = layOut(gone, pace, 1); for (let i = 1; i < slot.length; i++) expect(slot[i]).toBeGreaterThanOrEqual(slot[i - 1]); const once = layOut(weeks(6), pace, 1); expect(long).toBeLessThanOrEqual(2 * once.long + 6 * Math.max(...bars.map(bar => bar.long))); const shorter = layOut([...weeks(6), ...weeks(6).map(t => t + 120 * DAY)], pace, 1); expect(long).toBeGreaterThan(shorter.long); }
    expect([0, 1, 2, 4, 16, 64].map(restsFor)).toEqual([0, 1, 2, 2, 3, 4]);
    expect(layOut([], "weeks", 1)).toEqual({ slot: [], bars: [], phrases: [], long: 0 });
  });
  it("is felt most where a bar begins, and has its beats stand together", () => { const [bar] = layOut(weeks(1), "weeks", 1).bars; expect([0, 3, 9, 15, 2].map(s => felt(bar, s))).toEqual([1, 0.4, 0.7, 0.7, 0.1]); expect(groupAt(bar, 10)).toEqual({ group: 1, end: 15 }); });
});
