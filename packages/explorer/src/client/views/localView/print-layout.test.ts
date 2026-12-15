/** A printed map must cover the requested area continuously and leave its ruled space clear. */
import { describe, expect, it } from "vitest";

import { DRAWING, extent, intersects, notesArea, printLayout } from "./print-layout";

describe("Local Map on paper", () => {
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

  it("keeps the address line under a doorway legible and avoids a sheet for just the lower margin", () => {
    const narrow = { x: 0, y: 0, w: 1092, h: 819 };
    const one = printLayout(narrow, [], 1, true)!;
    expect(one.tiles).toHaveLength(1);
    expect(one.scaleY * 47).toBeGreaterThan(30);
    const tall = { ...narrow, h: 1410 };
    const controller = { x: 13, y: 639, w: 237, h: 209 };
    const two = printLayout(tall, [controller], 1, true)!;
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
