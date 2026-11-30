import { describe, expect, it } from "vitest";

import { boxWords, comparePlaces, comparisonLine, differenceWords, differingWords, regionsOf, restDifferences, STRONG_LEVEL, wireDifferences } from "./compare";

const frame = (n: number, places: Record<string, number[] | null>) => ({ frame: n, places });
const same = { count: 0, largest: 0, strong: 0 };

describe("the size of a difference", () => {
  // The two settled frames of 2026-11-30, a build of main's above the mend: Open's, shading at the edges of letters;
  // Close's, the edges of letters set a fraction of a pixel over.
  const open = { count: 164_223, largest: 13, strong: 0 };
  const close = { count: 140_462, largest: 125, strong: 31_139 };

  it("says of a frame whether all its differences are faint, and how many are strong", () => {
    expect(STRONG_LEVEL).toBe(32);
    expect(differenceWords(open)).toBe("164,223 px, all faint (none by more than 13 of 255)");
    expect(differenceWords(close)).toBe("140,462 px, 31,139 strongly (by more than 32 of 255, up to 125)");
    expect(differenceWords(same)).toBe("same pixels");
  });

  it("tells a faint comparison from a strong one in the line and in a repeat's words", () => {
    const places = comparePlaces([], []);
    expect(comparisonLine([same, open], places)).toBe("1 of 2 frames differ, every one faintly (frame 2: 164,223 px, all faint (none by more than 13 of 255)); places identical");
    expect(differingWords([same, open, { count: 245, largest: 9, strong: 0 }])).toBe("2 frames differ, all faintly (none by more than 13 of 255)");
    expect(differingWords([open, close])).toBe("2 frames differ, 1 strongly (up to 125 of 255)");
    expect(differingWords([same])).toBe("no frame differs");
  });
});

describe("comparing two stepped logs of places", () => {
  it("finds two identical logs identical", () => {
    const log = [frame(1, { a: [0, 0, 10, 10], b: null }), frame(2, { a: [5, 0, 10, 10], b: [1, 1, 2, 2] })];
    const result = comparePlaces(log, structuredClone(log));
    expect(result).toMatchObject({ identical: true, largest: 0, frame: null, card: null, presence: [] });
    expect(comparisonLine([same, same], result)).toBe("all 2 frames identical; places identical");
  });

  it("gives the largest difference of any edge and where it is", () => {
    const first = [frame(1, { a: [0, 0, 10, 10] }), frame(2, { a: [10, 0, 10, 10], b: [0, 0, 4, 4] })];
    // In frame 2 card a has moved 3 px right; card b has grown 7 px to the left, its right edge kept.
    const second = [frame(1, { a: [0, 0, 10, 10] }), frame(2, { a: [13, 0, 10, 10], b: [-7, 0, 11, 4] })];
    const result = comparePlaces(first, second);
    expect(result).toMatchObject({ identical: false, largest: 7, frame: 2, card: "b" });
    expect(comparisonLine([same, { count: 120, largest: 200, strong: 80 }], result))
      .toBe("1 of 2 frames differ, 1 strongly (frame 2: 120 px, 80 strongly (by more than 32 of 255, up to 200)); places differ by up to 7 px (frame 2, b)");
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
      { x: 0, y: 0, width: 20, height: 30, strong: false },
      // The last column is cut to the picture's width.
      { x: 40, y: 0, width: 5, height: 10, strong: false }
    ]);
    expect(boxWords({ x: 40, y: 0, width: 5, height: 10 })).toBe("5x10 at 40,0");
  });

  it("finds nothing where nothing differs, and one box over the whole picture where everything does", () => {
    expect(regionsOf([0, 0, 0, 0], 2, 16, 32, 32)).toEqual([]);
    expect(regionsOf([1, 1, 1, 1], 2, 16, 30, 20)).toEqual([{ x: 0, y: 0, width: 30, height: 20, strong: false }]);
  });

  it("keeps a strong tile apart from the faint ones around it, and gives the strong first", () => {
    // A field of faint tiles with one strong tile in its middle: the strong is outlined alone, not as the whole field.
    const mask = [
      1, 1, 1,
      1, 2, 1,
      1, 1, 1
    ];
    const regions = regionsOf(mask, 3, 10, 30, 30);
    expect(regions[0]).toEqual({ x: 10, y: 10, width: 10, height: 10, strong: true });
    expect(regions.slice(1).every(region => !region.strong)).toBe(true);
    expect(regions.slice(1)).toContainEqual({ x: 0, y: 0, width: 30, height: 30, strong: false });
  });
});
