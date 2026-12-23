import { describe, expect, it } from "vitest";

import {
  activeWheelGap,
  checkRealClockBudget,
  checkScaleMonotonicity,
  checkSubjectContinuity,
  checkVanishingEssentials,
  checkWireAttachment,
  evaluateSteppedOracles,
  type FrameCardTelemetry,
  type FrameTelemetry
} from "./oracles";

const SAFE = { left: 260, top: 64, right: 1440, bottom: 830 };

const card = (overrides: Partial<FrameCardTelemetry> = {}): FrameCardTelemetry => ({
  id: "export.ts",
  pinned: true,
  focused: false,
  testBacked: true,
  onScreen: true,
  rect: { left: 500, top: 200, right: 740, bottom: 480 },
  titleVisible: true,
  titlePx: 15,
  dualTitleOverlap: false,
  symbolPx: 12,
  dotPx: 10,
  hasDescriptionNodes: true,
  descriptionVisible: true,
  testRingClipped: false,
  intraCardOverlap: null,
  ...overrides
});

const frame = (n: number, at: number, cameraScale: number, cards: FrameCardTelemetry[], wires: FrameTelemetry["wires"] = []): FrameTelemetry => ({
  frame: n,
  at,
  cameraScale,
  safeViewport: SAFE,
  cards,
  wires
});

describe("checkScaleMonotonicity", () => {
  it("passes pure-GPU proportional scaling and constant-size screen-space far-zoom pills", () => {
    const proportional = [
      frame(1, 0, 1.0, [card({ titlePx: 15, symbolPx: 12, dotPx: 10 })]),
      frame(2, 16, 0.8, [card({ titlePx: 12, symbolPx: 9.6, dotPx: 8 })]),
      frame(3, 32, 0.4, [card({ titlePx: 11, symbolPx: null, dotPx: null })]),
      // Constant-size screen-space pill stays 11 px while zooming further out to 0.25.
      frame(4, 48, 0.25, [card({ titlePx: 11, symbolPx: null, dotPx: null })])
    ];
    expect(checkScaleMonotonicity(proportional).passed).toBe(true);
  });

  it("flags backwards LOOK_SCALES inflation on zoom-out (+83%) and shrink on zoom-in (−45%)", () => {
    const zoomOut = [
      frame(1, 0, 1.007, [card({ titlePx: 15.1, symbolPx: 12.7, dotPx: 14.1 })]),
      frame(2, 16, 0.839, [card({ titlePx: 27.7, symbolPx: 23.3, dotPx: 22.7 })])
    ];
    const outVerdict = checkScaleMonotonicity(zoomOut);
    expect(outVerdict.passed).toBe(false);
    expect(outVerdict.metrics.worstDeltaPct).toBe(83);
    expect(outVerdict.violations.length).toBe(3);

    const zoomIn = [
      frame(1, 0, 0.579, [card({ titlePx: 19.1, symbolPx: 16.1, dotPx: 15.6 })]),
      frame(2, 16, 0.694, [card({ titlePx: 10.4, symbolPx: 8.8, dotPx: 9.7 })])
    ];
    const inVerdict = checkScaleMonotonicity(zoomIn);
    expect(inVerdict.passed).toBe(false);
    expect(inVerdict.metrics.worstDeltaPct).toBe(-46);
  });
});

describe("checkVanishingEssentials", () => {
  it("passes clean frames, including intentional end-of-transition description fade-out", () => {
    const frames = [
      frame(1, 0, 1.0, [card({ descriptionVisible: true })]),
      frame(2, 16, 0.7, [card({ descriptionVisible: true })]),
      frame(3, 32, 0.4, [card({ descriptionVisible: false })])
    ];
    expect(checkVanishingEssentials(frames).passed).toBe(true);
  });

  it("requires an arriving filename to keep pace with its card until both are visible", () => {
    const entering = (cardOpacity: number, titleOpacity = cardOpacity) =>
      card({ cardOpacity, titleOpacity, titleVisible: titleOpacity >= 0.35 });
    const sequence = (...cards: FrameCardTelemetry[]) => [
      frame(1, 0, 1, []), ...cards.map((c, i) => frame(i + 2, (i + 1) * 32, 1, [c]))
    ];
    expect(checkVanishingEssentials(sequence(entering(0), entering(0.1), entering(0.35), entering(1))).passed).toBe(true);
    for (const failed of [
      sequence(entering(0.2, 0.1), entering(1)),
      sequence(entering(0.35, 0.34), entering(1)),
      sequence(entering(0.2), entering(0.1), entering(1)),
      sequence(entering(1), entering(0.3), entering(1)),
      sequence(entering(0.1), entering(0.2)),
      [frame(1, 0, 1, [entering(0.2)]), frame(2, 32, 1, [entering(1)])]
    ]) {
      expect(checkVanishingEssentials(failed).metrics.missingTitleFrames).toBeGreaterThan(0);
    }
  });

  it("lets a filename fade out with its card, and no sooner", () => {
    const fading = (cardOpacity: number, titleOpacity = cardOpacity) =>
      card({ cardOpacity, titleOpacity, titleVisible: titleOpacity >= 0.35 });
    const sequence = (...cards: FrameCardTelemetry[]) => [
      ...cards.map((c, i) => frame(i + 1, i * 32, 1, [c])), frame(cards.length + 1, cards.length * 32, 1, [])
    ];
    expect(checkVanishingEssentials(sequence(fading(1), fading(0.6), fading(0.3), fading(0.1))).passed).toBe(true);
    for (const failed of [
      sequence(fading(1), fading(0.6, 0.3)),
      sequence(fading(1), fading(0.3, 0.2)),
      sequence(fading(1), fading(0.1), fading(0.3)),
      [frame(1, 0, 1, [fading(1)]), frame(2, 32, 1, [fading(0.3)])]
    ]) {
      expect(checkVanishingEssentials(failed).metrics.missingTitleFrames).toBeGreaterThan(0);
    }
  });

  it("flags vanished filenames, blank description blinks, clipped test-backed rings, dual-title ghosts, and intra-card collisions", () => {
    const frames = [
      frame(1, 0, 0.8, [card({ descriptionVisible: true })]),
      frame(2, 48, 0.9, [card({
        titleVisible: false,
        descriptionVisible: false,
        testRingClipped: true,
        dualTitleOverlap: true,
        intraCardOverlap: { a: "FileRows", b: "+11 connected", area: 120 }
      })]),
      frame(3, 96, 1.0, [card({ descriptionVisible: true })])
    ];
    const verdict = checkVanishingEssentials(frames);
    expect(verdict.passed).toBe(false);
    expect(verdict.metrics).toMatchObject({
      missingTitleFrames: 1,
      blankDescBlinks: 1,
      clippedRingFrames: 1,
      dualTitleFrames: 1,
      intraOverlapFrames: 1
    });
    expect(verdict.violations).toHaveLength(5);
  });
});

