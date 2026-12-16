/** Pure unit tests for World Map click safety and exact door-portal frame projection. */
import { describe, expect, it } from "vitest";

import {
  DOOR_PORT_RADIUS,
  computeDoorPortalFrame,
  resolveBoardClick,
  type DoorPortalSource
} from "./controller";
import { placePiece, wallOf, wallPoint } from "./layout";
import { offersDoorId, usesDoorId, type WorldFocus, type WorldRoad } from "./model";
import { REST_ELEVATION, screenPointOf3D, type Camera, type Pivot, type Screen } from "./projection";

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
});
