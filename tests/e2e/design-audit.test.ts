import { describe, expect, it } from "vitest";

import {
  checkSafeAreaContainment,
  colorDistance,
  evaluateCardWhitespace,
  evaluateDirectoryHandles,
  evaluatePinSalience,
  findMidWordBreak,
  findProseHygieneIssues,
  overlapsAmong,
  parseSpreadRingPx,
  textOverShapes,
  type CardVisualProfile,
  type DirectoryHandleMetric,
  type Outline,
  type TextBox
} from "./design-audit";

/**
 * The collision judge of the browser specs: about fifteen of them expect it to find nothing among a view's text boxes,
 * so a judge that always found nothing would pass them all. These cases make sure it finds a real collision, ignores
 * a touch within the tolerance, and ranks the worst first (the gap found on 2026-11-05).
 */
const box = (text: string, x: number, y: number, w: number, h: number): TextBox => ({ text, tag: "span", x, y, w, h });

describe("overlapsAmong", () => {
  it("reports two boxes that overlap past the tolerance, with the overlapping area", () => {
    const a = box("name", 0, 0, 100, 20), b = box("path", 60, 10, 100, 20);
    const found = overlapsAmong([a, b]);
    expect(found).toHaveLength(1);
    expect(found[0].a).toBe(a);
    expect(found[0].b).toBe(b);
    // 40 px wide by 10 px tall, less the one-pixel tolerance on each side.
    expect(found[0].area).toBe(39 * 9);
  });

  it("ignores boxes that are apart, that touch, or that overlap within the tolerance", () => {
    const left = box("left", 0, 0, 50, 20);
    expect(overlapsAmong([left, box("apart", 80, 0, 50, 20)])).toEqual([]);
    expect(overlapsAmong([left, box("touching", 50, 0, 50, 20)])).toEqual([]);
    expect(overlapsAmong([left, box("within tolerance", 49, 0, 50, 20)])).toEqual([]);
    expect(overlapsAmong([left, box("within a wider tolerance", 47, 0, 50, 20)], 3)).toEqual([]);
    expect(overlapsAmong([left, box("past a wider tolerance", 46, 0, 50, 20)], 3)).toHaveLength(1);
  });

  it("ranks the largest collision first among many boxes", () => {
    const base = box("base", 0, 0, 100, 100);
    const small = box("small", 90, 90, 20, 20), large = box("large", 50, 50, 100, 100), away = box("away", 500, 500, 10, 10);
    const found = overlapsAmong([base, small, large, away]);
    // base and large share 49 × 49, small sits inside large for 19 × 19, and base and small share 9 × 9.
    expect(found.map(overlap => [overlap.a.text, overlap.b.text])).toEqual([["base", "large"], ["small", "large"], ["base", "small"]]);
    expect(found[0].area).toBeGreaterThan(found[1].area);
    expect(found[1].area).toBeGreaterThan(found[2].area);
  });
});

/**
 * The World Map's judge of words drawn across a piece (2026-11-12): a newcomer found every piece's second line struck
 * through by the piece's own edges, which no comparison of text with text could see.
 */
