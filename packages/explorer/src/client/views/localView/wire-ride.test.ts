/** The camera goes the way the wire is drawn, begins where the person was looking and ends exactly at the card. */
import { expect, it } from "vitest";

import { lineOf, nearestOn, paceOf, rideAlong, type Line } from "./wire-ride";

/** Right, down, then right again, as a wire goes round a card. */
const corners = [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 800 }, { x: 3000, y: 800 }];
const lengths = [0, 1000, 1800, 3800];
const bent: Line = { length: 3800, at: along => {
  const to = Math.max(1, lengths.findIndex(length => length >= along)), part = (along - lengths[to - 1]) / (lengths[to] - lengths[to - 1]);
  const a = corners[to - 1], b = corners[to];
  return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
} };
const frame = { width: 1200, height: 800 };
/** The camera with a point of the picture in the middle of the frame. */
const over = (x: number, y: number, k = 1) => ({ x: frame.width / 2 - x * k, y: frame.height / 2 - y * k, k });
const middleOf = (camera: { x: number; y: number; k: number }) => ({ x: (frame.width / 2 - camera.x) / camera.k, y: (frame.height / 2 - camera.y) / camera.k });

it("begins with the picture as it was and ends at the pose asked for", () => {
  const start = over(-80, 40), end = over(3150, 830), ride = rideAlong(bent, true, start, end, frame);
  const first = ride.at(0).camera;
  expect(first.x).toBeCloseTo(start.x, 6);
  expect(first.y).toBeCloseTo(start.y, 6);
  expect(ride.at(1).camera).toEqual(end);
  expect(ride.at(1).point).toEqual({ x: 3000, y: 800 });
});

it("keeps the wire under the eye the whole way, where a straight move would leave it", () => {
  const ride = rideAlong(bent, true, over(0, 0), over(3000, 800), frame);
  for (let moment = 0; moment <= 1; moment += 0.02) {
    const middle = middleOf(ride.at(moment).camera), near = bent.at(nearestOn(bent, middle));
    expect(Math.hypot(near.x - middle.x, near.y - middle.y)).toBeLessThan(60);
  }
});

it("goes either way, and from where the person looks rather than from the far end", () => {
  const back = rideAlong(bent, false, over(1000, 400), over(0, 0), frame);
  expect(back.at(0).point.x).toBe(1000);
  expect(Math.abs(back.at(0).point.y - 400)).toBeLessThan(12);
  expect(back.at(1).point).toEqual({ x: 0, y: 0 });
  expect(back.ms).toBeLessThan(rideAlong(bent, false, over(3000, 800), over(0, 0), frame).ms);
});

it("keeps the person's zoom, and no frame jumps", () => {
  const start = over(0, 0, 0.6), ride = rideAlong(bent, true, start, over(3000, 800, 0.6), frame);
  let last = ride.at(0).camera;
  for (let moment = 0.01; moment <= 1; moment += 0.01) {
    const { camera } = ride.at(moment);
    expect(camera.k).toBeCloseTo(0.6, 9);
    expect(Math.hypot(camera.x - last.x, camera.y - last.y)).toBeLessThan(40);
    last = camera;
  }
});

it("gathers speed, holds it and slows, and takes longer for a longer wire up to a limit", () => {
  expect(paceOf(0)).toBe(0);
  expect(paceOf(0.5)).toBeCloseTo(0.5, 9);
  expect(paceOf(1)).toBe(1);
  for (let moment = 0.01; moment <= 1; moment += 0.01) expect(paceOf(moment)).toBeGreaterThan(paceOf(moment - 0.01));
  const long: Line = { length: 60_000, at: along => ({ x: along, y: 0 }) };
  expect(rideAlong(long, true, over(0, 0), over(60_000, 0), frame).ms).toBe(2600);
  const short: Line = { length: 40, at: along => ({ x: along, y: 0 }) };
  expect(rideAlong(short, true, over(0, 0), over(40, 0), frame).ms).toBeLessThan(560);
});

it("reads a line once and gives back any point of it", () => {
  let reads = 0;
  const kept = lineOf(bent.length, along => { reads++; return bent.at(along); });
  const taken = reads;
  expect(kept.at(0)).toEqual({ x: 0, y: 0 });
  expect(kept.at(1800)).toEqual({ x: 1000, y: 800 });
  expect(kept.at(9000)).toEqual({ x: 3000, y: 800 });
  expect(reads).toBe(taken);
  expect(lineOf(0, () => ({ x: 7, y: 9 })).at(0)).toEqual({ x: 7, y: 9 });
});
