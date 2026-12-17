/** Protect the empty building's open top, matching wall seams, and ground-level add-folder lot without a browser. */
import * as fs from "node:fs";
import * as path from "node:path";
import { expect, it } from "vitest";

import { emptyBuildingFaces, mountAddFolderLot } from "./empty-board";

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

it("exports a ground-level '+ Add another folder' lot reusing the World Map isometric silhouette", () => {
  expect(typeof mountAddFolderLot).toBe("function");
  const source = fs.readFileSync(path.join(__dirname, "empty-board.ts"), "utf8");
  expect(source).toContain('id = "world-add-folder-lot"');
  expect(source).toContain('"+ Add another folder"');
  expect(source).toContain("emptyBuildingFaces()");
});
