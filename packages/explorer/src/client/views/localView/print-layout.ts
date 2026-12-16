/** Divide a 2D map between landscape sheets without moving cards or shrinking crowded maps to illegibility. */
export interface PrintBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** One page's portion of the drawing, in the coordinates of the rendered map. */
export interface PrintTile extends PrintBox {
  row: number;
  column: number;
}

/** Reserve text space for all the pins that can appear at this position on facing sheets.
 * All inputs are in page units, so the small printed marks keep a constant clearance. */
export function printCardInsets(card: PrintBox, header: number, pins: readonly PrintBox[]) {
  let pad = 10, inset = 12;
  for (const pin of pins) {
    if (pin.y + pin.h / 2 - card.y < header) pad = 24;
    const offset = pin.x + pin.w / 2 - card.x;
    inset = Math.max(inset, Math.min(offset, card.w - offset) + 11);
  }
  return { pad, inset };
}

/** The usable drawing area after the page heading and footer, on a 1000 by 690 page. */
export const DRAWING = { x: 18, y: 92, w: 964, h: 545 };

/** Positive area in common, excluding an edge that just touches. */
export function intersects(a: PrintBox, b: PrintBox): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Bounds of a nonempty set of rendered marks. */
export function extent(boxes: readonly PrintBox[]): PrintBox {
  let x = Infinity, y = Infinity, right = -Infinity, bottom = -Infinity;
  for (const box of boxes) {
    x = Math.min(x, box.x);
    y = Math.min(y, box.y);
    right = Math.max(right, box.x + box.w);
    bottom = Math.max(bottom, box.y + box.h);
  }
  return { x, y, w: right - x, h: bottom - y };
}

// Aim for a gap between cards. Where a column or a very tall file runs through the cut,
// repeat a strip so the lines across the edge can be matched on the neighbouring sheet.
function strips(start: number, length: number, capacity: number, spans: [number, number][], overlap: number) {
  const result = [];
  const stop = start + length;
  let at = start;
  while (stop - at > capacity + 0.001) {
    const edge = at + capacity;
    // A little empty space or a long wire can extend past the last card. Leave a
    // complete card on the next page where possible instead of printing only the tail.
    const last = spans[0];
    let cut = last && last[1] <= edge ? last[0] : edge;
    const limit = at + capacity * 0.55;
    for (const [lo, hi] of spans) {
      if (lo < cut && hi > cut) cut = lo;
      if (cut < limit) break;
    }
    if (cut < limit) cut = edge;
    result.push({ at, size: cut - at });
    at = cut - overlap;
    if (result.length > MAX_PAGES) return [];
  }
  result.push({ at, size: stop - at });
  return result;
}

/** Limit the entire print job, including both partners of a comparison. */
export const MAX_PAGES = 24;

/** Scale the map geometry independently along its axes. Lettering and pin shapes are drawn in page units. */
export function printLayout(bounds: PrintBox, cards: readonly PrintBox[], zoom: number, hasBadges = false, wires = false) {
  if (![bounds.x, bounds.y, bounds.w, bounds.h, zoom].every(Number.isFinite)
    || !(bounds.w > 0 && bounds.h > 0 && zoom > 0)) return null;
  // A 232px card leaves at least 150 units for a name. A 34px row must hold one line,
  // and a 47px doorway row needs two lines where an operation is printed underneath.
  const scaleX = Math.min(1.22, Math.max(0.74, DRAWING.w * zoom / bounds.w)) / zoom;
  const scaleY = Math.min(1.22, Math.max(hasBadges ? 0.65 : 0.55, DRAWING.h * zoom / bounds.h)) / zoom;
  const spans = (axis: "x" | "y", size: "w" | "h"): [number, number][] =>
    cards.map((b): [number, number] => [b[axis] - zoom, b[axis] + b[size] + zoom]).sort((a, b) => b[1] - a[1]);
  // Reserve a separate strip only along edges with neighbours. Never put paper labels over a card.
  const gutterX = wires && bounds.w * scaleX > DRAWING.w + .001 ? 86 : 0;
  const gutterY = wires && bounds.h * scaleY > DRAWING.h + .001 ? 26 : 0;
  const columns = strips(bounds.x, bounds.w, (DRAWING.w - 2 * gutterX) / scaleX, spans("x", "w"), 36 / scaleX);
  const rows = strips(bounds.y, bounds.h, (DRAWING.h - 2 * gutterY) / scaleY, spans("y", "h"), 36 / scaleY);
  if (!columns.length || !rows.length || columns.length * rows.length > MAX_PAGES) return null;
  const tiles: PrintTile[] = [];
  rows.forEach(({ at: y, size: h }, row) => {
    columns.forEach(({ at: x, size: w }, column) => tiles.push({ x, y, w, h, row: row + 1, column: column + 1 }));
  });
  return { tiles, rows: rows.length, columns: columns.length, scaleX, scaleY, gutterX, gutterY };
}

