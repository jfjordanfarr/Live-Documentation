import { describe, expect, it } from "vitest";

import {
  ASKED_NAME,
  advanceSpatialLabelGesture,
  beginSpatialLabelGesture,
  disambiguateFlowClusterNames,
  dockSpatialAccessory,
  executePeekedFilePress,
  fallbackSpatialLabelBox,
  flowClusterLandmarkName,
  flowClusterLandmarkTooltip,
  INTERIOR_PEEK_ENTER_PX,
  INTERIOR_PEEK_EXIT_PX,
  INTERIOR_PEEK_ZOOM_ENTER_RATIO,
  INTERIOR_PEEK_ZOOM_EXIT_RATIO,
  isGenericClusterName,
  isMixedFlowCluster,
  isPeekHoverDwellReady,
  isPeekInspectionKeptInPlace,
  isSpatialLabelOrbitButton,
  LARGE_BODY_INTERIOR_LABEL_RADIUS_PX,
  MIN_SPATIAL_HIT_RADIUS,
  PEEK_WIRE_HOVER_REST_MS,
  pickNearestProjectedNode,
  QUIET_SPATIAL_HIT_RADIUS,
  placeSpatialLabels,
  resolveActivePeekTarget,
  resolvePeekWires,
  segmentIntersectsBox,
  resolveSpatialLabelClick,
  resolveSpatialLabelRightUp,
  SPATIAL_LABEL_DRAG_THRESHOLD,
  SPATIAL_LABEL_GAP,
  spatialLabelAttention,
  updatePeekingShells,
  updatePeekZoomGate,
  type PeekedFileSelection,
  type ProjectedHitCandidate,
  type SpatialLabel,
  type SpatialLabelBody,
  type SpatialLabelPointerInput
} from "./forceGraphLabels";

const label = (id: string, priority = 3): SpatialLabel => ({ id, priority, x: 120, y: 90, radius: 10, width: 110, height: 28 });

