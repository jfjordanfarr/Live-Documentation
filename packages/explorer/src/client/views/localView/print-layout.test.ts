/** A printed map must cover the requested area continuously and leave its ruled space clear. */
import { describe, expect, it } from "vitest";

import {
  buildPrintPageCss,
  DRAWING,
  extent,
  intersects,
  locatorPositions,
  notesArea,
  PRINT_PAPER_PRESETS,
  printCardInsets,
  FILLS,
  narrowestFor,
  printLayout,
  printSheetGeometry,
  seamLocators,
  seamText,
  sharedNotesArea,
  shouldDrawPrintNotes
} from "./print-layout";

describe("Local Map on paper", () => {
  it("registers title and route text against the same pin union on both facing sheets", () => {
    const card = { x: 100, y: 45, w: 315, h: 300 };
    const get = { x: 102, y: 55, w: 12, h: 12 };
    const post = { ...get, x: 126, y: 143 };
    expect(printCardInsets(card, 31, [get])).toEqual({ pad: 24, inset: 19 });
    expect(printCardInsets(card, 31, [post])).toEqual({ pad: 10, inset: 43 });
    for (const pins of [[post, get], [get, post]]) {
      const reflected = pins.map(p => ({ ...p, x: 2 * card.x + card.w - p.x - p.w }));
      expect(printCardInsets(card, 31, pins)).toEqual({ pad: 24, inset: 43 });
      expect(printCardInsets(card, 31, reflected)).toEqual({ pad: 24, inset: 43 });
    }
  });

  it("fits the five-file example at any screen zoom without changing its scale on paper", () => {
    for (const zoom of [0.17, 0.81, 1.26, 3]) {
      const frame = { x: -137, y: 22, w: 1092 * zoom, h: 757 * zoom };
      const result = printLayout(frame, [], zoom)!;
      expect(result.tiles).toEqual([{ ...frame, row: 1, column: 1 }]);
      expect(result.scaleX * frame.w).toBeCloseTo(DRAWING.w);
      expect(result.scaleY * frame.h).toBeCloseTo(DRAWING.h);
    }
  });

  it("prefers the gap before a card to cutting it in half", () => {
    const second = { x: 890, y: 0, w: 260, h: 250 };
    const pages = printLayout({ x: 0, y: 0, w: 1400, h: 500 }, [second], 1)!.tiles;
    expect(pages).toHaveLength(2);
    expect(pages[0].w).toBeLessThan(950);
    expect(pages[1].x).toBeLessThan(second.x);
    expect(pages[1].x + pages[1].w).toBe(1400);
  });

  it("keeps a line for every row and avoids a sheet for just the lower margin", () => {
    const narrow = { x: 0, y: 0, w: 1092, h: 819 };
    const one = printLayout(narrow, [], 1)!;
    expect(one.tiles).toHaveLength(1);
    expect(one.scaleY * 24, "the pitch of two rows on paper").toBeGreaterThan(13);
    const tall = { ...narrow, h: 1410 };
    const controller = { x: 13, y: 639, w: 237, h: 209 };
    const two = printLayout(tall, [controller], 1)!;
    expect(two.tiles).toHaveLength(2);
    expect(intersects(two.tiles[0], controller)).toBe(false);
    expect(two.tiles[1].y).toBeLessThan(controller.y);
    expect(extent(two.tiles)).toEqual(tall);
  });

  it("covers oversize cards and both axes with overlapping sheets, including negative coordinates", () => {
    const frame = { x: -451, y: -225, w: 2900, h: 2220 };
    const { tiles, columns, rows, scaleX, scaleY } = printLayout(frame, [frame], 1)!;
    expect(extent(tiles)).toEqual(frame);
    expect(columns).toBe(3);
    expect(rows).toBe(3);
    for (const [i, tile] of tiles.entries()) {
      expect(tile.w * scaleX).toBeLessThanOrEqual(DRAWING.w + 0.001);
      expect(tile.h * scaleY).toBeLessThanOrEqual(DRAWING.h + 0.001);
      if (tile.row > 1) expect(intersects(tiles[i - columns], tile)).toBe(true);
      if (tile.column > 1) expect(intersects(tiles[i - 1], tile)).toBe(true);
    }
  });

  it("cuts elsewhere where a sheet is filled less, and goes narrower only as far as a card keeps room for its names", () => {
    const frame = { x: 0, y: 0, w: 2400, h: 500 }, cuts = FILLS.map(fill => printLayout(frame, [], 1, true, DRAWING, fill)!.tiles[1].x);
    expect(new Set(cuts).size, "each fill has a cut of its own").toBe(FILLS.length);
    expect(narrowestFor([{ x: 0, y: 0, w: 288, h: 100 }], 1) * 288).toBeCloseTo(160);
    expect(narrowestFor([{ x: 0, y: 0, w: 168, h: 100 }, { x: 0, y: 200, w: 288, h: 100 }], 1), "never wider than it is drawn at first").toBeLessThanOrEqual(0.74);
  });

  it("does not allocate an unbounded number of sheets or silently drop the tail", () => {
    expect(printLayout({ ...DRAWING, h: 1e10 }, [], 1)).toBeNull();
    expect(printLayout(DRAWING, [], 0)).toBeNull();
    expect(printLayout(DRAWING, [], 0.01)).toBeNull();
  });

  it("keeps writing space off wires and cards, on either side of a mirrored map", () => {
    for (const x of [18, 662]) {
      const obstacles = [{ ...DRAWING, h: 310 }, { x, y: 440, w: 320, h: 197 }];
      const notes = notesArea(obstacles)!;
      expect(notes.w).toBeGreaterThan(540);
      for (const mark of obstacles) expect(intersects(notes, mark)).toBe(false);
    }
    expect(notesArea([DRAWING])).toBeUndefined();
  });
});

