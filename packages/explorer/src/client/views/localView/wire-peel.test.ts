/** A peeled reference must fit beside its trunk without crossing the cards in another column. */
import { expect, it } from "vitest";

import { gatheredWidth } from "./wire-gathering";
import { pathPoints } from "./wire-marks";
import { remainderWidth, splitLane } from "./wire-peel";

it("keeps the endpoints and clears a blocked lane on the other side in both reading directions", () => {
  for (const [start, end] of [[0, 200], [200, 0]]) {
    const d = "M " + start + " 50 L " + end + " 50";
    const points = pathPoints(splitLane(d, [{ left: 60, right: 140, top: 36, bottom: 44 }], 10)!);
    expect(points[0]).toEqual({ x: start, y: 50 });
    expect(points.at(-1)).toEqual({ x: end, y: 50 });
    expect(points[10]).toEqual({ x: 100, y: 60 });
  }
});

it("refuses a short or obstructed gutter and leaves exactly one line when two split", () => {
  expect(splitLane("M 1 2 L 4 2", [], 10)).toBeUndefined();
  expect(splitLane("M 0 0 C 30 5 70 5 100 0", [{ left: 40, right: 60, top: -20, bottom: 20 }], 10)).toBeUndefined();
  expect(remainderWidth(198)).toBe(gatheredWidth(198) + "px");
  expect(remainderWidth(1)).toBe("2.2px");
  expect(remainderWidth(0)).toBe("0px");
});
