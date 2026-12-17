import { describe, expect, it } from "vitest";

import {
  computeDirectoryHandleLayout,
  computePinPillPositions,
  DIR_HANDLE_CULL_FONT_PX,
  PIN_PILL_THRESHOLD,
  type DirectoryHandleMetric,
  type PinnedCardMetric
} from "./far-zoom-overlay";

const handle = (overrides: Partial<DirectoryHandleMetric> & { directory: string }): DirectoryHandleMetric => ({
  left: 0,
  top: 0,
  width: 360,
  depth: overrides.directory.split("/").filter(Boolean).length,
  hasPinnedDescendant: false,
  leafWidth: 54,
  controlsNear: 54,
  controlsFar: 28,
  parentCandidates: [],
  ...overrides
});

describe("computeDirectoryHandleLayout", () => {
  it("keeps screen font size monotonically non-decreasing across a smooth zoom sweep from 0.18 to 2.0 and culls safely below 8.4 px", () => {
    const metrics = [handle({ directory: "packages/stored-form/src", width: 800, hasPinnedDescendant: true })];
    let previousFont = 0;
    for (const k of [0.18, 0.25, 0.35, 0.5, 0.7, 0.85, 1.0, 1.4, 2.0]) {
      const [placement] = computeDirectoryHandleLayout(metrics, { x: 0, y: 0, k });
      expect(placement.visible, `visible at k=${k}`).toBe(true);
      expect(placement.screenFontPx, `>= ${DIR_HANDLE_CULL_FONT_PX}px at k=${k}`).toBeGreaterThanOrEqual(DIR_HANDLE_CULL_FONT_PX);
      expect(placement.screenFontPx, `monotonic at k=${k}`).toBeGreaterThanOrEqual(previousFont - 0.15);
      previousFont = placement.screenFontPx;
    }
    const [extreme] = computeDirectoryHandleLayout(metrics, { x: 0, y: 0, k: 0.10 });
    expect(extreme.visible).toBe(false);
  });

  it("drops whole parent path segments cleanly as room narrows and never outputs mid-word fragments", () => {
    const metrics = [
      handle({
        directory: "packages/explorer/src",
        width: 340,
        leafWidth: 40,
        controlsNear: 54,
        controlsFar: 28,
        parentCandidates: [
          { text: "packages/explorer/", width: 128 },
          { text: "\u2026/explorer/", width: 78 }
        ]
      })
    ];
    // Reading scale (k=1, scale=1): room 340 - 40 - 54 - 4 = 242 -> full parent fits.
    expect(computeDirectoryHandleLayout(metrics, { x: 0, y: 0, k: 1 })[0].parentText).toBe("packages/explorer/");
    // Mid zoom (k=0.35, scale=2.02): room 168 - 40 - 28 - 4 = 96 -> only "…/explorer/" fits.
    expect(computeDirectoryHandleLayout(metrics, { x: 0, y: 0, k: 0.35 })[0].parentText).toBe("\u2026/explorer/");
    // Far zoom (k=0.22, scale=3.22): room 105 - 40 - 28 - 4 = 33 -> parent hidden completely, clean leaf only.
    expect(computeDirectoryHandleLayout(metrics, { x: 0, y: 0, k: 0.22 })[0].parentText).toBe("");
  });

  it("culls colliding lower-priority directory handles at far zoom while keeping pinned ancestors visible", () => {
    const outer = handle({ directory: "packages/stored-form", left: 100, top: 100, width: 800, hasPinnedDescendant: true });
    const inner = handle({ directory: "packages/stored-form/src", left: 108, top: 108, width: 360, hasPinnedDescendant: false });
    const placed = computeDirectoryHandleLayout([inner, outer], { x: 0, y: 0, k: 0.25 });
    const byDir = new Map(placed.map(p => [p.directory, p]));
    expect(byDir.get("packages/stored-form")?.visible).toBe(true);
    expect(byDir.get("packages/stored-form/src")?.visible).toBe(false);
  });

  it("culls directory handles that would overlap a screen-space pin pill obstacle", () => {
    const dir = handle({ directory: "packages/generator/src", left: 200, top: 100, width: 600, hasPinnedDescendant: true });
    const [placement] = computeDirectoryHandleLayout(
      [dir],
      { x: 0, y: 0, k: 0.25 },
      [{ left: 45, top: 20, right: 165, bottom: 44 }]
    );
    expect(placement.visible).toBe(false);
  });

  it("never culls handles at reading zoom so every directory remains directly clickable", () => {
    const narrow = handle({ directory: "a/b/c", width: 120, leafWidth: 80 });
    const [placement] = computeDirectoryHandleLayout([narrow], { x: 0, y: 0, k: 1 });
    expect(placement.visible).toBe(true);
    expect(placement.scale).toBe(1);
  });

  it("reserves room for both ancestry controls at near zoom and inline Show/Fold pills at far zoom so the leaf never overflows", () => {
    const withAncestry = handle({
      directory: "tests/integration/programs/typescript/rosetta/expected",
      width: 260,
      leafWidth: 74,
      controlsNear: 54,
      controlsFar: 28,
      joinedWidth: 68,
      parentCandidates: [
        { text: "\u2026/integration/programs/typescript/rosetta/", width: 150 },
        { text: "\u2026/rosetta/", width: 70 }
      ]
    });
    // Near zoom (scale=1): 260 - 74 - 54 - 6 = 126 -> 150 does NOT fit, so steps down cleanly to 70 ("…/rosetta/").
    const [near] = computeDirectoryHandleLayout([withAncestry], { x: 0, y: 0, k: 1 });
    expect(near.parentText).toBe("\u2026/rosetta/");

    // Far zoom (k=0.45, scale=1.58): rowRoom = 164.6; baseControls=28, leaf=74, joined=68 -> 164.6 - 28 - 74 - 68 - 2 < 0 (joined yields);
    // at wider strip (width=420, rowRoom=265.8), inline joined fits (265.8 - 28 - 74 - 68 - 2 = 93.8 > 0), reserving 68+4=72 -> parentRoom = 265.8 - 74 - 100 - 6 = 85.8 -> picks 70, NOT 150.
    const wideWithJoined = { ...withAncestry, width: 420 };
    const [far] = computeDirectoryHandleLayout([wideWithJoined], { x: 0, y: 0, k: 0.45 });
    expect(far.farChrome).toBe(true);
    expect(far.parentText).toBe("\u2026/rosetta/");
  });
});

