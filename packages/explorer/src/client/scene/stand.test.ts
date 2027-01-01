import { describe, expect, it } from "vitest";

import { cornersOf, footOf, inSight, seenFrom, wholeOf, type Patch } from "./stand";

const board: Patch[] = [{ x: 0, y: 0, w: 900, d: 300, high: 0 }, { x: 40, y: 60, w: 120, d: 120, high: 150 }, { x: 700, y: 400, w: 168, d: 168, high: 210 }], windows = [{ width: 1600, height: 852 }, { width: 1280, height: 672 }, { width: 420, height: 800 }];

describe("where one stands to see a board", () => {
  it("has all of it between the bars, and as large as that allows", () => {
    for (const window of windows) for (const turn of [Math.PI / 4, -2.2]) for (const lift of [0.3, 0.56, 1.5]) {
      const foot = footOf(true), stand = inSight(board, { ...window, foot }, turn, lift), see = seenFrom(stand, window), all = board.flatMap(cornersOf).map(see), x = all.map(p => p.x), y = all.map(p => p.y);
      expect(Math.min(...x)).toBeGreaterThan(23); expect(Math.max(...x)).toBeLessThan(window.width - 23); expect(Math.min(...y)).toBeGreaterThan(65); expect(Math.max(...y)).toBeLessThan(window.height - foot + 1);
      expect(Math.max((Math.max(...x) - Math.min(...x)) / (window.width - 48), (Math.max(...y) - Math.min(...y)) / (window.height - 66 - foot))).toBeGreaterThan(0.98);
    }
  });
  it("leaves room at the left for a panel", () => { const window = windows[0], stand = inSight(board, { ...window, foot: footOf(false), left: 430 }), see = seenFrom(stand, window); expect(Math.min(...board.flatMap(cornersOf).map(corner => see(corner).x))).toBeGreaterThan(429); });
  it("has ground to see round a board on which somebody can put a building", () => {
    const data = { regions: [{ name: "A", tint: "blue", depth: 0, rect: { x: 0, y: 0, w: 100, d: 100 } }], systems: [] }, bare = wholeOf(data), roomy = wholeOf(data, 42); expect(bare).toEqual([{ x: -10, y: -10, w: 120, d: 120, high: 0 }]); expect(roomy).toHaveLength(2); expect(roomy[1].w).toBeGreaterThan(bare[0].w);
  });
});
