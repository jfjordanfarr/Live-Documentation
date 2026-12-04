import { describe, expect, it } from "vitest";

import { drawScale, FULL_SIZE, nextDrawScale, REST_MS, SLOW_DRAWING_MS, SLOW_FOR_MS, type DrawScaleState } from "./forceGraphResolution";

/** The state after frames of the given drawing time, moving or not, 20 ms apart from `start`. */
function run(state: DrawScaleState, frames: ReadonlyArray<{ moving: boolean; drawingMs: number }>, choice: "full" | "half" | "two-thirds" = "half", start = 0): DrawScaleState {
  return frames.reduce((now, frame, index) => nextDrawScale(now, { choice, moving: frame.moving, drawingMs: frame.drawingMs, now: start + index * 20 }), state);
}
const slowMoving = (count: number) => Array.from({ length: count }, () => ({ moving: true, drawingMs: SLOW_DRAWING_MS + 30 }));
const frames = (ms: number) => Math.ceil(ms / 20) + 1;

describe("the While Moving trial's drawing size (2026-12-04)", () => {
  it("never draws smaller at Full Size, today's, however slow", () => {
    expect(drawScale(run(FULL_SIZE, slowMoving(200), "full"), "full")).toBe(1);
  });

  it("draws smaller only once the drawing has stayed slow while moving, at the choice's share", () => {
    expect(run(FULL_SIZE, slowMoving(frames(SLOW_FOR_MS) - 2)).reduced, "slow for less than the time asked").toBe(false);
    const slow = run(FULL_SIZE, slowMoving(frames(SLOW_FOR_MS)));
    expect(slow.reduced).toBe(true);
    expect(drawScale(slow, "half")).toBe(0.5);
    expect(drawScale(slow, "two-thirds")).toBeCloseTo(2 / 3);
  });

  it("a card's frames never come near: fast frames while moving keep full size", () => {
    expect(run(FULL_SIZE, Array.from({ length: 500 }, () => ({ moving: true, drawingMs: 17 }))).reduced).toBe(false);
  });

  it("one slow frame is a hitch, not slowness: the time slow starts again after a fast frame", () => {
    const hitched = [...slowMoving(frames(SLOW_FOR_MS) - 3), { moving: true, drawingMs: 16 }, ...slowMoving(frames(SLOW_FOR_MS) - 3)];
    expect(run(FULL_SIZE, hitched).reduced).toBe(false);
  });

  it("once smaller it stays smaller while the picture moves, even as its frames speed up, so the sharpness does not flicker", () => {
    const slow = run(FULL_SIZE, slowMoving(frames(SLOW_FOR_MS)));
    expect(run(slow, Array.from({ length: 50 }, () => ({ moving: true, drawingMs: 10 }))).reduced).toBe(true);
  });

  it("is drawn at full size again once the picture has been still for the rest's time, not at a pause in a drag", () => {
    const slow = run(FULL_SIZE, slowMoving(frames(SLOW_FOR_MS)));
    const still = (count: number) => Array.from({ length: count }, () => ({ moving: false, drawingMs: 16 }));
    expect(run(slow, still(frames(REST_MS) - 2)).reduced, "a pause shorter than the rest").toBe(true);
    expect(run(slow, [...still(frames(REST_MS) - 2), { moving: true, drawingMs: 80 }, ...still(frames(REST_MS) - 2)]).reduced, "a pause, a move, a pause").toBe(true);
    const rested = run(slow, still(frames(REST_MS)));
    expect(rested.reduced).toBe(false);
    expect(drawScale(rested, "half")).toBe(1);
  });

  it("reads a drawing time it cannot measure as not slow", () => {
    expect(run(FULL_SIZE, Array.from({ length: 100 }, () => ({ moving: true, drawingMs: Number.NaN }))).reduced).toBe(false);
  });
});
