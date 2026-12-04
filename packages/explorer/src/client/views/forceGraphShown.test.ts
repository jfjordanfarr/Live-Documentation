import { describe, expect, it } from "vitest";

import { shownPlaces, VISIBLE_SHIFT_PX, visiblyMoved, type Place } from "./forceGraphShown";

/** A camera that draws a unit of the picture as two pixels, looking down z. */
const toScreen = (x: number, y: number): { x: number; y: number } => ({ x: 2 * x, y: 2 * y });

describe("a change of place a person can see (2026-12-04)", () => {
  it("is a quarter of a pixel on the screen", () => {
    expect(VISIBLE_SHIFT_PX).toBe(0.25);
  });

  it("draws nothing for a move under it, and draws once small moves add up to it", () => {
    const nodes: Place[] = [{ x: 0, y: 0, z: 0 }, { x: 10, y: 10, z: 0 }];
    const shown = shownPlaces(nodes);
    nodes[0].x = 0.06; // 0.12 px
    expect(visiblyMoved(shown, nodes, toScreen)).toBe(false);
    nodes[0].x = 0.12; // 0.24 px from where it was drawn, the moves adding up against the drawn place
    expect(visiblyMoved(shown, nodes, toScreen)).toBe(false);
    nodes[0].x = 0.125; // 0.25 px
    expect(visiblyMoved(shown, nodes, toScreen)).toBe(true);
  });

  it("measures on the screen, so the same move is seen near the camera and not far from it", () => {
    const perspective = (x: number, y: number, z: number): { x: number; y: number } => ({ x: 100 * x / z, y: 100 * y / z });
    const near: Place[] = [{ x: 0, y: 0, z: 10 }], far: Place[] = [{ x: 0, y: 0, z: 1000 }];
    const nearShown = shownPlaces(near), farShown = shownPlaces(far);
    near[0].x = far[0].x = 0.05; // 0.5 px at z 10, 0.005 px at z 1000
    expect(visiblyMoved(nearShown, near, perspective)).toBe(true);
    expect(visiblyMoved(farShown, far, perspective)).toBe(false);
  });

  it("always draws another membership, a first picture, and a sphere newly placed", () => {
    const nodes: Place[] = [{ x: 0, y: 0, z: 0 }];
    expect(visiblyMoved(null, nodes, toScreen), "nothing drawn yet").toBe(true);
    const shown = shownPlaces(nodes);
    expect(visiblyMoved(shown, [{ x: 0, y: 0, z: 0 }], toScreen), "another array is another membership").toBe(true);
    const unplaced: Place[] = [{}];
    const shownUnplaced = shownPlaces(unplaced);
    expect(visiblyMoved(shownUnplaced, unplaced, toScreen), "still unplaced, nothing to draw").toBe(false);
    unplaced[0].x = 1; unplaced[0].y = 1; unplaced[0].z = 1;
    expect(visiblyMoved(shownUnplaced, unplaced, toScreen), "placed since").toBe(true);
  });
});
