/**
 * Where the 2D camera goes for what a gesture asked. Opening a folder is a climb: the camera keeps its scale and moves
 * only as far as brings the folder into view, or as far as Tuning's Step says. Comparing two rows holds both, and a sign
 * at the frame's edge goes to the nearest card cut there. The picture of what is held frames itself (things.ts). This
 * module holds the arithmetic and timing; the controller measures the page and moves the camera.
 *
 * @module camera-intent
 */
import { clamp, framePadding, wholeTransform, type Bounds, type Frame } from "./layout-measure";
import type { MapTransform } from "./types";
import { STEP_RATIO } from "./zoom-limits";

/** On short landscapes the switch belongs beside the map so the cards still have vertical room. */
export function comparisonPanel(frame: Frame) {
  const beside = frame.width >= 540 && frame.height < 260;
  return {
    beside,
    width: Math.max(0, Math.min(beside ? 264 : 432, frame.width - 16)),
    maxHeight: Math.max(0, Math.min(frame.height - 16, beside ? frame.height : frame.height * 0.45))
  };
}

/** Both ends of a row comparison must fit, even below the scale at which ordinary pins become pills. */
export function rowComparisonFrame(cards: Bounds, frame: Frame, panel: Frame, ceiling: number): MapTransform {
  const { beside } = comparisonPanel(frame);
  const left = beside ? panel.width + 20 : 0, top = beside ? 0 : panel.height + 20;
  const pose = wholeTransform(cards, {
    width: Math.max(17, frame.width - left), height: Math.max(17, frame.height - top)
  }, ceiling);
  return { ...pose, x: pose.x + left, y: pose.y + top };
}

/** How long a newcomer's outline is drawn emphasised, fading to its usual look. */
export const STEP_MARK_MS = 1000;

/**
 * Whether `bounds` lies wholly inside `[0, frame.width] × [0, frame.height]` under `camera` (within half a pixel of
 * rounding tolerance).
 */
export function boundsInsideFrame(bounds: Bounds, camera: MapTransform, frame: Frame): boolean {
  return camera.x + bounds.left * camera.k >= -0.5
    && camera.x + bounds.right * camera.k <= frame.width + 0.5
    && camera.y + bounds.top * camera.k >= -0.5
    && camera.y + bounds.bottom * camera.k <= frame.height + 0.5;
}

/**
 * The camera moved by the least pan, its scale kept, that brings what was asked inside the frame's padding: all of it
 * where it fits together, and where it does not, the more particular of it, the things asked dropped from the first (a
 * row asked for is kept before the name of the file it is in). What is already inside moves nothing. In the picture's
 * units.
 *
 * Why the row and not the name, where a card is too tall for both (the root's ruling of 2026-11-22 on the builder's
 * choice): the row is what was asked for, and the file is still said on the page without its card's name in the frame,
 * by the search bar and by the context line under the sidebar.
 */
export function holdAsked(camera: MapTransform, asked: readonly Bounds[], frame: Frame): MapTransform {
  if (!asked.length) return camera;
  const room = roomOf(frame);
  let held = asked;
  while (held.length > 1 && fitIn(unionOf(held)!, room) < camera.k * (1 - 1e-9)) held = held.slice(1);
  const pan = revealPan(unionOf(held)!, camera, frame);
  return pan.x === 0 && pan.y === 0 ? camera : { x: camera.x + pan.x, y: camera.y + pan.y, k: camera.k };
}

/**
 * The camera a fraction `eased` of the way from `start` to `end`: the scale in its logarithm, so that a zoom reads as
 * even, and the picture's point under the frame's middle along a straight line between the two frames' middles.
 */
export function poseBetween(start: MapTransform, end: MapTransform, eased: number, frame: Frame): MapTransform {
  const k = start.k * (end.k / start.k) ** eased;
  const middle = { x: frame.width / 2, y: frame.height / 2 };
  const from = { x: (middle.x - start.x) / start.k, y: (middle.y - start.y) / start.k };
  const to = { x: (middle.x - end.x) / end.k, y: (middle.y - end.y) / end.k };
  const at = { x: from.x + (to.x - from.x) * eased, y: from.y + (to.y - from.y) * eased };
  return { x: middle.x - at.x * k, y: middle.y - at.y * k, k };
}

/** The room inside the frame's padding, with the padding. */
function roomOf(frame: Frame): { width: number; height: number; horizontal: number; vertical: number } {
  const { horizontal, vertical } = framePadding(frame);
  return { width: frame.width - 2 * horizontal, height: frame.height - 2 * vertical, horizontal, vertical };
}

/** The largest scale at which a box fits the room. */
function fitIn(box: Bounds, room: { width: number; height: number }): number {
  return Math.min(room.width / Math.max(1, box.width), room.height / Math.max(1, box.height));
}