describe("continuations between sheets", () => {
  const a = { x: 0, y: 0, w: 140, h: 150, row: 1, column: 1 };
  const b = { ...a, x: 104, column: 2 };
  const path = (xs: number[]) => [{ number: 137, points: xs.map((x, i) => ({ x, y: i * 20 })) }];
  it("continues a selected port repeated on a sliver of its card at either end", () => {
    for (const xs of [[125, 195], [195, 125], [25, 125], [125, 25]]) {
      const ordinary = path(xs);
      expect(seamLocators([a, b], ordinary)).toEqual([[], []]);
      const [left, right] = seamLocators([a, b], [{ ...ordinary[0], peeled: true }]);
      expect(left.map(seamText)).toEqual(["R137 → 2"]);
      expect(right.map(seamText)).toEqual(["1 ← R137"]);
    }
    for (const xs of [[120, 132], [12, 110, 12]]) {
      expect(seamLocators([a, b], [{ ...path(xs)[0], peeled: true }])).toEqual([[], []]);
    }
  });
  it("matches a repeated port on the vertical seam at the endpoint and the actual cut", () => {
    const below = { ...a, y: 114, row: 2 };
    expect(seamLocators([a, below], [{ number: 137, peeled: true, points: [{ x: 48, y: 125 }, { x: 98, y: 175 }] }]))
      .toEqual([[{ edge: "bottom", at: 73, route: "R137", sheet: 2 }], [{ edge: "top", at: 48, route: "R137", sheet: 1 }]]);
  });
  it("matches one name on both edges and keeps reversed and returning crossings distinct", () => {
    const [left, right] = seamLocators([a, b], path([210, 110, 20, 190]));
    expect(left.map(seamText)).toEqual(["R137 → 2", "R137.2 → 2"]);
    expect(right.map(seamText)).toEqual(["1 ← R137", "1 ← R137.2"]);
    expect(left[0].at).toBeCloseTo(14);
    expect(right[0].at).toBeGreaterThan(20);
  });
  it("carries the same name through a third sheet", () => {
    const c = { ...b, x: 208, column: 3 };
    const [, centre, right] = seamLocators([a, b, c], path([12, 328]));
    expect(centre.map(seamText)).toEqual(["1 ← R137", "R137 → 3"]);
    expect(right.map(seamText)).toEqual(["2 ← R137"]);
  });
  it("names a line once however many wires run in it, and each wire again where they part", () => {
    const c = { ...b, x: 208, column: 3 };
    // Three uses of one symbol run together over the first edge and part before the second; a fourth wire stands apart.
    const wire = (number: number, from: number, to: number) => ({ number, points: [{ x: 12, y: from }, { x: 150, y: from }, { x: 328, y: to }] });
    const wires = [wire(1, 40, 20), wire(2, 40, 70), wire(3, 40.3, 130), wire(4, 60, 60)];
    const names = (stroke?: { x: number; y: number }) => seamLocators([a, b, c], wires, undefined, stroke).map(sheet => sheet.map(seamText).sort());
    expect(names({ x: 1, y: 1 })).toEqual([
      ["R1 → 2", "R4 → 2"], ["1 ← R1", "1 ← R4", "R1 → 3", "R2 → 3", "R3 → 3", "R4 → 3"], ["2 ← R1", "2 ← R2", "2 ← R3", "2 ← R4"]
    ]);
    expect(names()[0]).toHaveLength(4);
    // A wire picked out of the bundle is the one the reader follows, and keeps its own name.
    const picked = seamLocators([a, b, c], wires.map(w => ({ ...w, peeled: w.number === 2 })), undefined, { x: 1, y: 1 });
    expect(picked[0].map(seamText)).toContain("R2 → 2");
  });
  it("ignores crops and turns within the repeated strip", () => {
    expect(seamLocators([a, b], path([20, 115, 20]))).toEqual([[], []]);
    expect(seamLocators([a], path([20, 220]))).toEqual([[]]);
  });
  it("lets both diagonals travel through the same corner without skipping a continuation", () => {
    const tiles = [a, b, { ...a, y: 114, row: 2 }, { ...b, y: 114, row: 2 }];
    const across = (x: number) => seamLocators(tiles, [{ number: 1, points: [{ x, y: 32 }, { x: 244 - x, y: 232 }] }])
      .map(names => names.map(seamText));
    expect(across(22)).toEqual([["R1 → 2"], ["1 ← R1", "R1 ↓ 4"], [], ["2 ↑ R1"]]);
    expect(across(222)).toEqual([["R1 → 2", "R1 ↓ 3"], ["1 ← R1"], ["1 ↑ R1"], []]);
  });
  it("keeps the partner question separate on a vertical seam", () => {
    const down = { ...a, row: 2, y: 114 };
    const [top, bottom] = seamLocators([a, down], [{ number: 3, points: [{ x: 80, y: 200 }, { x: 80, y: 12 }] }], i => 2 * i + 2);
    expect(top).toEqual([{ at: 80, edge: "bottom", route: "R3", sheet: 4 }]);
    expect(bottom).toEqual([{ at: 80, edge: "top", route: "R3", sheet: 2 }]);
  });
  it("packs crowded labels in order and refuses unreadable spacing", () => {
    expect(locatorPositions([0, 0, 99, 100], 100, [20, 20, 20, 20])).toEqual([10, 30, 70, 90]);
    expect(locatorPositions([1, 1], 32, [20, 20])).toBeNull();
    // A shared sheet number, a narrow reference and a second crossing like R137.2, all at the right edge.
    expect(locatorPositions([95, 98, 98], 100, [44, 18, 36])).toEqual([24, 55, 82]);
    expect(locatorPositions([2, 2, 2], 100, [44, 18, 36])).toEqual([22, 53, 80]);
    expect(locatorPositions([2, 2, 2], 97, [44, 18, 36])).toBeNull();
    const result = printLayout({ ...DRAWING, w: 1600 }, [], 1, true)!;
    expect(result.gutterX).toBeGreaterThan(0);
    expect(result.gutterY).toBe(0);
    expect(result.tiles[0].w * result.scaleX + result.gutterX).toBeCloseTo(DRAWING.w);
  });

  it("uses the outside margins for the map and reserves room for references on all shared edges", () => {
    const bounds = { x: -31, y: 78, w: 4250, h: 4790 };
    const grid = printLayout(bounds, [], 1, true)!;
    expect([grid.columns, grid.rows]).toEqual([4, 6]);
    expect(extent(grid.tiles)).toEqual(bounds);
    for (const t of grid.tiles) {
      const horizontal = Number(t.column > 1) + Number(t.column < grid.columns);
      const vertical = Number(t.row > 1) + Number(t.row < grid.rows);
      const w = t.w * grid.scaleX + horizontal * grid.gutterX;
      const h = t.h * grid.scaleY + vertical * grid.gutterY;
      if (t.column < grid.columns) expect(w).toBeCloseTo(DRAWING.w);
      else expect(w).toBeLessThanOrEqual(DRAWING.w);
      if (t.row < grid.rows) expect(h).toBeCloseTo(DRAWING.h);
      else expect(h).toBeLessThanOrEqual(DRAWING.h);
    }
  });
});

