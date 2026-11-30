/**
 * @file compare.ts
 * @description How the stepped clock compares two builds, apart from any browser: whether the tracked cards stood in
 * the same places at every frame, and if not, the largest difference and where; and the plain lines that say so beside
 * the frames' pixel differences. On the stepped clock the machine's speed is absent, so two builds that move the same
 * way agree exactly.
 */

/** One frame's logged places: each tracked card's box [x, y, width, height], or null where it is not drawn. */
export interface PlacedFrame {
  frame: number;
  places: Record<string, readonly number[] | null>;
}

/** Where two logs of places differ. */
export interface PlaceComparison {
  /** True when every frame has the same cards in the same boxes. */
  identical: boolean;
  /** The largest difference of any edge or size, in CSS px, and the frame and card where it is. */
  largest: number;
  frame: number | null;
  card: string | null;
  /** Frames and cards drawn in one log and not the other. */
  presence: { frame: number; card: string; in: "first" | "second" }[];
  /** Frames one log has and the other lacks. */
  framesOnlyIn: { first: number[]; second: number[] };
}

/** Compares the places of two stepped logs, frame by frame and card by card. */
export function comparePlaces(first: readonly PlacedFrame[], second: readonly PlacedFrame[]): PlaceComparison {
  const byFrame = new Map(second.map(frame => [frame.frame, frame]));
  const result: PlaceComparison = { identical: true, largest: 0, frame: null, card: null, presence: [], framesOnlyIn: { first: [], second: [] } };
  for (const a of first) {
    const b = byFrame.get(a.frame);
    if (!b) { result.framesOnlyIn.first.push(a.frame); continue; }
    const cards = new Set([...Object.keys(a.places), ...Object.keys(b.places)]);
    for (const card of [...cards].sort()) {
      const x = a.places[card] ?? null, y = b.places[card] ?? null;
      if (x === null && y === null) continue;
      if (x === null || y === null) { result.presence.push({ frame: a.frame, card, in: x === null ? "second" : "first" }); continue; }
      // Edges, not the origin and size alone: a card that grows to the left moves its left edge and keeps its right.
      const edges = (box: readonly number[]): number[] => [box[0], box[1], box[0] + box[2], box[1] + box[3]];
      const ex = edges(x), ey = edges(y);
      const difference = Math.max(...ex.map((value, i) => Math.abs(value - ey[i])));
      if (difference > result.largest) { result.largest = Math.round(difference * 1000) / 1000; result.frame = a.frame; result.card = card; }
    }
  }
  const firstFrames = new Set(first.map(frame => frame.frame));
  result.framesOnlyIn.second = second.map(frame => frame.frame).filter(frame => !firstFrames.has(frame));
  result.identical = result.largest === 0 && result.presence.length === 0 && result.framesOnlyIn.first.length === 0 && result.framesOnlyIn.second.length === 0;
  return result;
}

/**
 * The level, of a channel's 255, above which a pixel's difference is strong: one an eye could see where the two
 * pictures follow each other in one place, as a motion's frames do. A count of differing pixels alone misled on
 * 2026-11-30: two builds' settled Open differed in 164,223 pixels, none by more than 13 levels (shading at the edges of
 * letters, which the root could not tell apart side by side at full size), and their settled Close in 140,462, of which
 * 31,139 by more than 32 and 6,008 by more than 64, up to 125 (the edges of letters set a fraction of a pixel over).
 * 32 is more than twice the largest shading measured, well under the edge of a moved letter, and between the two
 * defaults of the common screenshot comparers, which flag a grey difference above about 26 levels (pixelmatch's
 * threshold of 0.1) and above about 53 (Playwright's of 0.2).
 */
export const STRONG_LEVEL = 32;

/** How two pictures differ: how many pixels, the largest difference of a channel, and how many differ strongly. */
export interface FrameDifference {
  count: number;
  /** The largest difference of any channel of any pixel, of 255. */
  largest: number;
  /** Pixels with a channel differing by more than {@link STRONG_LEVEL}. */
  strong: number;
}

