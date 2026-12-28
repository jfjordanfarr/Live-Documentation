/** Check that the picture goes as far as the hand on the wheel does, and back. */
import { describe, expect, it } from "vitest";

import { HandTurn, TURN_PX } from "./handTurn";

/** Follows a hand at sixty pictures a second for so long. */
function rest(turn: HandTurn, from: number, ms: number): number {
  let shown = 0;
  for (let now = from; now <= from + ms; now += 16) shown = turn.follow(now);
  return shown;
}

describe("a hand between the plan and the room", () => {
  it("stands where the hand stops, and goes back to where it began", () => {
    const turn = new HandTurn(true);
    turn.turn(TURN_PX / 2);
    expect(rest(turn, 0, 1500)).toBe(.5);
    expect(turn.home).toBe(false);
    turn.turn(-TURN_PX);
    expect(turn.home).toBe(true);
    expect(rest(turn, 2000, 1500)).toBe(0);
  });

  it("takes its time however hard the wheel is flung, and hands on what was turned beyond the end", () => {
    const turn = new HandTurn(true);
    turn.turn(TURN_PX + 120);
    expect(turn.over).toBe(120);
    expect(rest(turn, 0, 600)).toBeLessThan(.95);
    expect(rest(turn, 600, 600)).toBe(1);
    // Turning back takes that back first.
    turn.turn(-50);
    expect(turn.over).toBe(70);
    turn.turn(-200);
    expect(turn.over).toBe(0);
  });

  it("leads in as the wheel is turned the other way", () => {
    const turn = new HandTurn(false);
    turn.turn(-TURN_PX * .3);
    expect(rest(turn, 0, 1500)).toBeCloseTo(.3);
  });

  it("goes on by a press to the nearer end, or to the one asked for", () => {
    const near = new HandTurn(true), far = new HandTurn(true), asked = new HandTurn(true);
    near.turn(TURN_PX * .3); near.lead();
    far.turn(TURN_PX * .6); far.lead();
    asked.turn(TURN_PX * .1); asked.lead(1);
    expect([near, far, asked].map(turn => rest(turn, 0, 2000))).toEqual([0, 1, 1]);
  });
});
