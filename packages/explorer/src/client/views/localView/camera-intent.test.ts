import { describe, expect, it } from "vitest";

import { cameraEaseMs, comparisonPanel, cutByEdge, cutPan, HANDS_ON, holdAsked, poseBetween, revealPan, rowComparisonFrame, sameCamera, stepLinesFrame, stepWholeFrame, takesTheView, unionOf } from "./camera-intent";
import { framePadding, type Bounds } from "./layout-measure";

const box = (left: number, top: number, width: number, height: number): Bounds => ({ left, top, width, height, right: left + width, bottom: top + height });
const frame = { width: 1200, height: 800 };
const onScreen = (bounds: Bounds, camera: { x: number; y: number; k: number }) =>
  ({ left: camera.x + bounds.left * camera.k, top: camera.y + bounds.top * camera.k, right: camera.x + bounds.right * camera.k, bottom: camera.y + bounds.bottom * camera.k });

describe("holding what was asked in the frame", () => {
  const { horizontal, vertical } = framePadding(frame);
  const name = box(9_000, 2_000, 400, 40), row = (top: number): Bounds => box(9_010, top, 380, 66);
  const within = (bounds: Bounds, camera: { x: number; y: number; k: number }): boolean => {
    const drawn = onScreen(bounds, camera);
    return drawn.left >= horizontal - 1e-6 && drawn.right <= frame.width - horizontal + 1e-6 && drawn.top >= vertical - 1e-6 && drawn.bottom <= frame.height - vertical + 1e-6;
  };

  it("is the least pan at the camera's own scale, and moves nothing where nothing is asked or it is already inside", () => {
    const camera = { x: -100, y: -50, k: 0.5 };
    expect(holdAsked(camera, [], frame)).toEqual(camera);
    expect(holdAsked(camera, [box(400, 300, 200, 100)], frame)).toEqual(camera);
    const moved = holdAsked(camera, [box(400, -400, 200, 100)], frame);
    expect(moved.k).toBe(0.5);
    expect(onScreen(box(400, -400, 200, 100), moved).top).toBeCloseTo(vertical, 6);
    expect(moved.x).toBe(camera.x);
  });

  it("holds a file's name and the row asked for where both fit, and the row alone where they do not", () => {
    const camera = { x: 0, y: 0, k: 0.335 };
    const both = holdAsked(camera, [name, row(3_200)], frame);
    expect(within(name, both) && within(row(3_200), both)).toBe(true);
    const far = holdAsked(camera, [name, row(4_800)], frame);
    expect(within(row(4_800), far)).toBe(true);
    expect(within(name, far)).toBe(false);
  });
});

describe("the camera's ease", () => {
  it("grows with the distance, from a short pull back to a capped long ride", () => {
    const from = { x: 0, y: 0, k: 1 };
    const short = cameraEaseMs(from, { x: -40, y: 0, k: 1 }, frame), longer = cameraEaseMs(from, { x: -900, y: 0, k: 0.5 }, frame);
    const long = cameraEaseMs(from, { x: -90_000, y: 0, k: 0.3 }, frame);
    expect(short).toBeGreaterThanOrEqual(300);
    expect(short).toBeLessThan(350);
    expect(longer).toBeGreaterThan(short);
    expect(long).toBe(900);
  });

  it("passes through the poses between, zoom even in its logarithm, and ends exactly on the frame", () => {
    const start = { x: -500, y: -200, k: 1.2 }, end = { x: 100, y: 50, k: 0.3 };
    expect(poseBetween(start, end, 0, frame)).toEqual(start);
    const middle = poseBetween(start, end, 0.5, frame);
    expect(middle.k).toBeCloseTo(Math.sqrt(1.2 * 0.3), 12);
    const last = poseBetween(start, end, 1, frame);
    expect(last.x).toBeCloseTo(end.x, 9);
    expect(last.y).toBeCloseTo(end.y, 9);
    expect(last.k).toBeCloseTo(end.k, 12);
  });

  it("tells apart cameras the eye can tell apart", () => {
    const camera = { x: 10, y: 20, k: 0.8 };
    expect(sameCamera(camera, { x: 10.3, y: 20.2, k: 0.8004 })).toBe(true);
    expect(sameCamera(camera, { x: 11, y: 20, k: 0.8 })).toBe(false);
    expect(sameCamera(camera, { x: 10, y: 20, k: 0.82 })).toBe(false);
  });

  it("gives way to a hand on the map, but not to a key that only moves the focus", () => {
    for (const type of HANDS_ON.filter(each => each !== "keydown")) expect(takesTheView(type, undefined), type).toBe(true);
    for (const key of ["Enter", " ", "Escape", "a", "+"]) expect(takesTheView("keydown", key), key).toBe(true);
    for (const key of ["Tab", "Shift", "ArrowRight", "ArrowUp", "Home", "End"]) expect(takesTheView("keydown", key), key).toBe(false);
  });
});

