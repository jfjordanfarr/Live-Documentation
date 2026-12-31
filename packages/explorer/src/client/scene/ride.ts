/**
 * Which way one looks while one goes somewhere. A direction is the same after a whole turn, so whoever has gone round a
 * building twice is not unwound; and on the way along a wire one looks to where it leads. A wire leaves one wall and comes to
 * another at right angles and has its bends in both rooms, and whoever looked into each of them was turned round by 191 degrees
 * on the way between two buildings of a shop, and by 353 at worst. To where it leads, it is 34, and 92 (December 31, 2026).
 */
import type { Vector3 } from "three";

/** The direction `to`, told so that it is as near as can be to `from`: never more than half a turn away. */
export const nearTurn = (from: number, to: number): number => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Nearer to it than this, one keeps looking as one did: beside what one looks at, every step is another direction. */
const BESIDE = 30;
/** Where one looks from each of these places to have what one goes to before one: how far round, and how far down. It comes by the shorter way from `from`. */
export function facing(from: number, places: readonly Vector3[], goal: Vector3): { turn: number; lift: number }[] {
  const looks: { turn: number; lift: number }[] = [];
  for (const place of places) {
    const before = looks.at(-1), x = goal.x - place.x, y = goal.y - place.y, z = goal.z - place.z, along = Math.hypot(x, z);
    looks.push(before && along <= BESIDE ? before : { turn: along > 1e-6 ? nearTurn(before?.turn ?? from, Math.atan2(-x, -z)) : from, lift: Math.max(-0.5, Math.atan2(-y, Math.max(along, 1e-6))) });
  }
  // The shorter way round is the shorter one to how one looks in the end, wherever the way there begins.
  const end = looks.at(-1), off = end ? nearTurn(from, end.turn) - end.turn : 0; return looks.map(({ turn, lift }) => ({ turn: turn + off, lift }));
}
