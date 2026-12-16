/** Protect the empty building's open top and matching wall seams without constructing a browser. */
import { expect, it } from "vitest";

import { emptyBuildingFaces } from "./empty-board";

it("projects four solid walls sharing the same rim and base inside the button", () => {
  const walls = emptyBuildingFaces().map(face => face.split(" "));
  expect(walls).toHaveLength(4);
  for (const [base, top, next, bottom] of walls) {
    expect(walls.filter(w => w[1] === next && w[0] === bottom)).toHaveLength(1);
    const [x, y] = base.split(",").map(Number);
    const [u, v] = top.split(",").map(Number);
    expect(u).toBe(x);
    expect(y - v).toBeCloseTo(48 * Math.cos(Math.PI / 6));
    expect(x).toBeGreaterThan(1);
    expect(x).toBeLessThan(207);
    expect(y).toBeGreaterThan(43);
    expect(y).toBeLessThan(151);
  }
});
