/** Bubbles: a package that is heard sends them, for as long as it is heard, and otherwise there is hardly one. */
import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { Bubbles, type Vent } from "./water";

const vents: Vent[] = [0, 1].map(id => ({ id, top: new Vector3(40 * id, 0, 0), much: 1, users: [{ at: new Vector3(40 * id, 30, 5), r: 2 }] }));
const made = (): Bubbles => new Bubbles(() => vents, { value: 0.001 });
/** Lets so many seconds go by, and says how many were on their way at most and how many are at the end. */
function pass(bubbles: Bubbles, seconds: number, more = false): { most: number; last: number } { let most = 0; for (let t = 0; t < seconds; t += 1 / 60) { bubbles.rise(1000 / 60, more, 1); most = Math.max(most, bubbles.mesh.geometry.instanceCount); } return { most, last: bubbles.mesh.geometry.instanceCount }; }

describe("bubbles in a room", () => {
  it("come one now and then while nothing is heard, and none at all while the history plays", () => { expect(pass(made(), 60, true).most).toBeLessThanOrEqual(3); expect(pass(made(), 60).most).toBe(0); });
  it("stream out of the package that is heard, and are gone soon after", () => { const bubbles = made(); bubbles.blow(1, 3, 1); expect(pass(bubbles, 3).most).toBeGreaterThan(10); const spots = bubbles.mesh.geometry.getAttribute("bubble").array; for (let k = 0; k < bubbles.mesh.geometry.instanceCount; k++) expect(spots[4 * k], "out of that one and no other").toBeGreaterThan(20); expect(pass(bubbles, 8).last).toBe(0); });
  it("do not wait where nobody sees them, to come all at once", () => { const bubbles = made(); for (let i = 0; i < 200; i++) bubbles.blow(i % 2, 2, 1); bubbles.still(); expect(pass(bubbles, 2).most).toBe(0); });
});