describe("poster and office paper presets", () => {
  it("keeps Auto landscape identical to the 1000×690 office drawing and swaps cleanly in portrait", () => {
    const autoLand = printSheetGeometry("auto", "landscape");
    expect(autoLand.pageW).toBe(1000);
    expect(autoLand.pageH).toBe(690);
    expect(autoLand.drawing).toEqual(DRAWING);
    expect(autoLand.paddingMm).toBe(9);

    const autoPort = printSheetGeometry("auto", "portrait");
    expect(autoPort.pageW).toBe(690);
    expect(autoPort.pageH).toBe(1000);
    expect(autoPort.drawing.w).toBeLessThan(autoPort.drawing.h);
  });

  it("scales Arch D to wall-reading ~18 pt body and ~28 pt headings, fitting wider maps on one sheet before tiling", () => {
    const archD = printSheetGeometry("arch-d", "landscape");
    expect(archD.paddingMm).toBe(16);
    expect(archD.bodyPt).toBeGreaterThanOrEqual(17.5);
    expect(archD.bodyPt).toBeLessThanOrEqual(18.5);
    expect(archD.headingPt).toBeGreaterThanOrEqual(27.5);
    expect(archD.headingPt).toBeLessThanOrEqual(28.8);
    expect(archD.compareHeadingUnits).toBe(archD.headingUnits);
    expect(archD.pageW).toBeGreaterThan(archD.pageH);

    // Office sheets still apply a compact comparison heading ceiling for narrower letter/A4 headers.
    expect(printSheetGeometry("letter", "landscape").compareHeadingUnits).toBeLessThanOrEqual(22);

    // A wide map that tiles onto multiple Letter sheets fits on a single Arch D sheet at readable wall scale.
    const wide = { x: 0, y: 0, w: 1700, h: 900 };
    const onAuto = printLayout(wide, [], 1, true, DRAWING)!;
    const onArchD = printLayout(wide, [], 1, true, archD.drawing)!;
    expect(onAuto.tiles.length).toBeGreaterThan(1);
    expect(onArchD.tiles).toHaveLength(1);

    // An even larger map still tiles across Arch D sheets with seam gutters instead of shrinking below legibility.
    const huge = { x: 0, y: 0, w: 3600, h: 2000 };
    const tiledArchD = printLayout(huge, [], 1, true, archD.drawing)!;
    expect(tiledArchD.tiles.length).toBeGreaterThan(1);
    expect(tiledArchD.gutterX).toBeGreaterThan(0);
  });

  it("emits closed-table @page rules that ALWAYS keep margin: 0 across every preset and orientation", () => {
    expect(PRINT_PAPER_PRESETS.map(p => p.id)).toEqual([
      "auto", "letter", "a4", "tabloid", "a3", "arch-c", "arch-d", "arch-e", "a2", "a1", "a0"
    ]);
    for (const preset of PRINT_PAPER_PRESETS) {
      for (const orientation of ["landscape", "portrait"] as const) {
        const css = buildPrintPageCss(preset.id, orientation);
        expect(css).toMatch(/@page local-map \{ size: [^;{}]+; margin: 0; \}/u);
        expect(css).toContain(`--print-sheet-pad: ${preset.paddingMm}mm;`);
        const geom = printSheetGeometry(preset.id, orientation);
        if (orientation === "portrait") expect(geom.pageH).toBeGreaterThan(geom.pageW);
        else expect(geom.pageW).toBeGreaterThan(geom.pageH);
      }
    }
    expect(buildPrintPageCss("arch-d", "landscape")).toContain("size: 36in 24in; margin: 0;");
    expect(buildPrintPageCss("arch-d", "portrait")).toContain("size: 24in 36in; margin: 0;");
    expect(buildPrintPageCss("a0", "landscape")).toContain("size: 1189mm 841mm; margin: 0;");
  });

  it("omits ruled NOTES on poster presets and aligns facing office NOTES to 0.00 pt across partner wires", () => {
    for (const preset of PRINT_PAPER_PRESETS) {
      expect(shouldDrawPrintNotes(preset), preset.id).toBe(preset.group !== "poster");
    }
    const letter = printSheetGeometry("letter", "landscape");
    const cards = [{ x: 40, y: 120, w: 300, h: 240 }, { x: 600, y: 120, w: 300, h: 240 }];
    // Sheet 1's wire drops lower than Sheet 2's wire; independent notesArea would shift y between sheets.
    const sheet1Obstacles = [...cards, { x: 340, y: 200, w: 260, h: 290 }];
    const sheet2Obstacles = [...cards, { x: 340, y: 160, w: 260, h: 120 }];
    const solo1 = notesArea(sheet1Obstacles, letter.drawing)!;
    const solo2 = notesArea(sheet2Obstacles, letter.drawing)!;
    expect(solo1.y).not.toBe(solo2.y);

    const shared = sharedNotesArea([sheet1Obstacles, sheet2Obstacles], letter.drawing)!;
    expect(shared).toBeDefined();
    for (const box of [...sheet1Obstacles, ...sheet2Obstacles]) {
      expect(intersects(shared, box)).toBe(false);
    }
    expect(sharedNotesArea([sheet2Obstacles, sheet1Obstacles], letter.drawing)).toEqual(shared);
  });
});
