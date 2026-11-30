import { describe, expect, it } from "vitest";

import { createFrameClock, frameClockCap, FRAME_CLOCK_STEPS } from "./frame-clock";

describe("the frame clock", () => {
  it("shows the start at the first frame, however late it comes after the motion began", () => {
    const clock = createFrameClock(450);
    expect(clock(5000)).toBe(0);
  });

  it("runs in the motion's own time where frames keep up", () => {
    const clock = createFrameClock(450);
    const times = [1000, 1016, 1032, 1048].map(clock);
    expect(times).toEqual([0, 16, 32, 48]);
  });

  it("moves at most a third of the motion's length a frame, so slow frames still draw at least three steps", () => {
    const clock = createFrameClock(450);
    const times = [0, 400, 800, 1200].map(clock);
    expect(frameClockCap(450)).toBe(150);
    expect(times).toEqual([0, 150, 300, 450]);
    expect(FRAME_CLOCK_STEPS).toBe(3);
  });

  it("takes a third of the fade's time as its cap: 200 ms in three steps of 66.7, 360 ms in three of 120", () => {
    expect(frameClockCap(200)).toBeCloseTo(66.67, 2);
    expect(frameClockCap(360)).toBe(120);
    const fade = createFrameClock(200);
    const times = [0, 500, 1000, 1500].map(fade);
    expect(times[3]).toBeCloseTo(200, 9);
  });

  it("started at a move's press, keeps the move's own time where the first frame comes promptly, and one step after a long task", () => {
    const prompt = createFrameClock(450, 1000);
    expect([1016, 1032].map(prompt)).toEqual([16, 32]);
    const late = createFrameClock(450, 1000);
    expect([3000, 3016, 3400].map(late)).toEqual([150, 166, 316]);
  });

  it("never runs backward and stands still for a zero-length motion", () => {
    const clock = createFrameClock(450);
    expect([100, 90, 120].map(clock)).toEqual([0, 0, 30]);
    const none = createFrameClock(0);
    expect([0, 100, 200].map(none)).toEqual([0, 0, 0]);
  });
});