describe("spatial names", () => {
  it("gives a subject room before contextual names, without shrinking either", () => {
    const names = [label("context", 5), label("subject", 0)];
    const placed = placeSpatialLabels(names, { width: 240, height: 160 }, [], new Map());
    expect(placed.get("subject")).toEqual({ x: 65, y: 107, width: 110, height: 28, side: 0 });
    expect(placed.get("context")).toEqual({ x: 65, y: 45, width: 110, height: 28, side: 1 });
  });

  it("names the start of a path before the folder it lies in, and farther off where nothing is free beside its ball", () => {
    // The payments estate at 320 px: the step shown is App.config, and the path comes from Web.config at the left edge.
    const screen = { width: 320, height: 513 };
    const shown: SpatialLabel = { id: "Hub/App.config", priority: 0, x: 160, y: 194.5, radius: 5, width: 107, height: 32 };
    const start: SpatialLabel = { id: "Gateway/Web.config", priority: ASKED_NAME, x: 45, y: 198.5, radius: 4, width: 241, height: 32, allowOuterRings: true };
    const folder: SpatialLabel = { id: "directory:Gateway", priority: 1, x: 73.5, y: 196, radius: 3, width: 69, height: 32 };
    expect([...placeSpatialLabels([folder, { ...start, priority: 1 }, shown], screen, [], new Map()).keys()], "with one rank the alphabet chose").toContain(folder.id);
    expect(placeSpatialLabels([folder, start, shown], screen, [], new Map()).get(start.id)?.y).toBeCloseTo(150.5);
    const taken = [{ x: 0, y: 140, width: 60, height: 40 }];
    expect(placeSpatialLabels([folder, { ...start, allowOuterRings: false }, shown], screen, taken, new Map()).has(start.id)).toBe(false);
    const off = placeSpatialLabels([folder, start, shown], screen, taken, new Map()).get(start.id)!;
    expect(off.y - start.y, "below, on a stem").toBeGreaterThan(20);
  });

  it("lets moving files pass behind a subject, then clears them without jumping across it", () => {
    // The Rosetta manifest after a turn towards the TypeScript group. One file blocks the name below,
    // another blocks both above and right. At mouse-up the only clear cardinal position is on the left.
    const subject = { ...label("manifest", 0), x: 400, y: 300, width: 150, height: 28, radius: 7 };
    const files = [{ id: "main", x: 417, y: 334, radius: 2, priority: 5 }, { id: "edges", x: 433, y: 289, radius: 4, priority: 5 }];
    const previous = new Map([[subject.id, 0]]);
    const place = (hold: boolean, travel?: number) => placeSpatialLabels([subject], { width: 800, height: 600 },
      [], previous, files, { hold, travel, pixels: 11 }).get(subject.id)!;
    let box = place(true);
    expect(box.side).toBe(0);
    for (let i = 0; i < 14; i++) {
      const next = place(false, box.travel);
      expect(next.side).toBe(3);
      expect(Math.hypot(next.x - box.x, next.y - box.y)).toBeLessThanOrEqual(11.01);
      const dx = Math.max(0, next.x - subject.x, subject.x - next.x - next.width);
      const dy = Math.max(0, next.y - subject.y, subject.y - next.y - next.height);
      expect(Math.hypot(dx, dy)).toBeGreaterThan(subject.radius + 6);
      previous.set(subject.id, next.side);
      box = next;
    }
    expect(box).toEqual({ x: 236, y: 286, width: 150, height: 28, side: 3 });
    expect(place(false)).toEqual(box);
  });

  it("moves around a panel, keeps a usable side on the next frame and never clips a name at the viewport edge", () => {
    const item = label("a");
    const viewport = { width: 240, height: 160 };
    const placed = placeSpatialLabels([item], viewport, [{ x: 0, y: 100, width: 240, height: 60 }], new Map());
    expect(placed.get("a")?.side).toBe(1);
    const again = placeSpatialLabels([{ ...item, x: 125 }], viewport, [], new Map([["a", 1]]));
    expect(again.get("a")?.side).toBe(1);
    const edge = placeSpatialLabels([{ ...item, x: 10 }], viewport, [], new Map());
    expect(edge.get("a")?.side).toBe(2);
    expect(edge.get("a")?.width).toBe(110);
  });

  it("leaves a crowded name for more space instead of overlapping it", () => {
    const item = { ...label("a"), width: 300 };
    expect(placeSpatialLabels([item], { width: 240, height: 160 }, [], new Map()).size).toBe(0);
    expect(placeSpatialLabels([{ ...item, x: 200 }], { width: 400, height: 160 }, [], new Map()).size).toBe(1);
  });

  it.each([0, 1])("slides a priority %i name above an edge sphere without taking a nearby name or body", priority => {
    const viewport = { width: 342, height: 536 };
    const pin = { ...label("web", priority), x: 40, y: 128, radius: 3, width: 96, height: 23 };
    const obstacles = [{ x: 110, y: 128, width: 38, height: 23 }, { x: 18, y: 149, width: 65, height: 23 }];
    const placed = placeSpatialLabels([pin], viewport, obstacles, new Map());
    expect(placed.get("web")).toEqual({ x: 8, y: 95, width: 96, height: 23, side: 1 });
    const mirrored = obstacles.map(box => ({ ...box, x: viewport.width - box.x - box.width }));
    const right = placeSpatialLabels([{ ...pin, x: viewport.width - pin.x }], viewport, mirrored, new Map());
    expect(right.get("web")).toMatchObject({ x: viewport.width - pin.width - 8, y: 95, side: 1 });
    const body = { ...pin, id: "busy", x: 61, y: 105 };
    expect(placeSpatialLabels([pin], viewport, obstacles, new Map(), [body]).has("web")).toBe(false);
    // A pan takes the label smoothly from the inset back to its usual centred position.
    for (const x of [40, 55, 56, 57, 90]) {
      expect(placeSpatialLabels([{ ...pin, x }], viewport, [], new Map([["web", 1]])).get("web"))
        .toMatchObject({ x: Math.max(8, x - 48), side: 1 });
    }
    expect(placeSpatialLabels([pin], viewport, [], new Map()).get("web")?.side).toBe(2);
    expect(placeSpatialLabels([{ ...pin, priority: 5 }], viewport, obstacles, new Map()).size).toBe(0);
  });

  it.each(["left", "right"])("keeps a tight name on the same side while panning from the %s edge and back", edge => {
    const viewport = { width: 312, height: 536 };
    const pin = { ...label("web", 1), y: 136, radius: 3, width: 96, height: 23 };
    const obs = [{ x: 100, y: 133, width: 38, height: 23 }, { x: 18, y: 151, width: 65, height: 23 }];
    const mirror = (x: number, width: number): number => edge === "left" ? x : viewport.width - x - width;
    const crowded = obs.map(box => ({ ...box, x: mirror(box.x, box.width) }));
    const previous = new Map<string, number>();
    for (const x of [40, 55, 56, 57, 80, 57, 56, 55, 40]) {
      const box = placeSpatialLabels([{ ...pin, x: mirror(x, 0) }], viewport, x === 40 ? crowded : [], previous).get("web")!;
      expect(box).toMatchObject({ x: mirror(Math.max(8, x - 48), pin.width), y: 98 });
      previous.set(pin.id, box.side);
    }
    // A new panel blocks the farther position but leaves room just above the sphere.
    const panel = [{ x: 0, y: 0, width: viewport.width, height: 90 }];
    const here = { ...pin, x: mirror(40, 0) };
    expect(placeSpatialLabels([here], viewport, panel, previous).get("web")?.y).toBe(103);
    expect(placeSpatialLabels([here], viewport, [...panel, ...crowded], previous).has("web")).toBe(false);
  });

  it("keeps a contextual name off a higher-priority sphere even when its text would fit", () => {
    const subject = { ...label("subject", 0), x: 180, y: 120, radius: 15 };
    const context = label("context", 5);
    const placed = placeSpatialLabels([context, subject], { width: 340, height: 220 }, [], new Map());
    expect(placed.has("subject")).toBe(true);
    const box = placed.get("context")!;
    expect(box.side).not.toBe(0);
    const dx = Math.max(box.x, Math.min(subject.x, box.x + box.width)) - subject.x;
    const dy = Math.max(box.y, Math.min(subject.y, box.y + box.height)) - subject.y;
    expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(subject.radius + 2);
  });

  it("stands a name outside its own ring's visible edge", () => {
    // A ten-pixel sphere has a sixteen-pixel outer ring. The name must clear the latter, including on a retained diagonal.
    const ringed = { ...label("ringed"), radius: 16 };
    const placed = placeSpatialLabels([ringed], { width: 340, height: 220 }, [], new Map([[ringed.id, 4]]));
    const box = placed.get(ringed.id)!;
    expect(box.side).toBe(4);
    expect(Math.hypot(box.x - ringed.x, box.y - ringed.y)).toBeGreaterThanOrEqual(ringed.radius + 2);
    expect(placeSpatialLabels([ringed], { width: 340, height: 220 }, [], new Map()).get(ringed.id)?.y).toBe(90 + 16 + 7);
  });

  it.each([0, 3])("keeps a name clear of an unnamed ring with priority %i", priority => {
    const context = label("context");
    const ring: SpatialLabelBody = { id: "unnamed", priority, x: 195, y: 120, radius: 25 };
    // The first position clears the ten-pixel sphere but intersects its ring. Its name is absent from the candidates.
    const sphereOnly = placeSpatialLabels([context], { width: 340, height: 220 }, [], new Map(), [{ ...ring, radius: 10 }]);
    expect(sphereOnly.get(context.id)?.side).toBe(0);
    const placed = placeSpatialLabels([context], { width: 340, height: 220 }, [], new Map(), [ring]);
    const box = placed.get(context.id)!;
    expect(box.side).toBe(1);
    const dx = Math.max(box.x, Math.min(ring.x, box.x + box.width)) - ring.x;
    const dy = Math.max(box.y, Math.min(ring.y, box.y + box.height)) - ring.y;
    expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(ring.radius + 2);
    expect(placed.has(ring.id)).toBe(false);
  });

  it("rechecks a remembered side against new visible geometry, moving to open space even for lower-priority bodies before falling back", () => {
    const context = label("context"), viewport = { width: 340, height: 220 };
    const ring: SpatialLabelBody = { id: "new", priority: 3, x: 195, y: 120, radius: 25 };
    const before = placeSpatialLabels([context], viewport, [], new Map());
    const remembered = new Map([[context.id, before.get(context.id)!.side]]);
    expect(remembered.get(context.id)).toBe(0);
    // Pass 1 avoids both equal-priority and lower-priority visible bodies whenever another side is open.
    expect(placeSpatialLabels([context], viewport, [], remembered, [ring]).get(context.id)?.side).toBe(1);
    expect(placeSpatialLabels([context], viewport, [], remembered, [{ ...ring, priority: 5 }]).get(context.id)?.side).toBe(1);
  });

  it("never buries a clickable directory shell under a pinned label when open space exists, and falls back only when all 8 sides are blocked (2026-12-01)", () => {
    const viewport = { width: 420, height: 320 };
    const pinned: SpatialLabel = { id: "pinned", priority: 1, x: 210, y: 160, radius: 10, width: 120, height: 26 };
    // A lower-priority directory shell sits right below the pinned sphere (blocking preferred side 0).
    const shellBelow: SpatialLabelBody = { id: "shell:packages", priority: 5, x: 210, y: 192, radius: 22 };
    const open = placeSpatialLabels([pinned], viewport, [], new Map(), [pinned, shellBelow]);
    const box = open.get("pinned")!;
    expect(box.side).toBe(1);
    const dx = Math.max(box.x, Math.min(shellBelow.x, box.x + box.width)) - shellBelow.x;
    const dy = Math.max(box.y, Math.min(shellBelow.y, box.y + box.height)) - shellBelow.y;
    expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(shellBelow.radius + 2);

    // When lower-priority bodies surround every one of the 8 sides, the relaxed pass still places the pinned label
    // and chooses the least-overlapping side (2026-12-17: side 2 avoids hitting `b-below` plus both bottom corners).
    const surrounded: SpatialLabelBody[] = [
      { id: "b-below", priority: 5, x: 210, y: 195, radius: 20 },
      { id: "b-above", priority: 5, x: 210, y: 125, radius: 20 },
      { id: "b-right", priority: 5, x: 265, y: 160, radius: 20 },
      { id: "b-left", priority: 5, x: 155, y: 160, radius: 20 },
      { id: "b-br", priority: 5, x: 260, y: 195, radius: 20 },
      { id: "b-bl", priority: 5, x: 160, y: 195, radius: 20 },
      { id: "b-tr", priority: 5, x: 260, y: 125, radius: 20 },
      { id: "b-tl", priority: 5, x: 160, y: 125, radius: 20 }
    ];
    const fallbackSide = placeSpatialLabels([pinned], viewport, [], new Map(), [pinned, ...surrounded]).get("pinned")?.side;
    expect(fallbackSide).toBe(2);
    // Even on the relaxed pass, an equal- or higher-priority body on the chosen side still forces the label off it.
    const higherRight = surrounded.map(body => body.id === "b-right" ? { ...body, priority: 1 } : body);
    expect(placeSpatialLabels([pinned], viewport, [], new Map(), [pinned, ...higherRight]).get("pinned")?.side).not.toBe(2);
    const higherBelow = surrounded.map(body => body.id === "b-below" ? { ...body, priority: 1 } : body);
    expect(placeSpatialLabels([pinned], viewport, [], new Map(), [pinned, ...higherBelow]).get("pinned")?.side).not.toBe(0);
  });

  it("avoids the visible edge of an unnamed ring whose centre is outside the viewport", () => {
    const context = { ...label("near-edge"), x: 63 };
    const ring: SpatialLabelBody = { id: "outside", priority: 3, x: -10, y: 120, radius: 25 };
    const viewport = { width: 340, height: 220 };
    // The text begins at the viewport's eight-pixel inset. The off-screen centre cannot disclose a name, but its
    // outer ring reaches fifteen pixels into the viewport and would meet that text.
    expect(placeSpatialLabels([context], viewport, [], new Map(), [{ ...ring, radius: 10 }]).get(context.id)?.side).toBe(0);
    const box = placeSpatialLabels([context], viewport, [], new Map(), [ring]).get(context.id)!;
    expect(box.side).toBe(1);
    expect(box.x).toBe(8);
    const dx = Math.max(box.x, Math.min(ring.x, box.x + box.width)) - ring.x;
    const dy = Math.max(box.y, Math.min(ring.y, box.y + box.height)) - ring.y;
    expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(ring.radius + 2);
  });

  it("reserves no body at a popped chip's point while keeping its own offset", () => {
    const chip = { ...label("popped", 0), x: 120, y: 120, radius: 60, clear: 0, width: 50, height: 20 };
    const context = label("released");
    const placed = placeSpatialLabels([chip, context], { width: 340, height: 300 }, [], new Map());
    expect(placed.get(chip.id)?.y).toBe(120 + 60 + 7);
    expect(placed.get(context.id)?.side).toBe(0);
    // The released name may cover the chip's old centre, where there is now no visible body.
    const box = placed.get(context.id)!;
    expect(box.y).toBeLessThan(chip.y);
    expect(box.y + box.height).toBeGreaterThan(chip.y);
  });

  it("lays the names of directories popped one inside another apart, each beside the skin it had, and keeps nothing clear of them (third round)", () => {
    // Three popped directories, one inside the next, the centroids of what they released nearly one point and their skins nested.
    const popped = [{ id: "popped:src", radius: 120 }, { id: "popped:src/client", radius: 70 }, { id: "popped:src/client/views", radius: 30 }]
      .map(({ id, radius }, i) => ({ id, priority: 4, x: 400 + i, y: 300 - i, radius, clear: 0, width: 60, height: 24 }));
    const inner = { ...label("shell:src/client/views/localView", 5), x: 400, y: 220, radius: 4 };
    const placed = placeSpatialLabels([...popped, inner], { width: 800, height: 700 }, [], new Map());
    const tops = popped.map(item => placed.get(item.id)!.y);
    // Each below its own skin: the outer one farthest from the point, none on another.
    expect(tops).toEqual([300 + 120 + 7, 299 + 70 + 7, 298 + 30 + 7]);
    // A released shell's own name, less important, may still stand within what they released, beside its sphere.
    expect(placed.get(inner.id)?.side).toBe(0);
    expect(placeSpatialLabels([...popped.map(item => ({ ...item, clear: undefined })), inner], { width: 800, height: 700 }, [], new Map()).get(inner.id)?.side).not.toBe(0);
  });

  it("excludes faded non-partners from hover label candidates and blocking bodies so lit partners claim slots", () => {
    const attentionNodes = new Set(["hovered", "partner-a", "partner-b"]);
    const focused = spatialLabelAttention({
      id: "focused-unrelated",
      basePriority: 1,
      focusedId: "focused-unrelated",
      hoveredId: "hovered",
      inspectedActionId: "inspected-unrelated",
      attentionNodes
    });
    expect(focused).toEqual({ isHovered: false, isPartner: false, isFadedByHover: true, priority: null });

    const inspectedUnrelated = spatialLabelAttention({
      id: "inspected-unrelated",
      basePriority: 1,
      focusedId: "focused-unrelated",
      hoveredId: "hovered",
      inspectedActionId: "inspected-unrelated",
      attentionNodes
    });
    expect(inspectedUnrelated).toEqual({ isHovered: false, isPartner: false, isFadedByHover: true, priority: null });

    const hovered = spatialLabelAttention({
      id: "hovered",
      basePriority: 5,
      focusedId: "focused-unrelated",
      hoveredId: "hovered",
      inspectedActionId: null,
      attentionNodes
    });
    expect(hovered).toEqual({ isHovered: true, isPartner: false, isFadedByHover: false, priority: 1 });

    expect(spatialLabelAttention({
      id: "hovered",
      basePriority: ASKED_NAME,
      focusedId: null,
      hoveredId: "hovered",
      inspectedActionId: null,
      attentionNodes
    }).priority, "a pin that is pointed at keeps its rank").toBe(ASKED_NAME);

    const partner = spatialLabelAttention({
      id: "partner-a",
      basePriority: 5,
      focusedId: "focused-unrelated",
      hoveredId: "hovered",
      inspectedActionId: null,
      attentionNodes
    });
    expect(partner).toEqual({ isHovered: false, isPartner: true, isFadedByHover: false, priority: 2 });

    // Without hover, focused and inspected nodes keep their normal priorities.
    expect(spatialLabelAttention({
      id: "focused-unrelated",
      basePriority: 1,
      focusedId: "focused-unrelated",
      hoveredId: null,
      inspectedActionId: "inspected-unrelated",
      attentionNodes: null
    })).toEqual({ isHovered: false, isPartner: false, isFadedByHover: false, priority: 0 });
    expect(spatialLabelAttention({
      id: "inspected-unrelated",
      basePriority: 5,
      focusedId: "focused-unrelated",
      hoveredId: null,
      inspectedActionId: "inspected-unrelated",
      attentionNodes: null
    })).toEqual({ isHovered: true, isPartner: false, isFadedByHover: false, priority: 1 });

    // End-to-end placement: a lit partner stands right next to a faded focused node and a faded pinned node.
    // Before isolation, the faded priority-0/1 labels stole the space and their bodies blocked the priority-2 partner.
    const viewport = { width: 220, height: 140 };
    const hoveredLabel: SpatialLabel = { id: "hovered", priority: hovered.priority!, x: 40, y: 70, radius: 10, width: 60, height: 22 };
    const partnerLabel: SpatialLabel = { id: "partner-a", priority: partner.priority!, x: 150, y: 70, radius: 10, width: 80, height: 22 };
    const fadedFocused: SpatialLabel = { id: "focused-unrelated", priority: 0, x: 150, y: 70, radius: 22, width: 110, height: 26 };
    const fadedPinned: SpatialLabel = { id: "pinned-unrelated", priority: 1, x: 150, y: 102, radius: 18, width: 110, height: 26 };

    const crowded = placeSpatialLabels([hoveredLabel, partnerLabel, fadedFocused, fadedPinned], viewport, [], new Map());
    expect(crowded.has("focused-unrelated")).toBe(true);
    expect(crowded.has("partner-a")).toBe(false);

    const isolatedNodes = [
      { label: hoveredLabel, basePriority: 5 },
      { label: partnerLabel, basePriority: 5 },
      { label: fadedFocused, basePriority: 1 },
      { label: fadedPinned, basePriority: 1 }
    ].flatMap(({ label: item, basePriority }) => {
      const state = spatialLabelAttention({
        id: item.id,
        basePriority,
        focusedId: "focused-unrelated",
        hoveredId: "hovered",
        inspectedActionId: null,
        attentionNodes
      });
      return state.priority === null ? [] : [{ ...item, priority: state.priority }];
    });

    const isolated = placeSpatialLabels(isolatedNodes, viewport, [], new Map(), isolatedNodes);
    expect(isolated.has("hovered")).toBe(true);
    expect(isolated.has("partner-a")).toBe(true);
    expect(isolated.has("focused-unrelated")).toBe(false);
    expect(isolated.has("pinned-unrelated")).toBe(false);
  });

  it("keeps the active action-bar target un-faded and gives it a clamped fallback box so an action strip is never anonymous (2026-12-01)", () => {
    const attentionNodes = new Set(["other-hover"]);
    const target = spatialLabelAttention({
      id: "action-node",
      basePriority: 5,
      focusedId: null,
      hoveredId: "other-hover",
      inspectedActionId: null,
      actionTargetId: "action-node",
      attentionNodes
    });
    expect(target).toEqual({ isHovered: true, isPartner: false, isFadedByHover: false, priority: 1 });

    // Near the top edge with an action strip sitting just below: normal placement fails when crowded,
    // while fallbackSpatialLabelBox clamps cleanly inside the viewport without overlapping the action strip.
    const viewport = { width: 200, height: 120 };
    const actionBar = { x: 40, y: 68, width: 120, height: 34 };
    const cramped: SpatialLabel = { id: "action-node", priority: 1, x: 100, y: 50, radius: 14, width: 110, height: 24 };
    const fallback = fallbackSpatialLabelBox(cramped, viewport, [actionBar]);
    expect(fallback).not.toBeNull();
    expect(fallback!.x).toBeGreaterThanOrEqual(8);
    expect(fallback!.y).toBeGreaterThanOrEqual(8);
    expect(fallback!.x + fallback!.width).toBeLessThanOrEqual(viewport.width - 8);
    expect(fallback!.y + fallback!.height).toBeLessThanOrEqual(viewport.height - 8);
    // Above the sphere avoids the action bar below it (zero overlap area).
    expect(fallback!.y + fallback!.height).toBeLessThanOrEqual(actionBar.y);
  });
});

