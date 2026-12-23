/**
 * The camera's way along a wire: from where a person looks at it to the card at one of its ends, along the line as it is
 * drawn. A straight move between two cards passes over whatever lies between them, and the wire that joins them is lost
 * on the way; a person who followed it by hand would keep it under their eye the whole time, and that is what this does.
 * The person's own zoom is kept: how near to stand is theirs. This module holds the arithmetic and the timing; the
 * controller reads the wire and moves the camera (controller.ts, `rideWire`), and whatever a person does ends it.
 *
 * @module wire-ride
 */
import { clamp, type Frame } from "./layout-measure";
import type { MapTransform } from "./types";

interface Point { x: number; y: number }

/** A drawn line by its length, in the picture's units: an SVG path is one. */
export interface Line {
  length: number;
  at: (length: number) => Point;
}

/** A line read once into points a few units apart, so that it can be ridden after the picture has drawn it anew. */
export function lineOf(length: number, read: (along: number) => Point): Line {
  const steps = Math.max(1, Math.ceil(length / 8)), points = Array.from({ length: steps + 1 }, (_, step) => read(length * step / steps));
  return { length, at: along => {
    const step = length ? clamp(along / length, 0, 1) * steps : 0, index = Math.min(steps - 1, Math.floor(step)), part = step - index;
    const a = points[index], b = points[index + 1];
    return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
  } };
}

/** A ride: how long it takes, and at each moment, 0 to 1, the camera and the point of the wire it is at. */
export interface Ride {
  ms: number;
  at: (moment: number) => { camera: MapTransform; point: Point };
}

/** The shortest and the longest a ride takes, and what each length of the frame's diagonal adds to the shortest. */
const SHORTEST_MS = 450, LONGEST_MS = 2600, MS_A_FRAME = 800;
/** The part of a ride in which it gathers speed, and again in which it loses it: between the two its speed is even. */
const RAMP = 0.22;
/** How far to each side the camera looks along the wire, on the screen: it takes a corner as a bend. */
const BEND_PX = 110;

/** How far along at a moment: gathering speed, then even, then slowing. */
export function paceOf(moment: number): number {
  const t = clamp(moment, 0, 1), top = 1 / (1 - RAMP);
  if (t < RAMP) return top * t * t / (2 * RAMP);
  if (t > 1 - RAMP) return 1 - top * (1 - t) * (1 - t) / (2 * RAMP);
  return top * (t - RAMP / 2);
}

/** How far along the line its point nearest to `to` stands. */
export function nearestOn(line: Line, to: Point): number {
  const steps = Math.max(1, Math.ceil(line.length / 12));
  let best = 0, least = Infinity;
  for (let step = 0; step <= steps; step++) {
    const length = line.length * step / steps, point = line.at(length), far = Math.hypot(point.x - to.x, point.y - to.y);
    if (far < least) { least = far; best = length; }
  }
  return best;
}

/**
 * The ride along `line` from its point nearest the middle of the frame to its far or its near end, the camera ending at
 * `end`. The point ridden stands on the screen where it stood at the start and moves from there to where the end's pose
 * has the wire's end, so that the first frame is the picture as it was and the last is `end` itself.
 */
export function rideAlong(line: Line, toEnd: boolean, start: MapTransform, end: MapTransform, frame: Frame): Ride {
  const k = start.k, middle = { x: (frame.width / 2 - start.x) / k, y: (frame.height / 2 - start.y) / k };
  const from = nearestOn(line, middle), to = toEnd ? line.length : 0, far = Math.abs(to - from);
  const bend = BEND_PX / k;
  const pointAt = (gone: number): Point => {
    const along = from + (to - from) * gone, side = Math.min(bend, far * gone, far * (1 - gone));
    if (side < 1) return line.at(along);
    const sum = { x: 0, y: 0 };
    for (let part = -4; part <= 4; part++) { const point = line.at(along + side * part / 4); sum.x += point.x; sum.y += point.y; }
    return { x: sum.x / 9, y: sum.y / 9 };
  };
  const onScreen = (point: Point, camera: MapTransform): Point => ({ x: camera.x + point.x * camera.k, y: camera.y + point.y * camera.k });
  const first = onScreen(pointAt(0), start), last = onScreen(pointAt(1), end);
  const travelled = far * k + Math.hypot(last.x - first.x, last.y - first.y);
  return {
    ms: clamp(SHORTEST_MS + MS_A_FRAME * travelled / Math.max(1, Math.hypot(frame.width, frame.height)), SHORTEST_MS, LONGEST_MS),
    at: moment => {
      const gone = paceOf(moment), point = pointAt(gone), scale = k * (end.k / k) ** gone;
      const stands = { x: first.x + (last.x - first.x) * gone, y: first.y + (last.y - first.y) * gone };
      return { camera: moment >= 1 ? { ...end } : { x: stands.x - point.x * scale, y: stands.y - point.y * scale, k: scale }, point };
    }
  };
}
