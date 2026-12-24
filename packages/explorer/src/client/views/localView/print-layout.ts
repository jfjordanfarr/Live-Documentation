/** Divide a 2D map between office or poster sheets without moving cards or shrinking crowded maps to illegibility. */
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

/** Ink treatment for printed sheets: greyscale office default or palette-coloured print-shop output on white paper. */
export type PrintInkMode = "monochrome" | "color";

/** Physical sheet orientation. */
export type PrintOrientation = "landscape" | "portrait";

/** Closed table of supported office and architectural/ISO poster sheet identifiers. */
export type PrintPaperId =
  | "auto"
  | "letter"
  | "a4"
  | "tabloid"
  | "a3"
  | "arch-c"
  | "arch-d"
  | "arch-e"
  | "a2"
  | "a1"
  | "a0";

/** Physical dimensions, safe pad, and wall-reading typography target for one print paper preset. */
export interface PrintPaperPreset {
  readonly id: PrintPaperId;
  readonly group: "office" | "poster";
  readonly label: string;
  readonly landscapeSize: string;
  readonly portraitSize: string;
  /** Short edge in millimetres (portrait width). */
  readonly shortMm: number;
  /** Long edge in millimetres (landscape width). */
  readonly longMm: number;
  /** Exact CSS length tokens for `@page local-map { size: ... }` (omitted on `"auto"`). */
  readonly cssShort?: string;
  readonly cssLong?: string;
  /** Inner margin applied by `#map-print > div` in millimetres while `@page` stays `margin: 0`. */
  readonly paddingMm: number;
  /** Target physical body-text size in points (`1 pt = 1/72 in`). */
  readonly targetBodyPt: number;
}

/** Closed list of office and print-shop poster paper presets. */
export const PRINT_PAPER_PRESETS: readonly PrintPaperPreset[] = [
  { id: "auto", group: "office", label: "Auto", landscapeSize: "landscape", portraitSize: "portrait", shortMm: 215.9, longMm: 279.4, paddingMm: 9, targetBodyPt: 9.8 },
  { id: "letter", group: "office", label: "Letter", landscapeSize: "11×8.5\"", portraitSize: "8.5×11\"", shortMm: 215.9, longMm: 279.4, cssShort: "8.5in", cssLong: "11in", paddingMm: 9, targetBodyPt: 10 },
  { id: "a4", group: "office", label: "A4", landscapeSize: "297×210 mm", portraitSize: "210×297 mm", shortMm: 210, longMm: 297, cssShort: "210mm", cssLong: "297mm", paddingMm: 9, targetBodyPt: 10 },
  { id: "tabloid", group: "office", label: "Tabloid", landscapeSize: "17×11\"", portraitSize: "11×17\"", shortMm: 279.4, longMm: 431.8, cssShort: "11in", cssLong: "17in", paddingMm: 12, targetBodyPt: 12 },
  { id: "a3", group: "office", label: "A3", landscapeSize: "420×297 mm", portraitSize: "297×420 mm", shortMm: 297, longMm: 420, cssShort: "297mm", cssLong: "420mm", paddingMm: 12, targetBodyPt: 12 },
  { id: "arch-c", group: "poster", label: "Arch C", landscapeSize: "24×18\"", portraitSize: "18×24\"", shortMm: 457.2, longMm: 609.6, cssShort: "18in", cssLong: "24in", paddingMm: 12, targetBodyPt: 15 },
  { id: "arch-d", group: "poster", label: "Arch D", landscapeSize: "36×24\"", portraitSize: "24×36\"", shortMm: 609.6, longMm: 914.4, cssShort: "24in", cssLong: "36in", paddingMm: 16, targetBodyPt: 18 },
  { id: "arch-e", group: "poster", label: "Arch E", landscapeSize: "48×36\"", portraitSize: "36×48\"", shortMm: 914.4, longMm: 1219.2, cssShort: "36in", cssLong: "48in", paddingMm: 16, targetBodyPt: 20 },
  { id: "a2", group: "poster", label: "A2", landscapeSize: "594×420 mm", portraitSize: "420×594 mm", shortMm: 420, longMm: 594, cssShort: "420mm", cssLong: "594mm", paddingMm: 12, targetBodyPt: 15 },
  { id: "a1", group: "poster", label: "A1", landscapeSize: "841×594 mm", portraitSize: "594×841 mm", shortMm: 594, longMm: 841, cssShort: "594mm", cssLong: "841mm", paddingMm: 16, targetBodyPt: 18 },
  { id: "a0", group: "poster", label: "A0", landscapeSize: "1189×841 mm", portraitSize: "841×1189 mm", shortMm: 841, longMm: 1189, cssShort: "841mm", cssLong: "1189mm", paddingMm: 16, targetBodyPt: 20 }
];

