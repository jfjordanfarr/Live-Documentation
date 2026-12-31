import { Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { facing, nearTurn } from "./ride";

/** How far one is turned on a way, all bends together, in degrees. */
const turned = (looks: readonly { turn: number }[]): number => looks.reduce((sum, { turn }, i) => i ? sum + Math.abs(turn - looks[i - 1].turn) : 0, 0) * 180 / Math.PI;

describe("which way one looks on the way", () => {
  it("unwinds nobody: after three times round a building, home is less than half a turn away", () => {
    const round = 3 * 2 * Math.PI + 0.4; expect(nearTurn(round, 0.4)).toBeCloseTo(round); expect(nearTurn(round, Math.PI / 4)).toBeCloseTo(round + Math.PI / 4 - 0.4);
    for (let from = -20; from < 20; from += 0.7) expect(Math.abs(nearTurn(from, 1) - from)).toBeLessThanOrEqual(Math.PI + 1e-9);
  });
  it("looks where a wire leads, and not into each of its bends", () => {
    // Out of a room to the left, over to the next building, in from the right, and to what lies deep in it.
    const bends = [[0, 0], [-60, 10], [-70, 80], [0, 200], [60, 380], [40, 440], [0, 520]].map(([x, z]) => new Vector3(x, 0, z)), way = bends.flatMap((p, i) => i ? Array.from({ length: 20 }, (_, k) => bends[i - 1].clone().lerp(p, k / 20)) : []);
    const into = way.slice(1).map((p, i) => ({ turn: Math.atan2(-(p.x - way[i].x), -(p.z - way[i].z)) })).reduce<{ turn: number }[]>((list, { turn }) => [...list, { turn: list.length ? nearTurn(list[list.length - 1].turn, turn) : turn }], []);
    expect(turned(into)).toBeGreaterThan(120); expect(turned(facing(0, way, bends[6]))).toBeLessThan(45);
  });
  it("comes to look there by the shorter way round, however often one has gone round before", () => {
    const way = Array.from({ length: 50 }, (_, i) => new Vector3(0, 0, i * 10)), goal = new Vector3(0, 0, 1000); for (const from of [-17, -3, 0, 2.9, 14]) expect(Math.abs(facing(from, way, goal).at(-1)!.turn - from)).toBeLessThanOrEqual(Math.PI + 1e-9);
  });
  it("keeps looking as one did once one is beside it", () => {
    const looks = facing(0, [200, 100, 40, 20, 5, 0.1].map((z, i) => new Vector3(i, 0, z)), new Vector3(0, 0, 0)); expect(looks.at(-1)).toEqual(looks[2]);
  });
});
