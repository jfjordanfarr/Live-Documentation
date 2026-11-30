import { describe, expect, it } from "vitest";

import { changeBetween, changeWords, columnsOf, foldHeld, gridTimes, numbersLine, numbersOf } from "./timeline";

describe("what changed between two pictures", () => {
  // A landing's end, as the 2026-11-30 landing showed it: an ease carries the cards, then the look changes where they stand.
  const frames = [
    { ran: 100, look: "reading", cardsMoved: 0, places: { a: [0, 0, 100, 50] } },
    { ran: 200, look: "reading", cardsMoved: 40, places: { a: [40, 0, 100, 50] } },
    { ran: 300, look: "reading", cardsMoved: 30, places: { a: [70, 0, 100, 50] } },
    { ran: 400, look: "connections", cardsMoved: 0.4, places: { a: [70, 0.4, 100, 50] } }
  ];

  it("measures a tracked card's whole displacement between the two pictures' frames, and any card's move in one frame", () => {
    // Pictures at 150 (frame 1) and 350 (frame 3): the tracked card went 70 px, more than any one frame's move.
    expect(changeBetween(frames, 150, 350)).toEqual({ moved: 70, entered: 0, lookFrom: "reading", lookTo: "reading" });
    expect(changeWords(changeBetween(frames, 150, 350))).toBe("moved 70 px");
    // An untracked card's move in one frame counts too: frame 2 moved some card 40 px.
    expect(changeBetween([frames[0], { ...frames[1], places: { a: [0, 0, 100, 50] } }], 150, 250).moved).toBe(40);
  });

  it("tells a change of look with no card moved from a move", () => {
    const change = changeBetween(frames, 350, 450);
    expect(change).toEqual({ moved: 0.4, entered: 0, lookFrom: "reading", lookTo: "connections" });
    expect(changeWords(change)).toBe("no card moved; look reading to connections");
  });

  it("takes a picture for the last frame drawn before it, not the last that ran", () => {
    // Frame 2 ran at 200 but was drawn at 320; a picture at 250 is frame 1's, with nothing moved.
    const pipelined = [
      { ran: 0, drawn: 20, cardsMoved: 0, places: { a: [0, 0, 10, 10] } },
      { ran: 100, drawn: 190, cardsMoved: 0, places: { a: [0, 0, 10, 10] } },
      { ran: 200, drawn: 320, cardsMoved: 900, places: { a: [0, 900, 10, 10] } }
    ];
    expect(changeBetween(pipelined, 50, 250).moved).toBe(0);
    expect(changeBetween(pipelined, 50, 350).moved).toBe(900);
  });

  it("counts a tracked card's move only where it is seen in the window before and after", () => {
    const far = [
      { ran: 100, places: { a: [5000, 0, 100, 50] } },
      { ran: 200, places: { a: [9000, 0, 100, 50] } }
    ];
    expect(changeBetween(far, 150, 250, { width: 1800, height: 1100 }).moved).toBe(0);
    expect(changeBetween(far, 150, 250).moved).toBe(4000);
    // The landing of 2026-11-30: the map's cards placed 3,669 px below the window, then at reading size in it. No one
    // saw them move; they came into view, as the page's frame loop counted them.
    const landing = [
      { ran: 530, drawn: 3658, look: null, cardsMoved: 0, cardsEntered: 0, places: { a: [992, 3743, 462, 1214.6] } },
      { ran: 3116, drawn: 3720, look: "reading", cardsMoved: 0, cardsEntered: 9, places: { a: [799.5, 74.5, 462, 1214.6] } }
    ];
    const change = changeBetween(landing, 3693, 3858, { width: 1800, height: 1100 });
    expect(change).toEqual({ moved: 0, entered: 9, lookFrom: null, lookTo: "reading" });
    expect(changeWords(change)).toBe("no card moved; 9 cards came into view; look none to reading");
  });

  it("takes a new picture for a later frame than the picture before it, where the times would give both one frame", () => {
    // The landing's ease of 2026-11-30: a frame ran at 5,765 and its rendering was read as done at 5,805, but its
    // picture was presented at 5,803; the picture before, at 5,764, showed the frame before.
    const ease = [
      { ran: 5711, drawn: 5757, cardsMoved: 133, places: { a: [516, 302, 189, 497] } },
      { ran: 5765, drawn: 5805, cardsMoved: 154, places: { a: [524, 324, 167, 440] } },
      { ran: 5810, drawn: 5850, cardsMoved: 41, places: { a: [528, 330, 162, 425] } }
    ];
    expect(changeBetween(ease, 5764, 5803).moved).toBe(154);
    // The picture after it is matched by the times as before.
    expect(changeBetween(ease, 5803, 5856).moved).toBe(154);
    // No frame ran between the two pictures: nothing to take, and nothing said to have moved.
    expect(changeBetween(ease, 5760, 5764).moved).toBe(0);
  });

  it("passes over a frame whose places were never read", () => {
    const held = [
      { ran: 0, drawn: 10, cardsMoved: 0, places: { a: [0, 0, 10, 10] } },
      // Read after the next frame had run: what it logged is the next frame's, so it was marked unread.
      { ran: 100, drawn: 900, unread: true, cardsMoved: 500, places: { a: [0, 500, 10, 10] } },
      { ran: 800, drawn: 900, cardsMoved: 20, places: { a: [0, 20, 10, 10] } }
    ];
    expect(changeBetween(held, 50, 950).moved).toBe(20);
    // A new picture at 850 is the unread frame's or the next one's, and the times cannot say which: no note at all.
    expect(changeBetween(held, 50, 850).moved).toBeNull();
  });

  it("says nothing before the map's first frame", () => {
    expect(changeBetween(frames, 0, 50)).toEqual({ moved: null, entered: 0, lookFrom: null, lookTo: null });
    expect(changeWords({ moved: null, entered: 0, lookFrom: null, lookTo: null })).toBe("");
  });
});

