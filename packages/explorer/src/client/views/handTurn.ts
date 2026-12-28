/**
 * A hand on the wheel between the plan and the room. The one turns into the other as far as the hand has turned and
 * goes back as the hand does, so that it can be stopped anywhere, and what stands there is a picture of both.
 *
 * Pure numbers: perspectiveTransition.ts draws them, passageStage.ts hears the wheel.
 */

/** How far a wheel is turned, in the browser's pixels, from the one to the other: five notches of a mouse. */
export const TURN_PX = 500;
/** How long the picture takes to come most of the way after the hand, and how long the whole way takes at the least, however hard the wheel is flung or where a press leads on. */
const FOLLOW_MS = 90, WHOLE_MS = 700;

const clamp01 = (value: number): number => value < 0 ? 0 : value > 1 ? 1 : value;

/** One turn of the plan into the room, or of the room into the plan, by hand. */
export class HandTurn {
  /** Where the hand has it, and where the picture is, 0 where it began to 1 at the other. */
  private wanted = 0;
  private shown = 0;
  private at: number | null = null;
  /** What the hand turned on once the other picture was reached, which moves on in that one. */
  private beyond = 0;

  /**
   * @param out whether it leads from the plan to the room, as turning the wheel back does.
   * @param into the file whose card it leads into, and where on the screen that stands.
   */
  constructor(readonly out: boolean, readonly into?: { file: string; at: { x: number; y: number } }) {}

  /** The hand turns the wheel, back where it is positive. */
  turn(pixels: number): void {
    const on = (this.out ? pixels : -pixels) / TURN_PX, to = this.wanted + on;
    this.beyond = to > 1 || this.beyond > 0 ? Math.max(0, this.beyond + (this.wanted === 1 ? on : to - 1) * TURN_PX) : 0;
    this.wanted = clamp01(to);
  }

  /** A press leads on to the end that is nearer, or to the one that is asked for. */
  lead(to = this.wanted >= 0.5 ? 1 : 0): void { this.wanted = to; this.beyond = 0; }

  /** Whether the hand has it back where it began. */
  get home(): boolean { return this.wanted === 0; }

  /** What was turned on beyond the end, in the wheel's own pixels. */
  get over(): number { return this.beyond; }

  /** How far the picture has come by now. It comes after the hand at an even ease and stands exactly at either end. */
  follow(now: number): number {
    const passed = this.at === null ? 0 : Math.min(60, Math.max(0, now - this.at)), most = passed / WHOLE_MS;
    this.at = now;
    const on = (this.wanted - this.shown) * (1 - Math.exp(-passed / FOLLOW_MS));
    this.shown += Math.max(-most, Math.min(most, on));
    if (Math.abs(this.wanted - this.shown) < 0.003) this.shown = this.wanted;
    return this.shown;
  }
}