/** Centred along an axis where the box fits the room at k, else its start at the padding, as a page is entered. */
function place(box: Bounds, k: number, frame: Frame): MapTransform {
  const room = roomOf(frame);
  return {
    x: box.width * k > room.width + 0.5 ? room.horizontal - box.left * k : frame.width / 2 - (box.left + box.width / 2) * k,
    y: box.height * k > room.height + 0.5 ? room.vertical - box.top * k : frame.height / 2 - (box.top + box.height / 2) * k,
    k
  };
}

/** The shortest the camera eases. */
const EASE_MIN_MS = 300;
/** The longest the camera eases. */
const EASE_MAX_MS = 900;

/**
 * How long the camera eases, growing with how far the camera goes: a quarter of a second for each doubling of scale, and
 * two fifths of a second for each frame's diagonal the frame's middle travels on screen at the lesser of the two scales,
 * from {@link EASE_MIN_MS} to {@link EASE_MAX_MS}. A short pull back is short; a long ride is not
 * made longer than the eye will follow.
 */
export function cameraEaseMs(start: MapTransform, end: MapTransform, frame: Frame): number {
  const zoom = Math.abs(Math.log2(end.k / start.k));
  const middle = { x: frame.width / 2, y: frame.height / 2 };
  const from = { x: (middle.x - start.x) / start.k, y: (middle.y - start.y) / start.k };
  const to = { x: (middle.x - end.x) / end.k, y: (middle.y - end.y) / end.k };
  const travel = Math.hypot(to.x - from.x, to.y - from.y) * Math.min(start.k, end.k) / Math.max(1, Math.hypot(frame.width, frame.height));
  return clamp(EASE_MIN_MS + 250 * zoom + 400 * travel, EASE_MIN_MS, EASE_MAX_MS);
}

/** Whether two cameras differ by less than the eye sees: half a pixel of pan and a thousandth of scale. */
export function sameCamera(a: MapTransform, b: MapTransform): boolean {
  return Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5 && Math.abs(a.k / b.k - 1) < 1e-3;
}

/**
 * What a person does on the map that ends the camera's ease where it stands: their hand outranks the camera. A pointer
 * pressed, a wheel turned, a key pressed or a touch begun; a pointer that only passes over the map does not.
 */
export const HANDS_ON = ["pointerdown", "wheel", "keydown", "touchstart"] as const;

/** The keys that only move the keyboard's focus, or are held with one that does: no act on the picture. */
const FOCUS_MOVING_KEYS: ReadonlySet<string> = new Set(["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End", "Shift", "Control", "Alt", "Meta"]);

/** Whether one of {@link HANDS_ON} takes the view, so that a frame still owed is dropped: all do but a key that only moves the focus. */
export function takesTheView(type: string, key: string | undefined): boolean {
  return !(type === "keydown" && key !== undefined && FOCUS_MOVING_KEYS.has(key));
}

/**
 * The least pan, in the screen's pixels, that brings a newcomer wholly inside the frame's padding at the camera given.
 * Where the newcomer is larger than the room along an axis, its start is brought to the room's start along it, as a
 * page is entered at its top left: a card taller than the view is entered at its name row with as much of it below as
 * the view holds, and an opened directory at its label. A newcomer already inside does not move the camera. The
 * newcomer is in the picture's own units.
 */
export function revealPan(newcomer: Bounds, camera: MapTransform, frame: Frame): { x: number; y: number } {
  const { horizontal, vertical } = framePadding(frame);
  const axis = (start: number, end: number, origin: number, min: number, max: number): number => {
    const from = origin + start * camera.k, to = origin + end * camera.k;
    if (to - from > max - min) return min - from;
    return from < min ? min - from : to > max ? max - to : 0;
  };
  return {
    x: axis(newcomer.left, newcomer.right, camera.x, horizontal, frame.width - horizontal),
    y: axis(newcomer.top, newcomer.bottom, camera.y, vertical, frame.height - vertical)
  };
}

/** The farthest a step's ease goes, as a ratio of reading scale: six 20% steps out (`1.2 ** -6 ≈ 0.335`). */
export const STEP_FLOOR_RATIO = STEP_RATIO ** -6;

/**
 * Tuning → 2D Layout → Step "Whole" (a trial, root's brief of 2026-11-21): after a step, the whole newcomer (the opened
 * directory's box, or the new card) inside the frame's padding. Where it fits at the camera's scale, the scale is kept and
 * the least pan brings it in (*object constancy*: what was pressed keeps its size); where it does not, the camera eases out
 * just far enough to hold it, never in, and only where some scale at or above `floor` holds it whole: an ease costs the
 * person their place and their reading size, and is worth it only when it delivers the whole (the root's ruling on the
 * first pictures, 2026-11-21, where a folder eased out to the floor still did not show). Null where the floor cannot hold
 * it: the step then does what Least Pan does. Scaled about the frame's middle, then the least pan.
 * In the picture's units.
 */
export function stepWholeFrame(newcomer: Bounds, camera: MapTransform, frame: Frame, floor: number): MapTransform | null {
  const fit = fitIn(newcomer, roomOf(frame));
  if (fit < floor * (1 - 1e-9)) return null;
  const k = Math.min(camera.k, fit);
  const middle = { x: frame.width / 2, y: frame.height / 2 };
  const scaled = { x: middle.x - (middle.x - camera.x) * k / camera.k, y: middle.y - (middle.y - camera.y) * k / camera.k, k };
  const pan = revealPan(newcomer, scaled, frame);
  return { x: scaled.x + pan.x, y: scaled.y + pan.y, k };
}