describe("the real clock's grid", () => {
  it("lays columns at an even step from the start to the last that does not pass the end", () => {
    expect(gridTimes(-100, 150, 50)).toEqual([-100, -50, 0, 50, 100, 150]);
    expect(gridTimes(0, 149, 50)).toEqual([0, 50, 100]);
    expect(() => gridTimes(0, 100, 0)).toThrow(/above zero/u);
  });

  it("puts in each cell the last picture presented at or before its time, and says whether one came since the cell before", () => {
    // One build: a picture before the act, then a freeze, then pictures at 410, 430 and 520 ms.
    const columns = columnsOf([[-40, 410, 430, 520]], gridTimes(-50, 550, 100));
    expect(columns.map(column => column.at)).toEqual([-50, 50, 150, 250, 350, 450, 550]);
    expect(columns.map(column => column.cells[0])).toEqual([
      { picture: -1, fresh: false },
      { picture: 0, fresh: true },
      { picture: 0, fresh: false },
      { picture: 0, fresh: false },
      { picture: 0, fresh: false },
      // Two pictures came in this cell's span; the cell shows the later.
      { picture: 2, fresh: true },
      { picture: 3, fresh: true }
    ]);
  });

  it("counts a picture presented exactly at a cell's time in that cell", () => {
    const columns = columnsOf([[0, 100]], [0, 50, 100]);
    expect(columns.map(column => column.cells[0])).toEqual([{ picture: 0, fresh: true }, { picture: 0, fresh: false }, { picture: 1, fresh: true }]);
  });

  it("keeps each build's cells apart on one time axis", () => {
    const columns = columnsOf([[0, 300], [0, 100, 200, 300]], [0, 100, 200, 300]);
    expect(columns.map(column => column.cells.map(cell => cell.fresh))).toEqual([[true, true], [false, true], [false, true], [true, true]]);
  });

  it("refuses pictures out of order", () => {
    expect(() => columnsOf([[10, 5]], [0, 10])).toThrow(/ascend/u);
  });
});

describe("folding a run of held cells", () => {
  const one = (fresh: boolean[]) => fresh.map((value, k) => ({ at: k * 50, cells: [{ picture: 0, fresh: value }] }));

  it("folds a run longer than the threshold into one item that gives its span, and leaves a shorter run drawn as held cells", () => {
    const items = foldHeld(one([true, false, false, false, false, false, true, false, false, true]), 4);
    expect(items.map(item => (item.kind === "held" ? `held ${item.from}-${item.to} (${item.columns})` : `${item.column.at}`)))
      .toEqual(["0", "held 50-250 (5)", "300", "350", "400", "450"]);
  });

  it("never folds the first column, and lets a kept column end a run", () => {
    const items = foldHeld(one([false, false, false, false, false, false, false, false]), 2, column => column.at === 150);
    expect(items.map(item => (item.kind === "held" ? `held ${item.from}-${item.to}` : `${item.column.at}`)))
      .toEqual(["0", "50", "100", "150", "held 200-350"]);
  });

  it("folds only where every build is held", () => {
    const columns = [0, 1, 2, 3, 4, 5].map(k => ({ at: k * 50, cells: [{ picture: 0, fresh: k === 0 }, { picture: k, fresh: true }] }));
    expect(foldHeld(columns, 1).every(item => item.kind === "column")).toBe(true);
  });
});

describe("the numbers under a sheet", () => {
  it("reads the act's wait, the move's pictures and the longest gaps from the pictures and the page's frames", () => {
    // The press's task ends at 3,400 ms; the move's frames run at 3,410, 3,520 and 3,630, and it ends at 3,740.
    const frames = [
      { ran: 3410, moving: true }, { ran: 3520, moving: true }, { ran: 3630, moving: true },
      { ran: 3740, moving: false }, { ran: 3760, moving: false }, { ran: 3780, moving: false }
    ];
    const pictures = [-300, 3500, 3600, 3720, 3755, 3800];
    const numbers = numbersOf(pictures, frames, [[-1, 3401], [3700, 60]], 3400, 2900);
    expect(numbers).toMatchObject({
      actTaskMs: 3400, layoutMs: 2900, firstPictureMs: 3500,
      moveFrom: 3410, moveTo: 3740,
      // Pictures after the first moving frame ran and no later than the frame after the move's end ran (3,760).
      moveFrames: 4, moveLongestGapMs: 120,
      longestGapMs: 3500, longestGapFrom: 0, lastPictureMs: 3800, pictures: 5, longestTaskMs: 3401
    });
    expect(numbersLine(numbers, 2.84)).toBe(
      "act's task 3400 ms (layout 2900 ms); first new picture 3500 ms; move from 3410 ms to 3740 ms given 4 pictures at most 120 ms apart; "
      + "longest gap 3500 ms from 0 ms; longest task 3401 ms; 5 pictures; load 2.8"
    );
  });

  it("says when there was no move and no picture", () => {
    const numbers = numbersOf([], [{ ran: 10, moving: false }], [], null, null);
    expect(numbers).toMatchObject({ moveFrom: null, moveFrames: 0, moveLongestGapMs: null, firstPictureMs: null, pictures: 0 });
    expect(numbersLine(numbers, 1)).toContain("no move");
    // A load has no one task of the act's: the line does not invent one.
    expect(numbersLine(numbers, 1)).not.toContain("act's task");
    expect(numbersLine({ ...numbers, layoutMs: 3300 }, 1).startsWith("layout 3300 ms; first new picture none")).toBe(true);
  });
});
