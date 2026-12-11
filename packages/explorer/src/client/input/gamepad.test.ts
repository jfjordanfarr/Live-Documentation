import { describe, expect, it } from "vitest";

import {
  applyGamepadDeadzone,
  GAMEPAD_BUTTON,
  risingButtonEdges,
  sampleGamepadSticks
} from "./gamepad";

describe("gamepad deadzone, stick shaping, and button edge detection", () => {
  it("suppresses noise inside the deadzone and applies a smooth monotonic curve outside", () => {
    expect(applyGamepadDeadzone(0)).toBe(0);
    expect(applyGamepadDeadzone(0.15)).toBe(0);
    expect(applyGamepadDeadzone(-0.16)).toBe(0);
    expect(applyGamepadDeadzone(1)).toBe(1);
    expect(applyGamepadDeadzone(-1)).toBe(-1);
    expect(applyGamepadDeadzone(1.5)).toBe(1);

    const slow = applyGamepadDeadzone(0.4);
    const fast = applyGamepadDeadzone(0.8);
    expect(slow).toBeGreaterThan(0);
    expect(fast).toBeGreaterThan(slow);
    expect(applyGamepadDeadzone(-0.4)).toBeCloseTo(-slow, 8);
  });

  it("extracts four shaped stick axes and defaults missing axes to zero", () => {
    expect(sampleGamepadSticks([])).toEqual({ leftX: 0, leftY: 0, rightX: 0, rightY: 0 });
    const shaped = sampleGamepadSticks([0.1, -1, 0.5, 0.05]);
    expect(shaped.leftX).toBe(0);
    expect(shaped.leftY).toBe(-1);
    expect(shaped.rightX).toBeGreaterThan(0);
    expect(shaped.rightY).toBe(0);
  });

  it("fires rising button edges only on false -> true transitions", () => {
    const prev = Array(16).fill(false) as boolean[];
    const curr = Array(16).fill(false) as boolean[];
    curr[GAMEPAD_BUTTON.LB] = true;
    curr[GAMEPAD_BUTTON.Y] = true;

    expect(risingButtonEdges(prev, curr)).toEqual([GAMEPAD_BUTTON.Y, GAMEPAD_BUTTON.LB]);
    // Holding the same buttons on the next frame produces zero new edges.
    expect(risingButtonEdges(curr, curr)).toEqual([]);
  });
});
