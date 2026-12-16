/** Changing the active row changes evidence and port selection, never a file answer into a row answer. */
import { expect, it } from "vitest";

import { comparisonCurve, comparisonEnds, comparisonVerdict, type RowAnswer } from "./row-comparison";

it("gets the using row only from row evidence, even when a different method is named", () => {
  const post: RowAnswer = { symbol: "Post", verdict: "found-rows", offered: "PaymentsEnabled" };
  const get: RowAnswer = { symbol: "Get", verdict: "found-files", offered: "PaymentsEnabled", recordedOn: "Post" };
  expect(comparisonEnds(post)).toEqual({ offers: "PaymentsEnabled", uses: "Post" });
  expect(comparisonEnds(get)).toEqual({ offers: "PaymentsEnabled", uses: undefined });
  expect(comparisonVerdict(get)).toBe("File path only · Recorded on Post");
  expect(comparisonEnds({ symbol: "Get", verdict: "no-path" })).toBeNull();
});

it("keeps the offering port stationary and declines a route back through either card", () => {
  const from = { x: 150, y: 56 }, to = { x: 220, y: 40 };
  expect(comparisonCurve(from, to, false)).toBe("M 150 56 C 185 56 185 40 220 40");
  expect(comparisonCurve(from, { x: 220, y: 110 }, false)).toBe("M 150 56 C 185 56 185 110 220 110");
  expect(comparisonCurve(to, from, false)).toBeUndefined();
  expect(comparisonCurve(from, to, false, [{ left: 160, right: 201, top: 35, bottom: 60 }])).toBeUndefined();
  expect(comparisonCurve(to, from, true)).toBe("M 220 40 C 185 40 185 56 150 56");
});

it("passes the corner of Default.aspx.cs but rejects a card across the curve, in either direction", () => {
  const first = { x: 481, y: 205 }, last = { x: 734, y: 475 };
  const corner = { left: 729, right: 1100, top: 69, bottom: 279 };
  const crossing = { left: 600, right: 614, top: 320, bottom: 365 };
  for (const mirror of [false, true]) {
    const [from, to] = mirror ? [last, first] : [first, last];
    expect(comparisonCurve(from, to, mirror, [corner])).toBeDefined();
    expect(comparisonCurve(from, to, mirror, [corner, crossing])).toBeUndefined();
    expect(comparisonCurve({ ...from, y: 350 }, { ...to, y: 350 }, mirror, [crossing])).toBeUndefined();
    expect(comparisonCurve({ ...from, y: to.y }, { ...to, y: from.y }, mirror, [corner])).toBeUndefined();
  }
});
