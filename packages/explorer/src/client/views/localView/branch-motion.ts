/**
 * Flattens a laid-out 2D Local Map scene into element-keyed poses and
 * interpolates smoothly between two poses during re-layout transitions.
 *
 * Pure DOM-free geometry: cards, directory membranes, and lanes match across
 * renders by identity, while opening or closing a directory morphs between its
 * closed box and its expanded membrane rectangle.
 */

import { hostOf, type Scene, type SceneBox, type SceneSegment } from "./branch-scene";

/** A membrane's section or a lane's spacer, where it stands. */
export interface PosedBox {
  key: string;
  kind: "root" | "directory" | "lane";
  directory: string;
  /** The key of the box whose element holds this one's; null for the root. */
  host: string | null;
  /** Padding plus border on each side, which also places a directory's label below its top. */
  inset: number;
  /** How high the strip is that the label stands in, where it is not as high as a directory's own (`HANDLE_STRIP`). */
  strip?: number;
  /** Where the label begins, for a name that does not stand in the first column's corner. */
  name?: { left: number; top: number; column: number };
  /** How many leading columns keep the label's strip, across which its handle may reach where their tops are level. */
  stripColumns: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** One per column the box spans, absolute in the picture. */
  segments: SceneSegment[];
}

/** A card, or a closed directory's box, where it stands. */
export interface PosedItem {
  id: string;
  /** The key of the box whose element holds the card's. */
  host: string;
  left: number;
  top: number;
  width: number;
  height: number;
  /** How far something of its own stands above its top edge, as a file's buttons do; a line passes over those too. */
  above?: number;
}

/** The clear distance between two items, 0 where they touch. */
export function gapBetween(a: PosedItem, b: PosedItem): number {
  return Math.hypot(
    Math.max(0, a.left - b.left - b.width, b.left - a.left - a.width),
    Math.max(0, a.top - b.top - b.height, b.top - a.top - a.height)
  );
}

/** Every element of the picture at its place. */
export interface Pose {
  items: Map<string, PosedItem>;
  boxes: Map<string, PosedBox>;
  pictureWidth: number;
  pictureHeight: number;
}

/** A box's identity across renders: the root, a directory by its path, a lane by its key; a directory's loose files are their host. */
export function boxKeyOf(box: SceneBox): string {
  const host = hostOf(box);
  if (host.kind === "root") return "root";
  if (host.kind === "lane") return `lane\0${host.lane!.key}`;
  return `directory\0${host.directory}`;
}

