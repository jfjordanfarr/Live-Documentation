import { describe, expect, it } from "vitest";

import { computeChamberBounds } from "./forceGraphChamber";
import { easeRoomLight, lightRoom, ROOM_CELLS, strikes, sunWay, type ChamberBounds, type RoomBody, type RoomLight, type RoomWindow } from "./roomLight";

const WHITE = [1, 1, 1] as const;
const bodies: RoomBody[] = [
  { x: -60, y: 0, z: 0, radius: 8, r: 0.1, g: 0.3, b: 0.9, doorway: false },
  { x: 60, y: 20, z: 30, radius: 8, r: 0.1, g: 0.3, b: 0.9, doorway: false }
];
const room = (shape: ChamberBounds["shape"] = "cube"): ChamberBounds => computeChamberBounds(bodies.map(body => ({ ...body, opacity: 1 })), shape)!;
/** A window in the left wall whose light falls on the middle of the room. */
const window = (bounds: ChamberBounds, z = 0, count = 1): RoomWindow => ({
  anchor: [bounds.cx - bounds.halfW, bounds.floorY + 0.7 * bounds.height, bounds.cz + z], normal: [1, 0, 0],
  target: [bounds.cx, bounds.floorY + 0.4 * bounds.height, bounds.cz], width: 20, height: 30, count
});
const mean = (light: RoomLight): number => light.fill.filter((_, i) => i % 4 === 1).reduce((sum, value) => sum + value, 0) / (light.fill.length / 4);
/** The light at a place given in shares of the room, 0 to 1 each way. */
const at = (light: RoomLight, x: number, y: number, z: number): { light: number; lean: number[] } => {
  const [nx, ny, nz] = ROOM_CELLS, i = Math.floor(x * nx) + nx * (Math.floor(y * ny) + ny * Math.floor(z * nz));
  return { light: light.fill[4 * i + 1], lean: [...light.lean.slice(4 * i, 4 * i + 3)] };
};

describe("the light of a room", () => {
  it("leaves a room without windows dark but for what its files give off", () => {
    const sealed = lightRoom(room(), [], bodies, WHITE);
    expect(mean(sealed)).toBeLessThan(0.02);
    expect(mean(lightRoom(room(), [], [], WHITE))).toBe(0);
  });

  it("grows lighter with every window and never blinds", () => {
    const bounds = room(), windows = Array.from({ length: 12 }, (_, i) => window(bounds, (i - 5.5) * 10));
    const lights = [0, 1, 2, 4, 12].map(count => mean(lightRoom(bounds, windows.slice(0, count), bodies, WHITE)));
    for (let i = 1; i < lights.length; i++) expect(lights[i]).toBeGreaterThan(lights[i - 1] * 1.1);
    expect(lights[1]).toBeGreaterThan(10 * lights[0]);
    expect(lights.at(-1)).toBeLessThan(1);
  });

  it("is lighter near a window than far from it, and says which side the light comes from", () => {
    const bounds = room(), light = lightRoom(bounds, [window(bounds)], [], WHITE);
    const near = at(light, 0.1, 0.7, 0.5), far = at(light, 0.95, 0.9, 0.05);
    expect(near.light).toBeGreaterThan(1.3 * far.light);
    expect(far.lean[0]).toBeLessThan(0);
    expect(Math.hypot(...far.lean)).toBeLessThanOrEqual(1);
  });

  it("lights a large room as well as a small one with the same windows", () => {
    const small = room(), large: ChamberBounds = { ...small, halfW: 10 * small.halfW, halfD: 10 * small.halfD, radius: 10 * small.radius, height: 10 * small.height };
    expect(mean(lightRoom(large, [window(large)], [], WHITE))).toBeCloseTo(mean(lightRoom(small, [window(small)], [], WHITE)), 2);
  });

  it("works for every shape of room, and is weaker by night without changing colour", () => {
    for (const shape of ["cube", "tile", "drum"] as const) {
      const bounds = room(shape), day = lightRoom(bounds, [window(bounds)], [], [1, 0.9, 0.8]), night = lightRoom(bounds, [window(bounds)], [], [1, 0.9, 0.8], 0.4);
      expect(mean(day), shape).toBeGreaterThan(0.05);
      expect([...day.fill, ...day.lean].every(Number.isFinite), shape).toBe(true);
      expect(mean(night) / mean(day), shape).toBeCloseTo(0.4, 5);
      expect(day.fill[2] / day.fill[0], shape).toBeCloseTo(0.8, 5);
    }
  });

  it("lets files that stand together tint what is near them", () => {
    const bounds = room(), heap = Array.from({ length: 40 }, (_, i): RoomBody => ({ x: 60 + i % 5, y: 20, z: 30 + i % 7, radius: 8, r: 0, g: 0, b: 1, doorway: false }));
    const light = lightRoom(bounds, [], heap, WHITE), share = (place: number, axis: 0 | 1 | 2): number => (place - light.min[axis]) / light.size[axis];
    const i = 4 * (Math.floor(share(60, 0) * ROOM_CELLS[0]) + ROOM_CELLS[0] * (Math.floor(share(20, 1) * ROOM_CELLS[1]) + ROOM_CELLS[1] * Math.floor(share(30, 2) * ROOM_CELLS[2])));
    expect(light.fill[i + 2]).toBeGreaterThan(0.1);
    expect(light.fill[i]).toBe(0);
  });

  it("follows the sun through a window to the file, and on to the floor or a wall of the room", () => {
    for (const shape of ["cube", "tile", "drum"] as const) {
      const bounds = room(shape), pane = window(bounds), way = sunWay(pane), lands = strikes(pane.anchor, way, bounds);
      expect(Math.hypot(...way)).toBeCloseTo(1, 6);
      const share = (pane.target[0] - pane.anchor[0]) / (lands[0] - pane.anchor[0]);
      expect(share, shape).toBeGreaterThan(0);
      expect(share, shape).toBeLessThanOrEqual(1 + 1e-6);
      expect(pane.anchor[1] + (lands[1] - pane.anchor[1]) * share, shape).toBeCloseTo(pane.target[1], 4);
      expect(lands[1], shape).toBeGreaterThanOrEqual(bounds.floorY - 1e-6);
    }
  });

  it("swells to a new light without a jump, and says when it is there", () => {
    const bounds = room(), aim = lightRoom(bounds, [window(bounds)], bodies, WHITE), shown = lightRoom(bounds, [], bodies, WHITE), start = mean(shown);
    expect(easeRoomLight(shown, aim, 0.5)).toBe(false);
    expect(mean(shown)).toBeCloseTo((start + mean(aim)) / 2, 5);
    let steps = 0;
    while (!easeRoomLight(shown, aim, 0.5)) expect(++steps).toBeLessThan(20);
    expect(mean(shown)).toBeCloseTo(mean(aim), 2);
  });
});