describe("textOverShapes", () => {
  const owned = (text: string, owner: string, x: number, y: number, w: number, h: number): TextBox => ({ ...box(text, x, y, w, h), owner });
  // A diamond, as a lid is drawn at an angle: corners at (50, 0), (100, 25), (50, 50) and (0, 25).
  const lid = (owner: string): Outline => ({ owner, points: [[50, 0], [100, 25], [50, 50], [0, 25]] });

  it("finds a text an edge passes through, and says whether the shape is the text's own", () => {
    const found = textOverShapes([owned("workflow", "ci", 30, 2, 40, 12)], [lid("ci"), lid("other")]);
    expect(found.map(strike => [strike.text.text, strike.outline.owner, strike.own])).toEqual([["workflow", "ci", true], ["workflow", "other", false]]);
  });

  it("finds a text lying wholly on a face, where no edge reaches it", () => {
    expect(textOverShapes([owned("files", "a", 40, 20, 20, 10)], [lid("a")])).toHaveLength(1);
  });

  it("finds a shape wholly inside a text's box", () => {
    expect(textOverShapes([owned("long words", "b", -10, -10, 200, 80)], [lid("a")])).toHaveLength(1);
  });

  it("ignores a text above the shape, one that touches a corner within the tolerance, and one beside it", () => {
    expect(textOverShapes([owned("name", "a", 30, -15, 40, 14)], [lid("a")])).toEqual([]);
    // Half a pixel over the top corner, within the one-pixel tolerance.
    expect(textOverShapes([owned("touch", "a", 30, -13.5, 40, 14)], [lid("a")])).toEqual([]);
    expect(textOverShapes([owned("beside", "a", 101, 20, 40, 10)], [lid("a")])).toEqual([]);
  });

  it("counts a shape once for a text however many of its owner's faces meet it", () => {
    const faces: Outline[] = [lid("a"), { owner: "a", points: [[0, 25], [50, 50], [50, 80], [0, 55]] }];
    expect(textOverShapes([owned("files", "a", 30, 40, 40, 12)], faces)).toHaveLength(1);
  });
});

describe("checkSafeAreaContainment", () => {
  const safe = { left: 260, top: 64, right: 1440, bottom: 830 };

  it("passes cards (including outer backing rings) inside the safe viewport", () => {
    expect(checkSafeAreaContainment(safe, [
      { id: "storedForm.ts", rect: { left: 300, top: 80, right: 450, bottom: 300 }, outerRect: { left: 290, top: 70, right: 460, bottom: 310 } }
    ])).toEqual([]);
  });

  it("flags cards or external rings clipped under #search-bar, behind .perspective-controls, or off-screen", () => {
    const found = checkSafeAreaContainment(safe, [
      { id: "storedForm.ts", rect: { left: 300, top: 66, right: 450, bottom: 300 }, outerRect: { left: 300, top: 52, right: 450, bottom: 300 } },
      { id: "headCheck.ts", rect: { left: 700, top: 760, right: 900, bottom: 860 } },
      { id: "document.ts", rect: { left: 220, top: 200, right: 350, bottom: 400 } }
    ]);
    expect(found.map(v => [v.id, v.edge, v.clippedPx])).toEqual([
      ["document.ts", "left", 40],
      ["headCheck.ts", "bottom", 30],
      ["storedForm.ts", "top", 12]
    ]);
  });
});

describe("evaluatePinSalience & parseSpreadRingPx", () => {
  it("parses solid/translucent spread rings and ignores blur glows and inset shadows", () => {
    const rings = parseSpreadRingPx("rgb(255, 255, 255) 0px 0px 0px 1px, rgba(56, 189, 248, 0.4) 0px 0px 8px 0px, inset rgb(169, 94, 201) 3px 0px 0px 0px");
    expect(rings).toHaveLength(1);
    expect(rings[0].spreadPx).toBeCloseTo(1, 5);
    const faint = parseSpreadRingPx("rgba(255, 255, 255, 0.4) 0px 0px 0px 2px");
    expect(faint[0].spreadPx).toBeCloseTo(0.8, 5);
    expect(colorDistance("rgb(255, 255, 255)", "rgb(63, 63, 70)")).toBeGreaterThan(250);
  });

  it("fails a sub-pixel overview pin ring and passes a crisp ring, pill badge, or distinct fill", () => {
    const unpinned: CardVisualProfile = {
      id: "neighbor.ts", pinned: false, testBacked: true, docBacked: true, scale: 0.35,
      distinctRingScreenPx: 0, borderColor: "rgb(63, 63, 70)", backgroundColor: "rgb(35, 35, 38)", hasVisiblePinMarker: false
    };
    const invisiblePin: CardVisualProfile = { ...unpinned, id: "export.ts", pinned: true, distinctRingScreenPx: 0.35 };
    const crispRingPin: CardVisualProfile = { ...unpinned, id: "storedForm.ts", pinned: true, distinctRingScreenPx: 2.5 };
    const pillPin: CardVisualProfile = { ...unpinned, id: "headCheck.ts", pinned: true, distinctRingScreenPx: 0, hasVisiblePinMarker: true };
    const results = evaluatePinSalience([invisiblePin, crispRingPin, pillPin], [unpinned]);
    expect(results.map(r => [r.id, r.salient])).toEqual([
      ["export.ts", false],
      ["storedForm.ts", true],
      ["headCheck.ts", true]
    ]);
    expect(results[0].reason).toContain("0.35 screen px");
  });
});

