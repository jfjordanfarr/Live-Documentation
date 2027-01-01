import { describe, expect, it } from "vitest";

import { cornersOf, turnedTo, footOf, inSight, seenFrom, wholeOf, type Patch } from "./stand";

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

describe("how one is turned on arriving at a file", () => {
  const ahead = (turn: number): [number, number] => [-Math.sin(turn), -Math.cos(turn)], off = (turn: number, [x, z]: readonly [number, number]): number => { const [a, b] = ahead(turn); return Math.acos((a * x + b * z) / Math.hypot(x, z)); };
  it("stays as one is turned where its lines are in sight", () => { for (const turn of [0, 1, -2.5]) for (const aside of [0.8, -1.1]) expect(turnedTo(turn, [ahead(turn + aside)])).toBeCloseTo(turn, 9); });
  it("turns as little as brings lines into sight that come from behind, or lie behind the file", () => {
    for (const turn of [0.3, -1.9, 7]) for (const aside of [3, -2.4, 0.1, -0.2, 1.5]) { const way = ahead(turn + aside), now = turnedTo(turn, [way, [way[0] * 9, way[1] * 9]]); expect(off(now, way)).toBeGreaterThan(0.59); expect(off(now, way)).toBeLessThan(1.26); expect(Math.abs(now - turn)).toBeLessThan(2); }
  });
  it("stays where the lines go to all sides, and where there are none", () => { expect(turnedTo(1, [[1, 0], [-1, 0], [0, 1], [0, -1]])).toBe(1); expect(turnedTo(1, [])).toBe(1); expect(turnedTo(1, [[0, 0]])).toBe(1); });
});