describe("checkWireAttachment", () => {
  it("passes wires attached within 3 px and flags detached snapping wires", () => {
    const clean = [frame(1, 0, 1, [card()], [{ key: "a->b", sourceId: "a", targetId: "b", maxGapPx: 1.8 }])];
    expect(checkWireAttachment(clean, 3).passed).toBe(true);

    const detached = [
      frame(1, 0, 0.6, [card()], [{ key: "a->b", sourceId: "a", targetId: "b", maxGapPx: 0.4 }]),
      frame(2, 16, 0.7, [card()], [{ key: "a->b", sourceId: "a", targetId: "b", maxGapPx: 42.5 }]),
      frame(3, 208, 0.7, [card()], [{ key: "a->b", sourceId: "a", targetId: "b", maxGapPx: 0.2 }])
    ];
    const verdict = checkWireAttachment(detached, 3);
    expect(verdict.passed).toBe(false);
    expect(verdict.metrics.worstGapPx).toBe(42.5);
    expect(verdict.metrics.affectedFrames).toBe(1);
  });
});

describe("checkSubjectContinuity", () => {
  it("passes when the subject stands inside the safe viewport and fails when stranded off-screen", () => {
    const good = [frame(1, 0, 1.0, [card({ id: "headCheck.ts", focused: true, rect: { left: 600, top: 200, right: 860, bottom: 500 } })])];
    expect(checkSubjectContinuity(good, "headCheck.ts").passed).toBe(true);

    const stranded = [frame(1, 0, 1.45, [card({ id: "headCheck.ts", focused: true, rect: { left: 1600, top: 920, right: 1900, bottom: 1300 } })])];
    const verdict = checkSubjectContinuity(stranded, "headCheck.ts");
    expect(verdict.passed).toBe(false);
    expect(verdict.metrics.visibleFraction).toBe(0);
  });
});

describe("checkRealClockBudget & evaluateSteppedOracles", () => {
  it("discounts only promptly drawn frames stopped together at a wheel limit", () => {
    const pictures = [50, 550, 720];
    const stopped = Array.from({ length: 21 }, (_, i) => ({
      drawn: 60 + i * 20, idleAtLimit: "same pose", cardsMoved: 0, cardsEntered: 0
    }));
    expect(activeWheelGap(pictures, stopped)).toBe(170);
    expect(activeWheelGap(pictures, [])).toBe(500);
    expect(activeWheelGap(pictures, stopped.filter((_, i) => i < 2 || i > 17))).toBe(440);
    expect(activeWheelGap(pictures, stopped.map((f, i) => i % 2 ? {} : f))).toBe(500);
    expect(activeWheelGap(pictures, stopped.map(f => ({ ...f, idleAtLimit: undefined })))).toBe(500);
    expect(activeWheelGap(pictures, stopped.map(f => ({ ...f, idleAtLimit: String(f.drawn) })))).toBe(500);
    expect(activeWheelGap(pictures, stopped.map(f => ({ ...f, cardsMoved: 1 })))).toBe(500);
    expect(activeWheelGap(pictures, [...stopped, { drawn: 545 }])).toBe(170);
    expect(activeWheelGap([50, 670], stopped)).toBe(220);
  });

  it("flags > 200 ms long tasks and frame gaps at 1x CPU", () => {
    expect(checkRealClockBudget([[100, 85], [300, 140]], 48).passed).toBe(true);
    const bad = checkRealClockBudget([[120, 784], [950, 441]], 520);
    expect(bad.passed).toBe(false);
    expect(bad.metrics.longestTaskMs).toBe(784);
    expect(bad.metrics.overBudgetTasks).toBe(2);
  });

  it("rolls up stepped verdicts into a single report", () => {
    const report = evaluateSteppedOracles([
      frame(1, 0, 1.0, [card({ id: "headCheck.ts", focused: true })]),
      frame(2, 16, 0.8, [card({ id: "headCheck.ts", focused: true, titlePx: 12, symbolPx: 9.6, dotPx: 8 })])
    ], { checkSubject: true, subjectId: "headCheck.ts" });
    expect(report.passed).toBe(true);
    expect(report.verdicts).toHaveLength(4);
    expect(report.summaryLine).toContain("PASS");
  });
});