describe("screen-space hit fallback for small 3D spheres and shells (2026-12-01)", () => {
  it("catches tiny distant spheres and shell edges within the 14 px minimum hit radius without hitting empty canvas", () => {
    expect(MIN_SPATIAL_HIT_RADIUS).toBe(14);
    const tiny: ProjectedHitCandidate = { id: "lone.ts", x: 100, y: 100, radius: 2.5, depth: 0.4 };
    expect(pickNearestProjectedNode([tiny], 112, 105)).toBe("lone.ts");
    expect(pickNearestProjectedNode([tiny], 115, 100)).toBeUndefined();

    // A 10 px radius shell still gets the 14 px forgiveness zone just outside its rim, and a 22 px shell keeps its full 22 px radius.
    const smallShell: ProjectedHitCandidate = { id: "shell:small", x: 200, y: 100, radius: 10, depth: 0.3, isShell: true };
    const bigShell: ProjectedHitCandidate = { id: "shell:big", x: 300, y: 100, radius: 22, depth: 0.3, isShell: true };
    expect(pickNearestProjectedNode([smallShell, bigShell], 213, 100)).toBe("shell:small");
    expect(pickNearestProjectedNode([smallShell, bigShell], 320, 100)).toBe("shell:big");
    expect(pickNearestProjectedNode([smallShell, bigShell], 325, 100)).toBeUndefined();
  });

  it("ranks direct hits ahead of padded halos, keeps direct normal spheres ahead of shells, and confines quiet overview stars to a tight 6 px hit radius", () => {
    expect(QUIET_SPATIAL_HIT_RADIUS).toBe(6);
    const shell: ProjectedHitCandidate = { id: "shell:pkg", x: 100, y: 100, radius: 20, depth: 0.1, isShell: true };
    const fileBehind: ProjectedHitCandidate = { id: "pkg/a.ts", x: 108, y: 100, radius: 3, depth: 0.5 };
    // Tier 0 beats Tier 1: pressing directly inside the visible normal sphere seen through a closer shell wins.
    expect(pickNearestProjectedNode([shell, fileBehind], 106, 100)).toBe("pkg/a.ts");
    // Tier 1 beats Tier 2: pressing inside the shell's disc but outside the sphere's padded halo stays on the shell.
    expect(pickNearestProjectedNode([shell, fileBehind], 104, 100)).toBe("shell:pkg");
    // Tier 2 beats Tier 3: in empty space outside both, a padded normal sphere beats a padded shell.
    const smallShell: ProjectedHitCandidate = { id: "shell:s", x: 200, y: 100, radius: 8, depth: 0.1, isShell: true };
    const nearbyFile: ProjectedHitCandidate = { id: "near.ts", x: 220, y: 100, radius: 3, depth: 0.4 };
    expect(pickNearestProjectedNode([smallShell, nearbyFile], 211, 100)).toBe("near.ts");

    // Quiet overview stars use the tight 6 px hit radius, yield to any shell (even padded), and stay pickable in empty space.
    const star: ProjectedHitCandidate = { id: "upstream.env", x: 105, y: 100, radius: 2.8, depth: 0.05, quiet: true };
    expect(pickNearestProjectedNode([shell, star], 105, 100)).toBe("shell:pkg");
    const soloStar: ProjectedHitCandidate = { id: "solo.env", x: 400, y: 100, radius: 2.8, depth: 0.5, quiet: true };
    expect(pickNearestProjectedNode([soloStar], 405, 100)).toBe("solo.env");
    expect(pickNearestProjectedNode([soloStar], 407, 100)).toBeUndefined();

    // Two overlapping free spheres: the frontmost (smaller NDC depth) wins when the cursor is inside both or equidistant.
    const front: ProjectedHitCandidate = { id: "front.ts", x: 100, y: 100, radius: 5, depth: 0.2 };
    const back: ProjectedHitCandidate = { id: "back.ts", x: 100, y: 100, radius: 5, depth: 0.7 };
    expect(pickNearestProjectedNode([back, front], 103, 100)).toBe("front.ts");

    // Nodes behind the near plane or past the far plane are never picked.
    const behindCamera: ProjectedHitCandidate = { id: "behind.ts", x: 100, y: 100, radius: 10, depth: -1.2 };
    const pastFar: ProjectedHitCandidate = { id: "far.ts", x: 100, y: 100, radius: 10, depth: 1.05 };
    expect(pickNearestProjectedNode([behindCamera, pastFar], 100, 100)).toBeUndefined();
  });

  it("avoids cutting across a lower-priority cluster bubble when all sides touch only tiny (< 8 px) spheres", () => {
    const viewport = { width: 800, height: 600 };
    const pill: SpatialLabel = { id: "comm:big", x: 400, y: 300, radius: 20, width: 120, height: 24, priority: 2.3 };
    const cands = Array.from({ length: 8 }, (_, side) =>
      placeSpatialLabels([pill], viewport, [], new Map([["comm:big", side]])).get("comm:big")!
    );
    // Put a real 24 px lower-priority cluster on side 0 (default) and tiny 3 px specks on every other side.
    const cluster: SpatialLabelBody = { id: "comm:other", x: cands[0].x + 60, y: cands[0].y + 12, radius: 24, priority: 3.6 };
    const specks: SpatialLabelBody[] = cands.slice(1).map((c, i) => ({
      id: `speck-${i}`, x: c.x + 60, y: c.y + 12, radius: 3, priority: 5
    }));
    const placed = placeSpatialLabels([pill], viewport, [], new Map(), [cluster, ...specks]);
    expect(placed.get("comm:big")?.side).not.toBe(0);
    expect(placed.get("comm:big")?.side).toBe(1);
  });

  it("uses outer tethered rings for boxed-in shell/community labels to clear neighboring clusters and survive crowding", () => {
    const viewport = { width: 800, height: 600 };
    const pill: SpatialLabel = { id: "comm:client", x: 400, y: 300, radius: 16, width: 110, height: 24, priority: 2.55, allowOuterRings: true };
    const ring0 = Array.from({ length: 8 }, (_, side) =>
      placeSpatialLabels([pill], viewport, [], new Map([["comm:client", side]])).get("comm:client")!
    );
    // Surround all 8 tight ring-0 positions with higher-priority neighbor clusters (blocking ring 0 even on `"priority"`).
    const blockers: SpatialLabelBody[] = ring0.map((c, i) => ({
      id: `comm:hi-${i}`, x: c.x + 55, y: c.y + 12, radius: 12, priority: 2.3
    }));
    // Without outer rings, the boxed-in pill is dropped.
    expect(placeSpatialLabels([{ ...pill, allowOuterRings: false }], viewport, [], new Map(), blockers).has("comm:client")).toBe(false);
    // With outer rings, the pill steps out onto a clear outer ring (side >= 10) without overlapping any blocker.
    const rescued = placeSpatialLabels([pill], viewport, [], new Map(), blockers).get("comm:client")!;
    expect(rescued).toBeDefined();
    expect(rescued.side).toBeGreaterThanOrEqual(10);
    for (const b of blockers) {
      const dx = Math.max(rescued.x, Math.min(b.x, rescued.x + rescued.width)) - b.x;
      const dy = Math.max(rescued.y, Math.min(b.y, rescued.y + rescued.height)) - b.y;
      expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(b.radius + 4 - 1e-6);
    }
    // Lower-priority 2-sphere clusters (radius = 6 px) are also avoided by stepping out rather than dropping into `"priority"`.
    const smallBlockers: SpatialLabelBody[] = ring0.map((c, i) => ({
      id: `comm:lo-${i}`, x: c.x + 55, y: c.y + 12, radius: 6, priority: 5
    }));
    const cleared = placeSpatialLabels([pill], viewport, [], new Map(), smallBlockers).get("comm:client")!;
    expect(cleared.side).toBeGreaterThanOrEqual(10);
    // Non-remembered placement on `"all"`/`"clusters"` enforces a 4 px margin (rejecting a 3 px hairline kiss).
    const kiss: SpatialLabelBody = { id: "docs", x: ring0[0].x + 55, y: ring0[0].y + ring0[0].height + 23, radius: 20, priority: 2.5 };
    expect(placeSpatialLabels([pill], viewport, [], new Map(), [kiss]).get("comm:client")?.side).toBe(1);
    // Once a side is already remembered, the 3 px clearance still holds (hysteresis without overlapping `radius`).
    expect(placeSpatialLabels([pill], viewport, [], new Map([["comm:client", 0]]), [kiss]).get("comm:client")?.side).toBe(0);
  });
});

describe("3D label drag-to-orbit gesture classification", () => {
  const pointerDown = (overrides: Partial<SpatialLabelPointerInput> = {}): SpatialLabelPointerInput => ({
    pointerId: 1,
    button: 0,
    clientX: 400,
    clientY: 300,
    pageX: 400,
    pageY: 300,
    pointerType: "mouse",
    isPrimary: true,
    buttons: 1,
    ctrlKey: false,
    shiftKey: false,
    metaKey: false,
    altKey: false,
    isTrusted: true,
    ...overrides
  });

  it("accepts primary, middle, and secondary buttons for orbit/dolly/pan handoff and ignores auxiliary buttons", () => {
    expect(SPATIAL_LABEL_DRAG_THRESHOLD).toBe(5);
    expect(isSpatialLabelOrbitButton(0)).toBe(true);
    expect(isSpatialLabelOrbitButton(1)).toBe(true);
    expect(isSpatialLabelOrbitButton(2)).toBe(true);
    expect(isSpatialLabelOrbitButton(3)).toBe(false);
    expect(isSpatialLabelOrbitButton(4)).toBe(false);
    expect(beginSpatialLabelGesture(pointerDown({ button: 3 }))).toBeNull();
  });

  it("keeps movement at or below the threshold as a click and hands off to orbit once movement exceeds it", () => {
    const start = beginSpatialLabelGesture(pointerDown())!;
    expect(start).toMatchObject({ moved: false, forwarded: false, startX: 400, startY: 300 });

    // Exactly at threshold (3-4-5 triangle = 5 px) stays pending so slight click jitter never hijacks a click.
    const jitter = advanceSpatialLabelGesture(start, { pointerId: 1, clientX: 403, clientY: 304 });
    expect(jitter.action).toBe("pending");
    expect(jitter.gesture?.moved).toBe(false);
    expect(resolveSpatialLabelClick(jitter.gesture, { detail: 1, building: false })).toBe("activate");

    // Different pointer id is ignored.
    const otherPointer = advanceSpatialLabelGesture(start, { pointerId: 99, clientX: 500, clientY: 500 });
    expect(otherPointer.action).toBe("ignore");
    expect(otherPointer.gesture).toBe(start);

    // Moving past 5 px triggers orbit handoff once and suppresses any trailing click on release.
    const orbit = advanceSpatialLabelGesture(jitter.gesture, { pointerId: 1, clientX: 406, clientY: 300 });
    expect(orbit.action).toBe("start-orbit");
    expect(orbit.gesture).toMatchObject({ moved: true, forwarded: true });
    expect(resolveSpatialLabelClick(orbit.gesture, { detail: 1, building: false })).toBe("suppress");

    // Further moves report dragging without firing a second handoff.
    const again = advanceSpatialLabelGesture(orbit.gesture, { pointerId: 1, clientX: 450, clientY: 320 });
    expect(again.action).toBe("dragging");
  });

  it("keeps keyboard and programmatic activations (detail === 0) working even while building or without a pointer gesture", () => {
    expect(resolveSpatialLabelClick(null, { detail: 0, building: false })).toBe("activate");
    expect(resolveSpatialLabelClick(null, { detail: 0, building: true })).toBe("activate");
    expect(resolveSpatialLabelClick(null, { detail: 1, building: false })).toBe("suppress");

    const start = beginSpatialLabelGesture(pointerDown())!;
    expect(resolveSpatialLabelClick(start, { detail: 1, building: true })).toBe("suppress");
    expect(resolveSpatialLabelClick(start, { detail: 1, building: false })).toBe("activate");
  });

  it("distinguishes right-click context menu from right-drag camera pan on labels", () => {
    const right = beginSpatialLabelGesture(pointerDown({ button: 2, buttons: 2 }))!;
    expect(resolveSpatialLabelClick(right, { detail: 1, building: false })).toBe("suppress");
    expect(resolveSpatialLabelRightUp(right, { pointerId: 1, button: 2, building: false })).toBe("open-menu");
    expect(resolveSpatialLabelRightUp(right, { pointerId: 1, button: 2, building: true })).toBe("suppress");
    expect(resolveSpatialLabelRightUp(right, { pointerId: 2, button: 2, building: false })).toBe("ignore");

    const panned = advanceSpatialLabelGesture(right, { pointerId: 1, clientX: 420, clientY: 310 });
    expect(panned.action).toBe("start-orbit");
    expect(resolveSpatialLabelRightUp(panned.gesture, { pointerId: 1, button: 2, building: false })).toBe("suppress");
  });
});