describe("findProseHygieneIssues", () => {
  it("flags raw JSDoc inline tags and four-dot truncations while passing clean prose and normal ellipses", () => {
    const issues = findProseHygieneIssues([
      { owner: "export.ts:writeLiveDocs", text: "Writes {@link StoredFile} and {@see ExportLocation} under location...." },
      { owner: "export.ts:other", text: "Ends with period plus unicode ellipsis.…" },
      { owner: "clean.ts:ok", text: "Clean description ending with a normal ellipsis…" },
      { owner: "clean.ts:dots", text: "Normal three dots... and code {foo: 1}." }
    ]);
    expect(issues.map(i => [i.owner, i.kind, i.match])).toEqual([
      ["export.ts:writeLiveDocs", "raw-jsdoc-tag", "{@link StoredFile}"],
      ["export.ts:writeLiveDocs", "raw-jsdoc-tag", "{@see ExportLocation}"],
      ["export.ts:writeLiveDocs", "four-dot-truncation", "...."],
      ["export.ts:other", "four-dot-truncation", ".…"]
    ]);
  });
});

describe("evaluateDirectoryHandles", () => {
  it("catches colliding handles (pacsrc) and microscopic handles (< 8 px)", () => {
    const handles: DirectoryHandleMetric[] = [
      { directory: "packages", text: "packages", box: box("packages", 100, 50, 50, 12), renderedFontPx: 11 },
      { directory: "packages/src", text: "src", box: box("src", 130, 50, 24, 12), renderedFontPx: 11 },
      { directory: "docs/architecture", text: "architecture", box: box("architecture", 300, 50, 40, 6), renderedFontPx: 4.6 }
    ];
    const result = evaluateDirectoryHandles(handles, 8);
    expect(result.overlaps).toHaveLength(1);
    expect([result.overlaps[0].a.text, result.overlaps[0].b.text]).toEqual(["packages", "src"]);
    expect(result.microscopic.map(h => h.directory)).toEqual(["docs/architecture"]);
  });
});

describe("card layout hygiene (whitespace & mid-word breaks)", () => {
  it("flags cards with excessive empty area and passes populated cards", () => {
    const issues = evaluateCardWhitespace([
      { id: "storedForm.ts", cardArea: 10000, contentArea: 2000, cardWidth: 100, cardHeight: 100 },
      { id: "populated.ts", cardArea: 10000, contentArea: 6500, cardWidth: 100, cardHeight: 100 }
    ], 0.72);
    expect(issues.map(i => i.id)).toEqual(["storedForm.ts"]);
    expect(issues[0].emptyRatio).toBe(0.8);
  });

  it("flags mid-word wraps while permitting camelCase, hyphen, dot, and slash seams", () => {
    expect(findMidWordBreak(["stored", "Form.bl", "ind.test", ".ts"])).toEqual(["Form.bl", "ind.test"]);
    expect(findMidWordBreak(["packages/", "head", "Check.ts"])).toBeNull();
    expect(findMidWordBreak(["branch-", "renderer.", "ts"])).toBeNull();
  });
});
