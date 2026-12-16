/** Changing the active row changes evidence and port selection, never a file answer into a row answer. */
import { expect, it } from "vitest";

import { comparisonPanel, rowComparisonFrame } from "./camera-intent";
import { comparisonClearanceBounds, comparisonCurve, comparisonEnds, comparisonSubjectBounds, comparisonVerdict, type RowAnswer } from "./row-comparison";

it("gets the using row only from row evidence, even when a different method is named", () => {
  const post: RowAnswer = { symbol: "Post", verdict: "found-rows", offered: "PaymentsEnabled" };
  const get: RowAnswer = { symbol: "Get", verdict: "found-files", offered: "PaymentsEnabled", recordedOn: "Post" };
  expect(comparisonEnds(post)).toEqual({ offers: "PaymentsEnabled", uses: "Post" });
  expect(comparisonEnds(get)).toEqual({ offers: "PaymentsEnabled", uses: undefined });
  expect(comparisonVerdict(get)).toBe("File path only · Recorded on Post");
  expect(comparisonEnds({ symbol: "Get", verdict: "no-path" })).toBeNull();
});

it("keeps the offering port stationary and declines a route back through either card", () => {
  const from = { x: 150, y: 56 }, to = { x: 220, y: 40 };
  expect(comparisonCurve(from, to, false)).toBe("M 150 56 C 185 56 185 40 220 40");
  expect(comparisonCurve(from, { x: 220, y: 110 }, false)).toBe("M 150 56 C 185 56 185 110 220 110");
  expect(comparisonCurve(to, from, false)).toBeUndefined();
  expect(comparisonCurve(from, to, false, [{ left: 160, right: 201, top: 35, bottom: 60 }])).toBeUndefined();
  expect(comparisonCurve(to, from, true)).toBe("M 220 40 C 185 40 185 56 150 56");
});

it("passes the corner of Default.aspx.cs but rejects a card across the curve, in either direction", () => {
  const first = { x: 481, y: 205 }, last = { x: 734, y: 475 };
  const corner = { left: 729, right: 1100, top: 69, bottom: 279 };
  const crossing = { left: 600, right: 614, top: 320, bottom: 365 };
  for (const mirror of [false, true]) {
    const [from, to] = mirror ? [last, first] : [first, last];
    expect(comparisonCurve(from, to, mirror, [corner])).toBeDefined();
    expect(comparisonCurve(from, to, mirror, [corner, crossing])).toBeUndefined();
    expect(comparisonCurve({ ...from, y: 350 }, { ...to, y: 350 }, mirror, [crossing])).toBeUndefined();
    expect(comparisonCurve({ ...from, y: to.y }, { ...to, y: from.y }, mirror, [corner])).toBeUndefined();
  }
});

it("unions direct enclosing folder labels and nearby ancestor labels while ignoring distant ancestors", () => {
  const globals = { left: 238, right: 481, top: 174, bottom: 386, width: 243, height: 212 };
  const controller = { left: 734, right: 991, top: 264, bottom: 525, width: 257, height: 261 };
  const appCodeLabel = { left: 238, right: 392, top: 140, bottom: 164, width: 154, height: 24 };
  const nearbyParent = { left: 220, right: 340, top: 108, bottom: 132, width: 120, height: 24 };
  const distantParent = { left: -900, right: -740, top: 60, bottom: 84, width: 160, height: 24 };
  const port = { left: 228, right: 244, top: 210, bottom: 226, width: 16, height: 16 };

  const framed = comparisonSubjectBounds([globals, controller], [appCodeLabel], [nearbyParent, distantParent], [port])!;
  expect(framed.top).toBe(108);
  expect(framed.left).toBe(220);
  expect(framed.right).toBe(991);
  expect(framed.bottom).toBe(525);
});

it("pulls adjacent expanded folder labels (like Portal/Pages +2 files) clear of .row-comparison at 1280 and 834 in LTR and Mirror", () => {
  const globals = { left: 238, right: 481, top: 174, bottom: 386, width: 243, height: 212 };
  const controller = { left: 734, right: 991, top: 264, bottom: 525, width: 257, height: 261 };
  const appCode = { left: 238, right: 392, top: 140, bottom: 164, width: 154, height: 24 };
  // Sibling expanded folder label sitting above Default.aspx.cs in the top safe band.
  const pagesLabel = { left: 729, right: 920, top: 38, bottom: 68, width: 191, height: 30 };
  const farAwayLabel = { left: -2400, right: -2200, top: -900, bottom: -870, width: 200, height: 30 };

  for (const [width, roomHeight, grazingTop] of [
    [1280, 632, 38],
    [834, 620, 38],
    [834, 903, -80]
  ] as const) {
    const room = { width, height: roomHeight };
    const panelHeight = 82;
    const panel = { width: comparisonPanel(room).width, height: panelHeight };
    const panelBottom = 8 + panelHeight;
    const siblingBase = { ...pagesLabel, top: grazingTop, bottom: grazingTop + 30 };
    for (const mirror of [false, true]) {
      const flip = (b: typeof globals) => mirror
        ? { left: -b.right, right: -b.left, top: b.top, bottom: b.bottom, width: b.width, height: b.height }
        : b;
      const base = comparisonSubjectBounds([flip(globals), flip(controller)], [flip(appCode)])!;
      const sibling = flip(siblingBase);
      // Confirm the unadjusted frame would have grazed/crossed the top safe band.
      const beforePose = rowComparisonFrame(base, room, panel, 1.45);
      expect(beforePose.y + sibling.top * beforePose.k).toBeLessThan(panelBottom + 12);

      const framed = comparisonClearanceBounds(base, [sibling, flip(farAwayLabel)], room, panel, 12);
      // Distant label stays excluded while Portal/Pages +2 files is pulled into the union.
      expect(framed.top).toBe(sibling.top);
      expect(framed.left).toBeGreaterThan(-1500);
      for (const ceiling of [1, 1.45]) {
        const pose = rowComparisonFrame(framed, room, panel, ceiling);
        const pagesTop = pose.y + sibling.top * pose.k;
        expect(pagesTop - panelBottom).toBeGreaterThanOrEqual(4);
      }
    }
  }
});
