/** Pure unit tests for World Map click safety and exact door-portal frame projection. */
import { describe, expect, it } from "vitest";

import {
  DOOR_PORT_RADIUS,
  GROUPED_UNMATCHED_MIN,
  computeDoorPortalFrame,
  distinctUnmatchedReferences,
  resolveBoardClick,
  rewriteSvgIds,
  type DoorPortalSource
} from "./controller";
import { isCacheableLabelMove, placePiece, shouldResetLabelSlots, wallOf, wallPoint, type LabelMove } from "./layout";
import { offersDoorId, usesDoorId, type WorldFocus, type WorldRoad } from "./model";
import { REST_ELEVATION, WORLD_LOD_BASE_PIECE_PX, screenPointOf3D, worldZoomLodBand, type Camera, type Pivot, type Screen, type WorldZoomLodBand } from "./projection";

describe("World Map safe background click and active-pin toggle", () => {
  const hub: WorldFocus = { kind: "piece", id: "hub" };
  const portal: WorldFocus = { kind: "piece", id: "portal" };
  const door: WorldFocus = { kind: "door", id: "offers:gateway:POST api/payments" };

  it("clears only transient hover on empty background click and never wipes held pins", () => {
    expect(resolveBoardClick(null, null)).toBe("clear-hover");
    expect(resolveBoardClick(null, hub)).toBe("clear-hover");
    expect(resolveBoardClick(null, door)).toBe("clear-hover");
  });

  it("unpins only when clicking the currently active pinned target", () => {
    expect(resolveBoardClick(hub, hub)).toBe("unpin-active");
    expect(resolveBoardClick(door, door)).toBe("unpin-active");
    expect(resolveBoardClick(portal, hub)).toBe("pin");
    expect(resolveBoardClick(hub, null)).toBe("pin");
    expect(resolveBoardClick(door, hub)).toBe("pin");
  });
});