/**
 * Tuning → 2D Layout → Step "With Its Lines" (a trial, 2026-11-21): after a step, the frame Fit would give the newcomer
 * and the cards its lines reach (`reach`, which holds the newcomer): centred, at the largest scale that holds it, never
 * closer than `ceiling` (reading scale), where some scale at or above `floor` holds it; else Whole's frame of the newcomer
 * alone; else null, and the step does what Least Pan does.
 */
export function stepLinesFrame(reach: Bounds, newcomer: Bounds, camera: MapTransform, frame: Frame, ceiling: number, floor: number): MapTransform | null {
  const whole = fitIn(reach, roomOf(frame));
  if (whole >= floor * (1 - 1e-9)) return place(reach, Math.min(whole, ceiling), frame);
  return stepWholeFrame(newcomer, camera, frame, floor);
}

/** An edge of the view. */
export type ViewEdge = "left" | "right" | "top" | "bottom";

/** Every edge, in the order the signs are drawn and read: left, right, top, bottom. */
export const VIEW_EDGES: readonly ViewEdge[] = ["left", "right", "top", "bottom"];

/**
 * Tuning → 2D Layout → Cut Counted (a trial, 2026-11-21): of the newcomer's cards (in the picture's units), those not
 * wholly in view at the camera given, each at the one edge it reaches farthest past on screen, so that the counts sum to
 * the cards that are cut (the root's ruling: counted at every edge it went past, a folder up and to the right of the view
 * said 31, 27 and 4 for 32 cards, and a person adds the numbers). An edge past which nothing goes is absent.
 */
export function cutByEdge<K>(cards: readonly { key: K; bounds: Bounds }[], camera: MapTransform, frame: Frame): Partial<Record<ViewEdge, K[]>> {
  const cut: Partial<Record<ViewEdge, K[]>> = {};
  for (const { key, bounds } of cards) {
    // How far the card reaches past each edge on screen; the horizontal edges come first, so that a card as far past two
    // edges is counted at the left or right, the edges a person reads a row of the map across.
    const past: [ViewEdge, number][] = [
      ["left", -(camera.x + bounds.left * camera.k)], ["right", camera.x + bounds.right * camera.k - frame.width],
      ["top", -(camera.y + bounds.top * camera.k)], ["bottom", camera.y + bounds.bottom * camera.k - frame.height]
    ];
    let farthest: [ViewEdge, number] | null = null;
    for (const entry of past) if (entry[1] > 0.5 && (!farthest || entry[1] > farthest[1])) farthest = entry;
    if (farthest) (cut[farthest[0]] ??= []).push(key);
  }
  return cut;
}

/**
 * Where a sign at an edge takes the camera when pressed: the least pan, the scale kept, that brings the nearest of the
 * cards cut there wholly inside the frame's padding (a card taller or wider than the room entered at its start), the
 * nearest being the one that reaches least far past that edge, then the one nearest the frame's middle across it. One
 * card at a time, so that a press always lands on one of them whole and the next press goes on to the next; a pan along
 * the edge's axis alone to all of them at once was tried first (2026-11-21) and, where they lay up and to the right of
 * the view, landed on other cards with none of them whole.
 */
export function cutPan(cards: readonly Bounds[], edge: ViewEdge, camera: MapTransform, frame: Frame): MapTransform {
  if (!cards.length) return camera;
  const onScreen = (card: Bounds) => ({ left: camera.x + card.left * camera.k, right: camera.x + card.right * camera.k,
    top: camera.y + card.top * camera.k, bottom: camera.y + card.bottom * camera.k });
  const past = (card: Bounds): number => {
    const drawn = onScreen(card);
    return edge === "left" ? -drawn.left : edge === "right" ? drawn.right - frame.width : edge === "top" ? -drawn.top : drawn.bottom - frame.height;
  };
  const across = (card: Bounds): number => {
    const drawn = onScreen(card);
    return edge === "left" || edge === "right" ? Math.abs((drawn.top + drawn.bottom) / 2 - frame.height / 2) : Math.abs((drawn.left + drawn.right) / 2 - frame.width / 2);
  };
  const nearest = [...cards].sort((a, b) => past(a) - past(b) || across(a) - across(b))[0];
  const pan = revealPan(nearest, camera, frame);
  return { x: camera.x + pan.x, y: camera.y + pan.y, k: camera.k };
}

/** Every box given as one, in the same units; null for none. */
export function unionOf(boxes: readonly Bounds[]): Bounds | null {
  if (!boxes.length) return null;
  const left = Math.min(...boxes.map(box => box.left)), top = Math.min(...boxes.map(box => box.top));
  const right = Math.max(...boxes.map(box => box.right)), bottom = Math.max(...boxes.map(box => box.bottom));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}