it("crosses only a competing enclosing shell before covering a neighbouring core", () => {
  const inner = { id: "history", x: 240, y: 180, radius: 40, priority: 1, width: 78, height: 22 };
  const outer = { ...inner, id: "explorer", radius: 160 };
  const left = { ...inner, id: "other", x: 157, priority: 5 };
  const place = (choices?: Set<string>) => placeSpatialLabels([inner], { width: 500, height: 400 }, [],
    new Map([[inner.id, 3]]), [inner, outer, left], undefined, choices).get(inner.id);
  expect(place()).toBeUndefined();
  expect(place(new Set(["history", "other"]))).toBeUndefined();
  expect(place(new Set(["history", "explorer"]))).toMatchObject({ x: 201, y: 227, side: 0 });
});

describe("interior-silhouette fallback for giant and edge-clipped shells", () => {
  const viewport = { width: 1280, height: 800 };
  const topBar: { x: number; y: number; width: number; height: number } = { x: 0, y: 0, width: 1280, height: 64 };

  const overlapsWithGap = (
    a: { x: number; y: number; width: number; height: number },
    b: { x: number; y: number; width: number; height: number }
  ): boolean => a.x < b.x + b.width + SPATIAL_LABEL_GAP && a.x + a.width + SPATIAL_LABEL_GAP > b.x
    && a.y < b.y + b.height + SPATIAL_LABEL_GAP && a.y + a.height + SPATIAL_LABEL_GAP > b.y;

  it("anchors a top-clipped giant shell with an off-screen centre inside its visible dome, clear of header and sibling shells", () => {
    // Centre is off-screen above the top edge and radius spans past both sides: diagonals fall outside `[8, 1272]`
    // while ordinary `below` (`y = 557`) is blocked by `packages`, so every ordinary perimeter candidate fails.
    const tests: SpatialLabel = { id: "directory:tests", x: 640, y: -300, radius: 850, priority: 5, width: 112, height: 26 };
    const packages: SpatialLabelBody = { id: "directory:packages", x: 640, y: 610, radius: 220, priority: 5 };
    const placed = placeSpatialLabels([tests], viewport, [topBar], new Map(), [tests, packages]);
    const box = placed.get("directory:tests");
    expect(box).toBeDefined();
    expect(box!.side).toBeGreaterThanOrEqual(8);
    expect(box!.x).toBeGreaterThanOrEqual(8);
    expect(box!.y).toBeGreaterThanOrEqual(8);
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width - 8);
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height - 8);
    expect(overlapsWithGap(box!, topBar)).toBe(false);
    // Label centre stays strictly inside `tests`'s projected disc.
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;
    expect(Math.hypot(cx - tests.x, cy - tests.y)).toBeLessThanOrEqual(tests.radius - 4);
    // Still avoids the equal-priority sibling giant shell `packages`.
    const dx = Math.max(box!.x, Math.min(packages.x, box!.x + box!.width)) - packages.x;
    const dy = Math.max(box!.y, Math.min(packages.y, box!.y + box!.height)) - packages.y;
    expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(packages.radius + 2);
  });

  it("places a viewport-spanning shell inside its silhouette without crossing a higher-priority body or existing label, and ignores tiny slivers", () => {
    const huge: SpatialLabel = { id: "directory:tests", x: 640, y: 400, radius: 700, priority: 5, width: 110, height: 26 };
    const focused: SpatialLabel = { id: "directory:", x: 640, y: 400, radius: 12, priority: 0, width: 80, height: 24 };
    const bottomBar = { x: 0, y: 740, width: 1280, height: 60 };
    const placed = placeSpatialLabels([huge, focused], viewport, [topBar, bottomBar], new Map());
    const hugeBox = placed.get("directory:tests");
    const focusedBox = placed.get("directory:");
    expect(focusedBox).toBeDefined();
    expect(hugeBox).toBeDefined();
    expect(overlapsWithGap(hugeBox!, topBar)).toBe(false);
    expect(overlapsWithGap(hugeBox!, bottomBar)).toBe(false);
    expect(overlapsWithGap(hugeBox!, focusedBox!)).toBe(false);
    // Must not land on the higher-priority focused body.
    const dx = Math.max(hugeBox!.x, Math.min(focused.x, hugeBox!.x + hugeBox!.width)) - focused.x;
    const dy = Math.max(hugeBox!.y, Math.min(focused.y, hugeBox!.y + hugeBox!.height)) - focused.y;
    expect(Math.hypot(dx, dy)).toBeGreaterThanOrEqual(focused.radius + 2);

    // Thin edge-grazing sliver (only 12 px inside inset viewport) must not receive an interior fallback label
    // when its ordinary below candidate (`y = 27`) is blocked by the top header.
    const sliver: SpatialLabel = { id: "directory:sliver", x: 640, y: -380, radius: 400, priority: 5, width: 110, height: 26 };
    expect(placeSpatialLabels([sliver], viewport, [topBar], new Map()).has("directory:sliver")).toBe(false);
  });

  it("keeps crowded sub-threshold bodies hidden and restores ordinary side preference when zooming back out", () => {
    const tightViewport = { width: 220, height: 220 };
    const belowThreshold: SpatialLabel = {
      id: "small-shell",
      x: 110,
      y: 110,
      radius: LARGE_BODY_INTERIOR_LABEL_RADIUS_PX - 1,
      priority: 5,
      width: 90,
      height: 24
    };
    expect(placeSpatialLabels([belowThreshold], tightViewport, [], new Map()).has("small-shell")).toBe(false);

    // Giant focused shell gets an interior placement that `focus` perimeter travel does not kick off-screen,
    // and once zoomed out it returns to ordinary side 0 (not biased by the interior sentinel).
    const giantFocused: SpatialLabel = { id: "shell:tests", x: 640, y: 400, radius: 700, priority: 0, width: 110, height: 26 };
    const zoomedIn = placeSpatialLabels([giantFocused], viewport, [topBar], new Map(), [giantFocused], { hold: false, pixels: 12 }).get("shell:tests")!;
    expect(zoomedIn.side).toBeGreaterThanOrEqual(8);
    expect(zoomedIn.x).toBeGreaterThanOrEqual(8);
    expect(zoomedIn.y).toBeGreaterThanOrEqual(8);
    const zoomedOut = placeSpatialLabels(
      [{ ...giantFocused, radius: 40 }],
      viewport,
      [topBar],
      new Map([["shell:tests", zoomedIn.side]]),
      [{ ...giantFocused, radius: 40 }],
      { hold: false, pixels: 12 }
    ).get("shell:tests")!;
    expect(zoomedOut.side).toBe(0);
  });
});