describe("a step's reveal", () => {
  const camera = { x: 0, y: 0, k: 1 };
  const { horizontal, vertical } = framePadding(frame);

  it("does not move for a newcomer already inside", () => {
    expect(revealPan(box(300, 300, 200, 100), camera, frame)).toEqual({ x: 0, y: 0 });
  });

  it("pans the least that brings a newcomer past the right and bottom edges wholly inside", () => {
    const pan = revealPan(box(1100, 750, 300, 200), camera, frame);
    expect(pan).toEqual({ x: frame.width - horizontal - 1400, y: frame.height - vertical - 950 });
  });

  it("pans the least for one past the left and top edges, at the camera's scale", () => {
    const pan = revealPan(box(-100, -50, 100, 40), { x: 0, y: 0, k: 0.5 }, frame);
    expect(pan).toEqual({ x: horizontal + 50, y: vertical + 25 });
  });

  it("enters a card taller than the view at its top, its name row, with as much below as the view holds", () => {
    for (const top of [900, -1500]) {
      const pan = revealPan(box(200, top, 300, 2000), camera, frame);
      expect(pan.x).toBe(0);
      expect(pan.y).toBe(vertical - top);
    }
  });

  it("unites boxes, and has none for none", () => {
    expect(unionOf([box(0, 0, 10, 10), box(20, -5, 10, 10)])).toEqual(box(0, -5, 30, 15));
    expect(unionOf([])).toBeNull();
  });
});

describe("a step's frame under Step, Whole", () => {
  const camera = { x: 0, y: 0, k: 1 };
  const inside = (bounds: Bounds, at: { x: number; y: number; k: number }) => {
    const { horizontal, vertical } = framePadding(frame), drawn = onScreen(bounds, at);
    return drawn.left >= horizontal - 1e-6 && drawn.right <= frame.width - horizontal + 1e-6 && drawn.top >= vertical - 1e-6 && drawn.bottom <= frame.height - vertical + 1e-6;
  };

  it("keeps the scale and pans the least where the whole newcomer fits at it", () => {
    const newcomer = box(1000, 600, 400, 300);
    const end = stepWholeFrame(newcomer, camera, frame, 0.5)!;
    const pan = revealPan(newcomer, camera, frame);
    expect(end).toEqual({ x: pan.x, y: pan.y, k: 1 });
    expect(inside(newcomer, end)).toBe(true);
  });

  it("does not move a newcomer already whole in view", () => {
    expect(stepWholeFrame(box(100, 100, 300, 200), camera, frame, 0.5)).toEqual(camera);
  });

  it("eases out just far enough to hold a newcomer that does not fit at the scale but does above the floor, and holds it whole", () => {
    const newcomer = box(200, 100, 1600, 900);
    const end = stepWholeFrame(newcomer, camera, frame, 0.3)!;
    const { horizontal, vertical } = framePadding(frame);
    expect(end.k).toBeCloseTo(Math.min((frame.width - 2 * horizontal) / 1600, (frame.height - 2 * vertical) / 900), 9);
    expect(inside(newcomer, end)).toBe(true);
  });

  it("does not ease out at all for a newcomer the floor cannot hold whole: the step is then Least Pan's", () => {
    expect(stepWholeFrame(box(200, 100, 5000, 4000), camera, frame, 0.5)).toBeNull();
  });

  it("never zooms in: a camera already farther than the newcomer needs keeps its scale", () => {
    expect(stepWholeFrame(box(100, 100, 300, 200), { x: 0, y: 0, k: 0.4 }, frame, 0.3)!.k).toBe(0.4);
  });
});

