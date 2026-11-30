/**
 * A motion's clock that runs on the frames the browser draws (2026-11-30): each frame moves it on by the time since the
 * frame before, at most a third of the motion's length (the first frame from the motion's start where one is given, else
 * not at all). A motion on this clock
 * is drawn in at least three steps after its start however long the machine's frames are, and on a machine whose
 * frames keep up it runs in its own time. The change of look's fade runs on it (controller.ts, morphLook), and a move
 * between two arrangements may, by the trial lever Move Clock (branch-renderer.ts, startMove).
 *
 * @module frame-clock
 */

/** How many steps, at the least, a motion on the frame clock is drawn in after its start. */
export const FRAME_CLOCK_STEPS = 3;

/** The most one frame moves a motion of `lengthMs` on: a third of its length. */
export function frameClockCap(lengthMs: number): number {
  return Math.max(0, lengthMs) / FRAME_CLOCK_STEPS;
}

/**
 * A clock for a motion of `lengthMs`: call it with each frame's time; it returns the motion's time at that frame. Each
 * call adds the time since the call before, never less than 0 nor more than the cap; the first call returns 0, or, when
 * the motion's start is given (`startedAt`, a move's press), the time since it, capped as any frame's: so a frame that
 * comes promptly after the start shows what the motion's own time would, and one that comes after a long task one step.
 */
export function createFrameClock(lengthMs: number, startedAt: number | null = null): (now: number) => number {
  const cap = frameClockCap(lengthMs);
  let elapsed = 0, last: number | null = startedAt;
  return (now: number): number => {
    if (last !== null) elapsed += Math.min(Math.max(0, now - last), cap);
    last = now;
    return elapsed;
  };
}