const counted = (n: number): string => n.toLocaleString("en");

/**
 * A frame's difference in plain words, the size given beside the count: "164,223 px, all faint (none by more than 13
 * of 255)" against "140,462 px, 6,008 strongly (by more than 32 of 255, up to 212)".
 */
export function differenceWords(difference: FrameDifference): string {
  if (difference.count === 0) return "same pixels";
  if (difference.strong === 0) return `${counted(difference.count)} px, all faint (none by more than ${difference.largest} of 255)`;
  return `${counted(difference.count)} px, ${counted(difference.strong)} strongly (by more than ${STRONG_LEVEL} of 255, up to ${difference.largest})`;
}

/**
 * How many of a comparison's frames differ and how strongly, in a few words: "2 frames differ, all faintly (none by
 * more than 9 of 255)" against "3 frames differ, 2 strongly (up to 212 of 255)". `--repeatable` gives it for each
 * comparison, so that a maintainer sees at once whether a failure is noise.
 */
export function differingWords(pixels: readonly FrameDifference[]): string {
  const differing = pixels.filter(difference => difference.count > 0);
  if (differing.length === 0) return "no frame differs";
  const strongly = differing.filter(difference => difference.strong > 0).length;
  const largest = Math.max(...differing.map(difference => difference.largest));
  const frames = `${differing.length} frame${differing.length === 1 ? " differs" : "s differ"}`;
  return strongly === 0
    ? `${frames}, all faintly (none by more than ${largest} of 255)`
    : `${frames}, ${strongly} strongly (up to ${largest} of 255)`;
}

/** The plain line of a comparison of two stepped captures: the frames' pixels, with their sizes, and the logged places. */
export function comparisonLine(pixels: readonly FrameDifference[], places: PlaceComparison): string {
  const differing = pixels.map((difference, i) => ({ frame: i + 1, difference })).filter(entry => entry.difference.count > 0);
  const strongly = differing.filter(entry => entry.difference.strong > 0).length;
  const frames = differing.length === 0
    ? `all ${pixels.length} frames identical`
    : `${differing.length} of ${pixels.length} frames differ, ${strongly === 0 ? "every one faintly" : `${strongly} strongly`} (${differing.map(entry => `frame ${entry.frame}: ${differenceWords(entry.difference)}`).join("; ")})`;
  const where = places.identical
    ? "places identical"
    : [
      places.largest > 0 ? `places differ by up to ${places.largest} px (frame ${places.frame}, ${places.card})` : "",
      places.presence.length ? `${places.presence.length} card-frames drawn in one build only (first: frame ${places.presence[0].frame}, ${places.presence[0].card})` : "",
      places.framesOnlyIn.first.length + places.framesOnlyIn.second.length ? "the builds have different frames" : ""
    ].filter(Boolean).join("; ");
  return `${frames}; ${where}`;
}

/** One card whose box differs between two captures at rest: both boxes, and the largest difference of an edge. */
export interface RestDifference {
  card: string;
  first: readonly number[] | null;
  second: readonly number[] | null;
  by: number;
}

/**
 * The cards whose boxes [x, y, width, height] differ between two captures of the page at rest, largest first; a card
 * drawn in one only counts as differing by Infinity. Edges, not origin and size: a card that grows to the left moves
 * its left edge and keeps its right.
 */
export function restDifferences(first: Readonly<Record<string, readonly number[]>>, second: Readonly<Record<string, readonly number[]>>): RestDifference[] {
  const edges = (box: readonly number[]): number[] => [box[0], box[1], box[0] + box[2], box[1] + box[3]];
  const out: RestDifference[] = [];
  for (const card of [...new Set([...Object.keys(first), ...Object.keys(second)])].sort()) {
    const a = first[card] ?? null, b = second[card] ?? null;
    if (!a || !b) { out.push({ card, first: a, second: b, by: Infinity }); continue; }
    const ea = edges(a), eb = edges(b);
    const by = Math.round(Math.max(...ea.map((value, i) => Math.abs(value - eb[i]))) * 1000) / 1000;
    if (by > 0) out.push({ card, first: a, second: b, by });
  }
  return out.sort((x, y) => y.by - x.by);
}

