import { describe, expect, it } from "vitest";

import type { PosedBox, PosedItem } from "./branch-motion";
import { poolsOf, wallOf } from "./daylight";

const box = (key: string, left: number, top: number, right: number, bottom: number, kind: PosedBox["kind"] = "directory"): PosedBox =>
  ({ key, kind, directory: key, host: null, inset: 0, stripColumns: 0, left, top, right, bottom, segments: [] });
const item = (id: string, left: number, top: number, width = 200, height = 300): PosedItem => ({ id, host: "a", left, top, width, height });
const pose = (boxes: PosedBox[], items: PosedItem[]): Parameters<typeof wallOf>[0] =>
  ({ boxes: new Map(boxes.map(each => [each.key, each])), items: new Map(items.map(each => [each.id, each])) });

describe("the wall of the 2D map", () => {
  it("is the outline that holds everything drawn", () => {
    const outer = box("app", 0, 0, 1000, 800), inner = box("app/src", 20, 40, 500, 700);
    expect(wallOf(pose([inner, outer], [item("a", 40, 80)]))).toBe(outer);
  });

  it("is missing where a card or a second folder stands outside the largest outline, and where nothing is outlined", () => {
    const outer = box("app", 0, 0, 1000, 800);
    expect(wallOf(pose([outer], [item("a", 1100, 80)]))).toBeNull();
    expect(wallOf(pose([outer, box("lib", 1100, 0, 1400, 300)], []))).toBeNull();
    expect(wallOf(pose([box("root", 0, 0, 1000, 800, "root")], [item("a", 40, 80)]))).toBeNull();
  });
});

describe("the light on its ground", () => {
  const wall = box("app", 100, 50, 2000, 1500);
  const items = new Map([item("shut", 200, 100), item("one", 600, 100), item("many", 900, 100)].map(each => [each.id, each]));

  it("falls about the cards that carry openings, wider the more a card has, and about no other", () => {
    const pools = poolsOf(wall, items, id => ({ one: 1, many: 8 })[id] ?? 0);
    expect(pools.map(pool => pool.id)).toEqual(["many", "one"]);
    expect(pools[0].reach).toBeGreaterThan(pools[1].reach);
    // Measured from the wall's own corner, and in the middle of the card.
    expect(pools[1].x).toBe(600);
    expect(poolsOf(wall, items, () => 0)).toEqual([]);
  });

  it("never bleaches a room with many openings", () => {
    const row = new Map(Array.from({ length: 40 }, (_, i) => item(`f${i}`, 200 + i * 10, 100)).map(each => [each.id, each]));
    const pools = poolsOf(wall, row, () => 3);
    expect(pools.length).toBeLessThanOrEqual(16);
    expect(pools.reduce((sum, pool) => sum + pool.strength, 0)).toBeLessThan(8);
    expect(pools[0].strength).toBeLessThan(poolsOf(wall, items, id => id === "one" ? 1 : 0)[0].strength);
  });
});
