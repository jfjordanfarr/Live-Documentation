/**
 * How the 3D map responds to slow draws, including when to leave it without drawing the room again.
 * The drawing buffer can shrink while the picture moves and the drawing is slow, a trial of 2026-12-04 for
 * the owner's eye (Tuning → 3D Layout → Appearance → While Moving; Full Size, today's, is the default).
 *
 * Where no graphics card draws WebGL, the browser draws it in software, and on a small picture most of a frame's cost is
 * its pixels: half the buffer each way gave 0.63 to 0.81 of the frame on two and four cores (the probe of 2026-12-03,
 * `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/3d-in-software/README.md`). So, by the drawing's own
 * milliseconds a frame and never by asking the machine what it is: once the drawing has stayed slower than
 * `SLOW_DRAWING_MS` for `SLOW_FOR_MS` while the picture moves, the buffer is drawn at the chosen share of the canvas each
 * way and shown at the canvas's size; once the picture has been still for `REST_MS`, it is drawn once more at full size,
 * so that a still picture is exactly today's. A graphics card draws a frame in a few milliseconds and never comes near the
 * threshold, so it keeps today's look whatever the choice.
 *
 * Pure: the view feeds it each frame what it measured, and draws at the scale it answers.
 */

import type { WhileMoving } from "../types";

export type { WhileMoving } from "../types";

/**
 * The 2D switch ordinarily draws the room twice more. On software WebGL this cost seconds after the press.
 * Count two successive real draws that each held up the next frame for over half a second. A single shader
 * compilation can be slow even on a fast machine. A still frame consumes the previous draw's time just once.
 */
export class DrawDelay {
  private submittedAt: number | null = null;
  private delays = 0;

  /** Whether the next switch out of 3D should omit the extra drawings. */
  get slow(): boolean { return this.delays >= 2; }

  /** Record only frames in which the picture was actually redrawn. */
  submitted(startedAt: number): void { this.submittedAt = startedAt; }

  /** Called on the following frame, even when the picture is unchanged. */
  nextFrame(now: number): void {
    if (this.submittedAt === null) return;
    const gap = now - this.submittedAt;
    this.submittedAt = null;
    this.delays = Number.isFinite(gap) && gap > 500 ? this.delays + 1 : 0;
  }

  /** No observation spans a hidden tab or a visit to another view. */
  reset(): void {
    this.submittedAt = null;
    this.delays = 0;
  }
}

/** The share of the canvas each way that each choice draws while moving and slow. */
export const MOVING_SCALE: Readonly<Record<WhileMoving, number>> = { "full": 1, "half": 0.5, "two-thirds": 2 / 3 };

/**
 * The drawing's milliseconds a frame past which it is slow: 20 frames a second. A graphics card drew this repository's
 * start in under 20 ms (49 frames a second, measured 2026-11-17); software drew the estate's start in 54 ms on two cores
 * and 30 on twenty (2026-12-03 and 04).
 */
export const SLOW_DRAWING_MS = 50;

/** How long the drawing must stay slow, while moving, before the buffer is drawn smaller: one hitch is not slowness. */
export const SLOW_FOR_MS = 400;

/** How long the picture must be still before it is drawn once more at full size: a pause in a drag is not rest. */
export const REST_MS = 250;

/** What the rule remembers between frames. */
export interface DrawScaleState {
  /** Whether the buffer is drawn smaller now. */
  readonly reduced: boolean;
  /** Since when the drawing has been slow while moving, or null. */
  readonly slowSince: number | null;
  /** Since when the picture has been still, or null while it moves. */
  readonly stillSince: number | null;
}

/** Full size, nothing measured yet. */
export const FULL_SIZE: DrawScaleState = { reduced: false, slowSince: null, stillSince: null };

/** What a frame tells the rule. */
export interface DrawScaleFrame {
  /** The choice in force. */
  readonly choice: WhileMoving;
  /** Whether the picture or the camera changed since the last frame. */
  readonly moving: boolean;
  /** The drawing's own milliseconds a frame, as the view measures it. */
  readonly drawingMs: number;
  /** The frame's time, in ms. */
  readonly now: number;
}

/** The state after a frame: smaller once slow for long enough while moving, full size again once still for long enough. */
export function nextDrawScale(state: DrawScaleState, frame: DrawScaleFrame): DrawScaleState {
  if (frame.choice === "full") return FULL_SIZE;
  if (!frame.moving) {
    const stillSince = state.stillSince ?? frame.now;
    return frame.now - stillSince >= REST_MS ? { reduced: false, slowSince: null, stillSince } : { ...state, stillSince };
  }
  // Moving: once smaller, it stays smaller until rest, so that the sharpness does not flicker as the frames speed up.
  if (state.reduced) return { reduced: true, slowSince: state.slowSince, stillSince: null };
  const slow = Number.isFinite(frame.drawingMs) && frame.drawingMs > SLOW_DRAWING_MS;
  const slowSince = slow ? state.slowSince ?? frame.now : null;
  return { reduced: slowSince !== null && frame.now - slowSince >= SLOW_FOR_MS, slowSince, stillSince: null };
}

/** The share of the canvas each way to draw at, in the state and choice given. */
export function drawScale(state: DrawScaleState, choice: WhileMoving): number {
  return state.reduced ? MOVING_SCALE[choice] : 1;
}
