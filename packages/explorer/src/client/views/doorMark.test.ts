import { describe, expect, it } from "vitest";

import { between, markShape, orderQuadCorners, outlineOf, type MarkPoint } from "./doorMark";

const corners: MarkPoint[] = [[460, 190], [400, 220], [340, 190], [400, 160]];
const near = (outline: MarkPoint[], [x, y]: MarkPoint): number => Math.min(...outline.map(p => Math.hypot(p[0] - x, p[1] - y)));

describe("a door's mark", () => {
  it("has its corners where the board draws them, or none where the door is round", () => {
    for (const corner of corners) expect(near(outlineOf(markShape(corners, false)!), corner)).toBeLessThan(0.001);
    for (const corner of corners) expect(near(outlineOf(markShape(corners, true)!), corner)).toBeGreaterThan(5);
    expect(markShape(corners.slice(0, 3), false)).toBeNull();
  });

  it("counts its corners in one order, so that no shape twists into another", () => {
    expect(orderQuadCorners(corners)).toEqual(orderQuadCorners([...corners].reverse()));
  });

  it("turns from the shape on the wall into that of the pin", () => {
    const wall = markShape(corners, false)!, pin = { middle: [5, 5], across: [5, 0], along: [0, 5], round: 1 } as const;
    expect(between(wall, pin, 0)).toEqual(wall);
    expect(between(wall, pin, 1)).toEqual(pin);
    expect(between(wall, pin, 0.5).middle).toEqual([202.5, 97.5]);
  });
});
