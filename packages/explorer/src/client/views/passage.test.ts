import { describe, expect, it } from "vitest";

import { ABOVE, backFrom, betweenSights, cameraAt, floorPlane, keeping, layPlan, openAt, wayBackOf, type FloorSeen } from "./passage";
import { project, REST_ELEVATION, type Camera } from "./worldMap/projection";

const board: Camera = { theta: 0, phi: REST_ELEVATION };
/** Where a CSS matrix puts a point. */
const through = (css: string, x: number, y: number): [number, number] => {
  const [a, b, c, d, e, f] = css.slice(7, -1).split(", ").map(Number);
  return [a * x + c * y + e, b * x + d * y + f];
};

describe("the way back from a plan", () => {
  it("begins once the plan is smaller than when it is shown whole, and ends at the size of a building", () => {
    const way = wayBackOf(1000);
    expect(backFrom(1000, way)).toBe(0);
    expect(backFrom(way.near, way)).toBe(0);
    expect(backFrom(way.far, way)).toBe(1);
    expect(backFrom(10, way)).toBe(1);
  });

  it("leaves a small plan room to step back from too", () => {
    for (const whole of [60, 150, 400, 1200, 3000]) {
      const { near, far } = wayBackOf(whole);
      expect(near).toBeLessThan(whole);
      expect(far).toBeLessThan(0.6 * near);
    }
  });

  it("goes the same way at every size, never back", () => {
    const way = wayBackOf(900), steps = Array.from({ length: 60 }, (_, i) => backFrom(900 * 0.95 ** i, way));
    steps.slice(1).forEach((back, i) => expect(back).toBeGreaterThanOrEqual(steps[i]));
  });

  it("shows a building open for as long as its plan is read, and closed at the board", () => {
    expect(openAt(0)).toBe(1);
    expect(openAt(0.4)).toBe(1);
    expect(openAt(1)).toBe(0);
  });
});

describe("the camera on the way", () => {
  it("goes from straight above to where the board is seen from", () => {
    expect(cameraAt(0, board)).toEqual(ABOVE);
    expect(cameraAt(1, board).theta).toBeCloseTo(board.theta, 12);
    expect(cameraAt(1, board).phi).toBeCloseTo(board.phi, 12);
  });

  it("turns the short way round, wherever the board has been turned to", () => {
    for (const theta of [-7, -3, -1, 0.5, 2, 4, 9]) {
      const { theta: end } = cameraAt(1, { theta, phi: 1 });
      expect(Math.abs(end - ABOVE.theta)).toBeLessThanOrEqual(Math.PI + 1e-9);
      expect(Math.cos(end - theta)).toBeCloseTo(1, 9);
    }
  });
});

describe("a plan on its floor", () => {
  const plan = { left: 40, top: 30, width: 800, height: 500 };

  it("stands as its own view has it, seen from above", () => {
    // Half its own size, its middle at (500, 300) of the screen, counted from (20, 10).
    const css = layPlan(plan, { camera: ABOVE, size: 400, at: [500, 300] }, [20, 10]);
    const [left, top] = through(css, plan.left, plan.top);
    expect(left).toBeCloseTo(500 - 200 - 20, 3);
    expect(top).toBeCloseTo(300 - 125 - 10, 3);
  });

  it("lies where the board draws the floor of its building", () => {
    const seen: FloorSeen = { camera: { theta: 0.4, phi: 0.7 }, size: 300, at: [640, 360] }, css = layPlan(plan, seen, [0, 0]);
    // The middle of the plan's right side is half a floor along the board's x.
    const [x, y] = project(seen.camera, { x: 0, y: 0 }, 0.5, 0), [sx, sy] = through(css, plan.left + plan.width, plan.top + plan.height / 2);
    expect(sx).toBeCloseTo(640 + x * 300, 2);
    expect(sy).toBeCloseTo(360 + y * 300, 2);
  });
});

describe("two sights of one floor", () => {
  const from: FloorSeen = { camera: ABOVE, size: 900, at: [600, 350] }, to: FloorSeen = { camera: board, size: 100, at: [300, 200] };

  it("begin with the one, end with the other, and keep one point of the screen still", () => {
    expect(betweenSights(from, to, 0)).toEqual(from);
    const end = betweenSights(from, to, 1);
    expect(end.size).toBeCloseTo(100, 9);
    expect(end.at[0]).toBeCloseTo(300, 9);
    // The point that both sights show at the same place of the floor stays there all the way.
    const still = (sight: FloorSeen): number => sight.at[0] + sight.size * (600 - 300) / (100 - 900);
    for (const t of [0.2, 0.5, 0.8]) expect(still(betweenSights(from, to, t))).toBeCloseTo(still(from), 6);
  });

  it("carry what stood on the page along with the floor", () => {
    const plane = floorPlane(from, { ...from }, { x: 0, y: 0 }), leant = floorPlane(from, to, { x: 0, y: 0 });
    expect(plane.project({ x: 123, y: 456 }).x).toBeCloseTo(123, 9);
    expect(plane.project({ x: 123, y: 456 }).y).toBeCloseTo(456, 9);
    expect(leant.project({ x: 600, y: 350 })).toEqual({ x: 300, y: 200 });
    expect(plane.incidence({ y: 0, z: 1 })).toBeCloseTo(1, 9);
    expect(leant.incidence({ y: 1, z: 0 })).toBeCloseTo(Math.cos(REST_ELEVATION), 9);
  });

  it("carry a sheet that leaves the floor so that one point of it stays where it is, leaning as the floor does", () => {
    const pivot = { x: 200, y: 500 }, leant = floorPlane(from, to, pivot), sheet = keeping(leant, pivot), other = { x: 640, y: 130 };
    expect(sheet.project(pivot).x).toBeCloseTo(200, 9);
    expect(sheet.project(pivot).y).toBeCloseTo(500, 9);
    for (const axis of ["x", "y"] as const) expect(sheet.project(other)[axis] - sheet.project(pivot)[axis]).toBeCloseTo(leant.project(other)[axis] - leant.project(pivot)[axis], 9);
    expect(sheet.incidence({ y: 1, z: 0 })).toBe(leant.incidence({ y: 1, z: 0 }));
    const { x, y } = leant.project(pivot);
    expect(sheet.transform(1, 2)).toBe(`translate(${200 - x}px, ${500 - y}px) ${leant.transform(1, 2)}`);
  });
});
