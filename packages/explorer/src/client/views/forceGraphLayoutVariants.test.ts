/** Check spatial bearings, graph-distance landmarks and packing without a rendered scene. */
import { describe, expect, it } from "vitest";

import {
  computeFlowLandmarkSeeds, fromSpatialFrame, projectOnSpatialFrame, SPATIAL_FRAME_RIGHT,
  variantAStructureRootPlaces, variantBStructureRootPlaces, type LandmarkEdge
} from "./forceGraphLayoutVariants";

const edge = (source: string, target: string, rest = 10): LandmarkEdge => ({ source, target, rest, count: 1 });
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

  it("seats unequal branches without overlap in stable order and covers their entire extents", () => {
    const children = [2, 10, 70, 1, 7, 19, 3, 4, 15, 34].map((radius, i) => ({ id: String(i), radius }));
    for (const place of [variantAStructureRootPlaces, variantBStructureRootPlaces]) {
      const root = place(children, 5, 8);
      expect(place([...children].reverse(), 5, 8)).toEqual(root);
      let last = -Infinity;
      for (const child of children) {
        const p = root.places.get(child.id)!;
        const r = Math.hypot(p.x, p.y, p.z);
        expect(r).toBeGreaterThanOrEqual(child.radius + 13 - 1e-9);
        expect(root.extent).toBeGreaterThanOrEqual(r + child.radius - 1e-9);
        if (place === variantAStructureRootPlaces) {
          expect(root.rests?.get(child.id)).toBe(child.radius + 13);
          expect(p.y).toBeGreaterThan(0);
          expect(projectOnSpatialFrame(p).z).toBeCloseTo(0, 10);
          expect(xOf(p)).toBeGreaterThan(last);
          last = xOf(p);
        }
        for (const other of children) if (child !== other) {
          const q = root.places.get(other.id)!;
          expect(Math.hypot(p.x-q.x, p.y-q.y, p.z-q.z)).toBeGreaterThanOrEqual(child.radius + other.radius + 8 - 1e-9);
        }
      }
    }
    const { places } = variantBStructureRootPlaces(children, 5, 8);
    expect(xOf(places.get("2")!)).toBeLessThan(0);
    expect(xOf(places.get("9")!)).toBeGreaterThan(0);
    expect(projectOnSpatialFrame(places.get("5")!).z).toBeGreaterThan(0);
  });
});

describe("weighted graph bearings", () => {
  it("places the provider left, the third arm forward and preserves median edge length", () => {
    const edges = [edge("a","b",30), edge("b","z",50), edge("b","c",15)];
    const polar = (id: string): number => id === "a" ? 1 : 0;
    const [result] = computeFlowLandmarkSeeds(edges, polar);
    expect(computeFlowLandmarkSeeds([edges[1], edges[2], edges[0]], polar)).toEqual([result]);
    expect(result).toMatchObject({ a: "z", b: "a", c: "c" });
    const q = (id: string) => projectOnSpatialFrame(result.places.get(id)!);
    expect(q("z").x).toBeLessThan(q("a").x);
    expect(q("c").z).toBeGreaterThan(q("b").z);
    expect(q("a").y).toBeGreaterThan(q("b").y);
    const distances = edges.map(e => {
      const p = q(e.source), r = q(e.target);
      return Math.hypot(p.x-r.x,p.y-r.y,p.z-r.z);
    });
    expect(distances.sort((a,b) => a-b)[1]).toBeCloseTo(30,10);
  });

  it("handles chains, pairs with reversed reference counts, cycles and tied branches independently", () => {
    const edges = [edge("a","b"), edge("b","c"), { ...edge("d","e"), backward: 3 },
      edge("f","g"), edge("g","h"), edge("h","f"), ...[..."jklmnop"].map(id => edge("i",id))];
    const result = computeFlowLandmarkSeeds(edges);
    expect(result).toEqual(computeFlowLandmarkSeeds([...edges].reverse()));
    const [chain, pair] = result;
    expect(chain.c).toBeUndefined();
    expect(pair.a).toBe("d");
    for (const { places } of [chain,pair]) for (const p of places.values()) expect(projectOnSpatialFrame(p).z).toBeCloseTo(0,10);
    expect(result).toHaveLength(4);
    for (const { places } of result) {
      expect(new Set([...places.values()].map(p => JSON.stringify(p))).size).toBe(places.size);
      for (const p of places.values()) expect(Object.values(p).every(Number.isFinite)).toBe(true);
    }
    expect(computeFlowLandmarkSeeds([])).toEqual([]);
    expect(() => computeFlowLandmarkSeeds([edge("a","b",0)])).toThrow();
  });

  it("seeds a sparse graph of 500 vertices in under 50 ms", () => {
    const edges = Array.from({ length: 499 }, (_,i) => edge(String(i), String(i+1)));
    for (let i = 0; i < 480; i += 3) edges.push(edge(String(i), String(i+17), 23));
    const start = performance.now();
    const [result] = computeFlowLandmarkSeeds(edges);
    const elapsed = performance.now() - start;
    expect(result.places.size).toBe(500);
    expect(elapsed).toBeLessThan(50);
  });
});