describe("a step's frame under Step, With Its Lines", () => {
  const camera = { x: 0, y: 0, k: 1 };

  it("frames the newcomer and what its lines reach as Fit would, centred, between the floor and reading scale", () => {
    const newcomer = box(1000, 500, 400, 300), reach = box(0, 0, 2000, 1000);
    const end = stepLinesFrame(reach, newcomer, camera, frame, 1.2, 0.3)!;
    const { horizontal } = framePadding(frame);
    expect(end.k).toBeCloseTo((frame.width - 2 * horizontal) / 2000, 9);
    const drawn = onScreen(reach, end);
    expect((drawn.left + drawn.right) / 2).toBeCloseTo(frame.width / 2, 6);
    expect((drawn.top + drawn.bottom) / 2).toBeCloseTo(frame.height / 2, 6);
  });

  it("never enlarges past reading scale", () => {
    const small = box(100, 100, 300, 200);
    expect(stepLinesFrame(small, small, camera, frame, 1.2, 0.3)!.k).toBe(1.2);
  });

  it("where the floor cannot hold what the lines reach, takes Whole's frame of the newcomer alone", () => {
    const newcomer = box(200, 100, 1600, 900), reach = box(-9000, 0, 20000, 9000);
    expect(stepLinesFrame(reach, newcomer, camera, frame, 1.2, 0.3)).toEqual(stepWholeFrame(newcomer, camera, frame, 0.3));
  });

  it("where the floor cannot hold even the newcomer whole, does not ease at all: the step is then Least Pan's", () => {
    expect(stepLinesFrame(box(-9000, 0, 20000, 9000), box(0, 0, 9000, 300), camera, frame, 1.2, 0.25)).toBeNull();
  });
});

describe("the cut counted under Step, Least Pan, Cut Counted", () => {
  const camera = { x: 0, y: 0, k: 1 };

  it("counts each cut card at one edge only, the one it lies farthest past, and names no edge past which nothing goes", () => {
    const cards = [
      { key: "inside", bounds: box(100, 100, 200, 150) },
      { key: "east", bounds: box(1100, 100, 200, 150) },
      { key: "south", bounds: box(100, 700, 200, 150) },
      // 100 px past the right edge and 50 past the bottom: counted at the right.
      { key: "corner", bounds: box(1100, 700, 200, 150) },
      // 20 px past the right edge and 90 past the bottom: counted at the bottom.
      { key: "low corner", bounds: box(1020, 740, 200, 150) }
    ];
    expect(cutByEdge(cards, camera, frame)).toEqual({ right: ["east", "corner"], bottom: ["south", "low corner"] });
  });

  it("gives a card as far past two edges to the edge across, left or right", () => {
    // 100 px past the right edge and 100 past the bottom.
    expect(cutByEdge([{ key: "even", bounds: box(1100, 750, 200, 150) }], camera, frame)).toEqual({ right: ["even"] });
  });

  it("reads the cards on screen at the camera's scale and place", () => {
    const cards = [{ key: "a", bounds: box(100, 100, 200, 150) }];
    expect(cutByEdge(cards, { x: -150, y: 0, k: 1 }, frame)).toEqual({ left: ["a"] });
    expect(cutByEdge(cards, { x: 0, y: 0, k: 0.5 }, frame)).toEqual({});
  });

  it("a sign's press brings the nearest card cut at its edge wholly into view, on both axes, the scale kept", () => {
    const cut = [box(1100, 100, 200, 150), box(1600, 300, 200, 150)];
    const end = cutPan(cut, "right", camera, frame);
    const { horizontal, vertical } = framePadding(frame), drawn = onScreen(cut[0], end);
    expect(end.k).toBe(1);
    expect(drawn.right).toBeCloseTo(frame.width - horizontal, 9);
    expect(drawn.top).toBeGreaterThanOrEqual(vertical);
  });
});

