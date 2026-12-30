/**
 * The way between a building of the World Map and its inside, as one world under one camera. The plan of a building is
 * the floor of that building seen from straight above; as one steps back, the camera leans over to where the board is
 * seen from, the floor lies in its place among its neighbours, and the building closes over it. Whether a wheel is
 * turned or a button pressed, the way is the same one, and every point on it is a picture of both, so there is nowhere
 * to be lost and nothing to undo (the owner, December 27: "partials are completely acceptable normal states").
 *
 * Pure numbers; the board (worldMap/controller.ts, lieRound) and the 2D map (localView/controller.ts) draw them.
 */

import { project, type Camera, type FloorSeen, type Point2 } from "./worldMap/projection";

export type { FloorSeen };

/** A plan is a floor seen from here: straight above, its sides along the screen's. */
export const ABOVE: Camera = { theta: -Math.PI / 4, phi: Math.PI / 2 };
/** The inside of everything on the board: no building, but the ground they all stand on. */
export const EVERYTHING = "";

/** A box in some unit. */
interface Box { left: number; top: number; width: number; height: number }

/** The longer side of a plan on the screen where one begins to step back from it, and where one stands at the board. */
export interface WayBack { near: number; far: number }

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Slow at both ends. */
export const easeInOut = (t: number): number => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * The way back begins once a plan is clearly smaller than when it is shown whole, the third turn of the wheel from there,
 * where there is nothing more of it to see by stepping back; and ends where it is as large as a building one looks at.
 */
export function wayBackOf(whole: number): WayBack {
  return { near: 0.66 * whole, far: Math.max(0.2 * whole, Math.min(90, 0.36 * whole)) };
}

/** How far back one stands from a plan of this size on the screen. */
export function backFrom(size: number, { near, far }: WayBack): number {
  return clamp01(Math.log(near / Math.max(size, 1e-6)) / Math.log(near / far));
}

/** The camera on the way from above the floor to where the board is seen from, turning the short way round. */
export function cameraAt(back: number, board: Camera): Camera {
  const turn = board.theta - ABOVE.theta, short = turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI)), t = easeInOut(clamp01(back));
  return { theta: ABOVE.theta + short * t, phi: mix(ABOVE.phi, board.phi, t) };
}

/** How far the building stands open: closed over its inside by the time one is back at the board. */
export function openAt(back: number): number {
  return 1 - easeInOut(clamp01((back - 0.45) / 0.5));
}

/** Between two sights of one floor: it grows at an even pace, about one point of the screen, and the eye turns the short way round. */
export function betweenSights(from: FloorSeen, to: FloorSeen, t: number): FloorSeen {
  const size = from.size * (to.size / from.size) ** t, along = Math.abs(to.size - from.size) < 1e-6 ? t : (size - from.size) / (to.size - from.size), turn = to.camera.theta - from.camera.theta;
  return {
    size, at: [mix(from.at[0], to.at[0], along), mix(from.at[1], to.at[1], along)],
    camera: { theta: from.camera.theta + (turn - 2 * Math.PI * Math.round(turn / (2 * Math.PI))) * t, phi: mix(from.camera.phi, to.camera.phi, t) }
  };
}

/**
 * The CSS matrix that lays a plan on its floor: `plan` in the plan's own units, the floor's middle at `at` on the
 * screen, measured from the corner the plan's own transform counts from.
 */
export function layPlan(plan: Box, { size, at, camera }: FloorSeen, origin: Point2): string {
  const none = { x: 0, y: 0 }, scale = size / Math.max(plan.width, plan.height);
  const [a, b] = project(camera, none, scale, 0), [c, d] = project(camera, none, 0, scale);
  const x = plan.left + plan.width / 2, y = plan.top + plan.height / 2;
  return `matrix(${[a, b, c, d, at[0] - origin[0] - a * x - c * y, at[1] - origin[1] - b * x - d * y].map(v => Number(v.toFixed(5))).join(", ")})`;
}

/** A plane that what is drawn on the page lies in. */
export interface Plane {
  /** Where a point of the page goes. */
  project(this: void, point: { x: number; y: number }): { x: number; y: number };
  /** The CSS transform for a copy that stood at this point, counted from the pivot. */
  transform(x: number, y: number): string;
  /** How squarely light from this way, in the eye's own axes, falls on it. */
  incidence(light: { y: number; z: number }): number;
}

/** The floor that was seen `flat`, straight from above, as it is seen `now`. */
export function floorPlane(flat: FloorSeen, now: FloorSeen, pivot: { x: number; y: number }): Plane {
  const none = { x: 0, y: 0 }, scale = now.size / flat.size, [a, b] = project(now.camera, none, scale, 0), [c, d] = project(now.camera, none, 0, scale);
  const at = ({ x, y }: { x: number; y: number }): { x: number; y: number } => {
    const dx = x - flat.at[0], dy = y - flat.at[1];
    return { x: now.at[0] + a * dx + c * dy, y: now.at[1] + b * dx + d * dy };
  };
  return {
    project: at,
    transform: (x, y) => { const to = at({ x, y }); return `translate(${to.x - pivot.x}px, ${to.y - pivot.y}px) matrix(${a}, ${b}, ${c}, ${d}, 0, 0)`; },
    incidence: light => Math.max(0, light.y * Math.cos(now.camera.phi) + light.z * Math.sin(now.camera.phi))
  };
}

/** The same plane, moved so that this point of the page stays where it is on the screen, or stands at another. */
export function keeping(plane: Plane, point: { x: number; y: number }, at = point): Plane {
  const to = plane.project(point), x = at.x - to.x, y = at.y - to.y;
  return {
    project: each => { const at = plane.project(each); return { x: at.x + x, y: at.y + y }; },
    transform: (left, top) => `translate(${x}px, ${y}px) ${plane.transform(left, top)}`,
    incidence: light => plane.incidence(light)
  };
}

/** A plan as its own view has it: its box in its own units, how large it stands on the screen and where, and what that view reads it from. */
export interface FloorView extends Omit<FloorSeen, "camera"> {
  box: Box;
  /** The corner of the screen that the plan's own transform counts from. */
  origin: Point2;
  wayBack: WayBack;
}
