import { describe, expect, it } from "vitest";

import { comparePlaces, comparisonLine } from "./compare";

const frame = (n: number, places: Record<string, number[] | null>) => ({ frame: n, places });

describe("comparing two stepped logs of places", () => {
  it("finds two identical logs identical", () => {
    const log = [frame(1, { a: [0, 0, 10, 10], b: null }), frame(2, { a: [5, 0, 10, 10], b: [1, 1, 2, 2] })];
    const result = comparePlaces(log, structuredClone(log));
    expect(result).toMatchObject({ identical: true, largest: 0, frame: null, card: null, presence: [] });
    expect(comparisonLine([0, 0], result)).toBe("all 2 frames identical; places identical");
  });

  it("gives the largest difference of any edge and where it is", () => {
    const first = [frame(1, { a: [0, 0, 10, 10] }), frame(2, { a: [10, 0, 10, 10], b: [0, 0, 4, 4] })];
    // In frame 2 card a has moved 3 px right; card b has grown 7 px to the left, its right edge kept.
    const second = [frame(1, { a: [0, 0, 10, 10] }), frame(2, { a: [13, 0, 10, 10], b: [-7, 0, 11, 4] })];
    const result = comparePlaces(first, second);
    expect(result).toMatchObject({ identical: false, largest: 7, frame: 2, card: "b" });
    expect(comparisonLine([0, 120], result)).toBe("1 of 2 frames differ (frame 2: 120 px); places differ by up to 7 px (frame 2, b)");
  });

  it("names a card drawn in one log only, and frames one log lacks", () => {
    const result = comparePlaces([frame(1, { a: [0, 0, 1, 1] }), frame(2, { a: null })], [frame(1, { a: null }), frame(3, { a: null })]);
    expect(result.identical).toBe(false);
    expect(result.presence).toEqual([{ frame: 1, card: "a", in: "first" }]);
    expect(result.framesOnlyIn).toEqual({ first: [2], second: [3] });
  });
});