describe("World Map door-portal screen frame projection", () => {
  const camera: Camera = { theta: 0, phi: REST_ELEVATION };
  const pivot: Pivot = { x: 400, y: 300 };
  const screen: Screen = { x: 320, y: 180, k: 0.92 };
  const origin: [number, number] = [18, 44];

  const portalPiece = placePiece("portal", "cube", [180, 240]);
  const gatewayPiece = placePiece("gateway", "cube", [540, 240]);

  const postRoadId = "portal>gateway:POST api/payments:contract";
  const getRoadId = "portal>gateway:GET api/payments/{paymentId}:contract";
  const standsRoadId = "gateway>contracts::source";

  const roads: Array<Pick<WorldRoad, "id" | "from" | "to" | "kind" | "door">> = [
    { id: postRoadId, from: "portal", to: "gateway", kind: "call", door: { name: "POST api/payments", kind: "route" } },
    { id: getRoadId, from: "portal", to: "gateway", kind: "call", door: { name: "GET api/payments/{paymentId}", kind: "route" } },
    { id: standsRoadId, from: "gateway", to: "contracts", kind: "stands" }
  ];

  const postWall = wallOf(camera, gatewayPiece, [portalPiece.cx, portalPiece.cy]);
  const postAnchor = wallPoint(camera, gatewayPiece, postWall, [portalPiece.cx, portalPiece.cy], 1 / 3);
  const getAnchor = wallPoint(camera, gatewayPiece, postWall, [portalPiece.cx, portalPiece.cy], 2 / 3);
  const usesWall = wallOf(camera, portalPiece, [gatewayPiece.cx, gatewayPiece.cy]);
  const usesAnchor = wallPoint(camera, portalPiece, usesWall, [gatewayPiece.cx, gatewayPiece.cy], 0.5);

  const postKey = offersDoorId("gateway", "POST api/payments");
  const getKey = offersDoorId("gateway", "GET api/payments/{paymentId}");
  const usesKey = usesDoorId("portal", "gateway");
  const ghostKey = "ghost:gateway:configuration:net.tcp://missing";

  const doors: DoorPortalSource[] = [
    { key: postKey, piece: "gateway", role: "offers", roads: [postRoadId], anchor: postAnchor },
    { key: getKey, piece: "gateway", role: "offers", roads: [getRoadId], anchor: getAnchor },
    { key: usesKey, piece: "portal", role: "uses", roads: [postRoadId, getRoadId], anchor: usesAnchor },
    { key: ghostKey, piece: "gateway", role: "uses", roads: [], anchor: wallPoint(camera, gatewayPiece, "E", [700, 240], 0.5) }
  ];

  it("projects an offers door with exact 4 corners, wall normal, camera bearing, and far calling-circle anchor", () => {
    const frame = computeDoorPortalFrame({ kind: "door", id: postKey }, doors, roads, camera, pivot, screen, origin);
    expect(frame).not.toBeNull();
    expect(frame!.doorKey).toBe(postKey);
    expect(frame!.piece).toBe("gateway");
    expect(frame!.role).toBe("offers");
    expect(frame!.shape).toBe("square");
    expect(frame!.portRadiusPx).toBe(DOOR_PORT_RADIUS);
    expect(frame!.camera).toEqual({ theta: camera.theta, phi: camera.phi, k: screen.k });
    expect(frame!.wallNormal).toEqual([postAnchor.out[0], postAnchor.out[1], 0]);
    expect(frame!.roadId).toBe(postRoadId);

    const expectedCenter = screenPointOf3D(camera, pivot, screen, postAnchor.p, origin);
    const expectedFar = screenPointOf3D(camera, pivot, screen, usesAnchor.p, origin);
    expect(frame!.center[0]).toBeCloseTo(expectedCenter[0], 10);
    expect(frame!.center[1]).toBeCloseTo(expectedCenter[1], 10);
    expect(frame!.farAnchor![0]).toBeCloseTo(expectedFar[0], 10);
    expect(frame!.farAnchor![1]).toBeCloseTo(expectedFar[1], 10);
    expect(frame!.farDoor).toEqual({ doorKey: usesKey, piece: "portal", role: "uses", shape: "circle" });

    // Centroid of both wall-plane corners and fixed-size glyph corners matches center to sub-pixel precision.
    const [tl, tr, br, bl] = frame!.corners;
    expect((tl[0] + tr[0] + br[0] + bl[0]) / 4).toBeCloseTo(expectedCenter[0], 10);
    expect((tl[1] + tr[1] + br[1] + bl[1]) / 4).toBeCloseTo(expectedCenter[1], 10);
    expect(frame!.glyphCorners[1][0] - frame!.glyphCorners[0][0]).toBeCloseTo(DOOR_PORT_RADIUS * 2, 10);
    expect(frame!.glyphCorners[3][1] - frame!.glyphCorners[0][1]).toBeCloseTo(DOOR_PORT_RADIUS * 2, 10);
  });

  it("matches the exact same opening corners and far endpoint when queried by call road id", () => {
    const byDoor = computeDoorPortalFrame({ kind: "door", id: postKey }, doors, roads, camera, pivot, screen, origin);
    const byRoad = computeDoorPortalFrame({ kind: "road", id: postRoadId }, doors, roads, camera, pivot, screen, origin);
    expect(byRoad).toEqual(byDoor);

    const byGetRoad = computeDoorPortalFrame({ kind: "road", id: getRoadId }, doors, roads, camera, pivot, screen, origin);
    expect(byGetRoad?.doorKey).toBe(getKey);
    expect(byGetRoad?.center).not.toEqual(byDoor?.center);
    expect(byGetRoad?.farAnchor).toEqual(byDoor?.farAnchor);
  });

  it("projects a uses circle door and prefers the active pinned road when multiple calls share it", () => {
    const defaultUses = computeDoorPortalFrame({ kind: "door", id: usesKey }, doors, roads, camera, pivot, screen, origin);
    expect(defaultUses?.role).toBe("uses");
    expect(defaultUses?.shape).toBe("circle");
    expect(defaultUses?.farDoor?.doorKey).toBe(postKey);

    const pinnedGetUses = computeDoorPortalFrame(
      { kind: "door", id: usesKey }, doors, roads, camera, pivot, screen, origin, { kind: "road", id: getRoadId }
    );
    expect(pinnedGetUses?.roadId).toBe(getRoadId);
    expect(pinnedGetUses?.farDoor?.doorKey).toBe(getKey);
  });

  it("returns null farAnchor for unwired ghost doors and null frame for stand roads or non-door focuses", () => {
    const ghost = computeDoorPortalFrame({ kind: "door", id: ghostKey }, doors, roads, camera, pivot, screen, origin);
    expect(ghost).not.toBeNull();
    expect(ghost!.farAnchor).toBeNull();
    expect(ghost!.farDoor).toBeUndefined();

    expect(computeDoorPortalFrame({ kind: "road", id: standsRoadId }, doors, roads, camera, pivot, screen, origin)).toBeNull();
    expect(computeDoorPortalFrame({ kind: "piece", id: "gateway" }, doors, roads, camera, pivot, screen, origin)).toBeNull();
    expect(computeDoorPortalFrame({ kind: "region", id: "CLOUD" }, doors, roads, camera, pivot, screen, origin)).toBeNull();
    expect(computeDoorPortalFrame({ kind: "door", id: "offers:gateway:missing" }, doors, roads, camera, pivot, screen, origin)).toBeNull();
  });

  it("scales wall-plane and glyph corners cleanly when an L3 close-up passes an enlarged portRadiusPx", () => {
    const closeUpRadius = 12;
    const baseFrame = computeDoorPortalFrame({ kind: "door", id: postKey }, doors, roads, camera, pivot, screen, origin);
    const scaledFrame = computeDoorPortalFrame(
      { kind: "door", id: postKey }, doors, roads, camera, pivot, screen, origin, null, closeUpRadius
    );
    expect(scaledFrame).not.toBeNull();
    expect(scaledFrame!.portRadiusPx).toBe(closeUpRadius);
    expect(scaledFrame!.center[0]).toBeCloseTo(baseFrame!.center[0], 10);
    expect(scaledFrame!.center[1]).toBeCloseTo(baseFrame!.center[1], 10);
    expect(scaledFrame!.glyphCorners[1][0] - scaledFrame!.glyphCorners[0][0]).toBeCloseTo(closeUpRadius * 2, 10);
    expect(scaledFrame!.glyphCorners[3][1] - scaledFrame!.glyphCorners[0][1]).toBeCloseTo(closeUpRadius * 2, 10);
    const [tl, tr, br, bl] = scaledFrame!.corners;
    expect((tl[0] + tr[0] + br[0] + bl[0]) / 4).toBeCloseTo(scaledFrame!.center[0], 10);
    expect((tl[1] + tr[1] + br[1] + bl[1]) / 4).toBeCloseTo(scaledFrame!.center[1], 10);
    const ratio = closeUpRadius / DOOR_PORT_RADIUS;
    expect(tr[0] - tl[0]).toBeCloseTo((baseFrame!.corners[1][0] - baseFrame!.corners[0][0]) * ratio, 10);
    expect(bl[1] - tl[1]).toBeCloseTo((baseFrame!.corners[3][1] - baseFrame!.corners[0][1]) * ratio, 10);
  });

  it("never retains stale L3 off-screen label offsets across a 56 -> 300 -> 56 px zoom round-trip", () => {
    const startK = 56.07 / WORLD_LOD_BASE_PIECE_PX;
    const peakK = 300.85 / WORLD_LOD_BASE_PIECE_PX;
    const slots = new Map<string, LabelMove>();
    let lastSlotK = Number.NaN;
    let lastSlotLod: WorldZoomLodBand = "L2";

    const step = (k: number, candidateMove: LabelMove): LabelMove => {
      const lod = worldZoomLodBand(WORLD_LOD_BASE_PIECE_PX * k, lastSlotLod);
      if (shouldResetLabelSlots(lastSlotK, k, lastSlotLod, lod)) {
        slots.clear();
        lastSlotK = k;
        lastSlotLod = lod;
      }
      const chosen = slots.get("payments") ?? candidateMove;
      if (isCacheableLabelMove(chosen)) {
        slots.set("payments", chosen);
      } else {
        slots.delete("payments");
      }
      return chosen;
    };

    // Start settled at resting home at 56.07 px.
    expect(step(startK, { rise: 0, shift: 0 })).toEqual({ rise: 0, shift: 0 });
    // Zoom into gateway at 300.85 px where off-screen payments picks an extreme side move.
    const atL3 = step(peakK, { rise: 264, shift: -4.2 });
    expect(atL3).toEqual({ rise: 264, shift: -4.2 });
    expect(slots.has("payments")).toBe(false);
    // Wheel back out to 56.07 px: label settles straight back to resting home with 0 px detachment.
    expect(step(startK, { rise: 0, shift: 0 })).toEqual({ rise: 0, shift: 0 });
  });

  it("deduplicates unmatched references by distinct (basis, kind, name) and groups >= 4 on one wall", () => {
    expect(GROUPED_UNMATCHED_MIN).toBe(4);
    const list = distinctUnmatchedReferences([
      { label: "sp_helptext", basis: "contract", opening: "procedure", files: ["a.cs"] },
      { label: "sp_helptext", basis: "contract", opening: "procedure", files: ["b.cs"] },
      { label: "sp_helptext", basis: "configuration", opening: "procedure", files: ["c.cs"] },
      { label: "usp_Post", basis: "contract", opening: "procedure", files: ["a.cs"] },
      { label: "usp_Audit", basis: "contract", opening: "procedure", files: ["a.cs"] },
      { label: "usp_Refund", basis: "contract", opening: "procedure", files: ["a.cs"] }
    ]);
    expect(list).toHaveLength(5);
    expect(list.length).toBeGreaterThanOrEqual(GROUPED_UNMATCHED_MIN);
    expect(list.map((g) => `${g.basis}:${g.label}`)).toEqual([
      "contract:sp_helptext",
      "configuration:sp_helptext",
      "contract:usp_Post",
      "contract:usp_Audit",
      "contract:usp_Refund"
    ]);
  });

  it("namespaces every print SVG defs ID and url(#...) reference without prefix collisions", () => {
    const input = `<svg><defs><linearGradient id="world-grad-1"/><linearGradient id="world-grad-10"/><filter id="world-blur"/></defs>`
      + `<path stroke="url(#world-grad-1)"/><path style="stroke: url(#world-grad-10)"/><path style="stroke: url(&quot;#world-grad-10&quot;);"/>`
      + `<polygon filter="url(#world-blur)"/><use href="#world-grad-1"/></svg>`;
    const output = rewriteSvgIds(input, "world-print-");
    expect(output).toContain('id="world-print-world-grad-1"');
    expect(output).toContain('id="world-print-world-grad-10"');
    expect(output).toContain('id="world-print-world-blur"');
    expect(output).toContain('stroke="url(#world-print-world-grad-1)"');
    expect(output).toContain('style="stroke: url(#world-print-world-grad-10)"');
    expect(output).toContain('style="stroke: url(&quot;#world-print-world-grad-10&quot;);"');
    expect(output).toContain('filter="url(#world-print-world-blur)"');
    expect(output).toContain('href="#world-print-world-grad-1"');
    expect(output).not.toContain('id="world-grad-');
    expect(output).not.toContain("url(#world-grad-");
    expect(output).not.toContain("url(&quot;#world-grad-");
    expect(output).not.toContain("url(#world-blur)");
  });
});
