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

// Allocation guard for in-browser printing. Avoid creating an unbounded print document from a distant overview.
const MAX_PAGES = 24;

/** Scale the map geometry independently along its axes. Lettering and pin shapes are drawn in page units. */
export function printLayout(bounds: PrintBox, cards: readonly PrintBox[], zoom: number, hasBadges = false) {
  if (![bounds.x, bounds.y, bounds.w, bounds.h, zoom].every(Number.isFinite)
    || !(bounds.w > 0 && bounds.h > 0 && zoom > 0)) return null;
  // A 232px card leaves at least 150 units for a name. A 34px row must hold one line,
  // and a 47px doorway row needs two lines where an operation is printed underneath.
  const scaleX = Math.min(1.22, Math.max(0.74, DRAWING.w * zoom / bounds.w)) / zoom;
  const scaleY = Math.min(1.22, Math.max(hasBadges ? 0.65 : 0.55, DRAWING.h * zoom / bounds.h)) / zoom;
  const spans = (axis: "x" | "y", size: "w" | "h"): [number, number][] =>
    cards.map((b): [number, number] => [b[axis] - zoom, b[axis] + b[size] + zoom]).sort((a, b) => b[1] - a[1]);
  const columns = strips(bounds.x, bounds.w, DRAWING.w / scaleX, spans("x", "w"), 36 / scaleX);
  const rows = strips(bounds.y, bounds.h, DRAWING.h / scaleY, spans("y", "h"), 36 / scaleY);
  if (!columns.length || !rows.length || columns.length * rows.length > MAX_PAGES) return null;
  const tiles: PrintTile[] = [];
  rows.forEach(({ at: y, size: h }, row) => {
    columns.forEach(({ at: x, size: w }, column) => tiles.push({ x, y, w, h, row: row + 1, column: column + 1 }));
  });
  return { tiles, rows: rows.length, columns: columns.length, scaleX, scaleY };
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
