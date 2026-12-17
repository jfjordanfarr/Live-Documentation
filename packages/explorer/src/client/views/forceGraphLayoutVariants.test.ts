/** Check resting bearings and Structure packing without a rendered scene. */
import { describe, expect, it } from "vitest";

import {
  fromSpatialFrame, projectOnSpatialFrame, SPATIAL_FRAME_RIGHT,
  variantAStructureRootPlaces
} from "./forceGraphLayoutVariants";

const xOf = (p: { x: number; y: number; z: number }): number => projectOnSpatialFrame(p).x;

describe("resting coordinates and root branches", () => {
  it("points right across the resting eye and round trips in world coordinates", () => {
    const p = projectOnSpatialFrame(fromSpatialFrame(3, 4, 5));
    expect(p.x).toBeCloseTo(3, 12);
    expect(p.y).toBe(4);
    expect(p.z).toBeCloseTo(5, 12);
    expect(SPATIAL_FRAME_RIGHT[0]).toBeGreaterThan(0);
    expect(SPATIAL_FRAME_RIGHT[2]).toBeLessThan(0);
  });

  it("bounds a dominant branch by its own reach while small files settle near the hub", () => {
    const children = [300, 2, 2, 2, 2].map((radius, i) => ({ id: String(i), radius }));
    const root = variantAStructureRootPlaces(children, 5, 8);
    expect(root.extent).toBe(613);
    expect(root.rests.get("0")).toBe(313);
    expect(root.rests.get("1")).toBe(15);
  });

  it("seats unequal branches without overlap in stable order and covers their entire extents", () => {
    const children = [2, 10, 70, 1, 7, 19, 3, 4, 15, 34].map((radius, i) => ({ id: String(i), radius }));
    const root = variantAStructureRootPlaces(children, 5, 8);
    expect(variantAStructureRootPlaces([...children].reverse(), 5, 8)).toEqual(root);
    let last = -Infinity;
    for (const child of children) {
      const p = root.places.get(child.id)!;
      const r = Math.hypot(p.x, p.y, p.z);
      expect(r).toBeGreaterThanOrEqual(child.radius + 13 - 1e-9);
      expect(root.extent).toBeGreaterThanOrEqual(r + child.radius - 1e-9);
      expect(root.rests.get(child.id)).toBe(child.radius + 13);
      expect(p.y).toBeGreaterThan(0);
      expect(projectOnSpatialFrame(p).z).toBeCloseTo(0, 10);
      expect(xOf(p)).toBeGreaterThan(last);
      last = xOf(p);
      for (const other of children) if (child !== other) {
        const q = root.places.get(other.id)!;
        expect(Math.hypot(p.x-q.x, p.y-q.y, p.z-q.z)).toBeGreaterThanOrEqual(child.radius + other.radius + 8 - 1e-9);
      }
    }
  });
});