/** One wire drawn differently in two captures: the largest difference of any number of its path, and the first that differs. */
export interface WireDifference {
  wire: string;
  by: number;
  /** The first number that differs, its place among the path's numbers, and both values. */
  at: number;
  first: number | null;
  second: number | null;
}

/**
 * The wires whose drawings (an SVG path's `d`, or a polygon's points) differ between two captures, largest first. A wire
 * in one capture only, or whose path has another shape (another count of numbers), differs by Infinity.
 */
export function wireDifferences(first: Readonly<Record<string, string>>, second: Readonly<Record<string, string>>): WireDifference[] {
  const numbers = (text: string): number[] => (text.match(/-?\d+(?:\.\d+)?(?:e[-+]?\d+)?/giu) ?? []).map(Number);
  const out: WireDifference[] = [];
  for (const wire of [...new Set([...Object.keys(first), ...Object.keys(second)])].sort()) {
    const a = first[wire], b = second[wire];
    if (a === b) continue;
    if (a === undefined || b === undefined) { out.push({ wire, by: Infinity, at: -1, first: null, second: null }); continue; }
    const x = numbers(a), y = numbers(b);
    if (x.length !== y.length) { out.push({ wire, by: Infinity, at: -1, first: null, second: null }); continue; }
    let by = 0, at = -1;
    for (let i = 0; i < x.length; i++) {
      const difference = Math.abs(x[i] - y[i]);
      if (difference > 0 && at < 0) at = i;
      by = Math.max(by, difference);
    }
    out.push({ wire, by: Math.round(by * 1e6) / 1e6, at, first: at >= 0 ? x[at] : null, second: at >= 0 ? y[at] : null });
  }
  return out.sort((p, q) => q.by - p.by);
}

/** A box in a picture's pixels. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A region where two pictures differ: its box, and whether any pixel in it differs strongly. */
export interface Region extends Box {
  strong: boolean;
}

/**
 * Where two pictures differ, as boxes: `mask` marks, row by row, the tiles of `tile` px in which any pixel differs (1
 * where every difference in the tile is faint, 2 where one is strong; true counts as 1), over a picture `width` by
 * `height`. Tiles of one kind that touch, edge or corner, are one region, and each region's box is returned, cut to the
 * picture: the strong first, then the faint, each kind largest first. The kinds are kept apart, so that one strong
 * pixel among a field of faint ones is outlined as the one small place it is. A reviewer reads from these where a frame
 * differs, and the sheet outlines them.
 */
export function regionsOf(mask: ArrayLike<number | boolean>, columns: number, tile: number, width: number, height: number): Region[] {
  const rows = Math.ceil(mask.length / columns);
  const kind = (at: number): number => Number(mask[at]);
  const seen = new Uint8Array(mask.length);
  const boxes: Region[] = [];
  for (let start = 0; start < mask.length; start++) {
    const own = kind(start);
    if (!own || seen[start]) continue;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    const stack = [start];
    seen[start] = 1;
    while (stack.length) {
      const at = stack.pop()!;
      const cx = at % columns, cy = Math.floor(at / columns);
      left = Math.min(left, cx); right = Math.max(right, cx); top = Math.min(top, cy); bottom = Math.max(bottom, cy);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= columns || ny >= rows) continue;
          const next = ny * columns + nx;
          if (next < mask.length && kind(next) === own && !seen[next]) { seen[next] = 1; stack.push(next); }
        }
      }
    }
    const x = left * tile, y = top * tile;
    boxes.push({ x, y, width: Math.min(width, (right + 1) * tile) - x, height: Math.min(height, (bottom + 1) * tile) - y, strong: own >= 2 });
  }
  return boxes.sort((a, b) => Number(b.strong) - Number(a.strong) || b.width * b.height - a.width * a.height);
}

/** A box as plain words: where it starts and how big it is. */
export const boxWords = (box: Box): string => `${box.width}x${box.height} at ${box.x},${box.y}`;
