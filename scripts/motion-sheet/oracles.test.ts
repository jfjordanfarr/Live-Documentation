import { describe, expect, it } from "vitest";

import {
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
