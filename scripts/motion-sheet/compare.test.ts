import { describe, expect, it } from "vitest";

import { boxWords, comparePlaces, comparisonLine, regionsOf, restDifferences, wireDifferences } from "./compare";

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

describe("the page at rest in two captures", () => {
  it("names the cards whose boxes differ, by their largest edge, largest first, and a card drawn in one only", () => {
    const first = { a: [10, 20, 100, 50], b: [0, 0, 10, 10], c: [5, 5, 5, 5], d: [1, 1, 1, 1] };
    const second = { a: [10, 20.016, 100, 50], b: [0, 0, 10, 10.5], c: [5, 5, 5, 5], e: [1, 1, 1, 1] };
    expect(restDifferences(first, second).map(difference => [difference.card, difference.by])).toEqual([
      ["d", Infinity], ["e", Infinity], ["b", 0.5], ["a", 0.016]
    ]);
    expect(restDifferences(first, first)).toEqual([]);
  });

  it("names the wires drawn differently, by their largest number's difference and the first that differs", () => {
    const first = { a: "M10 20 C 30.5 20 40 3349.48 50 60", b: "M0 0 L1 1", c: "M0 0 L1 1", d: "M0 0" };
    const second = { a: "M10 20 C 30.5 20 40 3349.47 50 60.002", b: "M0 0 L1 1", c: "M0 0 L1 1 L2 2", e: "M0 0" };
    expect(restDifferences({}, {})).toEqual([]);
    expect(wireDifferences(first, second)).toEqual([
      { wire: "c", by: Infinity, at: -1, first: null, second: null },
      { wire: "d", by: Infinity, at: -1, first: null, second: null },
      { wire: "e", by: Infinity, at: -1, first: null, second: null },
      { wire: "a", by: 0.01, at: 5, first: 3349.48, second: 3349.47 }
    ]);
  });
});

describe("where two pictures differ", () => {
  it("joins differing tiles that touch, by an edge or a corner, into one box, and keeps apart those that do not", () => {
    // A picture of 5 by 3 tiles of 10 px, 45 px wide: one region of three tiles touching at a corner, and one alone.
    const mask = [
      1, 0, 0, 0, 1,
      0, 1, 0, 0, 0,
      0, 1, 0, 0, 0
    ];
    expect(regionsOf(mask, 5, 10, 45, 30)).toEqual([
      { x: 0, y: 0, width: 20, height: 30 },
      // The last column is cut to the picture's width.
      { x: 40, y: 0, width: 5, height: 10 }
    ]);
    expect(boxWords({ x: 40, y: 0, width: 5, height: 10 })).toBe("5x10 at 40,0");
  });

  it("finds nothing where nothing differs, and one box over the whole picture where everything does", () => {
    expect(regionsOf([0, 0, 0, 0], 2, 16, 32, 32)).toEqual([]);
    expect(regionsOf([1, 1, 1, 1], 2, 16, 30, 20)).toEqual([{ x: 0, y: 0, width: 30, height: 20 }]);
  });
});