describe("3D continuous distance LOD: In-Place Interior Peek hysteresis and Flow cluster landmarks", () => {
  it("enters In-Place Interior Peek at >= 95 px and collapses only below 75 px without flicker", () => {
    expect(INTERIOR_PEEK_ENTER_PX).toBe(95);
    expect(INTERIOR_PEEK_EXIT_PX).toBe(75);
    const eligible = new Set(["shell:client", "shell:history"]);

    // Below 95 px does not enter.
    let peeking = updatePeekingShells(new Set(), new Map([["shell:client", 94.9], ["shell:history", 50]]), eligible);
    expect([...peeking]).toEqual([]);

    // Crossing >= 95 px enters cleanly.
    peeking = updatePeekingShells(peeking, new Map([["shell:client", 95], ["shell:history", 60]]), eligible);
    expect([...peeking]).toEqual(["shell:client"]);

    // Backing away into the hysteresis band (75..94 px) keeps peeking stable with zero flicker.
    peeking = updatePeekingShells(peeking, new Map([["shell:client", 82], ["shell:history", 94]]), eligible);
    expect([...peeking]).toEqual(["shell:client"]);
    peeking = updatePeekingShells(peeking, new Map([["shell:client", 75]]), eligible);
    expect([...peeking]).toEqual(["shell:client"]);

    // Dropping strictly below 75 px exits back to overview mode.
    peeking = updatePeekingShells(peeking, new Map([["shell:client", 74.9]]), eligible);
    expect([...peeking]).toEqual([]);

    // Ineligible shells drop immediately even if large.
    peeking = updatePeekingShells(new Set(["shell:client"]), new Map([["shell:client", 140]]), new Set(["shell:history"]));
    expect([...peeking]).toEqual([]);

    // Resting overview shells (zoomEngaged = false) stay closed even when projected radius is large.
    expect([...updatePeekingShells(new Set(["shell:client"]), new Map([["shell:client", 180]]), eligible, false)]).toEqual([]);
  });

  it("gates In-Place Interior Peek on zooming closer than arrival framing with hysteresis", () => {
    expect(INTERIOR_PEEK_ZOOM_ENTER_RATIO).toBe(0.85);
    expect(INTERIOR_PEEK_ZOOM_EXIT_RATIO).toBe(0.94);

    // At arrival framing (1.0x) or slight drift (0.86x), peek stays disengaged so large overview bubbles stay calm.
    expect(updatePeekZoomGate(false, 400, 400)).toBe(false);
    expect(updatePeekZoomGate(false, 344, 400)).toBe(false);

    // Zooming at least 15% closer (<= 0.85x) unlocks interior peek.
    expect(updatePeekZoomGate(false, 340, 400)).toBe(true);
    expect(updatePeekZoomGate(false, 220, 400)).toBe(true);

    // Backing out inside the hysteresis deadband (0.85..0.94x) holds engaged without flicker.
    expect(updatePeekZoomGate(true, 360, 400)).toBe(true);
    expect(updatePeekZoomGate(true, 376, 400)).toBe(true);

    // Backing out past 0.94x returns to calm overview mode.
    expect(updatePeekZoomGate(true, 377, 400)).toBe(false);
    expect(updatePeekZoomGate(true, 420, 400)).toBe(false);

    // Unset arrival distance fails open cleanly; non-positive live distance stays disengaged.
    expect(updatePeekZoomGate(false, 300, Number.NaN)).toBe(true);
    expect(updatePeekZoomGate(false, 300, 0)).toBe(true);
    expect(updatePeekZoomGate(true, 0, 400)).toBe(false);
  });

  it("derives readable Flow cluster landmark names from dominant folders or hub files and never emits 'Cluster N'", () => {
    expect(isGenericClusterName("")).toBe(true);
    expect(isGenericClusterName("Cluster 1")).toBe(true);
    expect(isGenericClusterName("cluster_12")).toBe(true);
    expect(isGenericClusterName("Community 3")).toBe(true);
    expect(isGenericClusterName("history")).toBe(false);

    // Dominant folder prefix (>= 60% of files).
    expect(flowClusterLandmarkName([
      "packages/explorer/src/client/history/moment.ts",
      "packages/explorer/src/client/history/rekey.ts",
      "packages/explorer/src/client/history/scrubber.ts"
    ])).toBe("history");

    // Skips boilerplate folder segments (`src`, `packages`) to surface meaningful package/subsystem name.
    expect(flowClusterLandmarkName([
      "packages/engine/src/index.ts",
      "packages/engine/src/config.ts"
    ])).toBe("engine");

    // Qualifies generic leaf folder (`shared`) with its parent for disambiguation.
    expect(flowClusterLandmarkName([
      "packages/explorer/src/shared/graph.ts",
      "packages/explorer/src/shared/types.ts"
    ])).toBe("explorer/shared");

    // Partial majority (>= 55% with no 100% shared descriptive folder) is explicitly qualified with `matched/total`.
    expect(flowClusterLandmarkName([
      "packages/explorer/src/client/a.ts",
      "packages/explorer/src/client/b.ts",
      "packages/explorer/src/client/c.ts",
      "scripts/helper.ts"
    ])).toBe("client (3/4)");

    // Cross-cutting Flow cluster spanning unrelated folders (< 55%) lists top disjoint buckets instead of a hub filename.
    expect(flowClusterLandmarkName([
      "api/PaymentsController.cs",
      "domain/Ledger.cs",
      "infra/SqlStore.cs",
      "tests/PaymentsTest.cs"
    ], "api/PaymentsController.cs", "Cluster 4")).toBe("api + domain + …");

    // Cross-cutting cluster across two packages (no generic `packages` label, no pretending it is only `billing`).
    expect(flowClusterLandmarkName([
      "packages/billing/src/index.ts",
      "packages/shipping/src/carrier.ts"
    ], "packages/billing/src/index.ts")).toBe("billing + shipping");

    // One folder plus root-level file qualifies the share rather than claiming the root file sits inside the folder.
    expect(flowClusterLandmarkName([
      "packages/billing/src/a.ts",
      "root.ts"
    ])).toBe("billing (1/2)");

    // Single-file or root-only cluster still falls back to a non-generic hub stem and never emits bare `index`/`types`.
    expect(flowClusterLandmarkName(["PaymentsController.cs", "Ledger.cs"], "PaymentsController.cs")).toBe("PaymentsController");
    expect(flowClusterLandmarkName(["index.ts", "types.ts"], "index.ts", "Cluster 2")).toBe("workspace");

    // Even with a synthetic fallback and empty file list, never outputs "Cluster N".
    const fallbackName = flowClusterLandmarkName([], undefined, "Cluster 7");
    expect(isGenericClusterName(fallbackName)).toBe(false);
    expect(fallbackName).not.toMatch(/^cluster/i);
  });

  it("inspects a clicked interior peek file strictly in place without mutating pins or extracting it from its closed shell", () => {
    const events: string[] = [];
    let selected: PeekedFileSelection | null = null;
    const indexNode = { id: "packages/explorer/src/client/index.ts", name: "index.ts" };

    // With direct inspection callback wired: selects in place FIRST, then opens Evidence Reader without toggling pins.
    const inspected = executePeekedFilePress({
      fileId: indexNode.id,
      seedId: "shell:packages/explorer/src/client",
      hasBundledDoc: () => false,
      resolveFileNode: id => (id === indexNode.id ? indexNode : undefined),
      onShowBundledDoc: path => events.push(`doc:${path}`),
      onSelectInPlace: sel => {
        selected = sel;
        events.push(`select:${sel.seed}:${sel.id}`);
      },
      onInspectNode: node => {
        // When openInspection synchronously triggers forceGraphView.render(), selected is ALREADY set so
        // isPeekInspectionKeptInPlace keeps the closed shell intact (0 px jump, unchanged membership).
        expect(isPeekInspectionKeptInPlace({
          selectedUnit: selected,
          discoveredFileId: node.id,
          pinnedIds: new Set(["packages/explorer/src/client/history/moment.ts"]),
          subjectId: null
        })).toBe(true);
        events.push(`inspect:${node.id}`);
      },
      onShowNodeActions: node => events.push(`actions:${node.id}`)
    });
    expect(inspected.kind).toBe("inspected-in-place");
    expect(selected).toEqual({
      seed: "shell:packages/explorer/src/client",
      id: indexNode.id,
      openedInspection: true
    });
    expect(events).toEqual([
      `select:shell:packages/explorer/src/client:${indexNode.id}`,
      `inspect:${indexNode.id}`
    ]);

    // Explicitly pinning or centring on the file releases in-place suppression cleanly.
    expect(isPeekInspectionKeptInPlace({
      selectedUnit: selected,
      discoveredFileId: indexNode.id,
      pinnedIds: new Set([indexNode.id]),
      subjectId: null
    })).toBe(false);
    expect(isPeekInspectionKeptInPlace({
      selectedUnit: selected,
      discoveredFileId: indexNode.id,
      pinnedIds: new Set(),
      subjectId: indexNode.id
    })).toBe(false);

    // Without direct inspection callback: still selects in place and opens actions menu (Inspect / Pin) without pinning.
    events.length = 0;
    const fallback = executePeekedFilePress({
      fileId: indexNode.id,
      seedId: "shell:packages/explorer/src/client",
      hasBundledDoc: () => false,
      resolveFileNode: id => (id === indexNode.id ? indexNode : undefined),
      onShowBundledDoc: path => events.push(`doc:${path}`),
      onSelectInPlace: sel => { selected = sel; events.push(`select:${sel.id}`); },
      onShowNodeActions: node => events.push(`actions:${node.id}`)
    });
    expect(fallback.kind).toBe("actions-in-place");
    expect(events).toEqual([`select:${indexNode.id}`, `actions:${indexNode.id}`]);

    // Bundled related docs open directly without mutating shell selection.
    events.length = 0;
    const doc = executePeekedFilePress({
      fileId: "related:docs/vision.md",
      seedId: "shell:docs",
      hasBundledDoc: path => path === "docs/vision.md",
      resolveFileNode: () => undefined,
      onShowBundledDoc: path => events.push(`doc:${path}`),
      onSelectInPlace: sel => events.push(`select:${sel.id}`),
      onShowNodeActions: () => events.push("actions")
    });
    expect(doc.kind).toBe("bundled-doc");
    expect(events).toEqual(["doc:docs/vision.md"]);
  });

  it("resolves live internal sibling, external free-sphere, neighbor-unit, and veiled-shell peek wires with exact role polarities while omitting unlocated endpoints", () => {
    const unitFiles = new Map([
      ["client/index.ts", { seed: "shell:client", x: 100, y: 0, z: 0, radius: 4 }],
      ["client/types.ts", { seed: "shell:client", x: 120, y: 10, z: 0, radius: 4 }],
      ["client/dom.ts", { seed: "shell:client", x: 80, y: -12, z: 4, radius: 3 }],
      ["panels/tray.ts", { seed: "shell:panels", x: 240, y: 20, z: 0, radius: 4 }]
    ]);
    const freeNodes = new Map([
      ["history/moment.ts", { x: -120, y: 15, z: 0, radius: 8 }],
      ["related:docs/vision.md", { x: -80, y: 90, z: 0, radius: 6 }]
    ]);
    const veiledShells = new Map([
      ["engine/a.ts", { id: "shell:engine", x: -240, y: -40, z: 0, radius: 22 }],
      ["engine/b.ts", { id: "shell:engine", x: -240, y: -40, z: 0, radius: 22 }]
    ]);

    const resolved = resolvePeekWires({
      source: { seed: "shell:client", id: "client/index.ts", x: 100, y: 0, z: 0, radius: 4 },
      links: [
        // Internal sibling offers to index.ts (index.ts -> types.ts forward)
        { source: "client/index.ts", target: "client/types.ts", kind: "dependency", count: 5, forward: 5, backward: 0 },
        // Internal sibling uses index.ts (dom.ts -> index.ts forward)
        { source: "client/dom.ts", target: "client/index.ts", kind: "dependency", count: 2, forward: 2, backward: 0 },
        // External free sphere reciprocal (both)
        { source: "client/index.ts", target: "history/moment.ts", kind: "dependency", count: 4, forward: 3, backward: 1 },
        // Neighbor unveiled file inside another shell
        { source: "client/index.ts", target: "panels/tray.ts", kind: "dependency", count: 3, forward: 3, backward: 0 },
        // Two files in the same external veiled shell merge into ONE shell wire with combined count & mutual role
        { source: "client/index.ts", target: "engine/a.ts", kind: "dependency", count: 2, forward: 2, backward: 0 },
        { source: "engine/b.ts", target: "client/index.ts", kind: "dependency", count: 1, forward: 1, backward: 0 },
        // Related doc link
        { source: "client/index.ts", target: "related:docs/vision.md", kind: "related-doc", count: 1, forward: 1, backward: 0 },
        // Unlocated file, self-link, and containment must be cleanly omitted
        { source: "client/index.ts", target: "unlocated/missing.ts", kind: "dependency", count: 7, forward: 7, backward: 0 },
        { source: "client/index.ts", target: "client/index.ts", kind: "dependency", count: 2, forward: 2, backward: 0 },
        { source: "directory:client", target: "client/index.ts", kind: "containment", count: 1, forward: 1, backward: 0 }
      ],
      unitFiles,
      freeNodes,
      shellOfFile: fileId => veiledShells.get(fileId)
    });

    const byTarget = new Map(resolved.wires.map(w => [w.toId, w]));
    expect(byTarget.size).toBe(6);
    expect(byTarget.get("client/types.ts")).toMatchObject({ internal: true, role: "offers", count: 5 });
    expect(byTarget.get("client/dom.ts")).toMatchObject({ internal: true, role: "uses", count: 2 });
    expect(byTarget.get("history/moment.ts")).toMatchObject({ internal: false, role: "both", count: 4 });
    expect(byTarget.get("panels/tray.ts")).toMatchObject({ internal: false, role: "offers", count: 3 });
    expect(byTarget.get("shell:engine")).toMatchObject({ internal: false, role: "both", count: 3 });
    expect(byTarget.get("related:docs/vision.md")).toMatchObject({ internal: false, role: "related-doc", count: 1 });
    expect(byTarget.has("unlocated/missing.ts")).toBe(false);

    // Internal wires sort before external wires so local structure stays prioritized under cap.
    expect(resolved.wires[0].internal).toBe(true);
    expect(resolved.wires[1].internal).toBe(true);
    expect(resolved.partnerRoles.get("client/types.ts")).toBe("offers");
    expect(resolved.partnerRoles.get("client/dom.ts")).toBe("uses");
    expect(resolved.partnerRoles.get("history/moment.ts")).toBe("both");
    expect(resolved.partnerRoles.get("shell:engine")).toBe("both");
  });

  it("prefers meaningful folder/package names across sibling Flow clusters and disambiguates collisions with hub file stems", () => {
    const names = disambiguateFlowClusterNames([
      {
        id: "comm:1",
        files: [
          "packages/explorer/src/client/views/forceGraphView.ts",
          "packages/explorer/src/client/views/forceGraphBatches.ts",
          "packages/explorer/src/client/views/forceGraphLighting.ts"
        ],
        hubPath: "packages/explorer/src/client/views/forceGraphView.ts",
        fallback: "forceGraphView.ts"
      },
      {
        id: "comm:2",
        files: [
          "packages/explorer/src/client/views/worldMap/controller.ts",
          "packages/explorer/src/client/views/worldMap/model.ts",
          "packages/explorer/src/client/views/worldMap/view.ts"
        ],
        hubPath: "packages/explorer/src/client/views/worldMap/controller.ts",
        fallback: "controller.ts"
      },
      {
        id: "comm:3",
        files: [
          "packages/explorer/src/client/views/localView/render.ts",
          "packages/explorer/src/client/views/localView/layout.ts",
          "packages/explorer/src/client/views/forceGraphCamera.ts"
        ],
        hubPath: "packages/explorer/src/client/views/localView/render.ts",
        fallback: "render.ts"
      }
    ]);

    // `comm:3` holds 2 files in `localView` plus `forceGraphCamera.ts` directly in `views`, so its exact 100%
    // containing folder is `views` — disambiguated honestly beside `comm:1` instead of claiming pure `localView`.
    expect(names.get("comm:1")).toBe("views / forceGraphView");
    expect(names.get("comm:2")).toBe("worldMap");
    expect(names.get("comm:3")).toBe("views / render");

    // Two sibling clusters sharing the same dominant folder disambiguate cleanly via their distinct hub stems,
    // inserting ` / stem` before any `(matched/total)` share suffix so callers can suppress duplicate `· total`.
    const collided = disambiguateFlowClusterNames([
      {
        id: "a",
        files: ["packages/engine/src/live-docs/a.ts", "packages/engine/src/live-docs/b.ts"],
        hubPath: "packages/engine/src/live-docs/address.ts"
      },
      {
        id: "b",
        files: ["packages/engine/src/live-docs/c.ts", "packages/engine/src/live-docs/d.ts"],
        hubPath: "packages/engine/src/live-docs/scanner.ts"
      },
      {
        id: "m1",
        files: ["packages/engine/src/live-docs/a.ts", "packages/engine/src/live-docs/b.ts", "scripts/x.ts"],
        hubPath: "packages/engine/src/live-docs/address.ts"
      },
      {
        id: "m2",
        files: ["packages/engine/src/live-docs/c.ts", "packages/engine/src/live-docs/d.ts", "scripts/y.ts"],
        hubPath: "packages/engine/src/live-docs/scanner.ts"
      }
    ]);
    expect(collided.get("a")).toBe("live-docs / address");
    expect(collided.get("b")).toBe("live-docs / scanner");
    expect(collided.get("m1")).toBe("live-docs / address (2/3)");
    expect(collided.get("m2")).toBe("live-docs / scanner (2/3)");

    // When two distinct clusters still collide after leaf folder + hub stem (e.g. legacy vs modernized sibling projects),
    // walk up descriptive ancestors (skipping generic `src` and shared intermediate/root segments) and keep `(matched/total)` last.
    const ancestorCollided = disambiguateFlowClusterNames([
      {
        id: "legacy",
        files: [
          "repo/eShopLegacyNTier/src/Services/eShopWCFService/ICatalogService.cs",
          "repo/eShopLegacyNTier/src/Services/eShopWCFService/CatalogService.cs"
        ],
        hubPath: "repo/eShopLegacyNTier/src/Services/eShopWCFService/ICatalogService.cs"
      },
      {
        id: "modern",
        files: [
          "repo/eShopModernizedNTier/src/Services/eShopWCFService/ICatalogService.cs",
          "repo/eShopModernizedNTier/src/Services/eShopWCFService/CatalogService.cs"
        ],
        hubPath: "repo/eShopModernizedNTier/src/Services/eShopWCFService/ICatalogService.cs"
      },
      {
        id: "mix-a",
        files: [
          "appA/src/Catalog/Item.cs",
          "appA/src/Catalog/Store.cs",
          "shared/Util.cs"
        ],
        hubPath: "appA/src/Catalog/Item.cs"
      },
      {
        id: "mix-b",
        files: [
          "appB/src/Catalog/Item.cs",
          "appB/src/Catalog/Store.cs",
          "shared/Util.cs"
        ],
        hubPath: "appB/src/Catalog/Item.cs"
      },
      {
        id: "tri-1",
        files: ["alpha/src/Api/Index.ts", "alpha/src/Api/Orders.ts"],
        hubPath: "alpha/src/Api/Orders.ts"
      },
      {
        id: "tri-2",
        files: ["beta/src/Api/Index.ts", "beta/src/Api/Orders.ts"],
        hubPath: "beta/src/Api/Orders.ts"
      },
      {
        id: "tri-3",
        files: ["alpha/src/Api/Index.ts", "alpha/src/Api/Billing.ts"],
        hubPath: "alpha/src/Api/Billing.ts"
      }
    ]);
    expect(ancestorCollided.get("legacy")).toBe("eShopLegacyNTier / eShopWCFService");
    expect(ancestorCollided.get("modern")).toBe("eShopModernizedNTier / eShopWCFService");
    expect(ancestorCollided.get("mix-a")).toBe("appA / Catalog (2/3)");
    expect(ancestorCollided.get("mix-b")).toBe("appB / Catalog (2/3)");
    // When a third sibling shares `Api` with a distinct hub stem (`Billing`), keep `Orders` so `tri-1` stays distinct from `tri-3`.
    expect(ancestorCollided.get("tri-1")).toBe("alpha / Api / Orders");
    expect(ancestorCollided.get("tri-2")).toBe("beta / Api / Orders");
    expect(ancestorCollided.get("tri-3")).toBe("Api / Billing");

    // Plain-English tooltips explain majority shares and cross-cutting mixes while pure 100% folders stay null.
    expect(flowClusterLandmarkTooltip(["packages/explorer/src/client/a.ts", "packages/explorer/src/client/b.ts"])).toBeNull();
    const majorityFiles = [
      ...Array.from({ length: 81 }, (_, i) => `packages/explorer/src/client/f${i}.ts`),
      ...Array.from({ length: 18 }, (_, i) => `packages/engine/src/e${i}.ts`)
    ];
    expect(flowClusterLandmarkTooltip(majorityFiles)).toBe("81 of 99 files inside packages/explorer/src/client (18 from other folders)");
    const mixedFiles = [
      ...Array.from({ length: 140 }, (_, i) => `tests/t${i}.ts`),
      ...Array.from({ length: 95 }, (_, i) => `scripts/s${i}.ts`),
      ...Array.from({ length: 90 }, (_, i) => `packages/explorer/src/p${i}.ts`)
    ];
    expect(flowClusterLandmarkTooltip(mixedFiles)).toBe("Mixed community (325 files): tests (140), scripts (95), explorer (90)");
    expect(isMixedFlowCluster(["packages/explorer/src/client/a.ts", "packages/explorer/src/client/b.ts"])).toBe(false);
    expect(isMixedFlowCluster(["packages/explorer/src/client/a.ts"])).toBe(false);
    expect(isMixedFlowCluster(majorityFiles)).toBe(true);
    expect(isMixedFlowCluster(mixedFiles)).toBe(true);
  });

  it("detects segment-vs-box stem occlusion and prefers a side whose leader stem avoids already-placed pills", () => {
    const pill = { x: 400, y: 350, width: 120, height: 24 };
    expect(segmentIntersectsBox(460, 320, 460, 390, pill)).toBe(true);
    expect(segmentIntersectsBox(460, 320, 460, 300, pill)).toBe(false);
    expect(segmentIntersectsBox(380, 362, 540, 362, pill)).toBe(true);
    expect(segmentIntersectsBox(380, 340, 540, 340, pill)).toBe(false);

    // High-priority `ntier` occupies y=342..366 directly below `img`'s center (460, 320) and above `img`'s
    // default below-side slot (y=383..407), so `img` moves to its above side instead of running its stem behind `ntier`.
    const viewport = { width: 1280, height: 800 };
    const ntier: SpatialLabel = { id: "ntier", priority: 1, x: 460, y: 315, radius: 20, width: 160, height: 24 };
    const img: SpatialLabel = { id: "img", priority: 2, x: 460, y: 320, radius: 56, width: 70, height: 24 };
    const placed = placeSpatialLabels([ntier, img], viewport, [], new Map(), []);
    const ntierBox = placed.get("ntier")!;
    const imgBox = placed.get("img")!;
    expect(ntierBox.side).toBe(0);
    expect(imgBox.side).not.toBe(0);
    const ix = Math.max(imgBox.x, Math.min(img.x, imgBox.x + imgBox.width));
    const iy = Math.max(imgBox.y, Math.min(img.y, imgBox.y + imgBox.height));
    expect(segmentIntersectsBox(img.x, img.y, ix, iy, ntierBox)).toBe(false);
  });

  it("avoids placing a 3D label or its leader stem across a projected solid dependency wire when a clean side exists", () => {
    const viewport = { width: 1280, height: 800 };
    const e2e: SpatialLabel = { id: "e2e", priority: 2, x: 500, y: 400, radius: 22, width: 110, height: 24 };
    // Vertical solid dependency wire passes straight through side 0 (below, y=429..453), leaving side 1 (above) clear.
    const wires = [{ x1: 500, y1: 420, x2: 500, y2: 640 }];
    const placed = placeSpatialLabels([e2e], viewport, [], new Map(), [], undefined, undefined, wires);
    const box = placed.get("e2e")!;
    expect(box.side).toBe(1);
    expect(segmentIntersectsBox(wires[0].x1, wires[0].y1, wires[0].x2, wires[0].y2, box)).toBe(false);

    // Even when wires cross every side, the label is still placed (soft penalty, never dropped).
    const crossWires = [
      { x1: 500, y1: 200, x2: 500, y2: 650 },
      { x1: 300, y1: 400, x2: 700, y2: 400 },
      { x1: 320, y1: 220, x2: 680, y2: 580 },
      { x1: 680, y1: 220, x2: 320, y2: 580 }
    ];
    expect(placeSpatialLabels([e2e], viewport, [], new Map(), [], undefined, undefined, crossWires).has("e2e")).toBe(true);
  });

  it("resets the 350 ms peek-wire hover dwell timer on wheel zoom and honors preferred left side for right-half peek labels", () => {
    // Entering a packed file waits 350 ms before firing hover wires.
    expect(isPeekHoverDwellReady({ now: 1200, enteredAt: 1000, lastWheelAt: -Infinity })).toBe(false);
    expect(isPeekHoverDwellReady({ now: 1000 + PEEK_WIRE_HOVER_REST_MS, enteredAt: 1000, lastWheelAt: -Infinity })).toBe(true);

    // A wheel event resets dwell even if the stationary cursor has rested on the same packed file for > 350 ms.
    expect(isPeekHoverDwellReady({ now: 1600, enteredAt: 1000, lastWheelAt: 1400 })).toBe(false);
    expect(isPeekHoverDwellReady({ now: 1750, enteredAt: 1000, lastWheelAt: 1400 })).toBe(true);

    // Keyboard focus (`immediate`) and touch bypass dwell even right after a wheel event.
    expect(isPeekHoverDwellReady({ now: 1410, enteredAt: 1400, lastWheelAt: 1405, immediate: true })).toBe(true);
    expect(isPeekHoverDwellReady({ now: 1410, enteredAt: 1400, lastWheelAt: 1405, touching: true })).toBe(true);

    // Right-half peek label reserves both its docked Pin button and the settled desktop Reader edge before opening:
    // even when a sibling body blocks side 3 (left) and side 1 (above) was previously remembered, it chooses a
    // Reader-clear left diagonal (`side 7`) up front and keeps both label and Pin at 0 px drift across the slide.
    const viewport = { width: 1280, height: 800 };
    const readerLeft = 919;
    const docked = { size: 26, gap: 4, rightEdge: readerLeft - SPATIAL_LABEL_GAP };
    const rightHalfPeek: SpatialLabel = {
      id: "peek:index.ts",
      priority: 1,
      x: 916.31,
      y: 201.78,
      radius: 38.28,
      width: 74,
      height: 24,
      preferredSides: [3, 7, 5],
      reservedRightEdge: readerLeft,
      docked
    };
    const siblingOnLeft: SpatialLabelBody = { id: "peek:sibling.ts", x: 834, y: 202, radius: 18, priority: 4.4 };
    const beforeBox = placeSpatialLabels(
      [rightHalfPeek],
      viewport,
      [],
      new Map([["peek:index.ts", 1]]),
      [rightHalfPeek, siblingOnLeft]
    ).get("peek:index.ts")!;
    const beforePin = dockSpatialAccessory(beforeBox, beforeBox.side, docked, viewport.height);
    expect(beforeBox.side).toBe(7);
    expect(beforePin.x + docked.size).toBeLessThan(beforeBox.x);
    expect(beforePin.combined.x + beforePin.combined.width + SPATIAL_LABEL_GAP).toBeLessThanOrEqual(readerLeft);

    for (const slideLeft of [1280, 1140, 1020, 960, readerLeft]) {
      const readerObstacle = { x: slideLeft, y: 0, width: viewport.width - readerLeft, height: viewport.height };
      const afterBox = placeSpatialLabels(
        [rightHalfPeek],
        viewport,
        [readerObstacle],
        new Map([["peek:index.ts", beforeBox.side]]),
        [rightHalfPeek, siblingOnLeft]
      ).get("peek:index.ts")!;
      const afterPin = dockSpatialAccessory(afterBox, afterBox.side, docked, viewport.height);
      expect(afterBox).toEqual(beforeBox);
      expect(afterPin).toEqual(beforePin);
    }

    // Even when a label centered above a sphere (`side 1`) clears the Reader on its own, a right-docked Pin
    // would cross `rightEdge`, so Pin docks on the outer left before opening and does not flip mid-slide.
    const aboveOnlyLabel: SpatialLabel = {
      id: "peek:near-edge.ts",
      priority: 1,
      x: 870,
      y: 200,
      radius: 20,
      width: 74,
      height: 24,
      preferredSides: [1],
      reservedRightEdge: readerLeft,
      docked
    };
    const nearBefore = placeSpatialLabels([aboveOnlyLabel], viewport, [], new Map()).get("peek:near-edge.ts")!;
    const nearPinBefore = dockSpatialAccessory(nearBefore, nearBefore.side, docked, viewport.height);
    expect(nearBefore.side).toBe(1);
    expect(nearPinBefore.x).toBe(nearBefore.x - docked.size - docked.gap);
    expect(nearPinBefore.combined.x + nearPinBefore.combined.width + SPATIAL_LABEL_GAP).toBeLessThanOrEqual(readerLeft);

    // Coarse-touch 44 px Pin keeps the same zero-drift guarantee, and a sphere deep inside the closed Reader strip
    // still shows its label while the Reader is closed (falling back cleanly when no side clears `readerLeft`).
    const touchDocked = { size: 44, gap: 4, rightEdge: readerLeft - SPATIAL_LABEL_GAP };
    const touchBefore = placeSpatialLabels(
      [{ ...rightHalfPeek, docked: touchDocked }],
      viewport,
      [],
      new Map(),
      [rightHalfPeek, siblingOnLeft]
    ).get("peek:index.ts")!;
    expect(touchBefore.side).toBe(7);
    expect(dockSpatialAccessory(touchBefore, touchBefore.side, touchDocked, viewport.height).combined.x +
      dockSpatialAccessory(touchBefore, touchBefore.side, touchDocked, viewport.height).combined.width +
      SPATIAL_LABEL_GAP).toBeLessThanOrEqual(readerLeft);

    const deepRight = placeSpatialLabels(
      [{ ...rightHalfPeek, id: "peek:far.ts", x: 1200 }],
      viewport,
      [],
      new Map()
    ).get("peek:far.ts");
    expect(deepRight).toBeDefined();
  });

  it("keeps peek Pin ownership locked on a selected file during brief neighbour grazes until deliberate dwell, focus, or touch", () => {
    const selected = { id: "client/index.ts", seed: "shell:client" };
    const neighbour = { id: "client/scanner-ui.ts", seed: "shell:client", enteredAt: 1000 };

    // With no selection, first hover takes ownership immediately (preserving instant hover feedback).
    expect(resolveActivePeekTarget({ hovered: neighbour, selected: null, now: 1000, lastWheelAt: -Infinity })?.id)
      .toBe("client/scanner-ui.ts");

    // While `index.ts` is selected (reading in the Evidence Reader), brief grazes (19 ms, 51 ms, 349 ms)
    // across neighbouring spheres do not steal Pin or active hover priority.
    for (const now of [1000, 1019, 1051, 1349]) {
      expect(resolveActivePeekTarget({ hovered: neighbour, selected, now, lastWheelAt: -Infinity })?.id)
        .toBe("client/index.ts");
    }

    // Deliberate dwell (>= 350 ms), keyboard focus (`immediate`), or touch cleanly hands ownership to the neighbour.
    expect(resolveActivePeekTarget({ hovered: neighbour, selected, now: 1350, lastWheelAt: -Infinity })?.id)
      .toBe("client/scanner-ui.ts");
    expect(resolveActivePeekTarget({ hovered: { ...neighbour, immediate: true }, selected, now: 1005, lastWheelAt: -Infinity })?.id)
      .toBe("client/scanner-ui.ts");
    expect(resolveActivePeekTarget({ hovered: neighbour, selected, now: 1005, lastWheelAt: -Infinity, touching: true })?.id)
      .toBe("client/scanner-ui.ts");

    // Active wheel zoom still delays handoff away from the selected file until 350 ms after the last wheel tick.
    expect(resolveActivePeekTarget({ hovered: neighbour, selected, now: 1400, lastWheelAt: 1200 })?.id)
      .toBe("client/index.ts");
    expect(resolveActivePeekTarget({ hovered: neighbour, selected, now: 1550, lastWheelAt: 1200 })?.id)
      .toBe("client/scanner-ui.ts");
  });

  it("keeps a settled label side through a single grazing wire and switches only when an alternative is cleaner by at least two crossings", () => {
    const viewport = { width: 800, height: 600 };
    const label: SpatialLabel = { id: "scripts", x: 400, y: 300, radius: 14, width: 90, height: 22, priority: 2 };
    const side0Wire1 = { x1: 350, y1: 325, x2: 450, y2: 325 };
    const side0Wire2 = { x1: 350, y1: 332, x2: 450, y2: 332 };
    const side0Wire3 = { x1: 350, y1: 336, x2: 450, y2: 336 };
    const side1Wire1 = { x1: 350, y1: 270, x2: 450, y2: 270 };

    // Without a remembered side, a single wire on side 0 avoids side 0 and picks side 1.
    const fresh = placeSpatialLabels([label], viewport, [], new Map(), [], undefined, undefined, [side0Wire1]);
    expect(fresh.get("scripts")?.side).toBe(1);

    // With remembered side 0, a single grazing wire (hits = 1 vs 0) stays put (hysteresis).
    const stayOne = placeSpatialLabels([label], viewport, [], new Map([["scripts", 0]]), [], undefined, undefined, [side0Wire1]);
    expect(stayOne.get("scripts")?.side).toBe(0);

    // With remembered side 0, 2 wires on side 0 vs 1 wire on side 1 stays on side 0 (delta = 1 < 2).
    // Side 0/1 span x in [355, 445]; vertical wires at x = 446 and x = 354 miss side 0/1 while crossing sides 2..7.
    const blockOtherSides = [
      side1Wire1,
      { x1: 446, y1: 200, x2: 446, y2: 400 },
      { x1: 354, y1: 200, x2: 354, y2: 400 }
    ];
    const stayTwoVsOne = placeSpatialLabels(
      [label],
      viewport,
      [],
      new Map([["scripts", 0]]),
      [],
      undefined,
      undefined,
      [side0Wire1, side0Wire2, ...blockOtherSides]
    );
    expect(stayTwoVsOne.get("scripts")?.side).toBe(0);

    // With remembered side 0, 2 wires on side 0 vs 0 wires on side 1 switches cleanly to side 1 (delta = 2).
    const switchTwoVsZero = placeSpatialLabels(
      [label],
      viewport,
      [],
      new Map([["scripts", 0]]),
      [],
      undefined,
      undefined,
      [side0Wire1, side0Wire2]
    );
    expect(switchTwoVsZero.get("scripts")?.side).toBe(1);

    // With remembered side 0, 3 wires on side 0 vs 1 wire on side 1 switches cleanly to side 1 (delta = 2).
    const switchThreeVsOne = placeSpatialLabels(
      [label],
      viewport,
      [],
      new Map([["scripts", 0]]),
      [],
      undefined,
      undefined,
      [side0Wire1, side0Wire2, side0Wire3, ...blockOtherSides]
    );
    expect(switchThreeVsOne.get("scripts")?.side).toBe(1);

    // With remembered side 0 crossed by 4 wires and side 1 crossed by 2 wires, keep scanning to a 0-crossing side
    // instead of stopping at side 1 and double-hopping on the next settle frame.
    const side0Wire4 = { x1: 350, y1: 340, x2: 450, y2: 340 };
    const side1Wire2 = { x1: 350, y1: 266, x2: 450, y2: 266 };
    const jumpStraightToZero = placeSpatialLabels(
      [label],
      viewport,
      [],
      new Map([["scripts", 0]]),
      [],
      undefined,
      undefined,
      [side0Wire1, side0Wire2, side0Wire3, side0Wire4, side1Wire1, side1Wire2]
    );
    expect(jumpStraightToZero.get("scripts")?.side).toBe(2);
  });

  it("holds a remembered label side across the 2 px body-margin band while still ejecting on actual body overlap", () => {
    const viewport = { width: 800, height: 600 };
    const label: SpatialLabel = { id: "live-docs", x: 400, y: 300, radius: 14, width: 90, height: 22, priority: 2 };
    const base = placeSpatialLabels([label], viewport, [], new Map()).get("live-docs")!;
    expect(base.side).toBe(0);
    const boxBottom = base.y + base.height;
    const neighbourRadius = 20;

    // Fresh placement (no remembered side) avoids a neighbour 1 px outside its radius (inside `radius + 2`).
    const grazing: SpatialLabelBody = { id: "peer", x: 400, y: boxBottom + neighbourRadius + 1, radius: neighbourRadius, priority: 2 };
    expect(placeSpatialLabels([label], viewport, [], new Map(), [grazing]).get("live-docs")?.side).toBe(1);

    // A remembered side stays put across the 1 px graze (still strictly outside the neighbour's radius).
    expect(placeSpatialLabels([label], viewport, [], new Map([["live-docs", 0]]), [grazing]).get("live-docs")?.side).toBe(0);

    // Once the neighbour actually enters the pill (`radius - 1`), the remembered side still ejects cleanly.
    const overlapping: SpatialLabelBody = { id: "peer", x: 400, y: boxBottom + neighbourRadius - 1, radius: neighbourRadius, priority: 2 };
    expect(placeSpatialLabels([label], viewport, [], new Map([["live-docs", 0]]), [overlapping]).get("live-docs")?.side).toBe(1);
  });

  it("protects tiny lower-priority wrapped satellite clusters in the clusters pass and keeps later pills off earlier stems", () => {
    const viewport = { width: 800, height: 600 };
    const landmark: SpatialLabel = { id: "comm:main", x: 400, y: 300, radius: 24, width: 90, height: 22, priority: 2.4 };
    // Tiny `radius = 3.5` wrapped 2-sphere satellite on side 0 (below `comm:main`, `y = 331..353`) plus a `2 px`
    // single-file speck on side 1: without outer rings, `"all"` fails on both, and `"clusters"` still protects the
    // `3.5 px` wrapped cluster while relaxing the `2 px` non-cluster speck, choosing side 1 instead of side 0.
    const satellite: SpatialLabelBody = { id: "sat-2", x: 400, y: 342, radius: 3.5, priority: 5, cluster: true };
    const speck: SpatialLabelBody = { id: "speck-1", x: 400, y: 258, radius: 2, priority: 5 };
    // Block all other sides with high-priority bodies so only side 0 vs side 1 compete.
    const walls: SpatialLabelBody[] = [
      { id: "w-right", x: 530, y: 300, radius: 75, priority: 1 },
      { id: "w-left", x: 270, y: 300, radius: 75, priority: 1 }
    ];
    const placedSat = placeSpatialLabels([landmark], viewport, [], new Map(), [landmark, satellite, speck, ...walls]);
    expect(placedSat.get("comm:main")?.side).toBe(1);
    // With outer rings enabled, `"all"` steps cleanly past both bodies via an outer tethered ring (`side >= 10`).
    const placedOuter = placeSpatialLabels([{ ...landmark, allowOuterRings: true }], viewport, [], new Map(), [landmark, satellite, speck, ...walls]);
    expect(placedOuter.get("comm:main")!.side).toBeGreaterThanOrEqual(10);

    // Reverse stem check: a lower-priority label avoids straddling a higher-priority pill's visible stem.
    const upper: SpatialLabel = { id: "upper", x: 400, y: 200, radius: 10, width: 80, height: 20, priority: 1, allowOuterRings: true };
    // Force `upper` onto outer ring 2 below (`side = 18`, `y = 261..281`, vertical stem at `x = 400`, `y = 210..261`).
    const blockers = [
      { x: 240, y: 110, width: 320, height: 70 }, // above + upper diagonals (`bottom = 180`)
      { x: 456, y: 186, width: 140, height: 140 }, // right + lower-right
      { x: 240, y: 186, width: 104, height: 50 }  // left + lower-left (`right = 344`)
    ];
    const ring0BelowBody: SpatialLabelBody = { id: "block-0", x: 436, y: 222, radius: 4, priority: 1 };
    const ring1BelowBody: SpatialLabelBody = { id: "block-1", x: 436, y: 244, radius: 4, priority: 1 };
    // `lower`'s preferred side 2 (`x = 388..424, y = 233..247`) is clear of every body and pill, failing only because
    // it straddles `upper`'s vertical stem at `x = 400`, so placement chooses side 1 (`x = 358..394, y = 214..228`).
    const lower: SpatialLabel = { id: "lower", x: 376, y: 240, radius: 5, width: 36, height: 14, priority: 3, preferredSides: [2, 1] };
    const both = placeSpatialLabels([upper, lower], viewport, blockers, new Map(), [upper, lower, ring0BelowBody, ring1BelowBody]);
    const upperBox = both.get("upper")!;
    const lowerBox = both.get("lower")!;
    expect(upperBox?.side).toBe(18);
    expect(lowerBox?.side).toBe(1);
  });

  it("protects fellow staggered landmarks on the landmarks pass, minimizes relaxed satellite penetration, and avoids stem-on-stem crossings", () => {
    const viewport = { width: 800, height: 600 };
    // `mime` (`priority = 2.55`) is boxed in on all 8 compass sides by unlabeled satellites (`priority = 5`), with a
    // fellow main community `imap` (`priority = 2.65`) directly on side 0 (below). `"landmarks"` must keep `mime` off
    // `imap` and never bisect `imap` just because `2.65 > 2.55`.
    const mime: SpatialLabel = { id: "mime", x: 400, y: 300, radius: 28, width: 120, height: 22, priority: 2.55 };
    const imap: SpatialLabelBody = { id: "imap", x: 400, y: 346, radius: 26, priority: 2.65, cluster: true };
    const sats: SpatialLabelBody[] = Array.from({ length: 8 }, (_, side) => {
      const box = placeSpatialLabels([mime], viewport, [], new Map([["mime", side]])).get("mime")!;
      // Side 1 (above) only barely grazes (`r = 10` shifted slightly off the edge); other sides sit squarely inside.
      const offset = side === 1 ? 19 : 0;
      return { id: `sat-${side}`, x: box.x + box.width / 2, y: box.y + box.height / 2 - offset, radius: side === 1 ? 10 : 18, priority: 5, cluster: true };
    });
    const placed = placeSpatialLabels([mime], viewport, [], new Map(), [mime, imap, ...sats]).get("mime")!;
    expect(placed).toBeDefined();
    expect(placed.side).not.toBe(0);
    // Must stay strictly clear of fellow community `imap`.
    const idx = Math.max(placed.x, Math.min(imap.x, placed.x + placed.width)) - imap.x;
    const idy = Math.max(placed.y, Math.min(imap.y, placed.y + placed.height)) - imap.y;
    expect(Math.hypot(idx, idy)).toBeGreaterThanOrEqual(imap.radius + 2 - 1e-6);
    // Among the relaxed satellite hits, picks side 1 (smallest penetration) rather than blindly taking the first side.
    expect(placed.side).toBe(1);

    // Soft stem-on-stem tie-breaker: `first` owns a vertical stem at `x = 400, y = 210..261`.
    // `second` at `(380, 236)` would cross that stem on preferred side 2 (right) and switches cleanly to side 3 (left).
    const first: SpatialLabel = { id: "first", x: 400, y: 200, radius: 10, width: 80, height: 20, priority: 1, allowOuterRings: true };
    const chBlockers = [
      { x: 240, y: 110, width: 320, height: 70 },
      { x: 456, y: 186, width: 140, height: 140 },
      { x: 240, y: 186, width: 104, height: 24 }
    ];
    const b0: SpatialLabelBody = { id: "b0", x: 436, y: 222, radius: 4, priority: 1 };
    const b1: SpatialLabelBody = { id: "b1", x: 436, y: 244, radius: 4, priority: 1 };
    const second: SpatialLabel = { id: "second", x: 380, y: 236, radius: 6, width: 44, height: 16, priority: 3, preferredSides: [2, 3] };
    const both = placeSpatialLabels([first, second], viewport, chBlockers, new Map(), [first, second, b0, b1]);
    expect(both.get("first")?.side).toBe(18);
    expect(both.get("second")?.side).toBe(3);
  });

  it("avoids routing a dotted leader stem through another labeled cluster without dropping labels or penalizing outward overlapping exits", () => {
    const viewport = { width: 1000, height: 800 };
    // Narrow horizontal corridor (y = 389..411 fits with SPATIAL_LABEL_GAP = 10) isolating left vs right compass rings.
    const corridor = [
      { x: 200, y: 200, width: 600, height: 178 },
      { x: 200, y: 422, width: 600, height: 178 }
    ];
    const subject: SpatialLabel = {
      id: "icatalog", x: 500, y: 400, radius: 16, width: 100, height: 22, priority: 2.4, allowOuterRings: true, preferredSides: [2, 3]
    };
    const neighborR: SpatialLabelBody = { id: "solution", x: 550, y: 400, radius: 12, priority: 2.7, cluster: true };
    // Blocks left rings 0..2 boxes (`333..477`) while leaving ring 3 left (`309..409`) and its `y = 400` stem clear.
    const blockLeftInner: SpatialLabelBody = { id: "bL", x: 430, y: 390, radius: 5, priority: 1 };

    // Ring 2 right (`side = 20`) clears `neighborR`'s body, but its stem `(516,400)->(567,400)` spears `neighborR`;
    // strict pass defers it and picks the unobstructed ring 3 left slot (`side = 53`).
    const routed = placeSpatialLabels([subject], viewport, corridor, new Map(), [subject, neighborR, blockLeftInner]);
    expect(routed.get("icatalog")?.side).toBe(53);

    // When both sides spear a labeled cluster, the label is still placed via the strict stem fallback (never dropped).
    const neighborL: SpatialLabelBody = { id: "solutionL", x: 450, y: 400, radius: 12, priority: 2.8, cluster: true };
    const fallback = placeSpatialLabels([subject], viewport, corridor, new Map(), [subject, neighborR, neighborL]);
    expect(fallback.get("icatalog")?.side).toBe(20);

    // Overlapping neighbor containing stem start `(516, 400)`: exiting outward (`dot < 0`) is NOT penalized,
    // so ring 1 right (`side = 12`) wins immediately over ring 3 left (`side = 53`).
    const overlapOutward: SpatialLabelBody = { id: "ovOut", x: 506, y: 400, radius: 22, priority: 2.7 };
    expect(placeSpatialLabels([subject], viewport, corridor, new Map(), [subject, overlapOutward, blockLeftInner]).get("icatalog")?.side).toBe(12);

    // Overlapping neighbor whose center sits ahead of stem start `(516, 400)` (`dot > 0`): plunging straight through
    // its center IS penalized, routing to unobstructed ring 3 left (`side = 53`).
    const overlapAhead: SpatialLabelBody = { id: "ovAhead", x: 520, y: 400, radius: 8, priority: 2.7 };
    expect(placeSpatialLabels([subject], viewport, corridor, new Map(), [subject, overlapAhead, blockLeftInner]).get("icatalog")?.side).toBe(53);

    // Relaxed `"landmarks"` pass: both sides overlap unlabeled satellites (left slightly deeper: 340 vs 240),
    // yet the `+400` labeled-cluster stem penalty still keeps `icatalog` off `neighborR` on `side = 53`.
    const satR: SpatialLabelBody = { id: "satR", x: 600, y: 400, radius: 4, priority: 5, cluster: true };
    const satL: SpatialLabelBody = { id: "satL", x: 360, y: 400, radius: 6, priority: 5, cluster: true };
    const relaxed = placeSpatialLabels([subject], viewport, corridor, new Map(), [subject, neighborR, blockLeftInner, satR, satL]);
    expect(relaxed.get("icatalog")?.side).toBe(53);
  });

  it("keeps a pinRemembered hovered pill on its exact outer ring/side when a blocking non-partner fades away, unless blocked", () => {
    const viewport = { width: 1000, height: 800 };
    const pill: SpatialLabel = {
      id: "client", x: 500, y: 400, radius: 16, width: 100, height: 22, priority: 2.4, allowOuterRings: true, preferredSides: [2]
    };
    // Narrow horizontal strip forces right side; blocker covers ring 0 right (`523..623`) so `client` settles on ring 1+ (`side >= 10`).
    const strip = [
      { x: 100, y: 100, width: 800, height: 278 },
      { x: 100, y: 422, width: 800, height: 278 },
      { x: 100, y: 380, width: 380, height: 40 }
    ];
    const blocker: SpatialLabelBody = { id: "other", x: 530, y: 400, radius: 8, priority: 5 };
    const atRest = placeSpatialLabels([pill], viewport, strip, new Map(), [pill, blocker]).get("client")!;
    expect(atRest.side).toBeGreaterThanOrEqual(10);

    // On hover, `blocker` fades out and `client` rises to `priority = 1`. Without `pinRemembered`, it snaps inward to ring 0 (`side = 2`).
    const remembered = new Map([["client", atRest.side]]);
    const unpinned = placeSpatialLabels([{ ...pill, priority: 1 }], viewport, strip, remembered, [pill]).get("client")!;
    expect(unpinned.side).toBe(2);

    // With `pinRemembered: true`, `client` stays at its exact pre-hover ring/side (`0.0 px` jump).
    const pinned = placeSpatialLabels([{ ...pill, priority: 1, pinRemembered: true }], viewport, strip, remembered, [pill]).get("client")!;
    expect(pinned.side).toBe(atRest.side);
    expect(pinned.x).toBe(atRest.x);
    expect(pinned.y).toBe(atRest.y);

    // If a non-faded partner body directly overlaps the remembered slot, `pinRemembered` yields cleanly to a clear slot.
    const overlappingPartner: SpatialLabelBody = { id: "partner", x: atRest.x + 20, y: atRest.y + 11, radius: 10, priority: 2 };
    const yielded = placeSpatialLabels([{ ...pill, priority: 1, pinRemembered: true }], viewport, strip, remembered, [pill, overlappingPartner]).get("client")!;
    expect(yielded.side).not.toBe(atRest.side);
  });
});
