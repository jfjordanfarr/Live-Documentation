import { describe, expect, it } from "vitest";

import { crossingAt, DARK_AT, openingAt, openingOf, orderQuadCorners, outlineOf, rectQuad, type CrossingPoint } from "./buildingCrossing";

const corners: CrossingPoint[] = [[400, 160], [460, 190], [400, 220], [340, 190]];
const room = rectQuad({ left: 100, top: 100, right: 1100, bottom: 700 });
const box = openingOf(orderQuadCorners(corners)!, false), drum = openingOf(orderQuadCorners(corners)!, true), plan = openingOf(room, false);
const near = (outline: CrossingPoint[], [x, y]: CrossingPoint): number => Math.min(...outline.map(p => Math.hypot(p[0] - x, p[1] - y)));

describe("the way into a building", () => {
  const steps = Array.from({ length: 101 }, (_, i) => crossingAt(i / 100));

  it("begins as the board stood and ends as the inside stands", () => {
    expect(steps[0]).toEqual({ grown: 0, dark: 0, gone: 0, open: false });
    expect(steps[100]).toEqual({ grown: 1, dark: 0, gone: 1, open: true });
  });

  it("never shows the inside through a roof that has yet to darken, and grows without turning back", () => {
    steps.forEach((step, i) => {
      if (!i) return;
      if (step.open && !steps[i - 1].open) expect(step.dark).toBe(1);
      expect(step.grown).toBeGreaterThanOrEqual(steps[i - 1].grown);
      expect(step.gone).toBeGreaterThanOrEqual(steps[i - 1].gone);
    });
  });

  it("stands dark over the plan, with the board out of sight, before the files come out of the dark", () => {
    const { grown, ...rest } = crossingAt(DARK_AT);
    expect(rest).toEqual({ dark: 1, gone: 1, open: true });
    expect(grown).toBeGreaterThan(0.98);
    expect(crossingAt(DARK_AT + 0.2).dark).toBeLessThan(1);
  });
});

describe("the opening", () => {
  it("lies on the roof at first, with its corners where the roof has corners, and ends as the plan", () => {
    const first = openingAt(box, plan, 0), last = openingAt(box, plan, 1);
    expect(first).toEqual({ opening: box, scale: 1, dx: 0, dy: 0 });
    for (const corner of corners) expect(near(outlineOf(first.opening), corner)).toBeLessThan(0.001);
    for (const corner of room) expect(near(outlineOf(last.opening), corner)).toBeLessThan(0.001);
    for (const corner of corners) expect(near(outlineOf(drum), corner)).toBeGreaterThan(5);
  });

  it("moves with its building", () => {
    const { opening, scale, dx, dy } = openingAt(box, plan, 0.4);
    expect(scale).toBeGreaterThan(1);
    expect([box.middle[0] + dx, box.middle[1] + dy]).toEqual(opening.middle);
  });
});

describe("the corners of an opening", () => {
  it("come in one order, whichever they were given in", () => {
    expect(orderQuadCorners([[100, 700], [1100, 100], [100, 100], [1100, 700]])).toEqual(room);
    expect(orderQuadCorners([[0, 0], [1, 0], [1, 1]])).toBeNull();
  });
});