const PAPER_BY_ID: ReadonlyMap<string, PrintPaperPreset> = new Map(PRINT_PAPER_PRESETS.map(p => [p.id, p]));
const ROW_FONT_UNITS = 13.2;
const MM_PER_INCH = 25.4;
const PT_PER_INCH = 72;

/** Whether a candidate value is a closed print paper preset identifier. */
export function isPrintPaperId(value: unknown): value is PrintPaperId {
  return typeof value === "string" && PAPER_BY_ID.has(value);
}

/** Whether a candidate value is a valid sheet orientation. */
export function isPrintOrientation(value: unknown): value is PrintOrientation {
  return value === "landscape" || value === "portrait";
}

/** Whether a candidate value is a valid print ink treatment. */
export function isPrintInkMode(value: unknown): value is PrintInkMode {
  return value === "monochrome" || value === "color";
}

/** Resolve a paper preset from the closed table, defaulting safely to `"auto"`. */
export function paperPreset(paper: PrintPaperId = "auto"): PrintPaperPreset {
  return PAPER_BY_ID.get(paper) ?? PRINT_PAPER_PRESETS[0];
}

/** SVG coordinate space and physical reading sizes computed for one paper preset and orientation. */
export interface PrintSheetGeometry {
  readonly preset: PrintPaperPreset;
  readonly orientation: PrintOrientation;
  readonly pageW: number;
  readonly pageH: number;
  readonly drawing: PrintBox;
  readonly paddingMm: number;
  readonly bodyPt: number;
  readonly headingPt: number;
  readonly headingUnits: number;
  readonly compareHeadingUnits: number;
  readonly dimensionsLabel: string;
}

/** Compute the SVG viewBox, usable drawing rectangle, and effective reading point sizes for a sheet preset. */
export function printSheetGeometry(
  paper: PrintPaperId = "auto",
  orientation: PrintOrientation = "landscape"
): PrintSheetGeometry {
  const preset = paperPreset(paper);
  const portrait = orientation === "portrait";
  const dimensionsLabel = portrait ? preset.portraitSize : preset.landscapeSize;
  if (preset.id === "auto") {
    const pageW = portrait ? 690 : 1000;
    const pageH = portrait ? 1000 : 690;
    const drawing: PrintBox = portrait
      ? { x: 18, y: 92, w: pageW - 36, h: pageH - 145 }
      : { ...DRAWING };
    const headingUnits = portrait ? 25 : 29;
    const compareHeadingUnits = portrait ? 20 : 22;
    const ptPerUnit = 9.8 / ROW_FONT_UNITS;
    return {
      preset,
      orientation,
      pageW,
      pageH,
      drawing,
      paddingMm: preset.paddingMm,
      bodyPt: 9.8,
      headingPt: Math.round(headingUnits * ptPerUnit * 10) / 10,
      headingUnits,
      compareHeadingUnits,
      dimensionsLabel
    };
  }
  const widthMm = portrait ? preset.shortMm : preset.longMm;
  const heightMm = portrait ? preset.longMm : preset.shortMm;
  const printableWpt = ((widthMm - 2 * preset.paddingMm) / MM_PER_INCH) * PT_PER_INCH;
  const printableHpt = ((heightMm - 2 * preset.paddingMm) / MM_PER_INCH) * PT_PER_INCH;
  const ptPerUnit = preset.targetBodyPt / ROW_FONT_UNITS;
  const pageW = Math.max(480, Math.round(printableWpt / ptPerUnit));
  const pageH = Math.max(480, Math.round(printableHpt / ptPerUnit));
  const drawing: PrintBox = { x: 18, y: 92, w: pageW - 36, h: pageH - 145 };
  const actualPtPerUnit = Math.min(printableWpt / pageW, printableHpt / pageH);
  const bodyPt = Math.round(ROW_FONT_UNITS * actualPtPerUnit * 10) / 10;
  const targetHeadingPt = preset.group === "poster" ? preset.targetBodyPt * 1.56 : preset.targetBodyPt * 2.15;
  const headingUnits = Math.round(Math.max(19, Math.min(29, targetHeadingPt / actualPtPerUnit)) * 10) / 10;
  const compareHeadingUnits = preset.group === "poster"
    ? headingUnits
    : Math.round(Math.max(17, Math.min(22, headingUnits * 0.86)) * 10) / 10;
  const headingPt = Math.round(headingUnits * actualPtPerUnit * 10) / 10;
  return {
    preset,
    orientation,
    pageW,
    pageH,
    drawing,
    paddingMm: preset.paddingMm,
    bodyPt,
    headingPt,
    headingUnits,
    compareHeadingUnits,
    dimensionsLabel
  };
}