/**
 * The boxes the page drew on 2026-11-21, read in the browser after live-docs/history was opened by its handle from
 * pathfind.ts under Least Pan, at 1,280 by 800: each of the directory's cards relative to the map's frame, at the camera
 * then (so the camera here is the identity). Counted at every edge a card goes past, as first built, the page said 31 past
 * the right edge, 27 above and 4 below: 62 for 32 cards, since the folder lies up and to the right of the view.
 */
const HISTORY_FRAME = { width: 1019, height: 680 };
const HISTORY_CARDS: Array<[string, number, number, number, number]> = [
  ["summary.ts", 654, 378, 999, 589],
  ["format.ts", 1203, 598, 1553, 829],
  ["textStore.ts", 1203, 853, 1553, 1064],
  ["shape.ts", 1203, 1088, 1553, 1299],
  ["bundled.ts", 1203, 1323, 1553, 1534],
  ["lens.ts", 2217, -1669, 2556, -1458],
  ["bundled.test.ts", 2217, -1370, 2556, -1215],
  ["rows.ts", 2217, -1190, 2556, -979],
  ["directories.ts", 2217, -955, 2556, -744],
  ["summary.test.ts", 2760, -1676, 3102, -1521],
  ["textStore.test.ts", 2760, -1439, 3102, -1284],
  ["versionControl.ts", 2760, -1195, 3102, -984],
  ["lens.test.ts", 3306, -1676, 3699, -1521],
  ["git.ts", 3306, -1446, 3699, -1235],
  ["codec.ts", 3306, -1154, 3699, -943],
  ["derive.ts", 3306, -862, 3699, -672],
  ["sampling.ts", 3306, -648, 3699, -437],
  ["directories.test.ts", 3306, -413, 3699, -258],
  ["git.test.ts", 3903, -1662, 4248, -1507],
  ["rows.test.ts", 3903, -1439, 4248, -1284],
  ["sequence.ts", 3903, -1216, 4248, -1005],
  ["sampling.test.ts", 3903, -924, 4248, -769],
  ["derive.test.ts", 3903, -701, 4248, -546],
  ["queries.ts", 4452, -1676, 4693, -1465],
  ["words.ts", 4452, -1441, 4693, -1210],
  ["window.ts", 4452, -1101, 4693, -890],
  ["ticks.ts", 4452, -866, 4693, -655],
  ["queries.test.ts", 4897, -1463, 5165, -1289],
  ["words.test.ts", 4897, -1264, 5165, -1109],
  ["sequence.test.ts", 4897, -1084, 5165, -929],
  ["window.test.ts", 4897, -904, 5165, -749],
  ["ticks.test.ts", 4897, -724, 5165, -569]
];