/** Look for a contiguous unoccupied rectangle for writing, preferably near the foot of the sheet. */
export function notesArea(obstacles: readonly PrintBox[]): PrintBox | undefined {
  let best: PrintBox | undefined;
  for (let y = DRAWING.y + DRAWING.h - 96; y >= DRAWING.y; y -= 32) {
    const h = DRAWING.y + DRAWING.h - y;
    const occupied = obstacles.filter(b => b.y + b.h > y - 10 && b.y < y + h)
      .sort((a, b) => a.x - b.x);
    let x = DRAWING.x;
    for (const mark of [...occupied, { x: DRAWING.x + DRAWING.w + 16, w: 0 }]) {
      const w = mark.x - x - 16;
      if (w >= 262 && (!best || w * h > best.w * best.h)) best = { x, y, w, h };
      x = Math.max(x, mark.x + mark.w + 16);
    }
  }
  return best;
}

type Point = { x: number; y: number };
/** A paper reference name, its facing sheet and the point where the wire leaves this tile. */
export interface SeamLocator {
  edge: "left" | "right" | "top" | "bottom";
  at: number;
  text: string;
}

/** One actual passage through the repeated strip. Turning back inside the overlap needs no continuation. */
function passages(points: readonly Point[], axis: "x" | "y", low: number, high: number, peeled: boolean): { a: number; b: number }[] {
  const across = axis === "x" ? "y" : "x";
  const side = (p: Point) => p[axis] < low ? -1 : p[axis] > high ? 1 : 0;
  const hits = [];
  let start = 0, first = 0;
  // A selected port can repeat on a sliver of its card without its name. Pair that
  // port with the cut on the opposite page, even though it never crossed the first edge.
  let repeatedStart = peeled && points.length > 1 && !side(points[0]);
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const enter = side(a), leave = side(b);
    const at = (cut: number) => a[across] + (b[across] - a[across]) * (cut - a[axis]) / (b[axis] - a[axis]);
    if (enter && enter !== leave) {
      start = enter;
      first = at(enter < 0 ? low : high);
    }
    if (leave && repeatedStart) {
      start = -leave;
      first = points[0][across];
      repeatedStart = false;
    }
    if (leave && start) {
      if (leave !== start) {
        const last = at(leave > 0 ? high : low);
        hits.push(leave > 0 ? { a: last, b: first } : { a: first, b: last });
      }
      start = 0;
    }
  }
  if (peeled && start) {
    const end = points[points.length - 1][across];
    hits.push(start < 0 ? { a: end, b: first } : { a: first, b: end });
  }
  return hits;
}

/** Pair facing edges once, even when the path runs backwards or the comparison interleaves two sets of tiles. */
export function seamLocators(tiles: readonly PrintTile[], wires: readonly { number: number; peeled?: boolean; points: readonly Point[] }[],
  sheet: (index: number) => number = index => index + 1): SeamLocator[][] {
  const result: SeamLocator[][] = tiles.map(() => []);
  for (const { number, points, peeled } of wires) {
    for (const [i, tile] of tiles.entries()) {
      for (const axis of ["x", "y"] as const) {
        const horizontal = axis === "x";
        const j = tiles.findIndex(t => t.row === tile.row + Number(!horizontal) && t.column === tile.column + Number(horizontal));
        if (j === -1) continue;
        const across = horizontal ? "y" : "x";
        const size = horizontal ? "h" : "w";
        // Each repeated strip belongs half to each sheet. At an exact four-sheet corner,
        // travel across the upper row first, then down the column the line leaves by.
        const neighbour = (step: number) => tiles.find(t => horizontal
          ? t.row === tile.row + step && t.column === tile.column
          : t.column === tile.column + step && t.row === tile.row);
        const prev = neighbour(-1), next = neighbour(1);
        const low = prev ? (prev[across] + prev[size] + tile[across]) / 2 : tile[across];
        const high = next ? (tile[across] + tile[size] + next[across]) / 2 : tile[across] + tile[size];
        // A new seam keeps its reference number. Only a second passage at this same edge needs a suffix.
        let visit = 0;
        for (const { a, b } of passages(points, axis, tiles[j][axis], tile[axis] + tile[horizontal ? "w" : "h"], !!peeled)) {
          const middle = (a + b) / 2;
          const earlier = horizontal || a < b;
          if (middle < low || middle > high || (prev && earlier && middle === low) || (next && !earlier && middle === high)) continue;
          const name = "R" + number + (++visit > 1 ? "." + visit : "");
          result[i].push({ edge: horizontal ? "right" : "bottom", at: a, text: name + (horizontal ? " → " : " ↓ ") + sheet(j) });
          result[j].push({ edge: horizontal ? "left" : "top", at: b, text: sheet(i) + (horizontal ? " ← " : " ↑ ") + name });
        }
      }
    }
  }
  return result;
}

/** Keep labels in crossing order. A null result means this many names cannot fit at reading size. */
export function locatorPositions(sorted: readonly number[], space: number, step: number): number[] | null {
  if (sorted.length * step > space) return null;
  let last = -step / 2;
  return sorted.map((requested, i) => {
    const limit = space - (sorted.length - i - .5) * step;
    last = Math.min(limit, Math.max(last + step, requested));
    return last;
  });
}