/**
 * Emit the dynamic `@page local-map` and `--print-sheet-pad` stylesheet strictly from the closed preset table.
 * Always keeps `margin: 0` so Chromium never prints local `file://` header/footer paths.
 */
export function buildPrintPageCss(
  paper: PrintPaperId = "auto",
  orientation: PrintOrientation = "landscape"
): string {
  const preset = paperPreset(paper);
  const sizeValue = preset.cssShort && preset.cssLong
    ? (orientation === "portrait" ? `${preset.cssShort} ${preset.cssLong}` : `${preset.cssLong} ${preset.cssShort}`)
    : (orientation === "portrait" ? "portrait" : "landscape");
  return `@page local-map { size: ${sizeValue}; margin: 0; }\n#map-print { --print-sheet-pad: ${preset.paddingMm}mm; }`;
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
function strips(start: number, length: number, capacity: number, spans: [number, number][], overlap: number, gutter: number) {
  const result: { at: number; size: number }[] = [];
  const stop = start + length;
  let at = start;
  while (true) {
    // Only a shared edge needs space for continuation labels. Recover both outer margins.
    const edge = at + capacity + (result.length === 0 ? gutter : 0);
    if (stop <= edge + gutter + 0.001) break;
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

/** The narrowest the map is drawn across on paper. */
const NARROW = 0.74;

/** How narrow it may be where it would otherwise not print at all: every card keeps as much room for its names as this leaves on the narrowest. */
export const narrowestFor = (cards: readonly PrintBox[], zoom: number): number => Math.min(NARROW, 160 / Math.min(...cards.map(card => card.w / zoom)));

/** How much of a sheet is filled before it is cut, tried in turn: where more wires cross a cut than an edge has room to name, a sheet cut sooner is cut elsewhere. */
export const FILLS = [1, 0.92, 0.84, 0.76, 0.68, 0.6];

/** Scale the map geometry independently along its axes. Lettering and pin shapes are drawn in page units. */
export function printLayout(
  bounds: PrintBox,
  cards: readonly PrintBox[],
  zoom: number,
  wires = false,
  drawing: PrintBox = DRAWING,
  fill = 1,
  narrowest = NARROW
) {
  if (![bounds.x, bounds.y, bounds.w, bounds.h, zoom].every(Number.isFinite)
    || !(bounds.w > 0 && bounds.h > 0 && zoom > 0)
    || !(drawing.w > 0 && drawing.h > 0)) return null;
  // A 232px card leaves at least 150 units for a name, and a 24px row holds one line.
  const scaleX = Math.min(1.22, Math.max(narrowest, drawing.w * zoom / bounds.w)) / zoom;
  const scaleY = Math.min(1.22, Math.max(0.55, drawing.h * zoom / bounds.h)) / zoom;
  const spans = (axis: "x" | "y", size: "w" | "h"): [number, number][] =>
    cards.map((b): [number, number] => [b[axis] - zoom, b[axis] + b[size] + zoom]).sort((a, b) => b[1] - a[1]);
  // Reserve a separate strip only along edges with neighbours. Never put paper labels over a card.
  const gutterX = wires && bounds.w * scaleX > drawing.w + .001 ? 86 : 0;
  const gutterY = wires && bounds.h * scaleY > drawing.h + .001 ? 26 : 0;
  if (drawing.w - 2 * gutterX <= 0 || drawing.h - 2 * gutterY <= 0) return null;
  const columns = strips(bounds.x, bounds.w, fill * (drawing.w - 2 * gutterX) / scaleX, spans("x", "w"), 36 / scaleX, gutterX / scaleX);
  const rows = strips(bounds.y, bounds.h, fill * (drawing.h - 2 * gutterY) / scaleY, spans("y", "h"), 36 / scaleY, gutterY / scaleY);
  if (!columns.length || !rows.length || columns.length * rows.length > MAX_PAGES) return null;
  const tiles: PrintTile[] = [];
  rows.forEach(({ at: y, size: h }, row) => {
    columns.forEach(({ at: x, size: w }, column) => tiles.push({ x, y, w, h, row: row + 1, column: column + 1 }));
  });
  return { tiles, rows: rows.length, columns: columns.length, scaleX, scaleY, gutterX, gutterY };
}

/** Look for a contiguous unoccupied rectangle for writing, preferably near the foot of the sheet. */
export function notesArea(obstacles: readonly PrintBox[], drawing: PrintBox = DRAWING): PrintBox | undefined {
  let best: PrintBox | undefined;
  for (let y = drawing.y + drawing.h - 96; y >= drawing.y; y -= 32) {
    const h = drawing.y + drawing.h - y;
    const occupied = obstacles.filter(b => b.y + b.h > y - 10 && b.y < y + h)
      .sort((a, b) => a.x - b.x);
    let x = drawing.x;
    for (const mark of [...occupied, { x: drawing.x + drawing.w + 16, w: 0 }]) {
      const w = mark.x - x - 16;
      if (w >= 262 && (!best || w * h > best.w * best.h)) best = { x, y, w, h };
      x = Math.max(x, mark.x + mark.w + 16);
    }
  }
  return best;
}

/** Wall posters omit ruled handwriting notes so the whole poster serves the map drawing. */
export function shouldDrawPrintNotes(preset: Pick<PrintPaperPreset, "group">): boolean {
  return preset.group !== "poster";
}

/** Compute one shared safe NOTES box from the obstacle union of facing partner sheets so NOTES never shifts. */
export function sharedNotesArea(
  obstacleSets: readonly (readonly PrintBox[])[],
  drawing: PrintBox = DRAWING
): PrintBox | undefined {
  const merged: PrintBox[] = [];
  for (const set of obstacleSets) merged.push(...set);
  return notesArea(merged, drawing);
}

type Point = { x: number; y: number };
/** A paper reference name, its facing sheet and the point where the wire leaves this tile. */
export interface SeamLocator {
  edge: "left" | "right" | "top" | "bottom";
  at: number;
  route: string;
  sheet: number;
}

/** On sparse edges each reference stands on its own, including the number of the facing sheet. */
export function seamText({ edge, route, sheet }: SeamLocator): string {
  switch (edge) {
    case "right": return `${route} → ${sheet}`;
    case "bottom": return `${route} ↓ ${sheet}`;
    case "left": return `${sheet} ← ${route}`;
    case "top": return `${sheet} ↑ ${route}`;
  }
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

/**
 * Pair facing edges once, even when the path runs backwards or the comparison interleaves two sets of tiles.
 *
 * The wires of one symbol run together as one line until they part, and where that line crosses an edge it has one
 * reference, the first wire's: forty uses of one symbol used to ask for forty names at a single stroke, and the page
 * refused to print. `stroke` is the width of a printed line across each axis; wires less than that apart on both facing
 * sheets are one line there. A wire picked out of a bundle keeps its own name.
 */
export function seamLocators(tiles: readonly PrintTile[], wires: readonly { number: number; peeled?: boolean; points: readonly Point[] }[],
  sheet: (index: number) => number = index => index + 1, stroke: Point = { x: 0, y: 0 }): SeamLocator[][] {
  const result: SeamLocator[][] = tiles.map(() => []);
  const lines = new Map<string, { a: number; b: number }[]>();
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
          if (!peeled) {
            const edge = `${i} ${axis}`, drawn = lines.get(edge) ?? lines.set(edge, []).get(edge)!;
            if (drawn.some(line => Math.abs(line.a - a) < stroke[across] && Math.abs(line.b - b) < stroke[across])) continue;
            drawn.push({ a, b });
          }
          const name = "R" + number + (++visit > 1 ? "." + visit : "");
          result[i].push({ edge: horizontal ? "right" : "bottom", at: a, route: name, sheet: sheet(j) });
          result[j].push({ edge: horizontal ? "left" : "top", at: b, route: name, sheet: sheet(i) });
        }
      }
    }
  }
  return result;
}

/** Keep labels in crossing order. A null result means this many names cannot fit at reading size. */
export function locatorPositions(sorted: readonly number[], space: number, widths: readonly number[]): number[] | null {
  let remaining = widths.reduce((sum, width) => sum + width, 0);
  if (remaining > space || sorted.length !== widths.length) return null;
  let start = 0;
  return sorted.map((requested, i) => {
    const width = widths[i];
    const left = Math.min(space - remaining, Math.max(start, requested - width / 2));
    start = left + width;
    remaining -= width;
    return left + width / 2;
  });
}