describe("the cut counted on the page's own boxes", () => {
  const cards = HISTORY_CARDS.map(([key, left, top, right, bottom]) => ({ key, bounds: box(left, top, right - left, bottom - top) }));
  const identity = { x: 0, y: 0, k: 1 };

  it("counts each of the 31 cards not wholly in view at one edge, so the counts sum to what is cut", () => {
    const cut = cutByEdge(cards, identity, HISTORY_FRAME);
    const counts = { left: cut.left?.length ?? 0, right: cut.right?.length ?? 0, top: cut.top?.length ?? 0, bottom: cut.bottom?.length ?? 0 };
    // Worked from the boxes above by hand: of the 32, summary.ts alone is wholly in view; shape.ts and bundled.ts reach
    // farther past the bottom (619, 854 px) than the right (534); lens.ts farther past the top (1,669) than the right
    // (1,537); every other card farthest past the right.
    expect(counts).toEqual({ left: 0, right: 28, top: 1, bottom: 2 });
    const inView = cards.filter(({ bounds }) => bounds.left >= 0 && bounds.top >= 0 && bounds.right <= HISTORY_FRAME.width && bounds.bottom <= HISTORY_FRAME.height);
    expect(counts.left + counts.right + counts.top + counts.bottom).toBe(cards.length - inView.length);
  });

  it("the right-hand sign's press lands on format.ts, the nearest past that edge, whole", () => {
    const right = cutByEdge(cards, identity, HISTORY_FRAME).right!;
    const end = cutPan(cards.filter(card => right.includes(card.key)).map(card => card.bounds), "right", identity, HISTORY_FRAME);
    const format = cards.find(card => card.key === "format.ts")!.bounds, drawn = onScreen(format, end);
    const { horizontal, vertical } = framePadding(HISTORY_FRAME);
    expect(drawn.left).toBeGreaterThanOrEqual(horizontal - 1e-6);
    expect(drawn.right).toBeLessThanOrEqual(HISTORY_FRAME.width - horizontal + 1e-6);
    expect(drawn.top).toBeGreaterThanOrEqual(vertical - 1e-6);
    expect(drawn.bottom).toBeLessThanOrEqual(HISTORY_FRAME.height - vertical + 1e-6);
    expect(cutByEdge(cards, end, HISTORY_FRAME).right?.includes("format.ts") ?? false).toBe(false);
  });
});

describe("stationary comparison inside the measured space above the dock", () => {
  it.each([
    [1280, 800, 632, 82], [834, 1112, 903, 82], [390, 844, 559, 82],
    [320, 800, 489, 100], [844, 390, 181, 100], [640, 400, 142, 100]
  ])("keeps both cards and the controls apart at %i × %i", (width, _height, height, panelHeight) => {
    const room = { width, height };
    const { width: panelWidth, beside, maxHeight } = comparisonPanel(room);
    expect(maxHeight).toBeGreaterThanOrEqual(panelHeight);
    let scale: number | undefined;
    for (const mirror of [false, true]) {
      const cards = [box(238, 174, 243, 212), box(734, 264, 257, 261)]
        .map(b => mirror ? box(-b.right, b.top, b.width, b.height) : b);
      const pose = rowComparisonFrame(unionOf(cards)!, room, { width: panelWidth, height: panelHeight }, 1.45);
      expect(pose.k).toBeGreaterThan(0);
      if (scale) expect(pose.k).toBeCloseTo(scale);
      scale = pose.k;
      for (const card of cards) {
        const r = onScreen(card, pose);
        expect(r.top).toBeGreaterThanOrEqual(beside ? 7.99 : panelHeight + 15.99);
        expect(r.left).toBeGreaterThanOrEqual(beside ? panelWidth + 15.99 : 7.99);
        expect(r.bottom).toBeLessThanOrEqual(height - 7.99);
        expect(r.right).toBeLessThanOrEqual(width - 7.99);
      }
    }
  });

  it("clears enclosing folder labels above compared cards beneath .row-comparison at 1280×800 and mirrored", () => {
    const room = { width: 1280, height: 632 };
    const panelHeight = 82;
    const { width: panelWidth } = comparisonPanel(room);
    for (const mirror of [false, true]) {
      const folderLabel = box(238, 140, 154, 24);
      const cards = [box(238, 174, 243, 212), box(734, 264, 257, 261)];
      const subjects = [folderLabel, ...cards].map(b => mirror ? box(-b.right, b.top, b.width, b.height) : b);
      const pose = rowComparisonFrame(unionOf(subjects)!, room, { width: panelWidth, height: panelHeight }, 1.45);
      const drawnLabel = onScreen(subjects[0], pose);
      // `.row-comparison` sits at room.top + 8 with height `panelHeight`, so bottom edge is `panelHeight + 8`.
      // Requiring at least `panelHeight + 23.99` guarantees an explicit >= 16px buffer below the comparison bar.
      expect(drawnLabel.top).toBeGreaterThanOrEqual(panelHeight + 23.99);
    }
  });
});
