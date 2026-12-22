/** Keep screen-space labels attached, legible and clear of other labels and wires as the camera moves. */
import { describe, expect, it } from "vitest";

import {
  computeDirectoryHandleLayout,
  computeDirectoryPillPositions,
  computePinPillPositions,
  DIR_HANDLE_CULL_FONT_PX,
  DIR_PILL_MAX_COUNT,
  DIR_PILL_SOCKET_MARGIN_X,
  directoryPillLabels,
  nextDirectoryHudMode,
  nextSchematicLod,
  parseContourPath,
  parseWireSegments,
  PIN_PILL_THRESHOLD,
  projectAvoidBox,
  SCHEMATIC_LOD_EXIT_SCALE,
  type DirectoryHandleMetric,
  type PinnedCardMetric,
  type ScreenBox,
  type ScreenPoint,
  type ScreenSegment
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
  it("keeps screen font size monotonically non-decreasing across a smooth zoom sweep from 0.21 to 2.0 and culls safely below 8.4 px", () => {
    const metrics = [handle({ directory: "packages/stored-form/src", width: 800, hasPinnedDescendant: true })];
    let previousFont = 0;
    for (const k of [0.21, 0.25, 0.35, 0.5, 0.7, 0.85, 1.0, 1.4, 2.0]) {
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
    // Mid zoom (k=0.35, scale≈2.10) leaves room for just "…/explorer/" before the leaf.
    expect(computeDirectoryHandleLayout(metrics, { x: 0, y: 0, k: 0.35 })[0].parentText).toBe("\u2026/explorer/");
    // At k=0.22 the row uses the whole height of the strip and only the leaf fits.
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

  it("keeps a small folder's name and lets its hidden files' marks go when the line cannot hold both", () => {
    const small = handle({ directory: "a/history", width: 440, leafWidth: 74, controlsFar: 92, marksFar: 64 });
    const camera = { x: 0, y: 0, k: 0.26 };
    expect(computeDirectoryHandleLayout([small], camera)[0].visible).toBe(true);
    expect(computeDirectoryHandleLayout([{ ...small, width: 240 }], camera)[0].visible).toBe(false);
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
    expect(near.joinedHidden).toBe(false);

    // At 11 px the 260-unit strip holds the leaf, the 420-unit strip adds Show/Fold and
    // the 520-unit strip has room for the nearest parent segment as well.
    const [narrowFar] = computeDirectoryHandleLayout([withAncestry], { x: 0, y: 0, k: 0.38 });
    expect(narrowFar.farChrome).toBe(true);
    expect(narrowFar.joinedHidden).toBe(true);

    const [withButton] = computeDirectoryHandleLayout([{ ...withAncestry, width: 420 }], { x: 0, y: 0, k: 0.38 });
    expect(withButton.screenFontPx).toBeGreaterThanOrEqual(11);
    expect(withButton.visible).toBe(true);
    expect(withButton.joinedHidden).toBe(false);
    expect(withButton.parentText).toBe("");

    const wideWithJoined = { ...withAncestry, width: 520 };
    const [far] = computeDirectoryHandleLayout([wideWithJoined], { x: 0, y: 0, k: 0.38 });
    expect(far.farChrome).toBe(true);
    expect(far.joinedHidden).toBe(false);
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

  it("dodges an unpinned schematic card immediately above the pinned card and avoids sibling cards", () => {
    const camera = { x: 0, y: 0, k: 0.25 };
    // Pinned card projected to x760..840, y166..301 (matching `export.ts` in Structure Fit).
    const pins: PinnedCardMetric[] = [{
      id: "packages/engine/src/export.ts",
      label: "export.ts",
      bounds: { left: 3040, top: 664, right: 3360, bottom: 1204, width: 320, height: 540 },
      isPrimary: true,
      estimatedPillWidth: 80
    }];
    // Unpinned card sitting flush above `export.ts` (x760..840, y130..162, plus 6 px socket margin).
    const blocker: ScreenBox = projectAvoidBox(
      { left: 3040, top: 520, right: 3360, bottom: 648, width: 320, height: 128 },
      camera,
      DIR_PILL_SOCKET_MARGIN_X
    );
    const [placed] = computePinPillPositions(pins, camera, frame, safe, [], [blocker]);
    const pillBox: ScreenBox = { left: placed.left, top: placed.top, right: placed.left + placed.width, bottom: placed.top + 24 };
    const overlapsBlocker = pillBox.left < blocker.right && pillBox.right > blocker.left && pillBox.top < blocker.bottom && pillBox.bottom > blocker.top;
    expect(overlapsBlocker).toBe(false);
    // When forced below/above beyond the default socket-margin clearance, a short hairline tether connects back to the card.
    const aboveOrBelow = pillBox.bottom <= 166 || pillBox.top >= 301 || pillBox.right <= 760 || pillBox.left >= 840;
    expect(aboveOrBelow).toBe(true);
    if (pillBox.bottom < 155) {
      expect(placed.tether).toBeDefined();
      expect(placed.tether!.y2).toBeCloseTo(166, 0);
    }
  });

  it("emits a hairline tether when forced to jump past a card directly above with all closer sides blocked", () => {
    const camera = { x: 0, y: 0, k: 0.25 };
    const pins: PinnedCardMetric[] = [{
      id: "packages/engine/src/export.ts",
      label: "export.ts",
      bounds: { left: 2000, top: 1000, right: 2320, bottom: 1320, width: 320, height: 320 }, // screen x500..580, y250..330
      isPrimary: true,
      estimatedPillWidth: 80
    }];
    const secondary: ScreenBox[] = [
      { left: 490, top: 224, right: 590, bottom: 248 }, // thin card directly above (24 px tall)
      { left: 480, top: 332, right: 600, bottom: 420 }, // blocked below
      { left: 390, top: 200, right: 496, bottom: 360 }, // blocked left
      { left: 584, top: 200, right: 700, bottom: 360 }  // blocked right
    ];
    const [placed] = computePinPillPositions(pins, camera, frame, safe, [], secondary);
    expect(placed.top + 24).toBeLessThanOrEqual(224);
    expect(placed.tether).toBeDefined();
    expect(placed.tether!.y1).toBeCloseTo(placed.top + 24, 0);
    expect(placed.tether!.y2).toBeCloseTo(250, 0);
  });

  it("preserves clearance from pinned cards ahead of unpinned cards and avoids wire segments", () => {
    const camera = { x: 0, y: 0, k: 0.25 };
    const pins: PinnedCardMetric[] = [{
      id: "a/target.ts",
      label: "target.ts",
      bounds: { left: 2000, top: 1000, right: 2320, bottom: 1200, width: 320, height: 200 }, // screen x500..580, y250..300
      isPrimary: true,
      estimatedPillWidth: 80
    }];
    // Another pinned card occupies the slot above; a wire cuts through the below slot; right flank is clear.
    const pinnedAbove: ScreenBox = { left: 480, top: 200, right: 600, bottom: 248 };
    const wireBelow: ScreenSegment = { x1: 480, y1: 314, x2: 600, y2: 314 };
    const [placed] = computePinPillPositions(pins, camera, frame, safe, [pinnedAbove], [], [wireBelow]);
    const pillBox: ScreenBox = { left: placed.left, top: placed.top, right: placed.left + placed.width, bottom: placed.top + 24 };
    const hitsPinned = pillBox.left < pinnedAbove.right && pillBox.right > pinnedAbove.left && pillBox.top < pinnedAbove.bottom && pillBox.bottom > pinnedAbove.top;
    const hitsWire = pillBox.top <= 314 && pillBox.bottom >= 314 && pillBox.right >= 480 && pillBox.left <= 600;
    expect(hitsPinned).toBe(false);
    expect(hitsWire).toBe(false);
    // The preferred 24 px slot sits at y222..246. A horizontal wire exactly touching
    // its 2 px clearance still blocks it. A wire just outside that box does not.
    const topFor = (y: number) => computePinPillPositions(pins, camera, frame, safe, [], [], [
      { x1: 600, y1: y, x2: 480, y2: y }
    ])[0].top;
    expect(topFor(220)).not.toBe(222);
    expect(topFor(248)).not.toBe(222);
    expect(topFor(219.999)).toBe(222);
    expect(topFor(248.001)).toBe(222);
  });

  it("places an active schematic subject pill inside its vacant schematic header and stays active across the 0.65..0.67 exit band", () => {
    const subject: PinnedCardMetric = {
      id: "packages/generator/src/generator.ts",
      label: "generator.ts",
      bounds: { left: 1000, top: 400, right: 1520, bottom: 720, width: 520, height: 320 },
      isPrimary: true,
      isSubjectOnly: true,
      estimatedPillWidth: 88
    };
    const [arrival] = computePinPillPositions([subject], { x: 0, y: 0, k: 0.48 }, frame, safe, [], [], [], true);
    expect(arrival.left).toBeGreaterThanOrEqual(480);
    expect(arrival.left + arrival.width).toBeLessThanOrEqual(730);
    expect(arrival.top).toBeGreaterThanOrEqual(192);
    expect(arrival.top + 24).toBeLessThanOrEqual(230);
    expect(arrival.tether).toBeUndefined();
    // Inside the 0.65..0.67 schematic hysteresis exit band, schematicActive keeps the pill mounted (zero dead zone).
    const exitBand = computePinPillPositions([subject], { x: 0, y: 0, k: 0.66 }, frame, safe, [], [], [], true);
    expect(exitBand).toHaveLength(1);
    expect(computePinPillPositions([subject], { x: 0, y: 0, k: 0.66 }, frame, safe, [], [], [], false)).toEqual([]);
  });

  it("prefers the card's own vacant schematic header when every external slot hits a wire bundle or needs a folder-crossing tether", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    const card: PinnedCardMetric = {
      id: "packages/engine/src/live-docs/export.ts",
      label: "export.ts",
      bounds: { left: 2720, top: 1830, right: 3120, bottom: 2500, width: 400, height: 670 }, // screen x544..624, y366..500 (80x134)
      isPrimary: true,
      estimatedPillWidth: 78
    };
    const ownAvoid = projectAvoidBox(card.bounds, camera, DIR_PILL_SOCKET_MARGIN_X);
    const secondary: ScreenBox[] = [
      { left: 538, top: 340, right: 630, bottom: 363 }, // card directly above
      { left: 538, top: 504, right: 630, bottom: 536 }, // collapsed folder directly below
      { left: 430, top: 340, right: 532, bottom: 520 }, // card on left
      { left: 646, top: 340, right: 740, bottom: 472 }  // card on upper right
    ];
    // Dense wire bundle running right through the only open lower-right slot (y474..510).
    const wires: ScreenSegment[] = [
      { x1: 626, y1: 482, x2: 760, y2: 482 },
      { x1: 626, y1: 488, x2: 760, y2: 488 },
      { x1: 626, y1: 494, x2: 760, y2: 494 }
    ];
    const [placed] = computePinPillPositions([card], camera, frame, safe, [ownAvoid], secondary, wires, true);
    expect(placed.left).toBeGreaterThanOrEqual(540);
    expect(placed.left + placed.width).toBeLessThanOrEqual(628);
    expect(placed.top).toBeGreaterThanOrEqual(366);
    expect(placed.top + 24).toBeLessThanOrEqual(410);
    expect(placed.tether).toBeUndefined();
    expect(placed.internal).toBe(true);
  });

  it("keeps a tall narrow pin's name inside its head when the compact name fits between socket margins", () => {
    const card: PinnedCardMetric = {
      id: "client/palette.ts", label: "palette.ts", isPrimary: true,
      bounds: { left: 3000, top: 1000, right: 3355, bottom: 3049, width: 355, height: 2049 },
      estimatedPillWidth: 79, estimatedInternalPillWidth: 58
    };
    const [title] = computePinPillPositions([card], { x: 0, y: 0, k: 0.21 }, frame, safe, [], [], [], true);
    expect(title.internal).toBe(true);
    expect(title.top).toBeGreaterThanOrEqual(210);
    expect(title.top).toBeLessThanOrEqual(216);
  });

  it("rejects internal pin-pill placements that touch left/right socket rails and uses the compact internal width to stay clear", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    // Card at screen x544..623, y318..452 (79x134) matching export.ts in 02-fit.
    const toMap = (left: number, top: number, right: number, bottom: number) => ({
      left: left / 0.2,
      top: top / 0.2,
      right: right / 0.2,
      bottom: bottom / 0.2,
      width: (right - left) / 0.2,
      height: (bottom - top) / 0.2
    });
    const socketRows = [338, 349, 360, 368, 379, 390, 401, 412, 423, 434];
    const sockets = [
      toMap(621.8, 321, 623.8, 323), // outbound hub near top-right corner
      ...socketRows.flatMap(y => [toMap(546.8, y, 548.8, y + 2), toMap(618.2, y, 620.2, y + 2)])
    ];
    const surround: ScreenBox[] = [
      { left: 538, top: 290, right: 630, bottom: 315 },
      { left: 538, top: 456, right: 630, bottom: 490 },
      { left: 440, top: 290, right: 534, bottom: 490 },
      { left: 644, top: 290, right: 740, bottom: 490 }
    ];
    const compactCard: PinnedCardMetric = {
      id: "packages/engine/src/live-docs/export.ts",
      label: "export.ts",
      bounds: toMap(544, 318, 623, 452),
      isPrimary: false,
      estimatedPillWidth: 77.5,
      estimatedInternalPillWidth: 56.5,
      socketBounds: sockets
    };
    const [compact] = computePinPillPositions([compactCard], camera, frame, safe, [projectAvoidBox(compactCard.bounds, camera, DIR_PILL_SOCKET_MARGIN_X)], surround, [], true);
    expect(compact.internal).toBe(true);
    expect(compact.width).toBe(56.5);
    expect(compact.left).toBeGreaterThanOrEqual(548.8 + 2 - 0.1);
    expect(compact.left + compact.width).toBeLessThanOrEqual(618.2 - 2 + 0.1);
    expect(compact.tether).toBeUndefined();

    // When a pill is wider than the corridor between socket rails, it must NOT sit across a socket row; instead it picks
    // a socket-free vertical gap inside the card (here y356..396 is open between socket bands y338..340 and y404..406).
    const gappedSockets = [
      toMap(546.8, 338, 548.8, 340),
      toMap(618.2, 338, 620.2, 340),
      toMap(546.8, 404, 548.8, 406),
      toMap(618.2, 404, 620.2, 406)
    ];
    const wideCard: PinnedCardMetric = {
      ...compactCard,
      estimatedInternalPillWidth: 74,
      socketBounds: gappedSockets
    };
    const [gapped] = computePinPillPositions([wideCard], camera, frame, safe, [projectAvoidBox(wideCard.bounds, camera, DIR_PILL_SOCKET_MARGIN_X)], surround, [], true);
    expect(gapped.internal).toBe(true);
    expect(gapped.top).toBeGreaterThanOrEqual(340 + 2 - 0.1);
    expect(gapped.top + 24).toBeLessThanOrEqual(404 - 2 + 0.1);
  });
});

describe("nextSchematicLod", () => {
  it("hands card titles to their pills together and keeps the return band through 0.67", () => {
    expect(SCHEMATIC_LOD_EXIT_SCALE).toBe(0.67);
    expect(nextSchematicLod(1.0, false)).toBe(false);
    expect(nextSchematicLod(PIN_PILL_THRESHOLD, false)).toBe(false);
    expect(nextSchematicLod(PIN_PILL_THRESHOLD - 0.001, false)).toBe(true);
    // Once schematic, stays schematic through the hysteresis band up to and including 0.67.
    expect(nextSchematicLod(0.62, true)).toBe(true);
    expect(nextSchematicLod(0.65, true)).toBe(true);
    expect(nextSchematicLod(0.67, true)).toBe(true);
    expect(nextSchematicLod(0.671, true)).toBe(false);
  });
});

describe("nextDirectoryHudMode & computeDirectoryPillPositions", () => {
  const frame = { width: 1440, height: 900 };
  const safe = { left: 48, top: 96, right: 1420, bottom: 820 };

  it("hands off to HUD directory pills below 8.4 px and returns to in-DOM handles at >= 9.2 px without flicker", () => {
    // k = 0.195 -> 15 * 3 * 0.195 = 8.775 px (inside hysteresis band: holds previous state).
    expect(nextDirectoryHudMode(0.25, false)).toBe(false);
    expect(nextDirectoryHudMode(0.195, false)).toBe(false);
    expect(nextDirectoryHudMode(0.18, false)).toBe(true); // 8.1 < 8.4
    expect(nextDirectoryHudMode(0.15, false)).toBe(true);
    expect(nextDirectoryHudMode(0.19, true)).toBe(true);
    expect(nextDirectoryHudMode(0.20, true)).toBe(true); // 9.0 < 9.2
    // Above 9.2 / (15 * 3) ≈ 0.2044, returns cleanly and stays false across quantization steps.
    for (const k of [0.21, 0.25, 0.35, 0.5, 0.7, 1.0]) {
      expect(nextDirectoryHudMode(k, true), `exit HUD at k=${k}`).toBe(false);
    }
  });

  it("suppresses in-DOM handles inside the hysteresis band when HUD mode is active", () => {
    const metrics = [handle({ directory: "packages/engine", width: 800 })];
    expect(computeDirectoryHandleLayout(metrics, { x: 0, y: 0, k: 0.195 }, [], false)[0].visible).toBe(true);
    expect(computeDirectoryHandleLayout(metrics, { x: 0, y: 0, k: 0.195 }, [], true)[0].visible).toBe(false);
  });

  it("caps directory pills at 8, prefers shallower and larger bands, yields to pin pills, and avoids collisions", () => {
    expect(DIR_PILL_MAX_COUNT).toBe(8);
    const camera = { x: 60, y: 120, k: 0.15 };
    const metrics: DirectoryHandleMetric[] = Array.from({ length: 12 }, (_, i) =>
      handle({
        directory: i < 10 ? `top-${String(i).padStart(2, "0")}` : `top-00/deep-${i}`,
        left: (i % 4) * 1800,
        top: Math.floor(i / 4) * 1400,
        width: 400,
        bandWidth: i === 0 ? 1200 : 700 - i * 20,
        bandHeight: i === 0 ? 900 : 500
      })
    );
    // Add a tiny band completely covered by the pin pill obstacle, plus an off-viewport band and a sub-20 px band.
    metrics.push(handle({ directory: "covered", left: 0, top: 0, width: 200, bandWidth: 200, bandHeight: 140 }));
    metrics.push(handle({ directory: "offscreen", left: -50000, top: 0, bandWidth: 600, bandHeight: 400 }));
    metrics.push(handle({ directory: "tiny", left: 4000, top: 2000, width: 60, bandWidth: 60, bandHeight: 60 }));
    const pinObstacle = { left: 60, top: 120, right: 160, bottom: 144 };
    const pills = computeDirectoryPillPositions(metrics, camera, frame, safe, [pinObstacle]);
    expect(pills.length).toBeLessThanOrEqual(DIR_PILL_MAX_COUNT);
    expect(pills.some(p => p.directory === "covered")).toBe(false); // no collision-free fallback fits inside band
    expect(pills.some(p => p.directory === "offscreen")).toBe(false);
    expect(pills.some(p => p.directory === "tiny")).toBe(false);
    // `top-00` (180x135 screen px) falls back off its blocked top-left corner inside its own band without overlapping the pin pill.
    const top00 = pills.find(p => p.directory === "top-00");
    expect(top00).toBeDefined();
    expect(top00!.left).toBeGreaterThanOrEqual(60);
    expect(top00!.left + top00!.width).toBeLessThanOrEqual(60 + 180);
    expect(top00!.top >= pinObstacle.bottom + 4 || top00!.left >= pinObstacle.right + 4).toBe(true);
    for (const pill of pills) {
      expect(pill.left).toBeGreaterThanOrEqual(safe.left);
      expect(pill.top).toBeGreaterThanOrEqual(safe.top);
      expect(pill.left + pill.width).toBeLessThanOrEqual(safe.right);
      expect(pill.top + 20).toBeLessThanOrEqual(safe.bottom);
    }
    for (let i = 0; i < pills.length; i += 1) {
      for (let j = i + 1; j < pills.length; j += 1) {
        const a = pills[i], b = pills[j];
        const overlaps = a.left < b.left + b.width + 4 && a.left + a.width + 4 > b.left && a.top < b.top + 24 && a.top + 24 > b.top;
        expect(overlaps, `${a.directory} vs ${b.directory}`).toBe(false);
      }
    }
  });

  it("disambiguates duplicate leaf directory names only when collisions occur", () => {
    const labels = directoryPillLabels([
      "packages/stored-form/src",
      "packages/generator/src",
      "scripts/live-documentation"
    ]);
    expect(labels.get("packages/stored-form/src")).toBe("stored-form/src");
    expect(labels.get("packages/generator/src")).toBe("generator/src");
    expect(labels.get("scripts/live-documentation")).toBe("live-documentation");
  });

  it("suppresses redundant single-child ancestors, prioritizes deepest pin-enclosing dirs, fills substantial siblings, and clamps fallback anchors inside bands", () => {
    const camera = { x: 100, y: 120, k: 0.2 };
    const metrics: DirectoryHandleMetric[] = [
      // Broad multi-child ancestor sharing the same top-left corner as `packages/engine/src/live-docs`.
      handle({ directory: "packages", left: 0, top: 0, bandWidth: 2400, bandHeight: 1600, hasPinnedDescendant: true }),
      // Single-child ancestor chains that must be suppressed in favor of their deepest child.
      handle({ directory: "packages/engine", left: 10, top: 20, bandWidth: 1100, bandHeight: 700, hasPinnedDescendant: true }),
      handle({ directory: "packages/engine/src", left: 20, top: 40, bandWidth: 1060, bandHeight: 640, hasPinnedDescendant: true }),
      handle({ directory: "packages/engine/src/live-docs", left: 30, top: 60, bandWidth: 1020, bandHeight: 580, hasPinnedDescendant: true }),
      handle({ directory: "packages/generator/src", left: 1200, top: 40, bandWidth: 900, bandHeight: 600, hasPinnedDescendant: true }),
      handle({ directory: "packages/generator/src/history", left: 1210, top: 60, bandWidth: 860, bandHeight: 520, hasPinnedDescendant: true }),
      // Deepest pin-enclosing directory whose leaf is `src` (must stay `stored-form/src`, not bare `src`).
      handle({ directory: "packages/stored-form/src", left: 30, top: 820, bandWidth: 600, bandHeight: 500, hasPinnedDescendant: true }),
      // Substantial sibling outside `packages` that fills ahead of broad ancestor `packages`.
      handle({ directory: "scripts/tools", left: 2600, top: 0, bandWidth: 900, bandHeight: 600 }),
      // Single-child ancestor that directly encloses a pin (`isDeepestPinned: true`) is NOT suppressed when explicitly flagged.
      handle({ directory: "docs", left: 2600, top: 800, bandWidth: 1200, bandHeight: 500, hasPinnedDescendant: true }),
      handle({ directory: "docs/guides", left: 2610, top: 840, bandWidth: 1160, bandHeight: 420 })
    ];
    // Block `history`'s top-left corner with a pin pill so it must shift right along its top edge, staying inside its band.
    // Block `stored-form/src`'s entire top edge with a wide pin pill so it must drop to bottom-left inside its band.
    const obstacles = [
      { left: 100 + 1210 * 0.2, top: 120 + 60 * 0.2 - 10, right: 100 + 1210 * 0.2 + 80, bottom: 120 + 60 * 0.2 + 14 },
      { left: 100 + 30 * 0.2 - 10, top: 120 + 820 * 0.2 - 10, right: 100 + 30 * 0.2 + 130, bottom: 120 + 820 * 0.2 + 14 }
    ];
    const pills = computeDirectoryPillPositions(metrics, camera, frame, safe, obstacles);
    const byDir = new Map(pills.map(p => [p.directory, p]));

    // Redundant single-child ancestors suppressed.
    expect(byDir.has("packages/engine")).toBe(false);
    expect(byDir.has("packages/engine/src")).toBe(false);
    expect(byDir.has("packages/generator/src")).toBe(false);
    // Deepest pin-enclosing directories placed first (ahead of broad `packages`).
    expect(byDir.has("packages/engine/src/live-docs")).toBe(true);
    expect(byDir.has("packages/generator/src/history")).toBe(true);
    expect(byDir.get("packages/stored-form/src")?.label).toBe("stored-form/src");
    expect(byDir.has("scripts/tools")).toBe(true);

    // `history` shifted right along its top edge and stayed clamped inside `[342, 342 + 172]`.
    const historyPill = byDir.get("packages/generator/src/history")!;
    expect(historyPill.top).toBeCloseTo(120 + 60 * 0.2, 1);
    expect(historyPill.left).toBeGreaterThanOrEqual(obstacles[0].right + 4 - 0.1);
    expect(historyPill.left + historyPill.width).toBeLessThanOrEqual(100 + (1210 + 860) * 0.2 + 0.1);

    // `stored-form/src` fell back to bottom-left inside its band (`y = 120 + (820 + 500) * 0.2 - 20 = 364`).
    const sfPill = byDir.get("packages/stored-form/src")!;
    expect(sfPill.top).toBeCloseTo(120 + (820 + 500) * 0.2 - 20, 1);

    // `docs` (with `hasPinnedDescendant: true` while child `docs/guides` has none) stays kept as deepest pin-enclosing dir.
    expect(byDir.has("docs")).toBe(true);

    // When `maxCount` is 4, deepest pin-enclosing dirs (`live-docs`, `history`, `stored-form/src`, `docs`) beat `packages`.
    const tight = computeDirectoryPillPositions(metrics, camera, frame, safe, obstacles, 4);
    expect(tight.some(p => p.directory === "packages")).toBe(false);
    expect(tight.some(p => p.directory === "packages/engine/src/live-docs")).toBe(true);
  });

  it("anchors stepped-membrane pills to metric.top instead of a higher cutout bandTop", () => {
    const camera = { x: 100, y: 120, k: 0.2 };
    // Right column extends upward to y=100 (`bandTop`), while the label on column 0 starts lower at y=600 (`top`).
    const stepped = handle({
      directory: "packages/engine/src/live-docs",
      left: 200,
      top: 600,
      width: 320,
      bandLeft: 180,
      bandTop: 100,
      bandWidth: 1200,
      bandHeight: 900,
      hasPinnedDescendant: true,
      estimatedPillWidth: 80
    });
    const [pill] = computeDirectoryPillPositions([stepped], camera, frame, safe);
    expect(pill).toBeDefined();
    expect(pill.top).toBeCloseTo(120 + 600 * 0.2, 1);
    expect(pill.left).toBeCloseTo(100 + 180 * 0.2, 1);
  });

  it("softly shifts directory pills off pinned cards onto a clear probe, and picks the smallest overlap when all probes touch", () => {
    const camera = { x: 100, y: 120, k: 0.2 };
    const band = handle({
      directory: "packages/engine/src/live-docs",
      left: 200,
      top: 200,
      width: 320,
      bandLeft: 200,
      bandTop: 200,
      bandWidth: 1200,
      bandHeight: 600,
      estimatedPillWidth: 80
    });
    // Screen band spans x=[140, 380], y=[160, 280]. Place a tall pinned card covering the left side x=[130, 190], y=[140, 320].
    const leftCard = { left: 130, top: 140, right: 190, bottom: 320 };
    const [shifted] = computeDirectoryPillPositions([band], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [leftCard]);
    expect(shifted).toBeDefined();
    expect(shifted.top).toBeCloseTo(160, 1);
    expect(shifted.left).toBeGreaterThanOrEqual(leftCard.right + 4 - 0.1);
    expect(shifted.left + shifted.width).toBeLessThanOrEqual(380 + 0.1);

    // When a wide pinned card covers the entire top edge and most of the bottom edge (leaving a smaller overlap at bottom-right),
    // the pill is NOT dropped (unlike a hard obstacle) and chooses the least-overlapping probe.
    const narrow = handle({
      directory: "packages/stored-form/src",
      left: 200,
      top: 200,
      width: 320,
      bandLeft: 200,
      bandTop: 200,
      bandWidth: 600,
      bandHeight: 400,
      estimatedPillWidth: 80
    });
    // Screen band spans x=[140, 260], y=[160, 240]; when wide safe bounds leave open space below the band,
    // outside-below placement clears the pinned card completely.
    const fullTopAndLeft = { left: 130, top: 150, right: 270, bottom: 230 };
    const [belowEscape] = computeDirectoryPillPositions([narrow], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [fullTopAndLeft]);
    expect(belowEscape).toBeDefined();
    expect(belowEscape.top).toBeGreaterThanOrEqual(240 + 4 - 0.1);

    // When tight safe bounds rule out all four outside-band edges so every valid probe touches the pinned card,
    // the pill is NOT dropped (unlike a hard obstacle) and chooses the least-overlapping in-band probe (bottom y=220).
    const tightSafe = { left: 132, top: 152, right: 268, bottom: 248 };
    const [softFallback] = computeDirectoryPillPositions([narrow], camera, frame, tightSafe, [], DIR_PILL_MAX_COUNT, [fullTopAndLeft]);
    expect(softFallback).toBeDefined();
    expect(softFallback.top).toBeCloseTo(220, 1);
  });

  it("places a directory pill outside-left of the band before accepting pinned-card penetration", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    // Screen band spans x=[565, 741], y=[376, 807]; pinned card occupies right half x=[660, 741], y=[376, 807],
    // leaving 95 px inside on the left (narrower than the 106 px pill) and ample void to the left of x=565.
    const band = handle({
      directory: "packages/stored-form/src",
      left: 565 / 0.2,
      top: 376 / 0.2,
      width: 320,
      bandLeft: 565 / 0.2,
      bandTop: 376 / 0.2,
      bandWidth: (741 - 565) / 0.2,
      bandHeight: (807 - 376) / 0.2,
      estimatedPillWidth: 106
    });
    const pinnedRight = { left: 660, top: 376, right: 741, bottom: 807 };
    const [pill] = computeDirectoryPillPositions([band], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [pinnedRight]);
    expect(pill).toBeDefined();
    expect(pill.left + pill.width).toBeLessThanOrEqual(565 - 4 + 0.1);
    expect(pill.left).toBeGreaterThanOrEqual(safe.left);
  });

  it("dodges side-by-side unpinned schematic cards into clear in-band space with horizontal socket clearance", () => {
    const camera = { x: 100, y: 120, k: 0.2 };
    const toMapBounds = (left: number, top: number, right: number, bottom: number) => ({
      left: (left - camera.x) / camera.k,
      top: (top - camera.y) / camera.k,
      right: (right - camera.x) / camera.k,
      bottom: (bottom - camera.y) / camera.k,
      width: (right - left) / camera.k,
      height: (bottom - top) / camera.k
    });
    const band = handle({
      directory: "packages/stored-form/src",
      left: 0,
      top: 200,
      width: 400,
      bandLeft: 0,
      bandTop: 186,
      bandWidth: 2000,
      bandHeight: 800,
      estimatedPillWidth: 80
    });
    // Two adjacent unpinned cards sit 8 px below topY=160 (simulating HANDLE_STRIP * k < DIR_PILL_HEIGHT).
    const cardA = projectAvoidBox(toMapBounds(104, 168, 142, 260), camera, DIR_PILL_SOCKET_MARGIN_X);
    const cardB = projectAvoidBox(toMapBounds(152, 168, 193, 260), camera, DIR_PILL_SOCKET_MARGIN_X);
    expect(cardA.left).toBeCloseTo(104 - DIR_PILL_SOCKET_MARGIN_X, 4);
    expect(cardA.right).toBeCloseTo(142 + DIR_PILL_SOCKET_MARGIN_X, 4);
    expect(cardA.top).toBeCloseTo(168, 4);
    expect(cardA.bottom).toBeCloseTo(260, 4);

    const [pill] = computeDirectoryPillPositions([band], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [], [cardA, cardB]);
    expect(pill).toBeDefined();
    expect(pill.top).toBeCloseTo(160, 1);
    expect(pill.left).toBeGreaterThanOrEqual(193 + DIR_PILL_SOCKET_MARGIN_X + 4 - 0.1);
    expect(pill.left + pill.width).toBeLessThanOrEqual(500 + 0.1);
  });

  it("nudges outside-band pills past protruding left/right socket margins of unpinned cards", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    const band = handle({
      directory: "packages/stored-form/src",
      left: 565 / 0.2,
      top: 376 / 0.2,
      width: 300,
      bandLeft: 565 / 0.2,
      bandTop: 376 / 0.2,
      bandWidth: 115 / 0.2,
      bandHeight: 160 / 0.2,
      estimatedPillWidth: 90
    });
    // Card sits 2.5 px inside bandLeft=565 so its socket margin (6 px) protrudes 3.5 px outside bandLeft.
    const unpinnedCard = projectAvoidBox(
      { left: 567.5 / 0.2, top: 384 / 0.2, right: 677.5 / 0.2, bottom: 530 / 0.2, width: 110 / 0.2, height: 146 / 0.2 },
      camera,
      DIR_PILL_SOCKET_MARGIN_X
    );
    const [pill] = computeDirectoryPillPositions([band], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [], [unpinnedCard]);
    expect(pill).toBeDefined();
    expect(pill.top).toBeCloseTo(376, 1);
    expect(pill.left + pill.width).toBeLessThanOrEqual(567.5 - DIR_PILL_SOCKET_MARGIN_X - 4 + 0.1);

    // Block outside-left and outside-above with hard pin pills so it exits outside-right and clears the right socket too.
    const blockLeftAndAbove: ScreenBox[] = [
      { left: 450, top: 360, right: 560, bottom: 540 },
      { left: 555, top: 340, right: 690, bottom: 372 }
    ];
    const [rightPill] = computeDirectoryPillPositions(
      [band],
      camera,
      frame,
      safe,
      blockLeftAndAbove,
      DIR_PILL_MAX_COUNT,
      [],
      [unpinnedCard]
    );
    expect(rightPill).toBeDefined();
    expect(rightPill.left).toBeGreaterThanOrEqual(677.5 + DIR_PILL_SOCKET_MARGIN_X + 4 - 0.1);
  });

  it("prefers outside-band sides clear of sibling directory contours while allowing an enclosing ancestor's margin", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    const parent = handle({
      directory: "packages",
      left: 120 / 0.2,
      top: 140 / 0.2,
      bandLeft: 120 / 0.2,
      bandTop: 140 / 0.2,
      bandWidth: 640 / 0.2,
      bandHeight: 320 / 0.2,
      estimatedPillWidth: 80
    });
    const liveDocs = handle({
      directory: "packages/engine/src/live-docs",
      left: 160 / 0.2,
      top: 200 / 0.2,
      bandLeft: 160 / 0.2,
      bandTop: 186 / 0.2,
      bandWidth: 300 / 0.2,
      bandHeight: 200 / 0.2,
      hasPinnedDescendant: true,
      estimatedPillWidth: 80
    });
    // Non-stepped band with 14 map units (2.8 px) membrane inset above metric.top=200 -> bandTop=197.2.
    const history = handle({
      directory: "packages/generator/src/history",
      left: 480 / 0.2,
      top: 200 / 0.2,
      bandLeft: 480 / 0.2,
      bandTop: 200 / 0.2 - 14,
      bandWidth: 180 / 0.2,
      bandHeight: 200 / 0.2,
      hasPinnedDescendant: true,
      estimatedPillWidth: 70
    });
    // Pack `history` full of unpinned cards; `live-docs` is empty on its right edge so `outsideLeft` would clear cards
    // yet land directly inside `live-docs`'s sibling contour.
    const historyCard: ScreenBox = { left: 484, top: 208, right: 656, bottom: 394 };
    const pills = computeDirectoryPillPositions(
      [parent, liveDocs, history],
      camera,
      frame,
      safe,
      [],
      DIR_PILL_MAX_COUNT,
      [],
      [historyCard]
    );
    const historyPill = pills.find(p => p.directory === "packages/generator/src/history")!;
    expect(historyPill).toBeDefined();
    // Should NOT sit inside sibling `live-docs` (x=[160, 460]); should sit cleanly above its own bandTop (197.2).
    expect(historyPill.left).toBeGreaterThanOrEqual(480 - 0.1);
    expect(historyPill.top + 20).toBeLessThanOrEqual(197.2 - 4 + 0.1);

    // Block `history`'s outside-above with a pin pill -> should choose outside-right.
    const blockAbove: ScreenBox = { left: 470, top: 165, right: 670, bottom: 195 };
    const rightPills = computeDirectoryPillPositions(
      [parent, liveDocs, history],
      camera,
      frame,
      safe,
      [blockAbove],
      DIR_PILL_MAX_COUNT,
      [],
      [historyCard]
    );
    const historyRight = rightPills.find(p => p.directory === "packages/generator/src/history")!;
    expect(historyRight.left).toBeGreaterThanOrEqual(660 + 4 - 0.1);

    // Block `history`'s outside-above and outside-right -> should choose outside-below.
    const blockRight: ScreenBox = { left: 660, top: 185, right: 750, bottom: 410 };
    const belowPills = computeDirectoryPillPositions(
      [parent, liveDocs, history],
      camera,
      frame,
      safe,
      [blockAbove, blockRight],
      DIR_PILL_MAX_COUNT,
      [],
      [historyCard]
    );
    const historyBelow = belowPills.find(p => p.directory === "packages/generator/src/history")!;
    expect(historyBelow.top).toBeGreaterThanOrEqual(197.2 + 200 + 4 - 0.1);
  });

  it("dodges collapsed folder tiles in an opened folder's grid, staying in an open bottom notch before stepping outside", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    const overlaps = (pill: { left: number; top: number; width: number }, box: ScreenBox): boolean =>
      pill.left < box.right + 4 && pill.left + pill.width + 4 > box.left && pill.top < box.bottom + 4 && pill.top + 24 > box.top;

    // Band with a shorter right column leaving an open bottom-right notch inside the contour.
    const notched = handle({
      directory: "packages/engine/src/live-docs",
      left: 200 / 0.2,
      top: 200 / 0.2,
      bandLeft: 200 / 0.2,
      bandTop: 200 / 0.2,
      bandWidth: 200 / 0.2,
      bandHeight: 140 / 0.2,
      estimatedPillWidth: 80
    });
    const notchedFolders: ScreenBox[] = [
      { left: 204 - DIR_PILL_SOCKET_MARGIN_X, top: 208, right: 278 + DIR_PILL_SOCKET_MARGIN_X, bottom: 334 },
      { left: 294 - DIR_PILL_SOCKET_MARGIN_X, top: 208, right: 392 + DIR_PILL_SOCKET_MARGIN_X, bottom: 290 }
    ];
    const [inNotch] = computeDirectoryPillPositions([notched], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [], notchedFolders);
    expect(inNotch).toBeDefined();
    expect(inNotch.top).toBeCloseTo(320, 1);
    expect(inNotch.left).toBeGreaterThanOrEqual(200);
    expect(inNotch.left + inNotch.width).toBeLessThanOrEqual(400);
    for (const folder of notchedFolders) expect(overlaps(inNotch, folder)).toBe(false);

    // Fully packed Structure band (both top and bottom filled by collapsed folder tiles) steps outside cleanly.
    const packed = handle({
      directory: "packages/generator/src/history",
      left: 240 / 0.2,
      top: 200 / 0.2,
      bandLeft: 240 / 0.2,
      bandTop: 200 / 0.2,
      bandWidth: 160 / 0.2,
      bandHeight: 120 / 0.2,
      estimatedPillWidth: 70
    });
    const packedFolders: ScreenBox[] = [
      { left: 244 - DIR_PILL_SOCKET_MARGIN_X, top: 208, right: 314 + DIR_PILL_SOCKET_MARGIN_X, bottom: 314 },
      { left: 324 - DIR_PILL_SOCKET_MARGIN_X, top: 208, right: 394 + DIR_PILL_SOCKET_MARGIN_X, bottom: 314 }
    ];
    const [outside] = computeDirectoryPillPositions([packed], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [], packedFolders);
    expect(outside).toBeDefined();
    expect(outside.left + outside.width <= 240 || outside.top + 20 <= 200).toBe(true);
    for (const folder of packedFolders) expect(overlaps(outside, folder)).toBe(false);
  });

  it("strictly preserves pinned-card, pin-pill, sibling-pill, and safe-chrome priority over secondary avoidance", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    const band = handle({
      directory: "packages/stored-form/src",
      left: 200 / 0.2,
      top: 200 / 0.2,
      bandLeft: 200 / 0.2,
      bandTop: 200 / 0.2,
      bandWidth: 180 / 0.2,
      bandHeight: 24 / 0.2,
      estimatedPillWidth: 80
    });
    // Boxed tightly inside `safe` so no outside-band slot exists.
    const boxedSafe = { left: 192, top: 192, right: 388, bottom: 232 };
    // Left half completely buried in a huge unpinned card; right half has only a tiny 6 px pinned-card graze.
    const pinnedRightGraze: ScreenBox = { left: 374, top: 200, right: 380, bottom: 224 };
    const hugeUnpinnedLeft: ScreenBox = { left: 200, top: 200, right: 310, bottom: 224 };
    const [prefersPinnedClear] = computeDirectoryPillPositions(
      [band],
      camera,
      frame,
      boxedSafe,
      [],
      DIR_PILL_MAX_COUNT,
      [pinnedRightGraze],
      [hugeUnpinnedLeft]
    );
    expect(prefersPinnedClear).toBeDefined();
    expect(prefersPinnedClear.left + prefersPinnedClear.width).toBeLessThanOrEqual(pinnedRightGraze.left - 4 + 0.1);

    // When the only card-free outside slot is blocked by a hard pin pill and all other edges hit chrome,
    // keep the in-band unpinned-card slot instead of overlapping the pin pill or clipping outside safe bounds.
    const leftRoomSafe = { left: 100, top: 192, right: 388, bottom: 232 };
    const hardPinPill: ScreenBox = { left: 112, top: 198, right: 194, bottom: 222 };
    const fullUnpinned: ScreenBox = { left: 200, top: 200, right: 380, bottom: 224 };
    const [respectsHardAndChrome] = computeDirectoryPillPositions(
      [band],
      camera,
      frame,
      leftRoomSafe,
      [hardPinPill],
      DIR_PILL_MAX_COUNT,
      [],
      [fullUnpinned]
    );
    expect(respectsHardAndChrome).toBeDefined();
    expect(respectsHardAndChrome.left).toBeGreaterThanOrEqual(hardPinPill.right + 4 - 0.1);
    expect(respectsHardAndChrome.left).toBeGreaterThanOrEqual(leftRoomSafe.left + 8 - 0.1);
    expect(respectsHardAndChrome.top).toBeGreaterThanOrEqual(leftRoomSafe.top + 8 - 0.1);
    expect(respectsHardAndChrome.left + respectsHardAndChrome.width).toBeLessThanOrEqual(leftRoomSafe.right - 8 + 0.1);
    expect(respectsHardAndChrome.top + 20).toBeLessThanOrEqual(leftRoomSafe.bottom - 8 + 0.1);

    // Sibling directory pill already placed outside-above cannot be collided with by a second packed band near safe.left/top.
    const edgeSafe = { left: 48, top: 96, right: 1420, bottom: 820 };
    const first = handle({
      directory: "packages/alpha",
      left: 60 / 0.2,
      top: 130 / 0.2,
      bandLeft: 60 / 0.2,
      bandTop: 130 / 0.2,
      bandWidth: 90 / 0.2,
      bandHeight: 80 / 0.2,
      hasPinnedDescendant: true,
      estimatedPillWidth: 90
    });
    const second = handle({
      directory: "packages/beta",
      left: 60 / 0.2,
      top: 130 / 0.2,
      bandLeft: 60 / 0.2,
      bandTop: 130 / 0.2,
      bandWidth: 90 / 0.2,
      bandHeight: 80 / 0.2,
      estimatedPillWidth: 90
    });
    const packedShared: ScreenBox = { left: 60, top: 136, right: 150, bottom: 208 };
    const pair = computeDirectoryPillPositions([first, second], camera, frame, edgeSafe, [], DIR_PILL_MAX_COUNT, [], [packedShared]);
    expect(pair).toHaveLength(2);
    const [a, b] = pair;
    const siblingOverlap = a.left < b.left + b.width + 4 && a.left + a.width + 4 > b.left && a.top < b.top + 24 && a.top + 24 > b.top;
    expect(siblingOverlap).toBe(false);
    for (const pill of pair) {
      expect(pill.left).toBeGreaterThanOrEqual(edgeSafe.left + 8 - 0.1);
      expect(pill.top).toBeGreaterThanOrEqual(edgeSafe.top + 8 - 0.1);
      expect(pill.left + pill.width).toBeLessThanOrEqual(edgeSafe.right - 8 + 0.1);
      expect(pill.top + 20).toBeLessThanOrEqual(edgeSafe.bottom - 8 + 0.1);
    }
  });

  it("avoids dense sampled wire bundles while strictly preferring pinned and unpinned card clearance over wireHits", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    const band = handle({
      directory: "packages",
      left: 200 / 0.2,
      top: 160 / 0.2,
      bandLeft: 200 / 0.2,
      bandTop: 160 / 0.2,
      bandWidth: 600 / 0.2,
      bandHeight: 200 / 0.2,
      estimatedPillWidth: 80
    });
    // Dense horizontal wire bundle running across the left/middle of the top edge (y=164..176, x=200..420).
    const wirePoints: ScreenPoint[] = [];
    for (let x = 200; x <= 420; x += 12) {
      for (const y of [164, 170, 176]) wirePoints.push({ x, y });
    }
    // Omitting wirePoints defaults to 0 hits and keeps the top-left anchor at (200, 160).
    const [withoutWires] = computeDirectoryPillPositions([band], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [], []);
    expect(withoutWires.left).toBeCloseTo(200, 1);
    expect(withoutWires.top).toBeCloseTo(160, 1);
    expect(withoutWires.tether).toBeUndefined();

    // With wirePoints supplied, the pill moves onto a card-free, wire-free slot (right of x=420 + 2 px pad or bottom).
    const [withWires] = computeDirectoryPillPositions([band], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [], [], wirePoints);
    expect(withWires).toBeDefined();
    const hits = wirePoints.filter(
      wp => wp.x >= withWires.left - 2 && wp.x <= withWires.left + withWires.width + 2
        && wp.y >= withWires.top - 2 && wp.y <= withWires.top + 22
    );
    expect(hits).toHaveLength(0);

    // When a thin vertical wire crosses the initial anchor, it steps past it (and when all in-band edges are crossed
    // by horizontal bundles, it steps outside-band to a wire-free spot).
    const fullBundle: ScreenPoint[] = [];
    for (let x = 200; x <= 800; x += 16) {
      for (const y of [168, 348]) fullBundle.push({ x, y });
    }
    const [escapedBundle] = computeDirectoryPillPositions([band], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [], [], fullBundle);
    expect(escapedBundle).toBeDefined();
    expect(escapedBundle.left + escapedBundle.width <= 200 || escapedBundle.top + 20 <= 160).toBe(true);
    expect(escapedBundle.tether).toBeDefined();

    // Strict priority: boxed inside `safe` (no outside-band escape), top-left has heavy wires (primary=0, secondary=0,
    // wireHits>0) while every wire-free slot overlaps a pinned card or an unpinned card -> stays on the wires!
    const boxedBand = handle({
      directory: "packages/engine/src/live-docs",
      left: 200 / 0.2,
      top: 200 / 0.2,
      bandLeft: 200 / 0.2,
      bandTop: 200 / 0.2,
      bandWidth: 180 / 0.2,
      bandHeight: 24 / 0.2,
      estimatedPillWidth: 80
    });
    const boxedSafe = { left: 192, top: 192, right: 388, bottom: 232 };
    const leftWires: ScreenPoint[] = Array.from({ length: 12 }, (_, i) => ({ x: 205 + i * 6, y: 210 }));
    const rightUnpinned: ScreenBox = { left: 288, top: 200, right: 380, bottom: 224 };
    const [beatsUnpinned] = computeDirectoryPillPositions([boxedBand], camera, frame, boxedSafe, [], DIR_PILL_MAX_COUNT, [], [rightUnpinned], leftWires);
    expect(beatsUnpinned.left + beatsUnpinned.width).toBeLessThanOrEqual(rightUnpinned.left - 4 + 0.1);

    const [beatsPinned] = computeDirectoryPillPositions([boxedBand], camera, frame, boxedSafe, [], DIR_PILL_MAX_COUNT, [rightUnpinned], [], leftWires);
    expect(beatsPinned.left + beatsPinned.width).toBeLessThanOrEqual(rightUnpinned.left - 4 + 0.1);
  });

  it("emits a short tether strictly from an outside-band pill edge to its owning contour, and omits it when in-band", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    // In-band placement -> no tether.
    const band = handle({
      directory: "packages/stored-form/src",
      left: 565 / 0.2,
      top: 376 / 0.2,
      bandLeft: 565 / 0.2,
      bandTop: 376 / 0.2,
      bandWidth: 176 / 0.2,
      bandHeight: 160 / 0.2,
      estimatedPillWidth: 106
    });
    const [inBand] = computeDirectoryPillPositions([band], camera, frame, safe);
    expect(inBand.tether).toBeUndefined();

    // Outside-left placement -> horizontal tether from pill right edge to bandLeft (565), centered vertically on pill.
    const pinnedRight: ScreenBox = { left: 660, top: 376, right: 741, bottom: 536 };
    const [outsideLeft] = computeDirectoryPillPositions([band], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [pinnedRight]);
    expect(outsideLeft.tether).toEqual({
      x1: outsideLeft.left + outsideLeft.width,
      y1: outsideLeft.top + 10,
      x2: 565,
      y2: outsideLeft.top + 10
    });

    // Outside-above placement on a narrow band -> vertical tether from pill bottom edge centered on the shared top edge.
    const narrow = handle({
      directory: "packages/generator/src/history",
      left: 600 / 0.2,
      top: 300 / 0.2,
      bandLeft: 600 / 0.2,
      bandTop: 300 / 0.2,
      bandWidth: 40 / 0.2,
      bandHeight: 100 / 0.2,
      estimatedPillWidth: 80
    });
    const blockLeft: ScreenBox = { left: 500, top: 290, right: 595, bottom: 410 };
    const fullInside: ScreenBox = { left: 600, top: 308, right: 640, bottom: 396 };
    const [outsideAbove] = computeDirectoryPillPositions([narrow], camera, frame, safe, [blockLeft], DIR_PILL_MAX_COUNT, [], [fullInside]);
    expect(outsideAbove.tether).toEqual({
      x1: 620,
      y1: outsideAbove.top + 20,
      x2: 620,
      y2: 300
    });

    // Stepped contour: left-half pill placed above column 0's `metric.top` (240) anchors to 240, not higher `bandTop` (140).
    const stepped = handle({
      directory: "packages/engine/src/live-docs",
      left: 300 / 0.2,
      top: 240 / 0.2,
      bandLeft: 300 / 0.2,
      bandTop: 140 / 0.2,
      bandWidth: 400 / 0.2,
      bandHeight: 200 / 0.2,
      estimatedPillWidth: 80
    });
    const blockSteppedLeft: ScreenBox = { left: 200, top: 230, right: 295, bottom: 350 };
    const fullStepped: ScreenBox = { left: 300, top: 240, right: 700, bottom: 340 };
    const fullSteppedTop: ScreenBox = { left: 300, top: 140, right: 700, bottom: 165 };
    const [steppedAbove] = computeDirectoryPillPositions([stepped], camera, frame, safe, [blockSteppedLeft], DIR_PILL_MAX_COUNT, [], [fullStepped, fullSteppedTop]);
    expect(steppedAbove.tether).toEqual({
      x1: steppedAbove.left + steppedAbove.width / 2,
      y1: steppedAbove.top + 20,
      x2: steppedAbove.left + steppedAbove.width / 2,
      y2: 240
    });
  });

  it("parses membranePath M/L/Q/Z outlines into closed polygon vertices with exact quadratic corner midpoints", () => {
    expect(parseContourPath("")).toEqual([]);
    expect(parseContourPath("M 0 0 L 100 0 L 100 50 L 0 50 Z")).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 50 },
      { x: 0, y: 50 }
    ]);
    // Rounded corner from (88, 200) via control (100, 200) to (100, 212) -> midpoint (97, 203); closing repeat dropped.
    const rounded = parseContourPath("M 88 200 Q 100 200 100 212 L 100 300 L 88 300 L 88 200 Z");
    expect(rounded).toEqual([
      { x: 88, y: 200 },
      { x: 97, y: 203 },
      { x: 100, y: 212 },
      { x: 100, y: 300 },
      { x: 88, y: 300 }
    ]);
  });

  it("anchors tethers to the real concave contour polygon instead of empty AABB cutouts and rejects unreachable or blocked tethers", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    const toMap = (pts: ReadonlyArray<[number, number]>): ScreenPoint[] => pts.map(([x, y]) => ({ x: x / 0.2, y: y / 0.2 }));
    // Bottom-stepped L-shaped contour:
    //   left column:  x=[300, 380], y=[200, 380]
    //   right column: x=[380, 480], y=[200, 300]
    // Empty bottom-right cutout spans x=[380, 480], y=[300, 380] (80 px tall, so AABB bottom y=380 is in empty space).
    const lContour = toMap([
      [300, 200],
      [480, 200],
      [480, 300],
      [380, 300],
      [380, 380],
      [300, 380]
    ]);
    const band = handle({
      directory: "packages/engine/src/live-docs",
      left: 300 / 0.2,
      top: 200 / 0.2,
      bandLeft: 300 / 0.2,
      bandTop: 200 / 0.2,
      bandWidth: 180 / 0.2,
      bandHeight: 180 / 0.2,
      estimatedPillWidth: 80,
      contourPoints: lContour
    });

    // Empty contour -> pill sits inside the real polygon with no tether.
    const [inside] = computeDirectoryPillPositions([band], camera, frame, safe);
    expect(inside).toBeDefined();
    expect(inside.tether).toBeUndefined();

    // Fill both columns with unpinned cards and block left, above, and right edges with hard obstacles so only the
    // bottom-right notch and the area beneath bandBottom=380 remain open.
    const colCards: ScreenBox[] = [
      projectAvoidBox({ left: 304 / 0.2, top: 206 / 0.2, right: 376 / 0.2, bottom: 376 / 0.2, width: 72 / 0.2, height: 170 / 0.2 }, camera, DIR_PILL_SOCKET_MARGIN_X),
      projectAvoidBox({ left: 384 / 0.2, top: 206 / 0.2, right: 476 / 0.2, bottom: 296 / 0.2, width: 92 / 0.2, height: 90 / 0.2 }, camera, DIR_PILL_SOCKET_MARGIN_X)
    ];
    const blockOuter: ScreenBox[] = [
      { left: 200, top: 190, right: 296, bottom: 390 },
      { left: 290, top: 165, right: 490, bottom: 196 },
      { left: 484, top: 190, right: 580, bottom: 390 }
    ];
    const [stepped] = computeDirectoryPillPositions([band], camera, frame, safe, blockOuter, DIR_PILL_MAX_COUNT, [], colCards);
    expect(stepped).toBeDefined();
    expect(stepped.tether).toBeDefined();
    // Must tuck snugly beneath the real stepped segment y=300 (never anchor to the empty cutout bottom y=380).
    expect(stepped.top).toBeCloseTo(304, 1);
    expect(stepped.tether!.y2).toBeCloseTo(300, 1);
    expect(stepped.tether!.x2).toBeGreaterThanOrEqual(380 - 0.1);
    expect(stepped.tether!.x2).toBeLessThanOrEqual(480 + 0.1);

    // Also block the snug stepped notch AND everything under the left column (plus a 48 px margin around column 0's
    // bottom-right corner at (380, 380)), leaving only the far-right AABB bottom x=[440, 520], y=[384, 404] open
    // (> 80 px below y=300 and > 60 px from (380, 380)). The unreachable outside-band slot MUST be rejected rather than
    // emitting an untethered floating pill or empty-space dot; the pill falls back cleanly inside its own band.
    const blockNotchAndReachableBottom: ScreenBox[] = [
      ...blockOuter,
      { left: 382, top: 300, right: 500, bottom: 382 },
      { left: 290, top: 382, right: 432, bottom: 420 }
    ];
    const [fallback] = computeDirectoryPillPositions(
      [band],
      camera,
      frame,
      safe,
      blockNotchAndReachableBottom,
      DIR_PILL_MAX_COUNT,
      [],
      colCards
    );
    expect(fallback).toBeDefined();
    expect(fallback.tether).toBeUndefined();
    expect(fallback.top).toBeLessThan(300);

    // Reject an outside-band candidate whose tether slices through a foreign pill/card body, while still accepting it
    // once the foreign blocker is removed (even though the owning column's socket margin protrudes past x=360 to 362).
    const tallCutout = toMap([
      [300, 200],
      [360, 200],
      [360, 260],
      [392, 260],
      [392, 340],
      [300, 340]
    ]);
    const stepTop = handle({
      directory: "packages/engine/src/live-docs",
      left: 300 / 0.2,
      top: 200 / 0.2,
      bandLeft: 300 / 0.2,
      bandTop: 200 / 0.2,
      bandWidth: 92 / 0.2,
      bandHeight: 140 / 0.2,
      estimatedPillWidth: 60,
      contourPoints: tallCutout
    });
    const packedTop: ScreenBox[] = [
      // Starts at y=218 so in-band overlap (64 * 6 = 384) is smaller than overlapping `foreignInNotch` directly,
      // ensuring only the card-free `(396, 200)` slot would beat it if `isTetherBlocked` did not reject it.
      projectAvoidBox({ left: 304 / 0.2, top: 218 / 0.2, right: 356 / 0.2, bottom: 336 / 0.2, width: 52 / 0.2, height: 118 / 0.2 }, camera, DIR_PILL_SOCKET_MARGIN_X),
      projectAvoidBox({ left: 364 / 0.2, top: 266 / 0.2, right: 388 / 0.2, bottom: 336 / 0.2, width: 24 / 0.2, height: 70 / 0.2 }, camera, DIR_PILL_SOCKET_MARGIN_X)
    ];
    // Leave only the single outside-right slot at (396, 200) open (36 px <= 48 px across the notch from x=360).
    const blockExceptTopRight: ScreenBox[] = [
      { left: 200, top: 190, right: 296, bottom: 350 },
      { left: 290, top: 165, right: 410, bottom: 196 },
      { left: 290, top: 344, right: 470, bottom: 380 },
      { left: 392, top: 224, right: 470, bottom: 350 }
    ];
    const foreignInNotch: ScreenBox = projectAvoidBox(
      { left: 368 / 0.2, top: 196 / 0.2, right: 384 / 0.2, bottom: 228 / 0.2, width: 16 / 0.2, height: 32 / 0.2 },
      camera,
      DIR_PILL_SOCKET_MARGIN_X
    );
    const [blockedByForeign] = computeDirectoryPillPositions(
      [stepTop],
      camera,
      frame,
      safe,
      blockExceptTopRight,
      DIR_PILL_MAX_COUNT,
      [],
      [...packedTop, foreignInNotch]
    );
    expect(blockedByForeign).toBeDefined();
    expect(blockedByForeign.tether).toBeUndefined();
    expect(blockedByForeign.left).toBeLessThan(360);

    // Removing `foreignInNotch` lets the pill exit to the right of x=360 and anchor cleanly to x=360 even though the
    // owning column's horizontal socket margin (`356 + 6 = 362`) protrudes 2 px past the contour stroke.
    const [unblockedRight] = computeDirectoryPillPositions(
      [stepTop],
      camera,
      frame,
      safe,
      blockExceptTopRight,
      DIR_PILL_MAX_COUNT,
      [],
      packedTop
    );
    expect(unblockedRight).toBeDefined();
    expect(unblockedRight.tether).toEqual({
      x1: unblockedRight.left,
      y1: unblockedRight.top + 10,
      x2: 360,
      y2: unblockedRight.top + 10
    });
  });

  it("starts an outside-left tether flush at left + measured estimatedPillWidth instead of a wider character estimate", () => {
    const camera = { x: 0, y: 0, k: 0.2 };
    const measuredWidth = 80; // Much narrower than default character estimate for "stored-form/src" (~122 px).
    const band = handle({
      directory: "packages/stored-form/src",
      left: 565 / 0.2,
      top: 376 / 0.2,
      bandLeft: 565 / 0.2,
      bandTop: 376 / 0.2,
      bandWidth: 176 / 0.2,
      bandHeight: 160 / 0.2,
      estimatedPillWidth: measuredWidth,
      // Include CW contour points so the test also proves a top-aligned outside-left pill centers on the vertical left
      // edge (`top + 10`) rather than tying on the earlier horizontal top-edge endpoint (`top`).
      contourPoints: [
        { x: 565 / 0.2, y: 376 / 0.2 },
        { x: 741 / 0.2, y: 376 / 0.2 },
        { x: 741 / 0.2, y: 536 / 0.2 },
        { x: 565 / 0.2, y: 536 / 0.2 }
      ]
    });
    const packed: ScreenBox = { left: 569, top: 384, right: 737, bottom: 532 };
    const [pill] = computeDirectoryPillPositions([band], camera, frame, safe, [], DIR_PILL_MAX_COUNT, [], [packed]);
    expect(pill).toBeDefined();
    expect(pill.width).toBe(measuredWidth);
    expect(pill.left).toBeCloseTo(565 - measuredWidth - 4, 1);
    expect(pill.tether).toEqual({
      x1: pill.left + measuredWidth,
      y1: pill.top + 10,
      x2: 565,
      y2: pill.top + 10
    });
  });

  it("flattens SVG wire paths into exact polyline segments and avoids long wires whose endpoints straddle a pill", () => {
    // Two disjoint M subpaths must never be bridged, H/V/L emit single exact segments, and unsupported `A` returns null.
    expect(parseWireSegments("M 0 0 L 100 0 V 50 H 20 M 200 10 L 200 90")).toEqual([
      { x1: 0, y1: 0, x2: 100, y2: 0 },
      { x1: 100, y1: 0, x2: 100, y2: 50 },
      { x1: 100, y1: 50, x2: 20, y2: 50 },
      { x1: 200, y1: 10, x2: 200, y2: 90 }
    ]);
    expect(parseWireSegments("M 0 0 A 10 10 0 0 1 20 0")).toBeNull();
    // Cubic S-curve elbow keeps the horizontal run intact and never chord-shortcuts left of x=4186.5.
    const elbow = parseWireSegments("M 2972 -7 L 4186.5 -7 C 4208.5 -7 4186.5 539 4208.5 539")!;
    expect(elbow[0]).toEqual({ x1: 2972, y1: -7, x2: 4186.5, y2: -7 });
    for (const seg of elbow.slice(1)) {
      expect(Math.min(seg.x1, seg.x2)).toBeGreaterThanOrEqual(4186.5);
    }

    // Long near-vertical wire running from y=140 to y=300 at x=516 (endpoints far outside the 20 px pill at y=200..220).
    // Mirrors `headCheck.ts -> docs` in 02-fit where sparse arc-length points straddled the `history` pill.
    const camera = { x: 0, y: 0, k: 0.2 };
    const band = handle({
      directory: "packages/generator/src/history",
      left: 340 / 0.2,
      top: 200 / 0.2,
      bandLeft: 340 / 0.2,
      bandTop: 200 / 0.2,
      bandWidth: 164 / 0.2,
      bandHeight: 100 / 0.2,
      estimatedPillWidth: 63
    });
    const packed: ScreenBox = { left: 344, top: 206, right: 500, bottom: 296 };
    const blockLeftAndAbove: ScreenBox[] = [
      { left: 240, top: 190, right: 336, bottom: 310 },
      { left: 330, top: 165, right: 510, bottom: 196 }
    ];
    const straddlingPoints: ScreenPoint[] = [{ x: 516, y: 140 }, { x: 516, y: 300 }];
    const [missedByPoints] = computeDirectoryPillPositions(
      [band],
      camera,
      frame,
      safe,
      blockLeftAndAbove,
      DIR_PILL_MAX_COUNT,
      [],
      [packed],
      straddlingPoints
    );
    expect(missedByPoints.left).toBeCloseTo(508, 1);
    expect(missedByPoints.top).toBeCloseTo(200, 1);

    const continuousSegment: ScreenSegment[] = [{ x1: 516, y1: 140, x2: 516, y2: 300 }];
    const [dodgedBySegment] = computeDirectoryPillPositions(
      [band],
      camera,
      frame,
      safe,
      blockLeftAndAbove,
      DIR_PILL_MAX_COUNT,
      [],
      [packed],
      [],
      continuousSegment
    );
    expect(dodgedBySegment).toBeDefined();
    expect(dodgedBySegment.top).toBeGreaterThanOrEqual(304 - 0.1);
    expect(dodgedBySegment.tether).toBeDefined();
  });
});