describe("computePinPillPositions", () => {
  const frame = { width: 1440, height: 900 };
  const safe = { left: 260, top: 72, right: 1420, bottom: 820 };
  const pin = (id: string, left: number, top: number, isPrimary = false): PinnedCardMetric => ({
    id,
    label: id.split("/").pop()!,
    bounds: { left, top, right: left + 320, bottom: top + 200, width: 320, height: 200 },
    isPrimary,
    estimatedPillWidth: 110
  });

  it("stays empty at reading scale and shows crisp clamped pills below PIN_PILL_THRESHOLD", () => {
    const pins = [pin("a/headCheck.ts", 200, 100, true)];
    expect(PIN_PILL_THRESHOLD).toBe(0.65);
    expect(computePinPillPositions(pins, { x: 0, y: 0, k: PIN_PILL_THRESHOLD }, frame, safe)).toEqual([]);
    expect(computePinPillPositions(pins, { x: 0, y: 0, k: 0.75 }, frame, safe)).toEqual([]);
    const shown = computePinPillPositions(pins, { x: 300, y: 120, k: 0.3 }, frame, safe);
    expect(shown).toHaveLength(1);
    expect(shown[0].left).toBeGreaterThanOrEqual(safe.left);
    expect(shown[0].top).toBeGreaterThanOrEqual(safe.top);
  });

  it("nudges colliding pills apart vertically so adjacent pinned cards never stack pills on top of each other", () => {
    const pins = [pin("a/one.ts", 400, 300, true), pin("a/two.ts", 410, 305, false)];
    const shown = computePinPillPositions(pins, { x: 200, y: 100, k: 0.25 }, frame, safe);
    expect(shown).toHaveLength(2);
    expect(Math.abs(shown[0].top - shown[1].top)).toBeGreaterThanOrEqual(24);
  });

  it("places a pin pill cleanly above its card's top border when viewport headroom allows", () => {
    const pins = [pin("Gateway/Controllers/PaymentsController.cs", 400, 400, true)];
    const camera = { x: 200, y: 100, k: 0.5 };
    const cardTop = camera.y + 400 * camera.k;
    const [placed] = computePinPillPositions(pins, camera, frame, safe);
    expect(placed.top + 24).toBeLessThan(cardTop);
  });
});
