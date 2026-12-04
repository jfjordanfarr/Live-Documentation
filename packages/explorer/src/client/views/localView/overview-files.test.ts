import { describe, expect, it } from "vitest";

import { overviewEdge, zoomLook } from "./ladder-steps";
import { filesNameScale, fitChoice, heldIndex, OVERVIEW_NEAREST, overviewFilesShown, pinnedRowScales, rowsFrame, wholeNameScale } from "./overview-files";

describe("files only at the overview look (the trial of 2026-11-13)", () => {
  const files = { zoomLooks: "three", cardText: "slot", overviewFiles: "files" } as const;

  it("draws files only at the overview look, with the choice made and the three looks drawn, and nowhere else", () => {
    expect(overviewFilesShown(files, "overview")).toBe(true);
    expect(overviewFilesShown(files, "connections")).toBe(false);
    expect(overviewFilesShown(files, "reading")).toBe(false);
    // The default keeps the cards' size; the ladder and growing cards have no overview look of their own.
    expect(overviewFilesShown({ ...files, overviewFiles: "keep" }, "overview")).toBe(false);
    expect(overviewFilesShown({ ...files, zoomLooks: "stepped" }, "overview")).toBe(false);
    expect(overviewFilesShown({ ...files, cardText: "grow" }, "overview")).toBe(false);
  });

  it("holds the element under the pointer, else the one nearest the frame's centre, never one with no box", () => {
    const boxes = [
      { left: 0, top: 0, width: 100, height: 50 },
      { left: 400, top: 300, width: 100, height: 50 },
      { left: 440, top: 310, width: 0, height: 0 },
      { left: 200, top: 100, width: 100, height: 50 }
    ];
    const centre = { x: 450, y: 325 };
    expect(heldIndex(boxes, { x: 250, y: 120 }, centre)).toBe(3);
    // A pointer over no box, or none at all, holds the box nearest the centre; the empty box at the centre is not drawn.
    expect(heldIndex(boxes, { x: 900, y: 900 }, centre)).toBe(1);
    expect(heldIndex(boxes, null, centre)).toBe(1);
    expect(heldIndex(boxes, null, { x: 0, y: 0 })).toBe(0);
    expect(heldIndex([], null, centre)).toBe(-1);
  });

  it("brings a name down in size, a tenth at a time, to the largest scale at which it stands whole, and no lower than the connections look's", () => {
    // Whole at the look's own size: held there.
    expect(wholeNameScale(() => true)).toBe(3.6);
    // Whole from 2.9 down: the largest tenth that does it.
    const asked: number[] = [];
    expect(wholeNameScale(scale => { asked.push(scale); return scale <= 2.95; })).toBe(2.9);
    expect(asked).toEqual([3.6, 3.5, 3.4, 3.3, 3.2, 3.1, 3, 2.9]);
    // Whole nowhere above the connections look's size: held at that, where it is cut as it must be.
    expect(wholeNameScale(() => false)).toBe(2.2);
    expect(wholeNameScale(scale => scale <= 2.2)).toBe(2.2);
  });

  it("gives the pinned rows of one card one size, the tightest's, and leaves the others their own", () => {
    // renderBranches needs 2.3 and BranchStage could have 2.7: on one card both are drawn at 2.3.
    expect(pinnedRowScales([{ scale: 2.3, pinned: true }, { scale: 2.7, pinned: true }])).toEqual([2.3, 2.3]);
    // A row that is not pinned is not drawn at the overview and does not set the size, however tight it is.
    expect(pinnedRowScales([{ scale: 2.2, pinned: false }, { scale: 3.6, pinned: true }, { scale: 3.1, pinned: true }, { scale: 2.5, pinned: false }])).toEqual([2.2, 3.1, 3.1, 2.5]);
    // One pinned row keeps its own size; no pinned row changes nothing.
    expect(pinnedRowScales([{ scale: 3.2, pinned: true }, { scale: 2.4, pinned: false }])).toEqual([3.2, 2.4]);
    expect(pinnedRowScales([{ scale: 3.2, pinned: false }])).toEqual([3.2]);
    expect(pinnedRowScales([])).toEqual([]);
  });

  it("holds a compact card's name at the overview's size unless a segment would not fit across, never below the connections look's", () => {
    // A room of 300 across holds an 80-wide segment at the overview's 3.6.
    expect(filesNameScale(300, 80)).toBe(3.6);
    // A 100-wide segment fits only up to 3.0, rounded down to the thousandth.
    expect(filesNameScale(300, 100)).toBe(3);
    expect(filesNameScale(301, 90)).toBe(3.344);
    // A segment too wide even at the connections look's 2.2 stays at 2.2 and breaks as it must.
    expect(filesNameScale(100, 90)).toBe(2.2);
    // Nothing measured keeps the overview's size.
    expect(filesNameScale(300, 0)).toBe(3.6);
    expect(filesNameScale(0, 50)).toBe(3.6);
  });

  it("has Fit frame the picture with its rows from either layout, so that a second press changes nothing", () => {
    const content = { left: 10, top: 20, width: 1800, height: 780, right: 1810, bottom: 800 };
    // The compact picture shown, 801 tall, where its rows' picture is 1748: the frame grows by the difference, downwards.
    const framed = rowsFrame(content, { width: 1849, height: 801 }, { width: 1849, height: 1748 });
    expect(framed).toEqual({ left: 10, top: 20, width: 1800, height: 1727, right: 1810, bottom: 1747 });
    // Shown with its rows, or with no rows' size known, the content is framed as it is.
    expect(rowsFrame(content, { width: 1849, height: 1748 }, null)).toBe(content);
    // A compact picture is never framed smaller than it stands.
    expect(rowsFrame(content, { width: 1849, height: 801 }, { width: 1800, height: 700 })).toEqual(content);
  });

  it("has Fit frame the picture that the zoom it chooses draws, rows or files only, the same from either layout", () => {
    // A frame of 1000 by 600 at reading scale 1: the ratio that frames a box whole, at most its ceiling.
    const ratioOf = (box: { width: number; height: number }, ceiling: number): number => Math.min(ceiling, 1000 / box.width, 600 / box.height);
    const at = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height });
    // A pinned card of a hundred rows: 1800 by 6000 with its rows, framed at 0.1, the overview, which draws 1800 by 700.
    const rows = { width: 1800, height: 6000 }, files = { width: 1800, height: 700 };
    let asked = 0;
    const filesOnly = (): { width: number; height: number } => { asked += 1; return files; };
    // Shown with its rows: the compact picture is asked for and framed, no closer than just inside the overview.
    const fromRows = fitChoice(at(10, 20, 1800, 6000), rows, rows, filesOnly, ratioOf, "connections");
    expect(fromRows).toEqual({ box: at(10, 20, 1800, 700), ceiling: OVERVIEW_NEAREST });
    expect(asked).toBe(1);
    expect(zoomLook(ratioOf(fromRows.box, fromRows.ceiling), "connections")).toBe("overview");
    // Shown with files only, the same box: a second press frames it again.
    expect(fitChoice(at(10, 20, 1800, 700), files, rows, () => files, ratioOf, "overview")).toEqual(fromRows);
    // A picture whose rows frame at the connections look is framed with its rows, from either layout, and the compact
    // picture's size is never asked for.
    const small = { width: 1200, height: 1500 }, smallFiles = { width: 1200, height: 500 };
    asked = 0;
    expect(fitChoice(at(0, 0, 1200, 1500), small, small, filesOnly, ratioOf, "connections")).toEqual({ box: at(0, 0, 1200, 1500), ceiling: 1 });
    expect(asked).toBe(0);
    expect(fitChoice(at(0, 0, 1200, 500), smallFiles, small, () => smallFiles, ratioOf, "overview")).toEqual({ box: at(0, 0, 1200, 1500), ceiling: 1 });
    // Where files only is not the overview's drawing, the picture with its rows is framed whatever the zoom.
    expect(fitChoice(at(10, 20, 1800, 6000), rows, rows, () => null, ratioOf, "connections")).toEqual({ box: at(10, 20, 1800, 6000), ceiling: 1 });
    // The edge's margin answers as the camera will: a ratio just closer than the edge stays the overview from it.
    const edge = overviewEdge(), near = { width: 1000 / (edge * 1.05), height: 100 };
    expect(fitChoice(at(0, 0, near.width, 100), near, near, () => near, ratioOf, "overview").ceiling).toBe(OVERVIEW_NEAREST);
    expect(fitChoice(at(0, 0, near.width, 100), near, near, () => near, ratioOf, "connections").ceiling).toBe(1);
  });
});
