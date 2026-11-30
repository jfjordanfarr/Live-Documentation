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
      if (difference > result.largest) { result.largest = Math.round(difference * 10) / 10; result.frame = a.frame; result.card = card; }
    }
  }
  const firstFrames = new Set(first.map(frame => frame.frame));
  result.framesOnlyIn.second = second.map(frame => frame.frame).filter(frame => !firstFrames.has(frame));
  result.identical = result.largest === 0 && result.presence.length === 0 && result.framesOnlyIn.first.length === 0 && result.framesOnlyIn.second.length === 0;
  return result;
}

/** The plain line of a comparison of two stepped captures: the frames' pixels and the logged places. */
export function comparisonLine(pixels: readonly number[], places: PlaceComparison): string {
  const differing = pixels.map((count, i) => ({ frame: i + 1, count })).filter(entry => entry.count > 0);
  const frames = differing.length === 0
    ? `all ${pixels.length} frames identical`
    : `${differing.length} of ${pixels.length} frames differ (${differing.map(entry => `frame ${entry.frame}: ${entry.count} px`).join(", ")})`;
  const where = places.identical
    ? "places identical"
    : [
      places.largest > 0 ? `places differ by up to ${places.largest} px (frame ${places.frame}, ${places.card})` : "",
      places.presence.length ? `${places.presence.length} card-frames drawn in one build only (first: frame ${places.presence[0].frame}, ${places.presence[0].card})` : "",
      places.framesOnlyIn.first.length + places.framesOnlyIn.second.length ? "the builds have different frames" : ""
    ].filter(Boolean).join("; ");
  return `${frames}; ${where}`;
}