/** The scene's places, flattened by element. */
export function scenePose(scene: Scene): Pose {
  const boxes = new Map<string, PosedBox>();
  for (const box of scene.boxes) {
    if (box.kind === "files") continue;
    const key = boxKeyOf(box);
    boxes.set(key, {
      key, kind: box.kind, directory: box.directory, host: box.anchor ? boxKeyOf(box.anchor) : null, inset: box.inset, stripColumns: box.stripColumns,
      left: box.left, top: box.top, right: box.right, bottom: box.bottom, segments: box.segments.map(segment => ({ ...segment }))
    });
  }
  const items = new Map<string, PosedItem>();
  for (const item of scene.items.values()) {
    items.set(item.id, {
      id: item.id, host: boxKeyOf(item.box),
      left: scene.lefts[item.column] + item.inset, top: scene.tops.get(item.id) ?? 0, width: scene.widths[item.column] - 2 * item.inset,
      height: scene.heights.get(item.id) ?? 0
    });
  }
  return { items, boxes, pictureWidth: scene.pictureWidth, pictureHeight: scene.pictureHeight };
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Match columns in order from the corner carrying the folder name, even when
 * their ranks change. The camera anchors that name on the very first frame.
 * Grow or fold surplus columns at the far edge, keeping each gutter joined.
 */
function tweenSegments(from: SceneSegment[], to: SceneSegment[], t: number): SceneSegment[] {
  if (t === 0) return from;
  const at = (segments: SceneSegment[], i: number): SceneSegment => {
    if (i < segments.length) return segments[i];
    const last = segments[segments.length - 1];
    return { ...last, left: last.right };
  };
  return (to.length >= from.length ? to : from).map(({ column }, i) => {
    const a = at(from, i), b = at(to, i);
    return {
      column, left: lerp(a.left, b.left, t), right: lerp(a.right, b.right, t),
      top: lerp(a.top, b.top, t), bottom: lerp(a.bottom, b.bottom, t)
    };
  });
}

/** A membrane that closed, as the box it becomes: the box starts from the membrane's rectangle. */
const membraneAsBox = (membrane: PosedBox | undefined): Pick<PosedItem, "left" | "top" | "width" | "height"> | undefined =>
  membrane && { left: membrane.left, top: membrane.top, width: membrane.right - membrane.left, height: membrane.bottom - membrane.top };

/** A new file under the label rides that corner when its folder spreads into more columns. */
function enteringCard(item: PosedItem, from: Pose, to: Pose): PosedItem | undefined {
  const start = from.boxes.get(item.host);
  const end = to.boxes.get(item.host);
  if (start?.kind !== "directory" || !end || start.segments.length >= end.segments.length) return;
  const a = start.segments[0], b = end.segments[0];
  if (item.left < b.left || item.left + item.width > b.right) return;
  return { ...item, left: item.left + a.left - b.left, top: item.top + a.top - b.top };
}

/** A closed box that opened, as the membrane it becomes: the membrane starts from the box's rectangle, every segment at it. */
const boxAsMembrane = (membrane: PosedBox, box: PosedItem | undefined): PosedBox | undefined =>
  box && {
    ...membrane, left: box.left, top: box.top, right: box.left + box.width, bottom: box.top + box.height,
    segments: membrane.segments.map(segment => ({ column: segment.column, left: box.left, right: box.left + box.width, top: box.top, bottom: box.top + box.height }))
  };

/**
 * The picture `t` of the way from one pose to the next, for every element of
 * the next: an element the previous pose also had moves along the straight
 * line between its two places, its membrane's segments with it. An element
 * new to the picture stands at its place unless it rides a growing folder's
 * leading column. An opening directory grows from the rectangle of the
 * closed box that stood for it, and one that closed shrinks to its box from
 * the membrane's (the owner's picture of a directory opening in place,
 * 2026-10-08). Elements only the previous pose had are not in the result;
 * the renderer fades them out. With no previous pose, or at `t` of 1 or
 * more, the next pose itself.
 */
export function tweenPose(from: Pose | null, to: Pose, t: number): Pose {
  if (!from || t >= 1) return to;
  const items = new Map<string, PosedItem>();
  for (const [id, item] of to.items) {
    const was = from.items.get(id) ?? membraneAsBox(from.boxes.get(`directory\0${id}`)) ?? enteringCard(item, from, to);
    items.set(id, was ? { ...item, left: lerp(was.left, item.left, t), top: lerp(was.top, item.top, t), width: lerp(was.width, item.width, t) } : item);
  }
  const boxes = new Map<string, PosedBox>();
  for (const [key, box] of to.boxes) {
    const was = from.boxes.get(key) ?? (box.kind === "directory" ? boxAsMembrane(box, from.items.get(box.directory)) : undefined);
    if (!was) { boxes.set(key, box); continue; }
    boxes.set(key, {
      ...box,
      left: lerp(was.left, box.left, t), top: lerp(was.top, box.top, t), right: lerp(was.right, box.right, t), bottom: lerp(was.bottom, box.bottom, t),
      segments: tweenSegments(was.segments, box.segments, t),
      ...(box.name ? { name: { ...box.name, left: lerp((was.name ?? was.segments[0]).left, box.name.left, t), top: lerp((was.name ?? was.segments[0]).top, box.name.top, t) } } : null)
    });
  }
  return { items, boxes, pictureWidth: lerp(from.pictureWidth, to.pictureWidth, t), pictureHeight: lerp(from.pictureHeight, to.pictureHeight, t) };
}

/**
 * Slow out of the old place and slow into the new, so that nothing jerks at either end: the picture's move and the
 * camera's eases alike. The time is held to 0..1: after a long task the browser's first frame can carry a time from
 * before the ease began (three seconds before a move's start, measured 2026-11-30), and an unheld cubic would throw the
 * camera far past its start for that frame; until that day the camera's eases had a copy of their own without the hold.
 */
export function easeInOutCubic(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}
