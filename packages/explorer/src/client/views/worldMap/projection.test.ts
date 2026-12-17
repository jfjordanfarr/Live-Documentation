import { describe, expect, it } from "vitest";

import { MIN_ELEVATION, MIN_WALL_PORT_HEIGHT_PX, MIN_WALL_PORT_PITCH_PX, REST_ELEVATION, TOP_DOWN, WORLD_LOD_BASE_PIECE_PX, WORLD_LOD_PHONE_REF_WIDTH, WORLD_MIN_ZOOM, bezierAt, cameraUpdateNeedsSettle, clampDoorPortRadiusPx, cubic2ArcLength, cuboidFaces, dashPhaseOffsetPx, depthOf, doorPortSvgTransform, evalCubic2, evalCubic2Tangent, facing, firstOutwardCubicCrossing, fitScreen, fromScreen, isTopDown, lookDown, lookUp, looksDown, orbitFrame, pointInPolygon, project, projectWallAperture, screenPointOf3D, shade, shouldCollapseWallPorts, splitCubic2, splitFrontWallRoadSegments, squaredAzimuth, subCubic2, toScreen, turnScreenAroundPivot, unproject, unprojectAtHeight, wallPortPitchPx, worldDoorPortRadiusPx, worldEffectivePiecePx, worldZoomLodBand, zoomAt, type Cubic2, type OrbitPivot3D, type Point2, type WorldZoomLodBand } from "./projection";

const pivot = { x: 700, y: 450 };

describe("the camera", () => {
  it("projects and unprojects a board point through any azimuth and elevation", () => {
    for (const theta of [0, 0.7, Math.PI / 2, -2.1]) {
      for (const phi of [REST_ELEVATION, 0.9, TOP_DOWN]) {
        const camera = { theta, phi };
        const [px, py] = project(camera, pivot, 300, 620);
        const [x, y] = unproject(camera, pivot, px, py);
        expect(x).toBeCloseTo(300, 6);
        expect(y).toBeCloseTo(620, 6);
      }
    }
  });

  it("raises a point on the picture as it rises off the board, and never when seen from straight above", () => {
    const camera = { theta: 0, phi: REST_ELEVATION };
    expect(project(camera, pivot, 100, 100, 40)[1]).toBeLessThan(project(camera, pivot, 100, 100, 0)[1]);
    expect(project({ theta: 0, phi: TOP_DOWN }, pivot, 100, 100, 40)[1]).toBeCloseTo(project({ theta: 0, phi: TOP_DOWN }, pivot, 100, 100, 0)[1], 9);
  });

  it("ranks what is nearer the viewer as deeper, so it draws later", () => {
    const camera = { theta: 0, phi: REST_ELEVATION };
    expect(depthOf(camera, pivot, 900, 900)).toBeGreaterThan(depthOf(camera, pivot, 100, 100));
    expect(depthOf(camera, pivot, 100, 100, 50)).toBeGreaterThan(depthOf(camera, pivot, 100, 100, 0));
  });

  it("fits the board's corners into the viewport with room around them", () => {
    const camera = { theta: 0, phi: REST_ELEVATION };
    const corners: [number, number][] = [[0, 0], [1400, 0], [1400, 900], [0, 900]];
    const screen = fitScreen(camera, pivot, corners, { width: 1600, height: 900 });
    const onScreen = corners.map(([x, y]) => toScreen(screen, project(camera, pivot, x, y)));
    for (const [sx, sy] of onScreen) {
      expect(sx).toBeGreaterThanOrEqual(49);
      expect(sx).toBeLessThanOrEqual(1551);
      expect(sy).toBeGreaterThanOrEqual(49);
      expect(sy).toBeLessThanOrEqual(851);
    }
  });

  it("keeps the board centre on the straight route to its new position throughout a fitted tilt", () => {
    const from = { theta: 0, phi: REST_ELEVATION };
    const to = lookDown(from);
    const start = { x: 80, y: 160, k: 0.75 };
    const end = { x: 220, y: -40, k: 0.42 };
    const a = toScreen(start, project(from, pivot, pivot.x, pivot.y));
    const b = toScreen(end, project(to, pivot, pivot.x, pivot.y));
    for (const progress of [0, 0.25, 0.5, 0.75, 1]) {
      const { camera, screen } = orbitFrame(pivot, from, to, start, end, progress);
      const p = toScreen(screen!, project(camera, pivot, pivot.x, pivot.y));
      for (const i of [0, 1]) expect(p[i]).toBeCloseTo(a[i] + (b[i] - a[i]) * progress, 8);
    }
  });

  it("zooms about the point under the pointer, keeping it still, within limits", () => {
    const screen = { x: 100, y: 50, k: 1 };
    const zoomed = zoomAt(screen, 2, 400, 300);
    expect(fromScreen(zoomed, 400, 300)).toEqual(fromScreen(screen, 400, 300));
    expect(zoomAt(screen, 100, 0, 0).k).toBe(12);
    expect(zoomAt(screen, 0.001, 0, 0).k).toBe(WORLD_MIN_ZOOM);
  });

  it("knows top-down", () => {
    expect(isTopDown({ theta: 1, phi: TOP_DOWN })).toBe(true);
    expect(isTopDown({ theta: 1, phi: REST_ELEVATION })).toBe(false);
  });
});

describe("the view from straight above", () => {
  /** The angle a board edge running along x makes with the screen's horizontal, seen from straight above, in (-45°, 45°]. */
  const edgeAngle = (theta: number): number => {
    const camera = { theta, phi: TOP_DOWN };
    const [ax, ay] = project(camera, pivot, 0, 0);
    const [bx, by] = project(camera, pivot, 100, 0);
    const degrees = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    return ((((degrees + 45) % 90) + 90) % 90) - 45;
  };

  it("squares the board to the screen from any azimuth, negative or beyond a full turn, turning it at most an eighth", () => {
    for (const theta of [0.3, -0.3, 1.1, -0.6, 2.9, -2.9, 4, -5, 7, 13.7, -13.7, 100.25]) {
      const squared = squaredAzimuth(theta);
      expect(edgeAngle(squared), `from ${theta}`).toBeCloseTo(0, 9);
      expect(Math.abs(squared - theta), `from ${theta}`).toBeLessThanOrEqual(Math.PI / 4 + 1e-12);
    }
    expect(squaredAzimuth(0.3)).toBeCloseTo(Math.PI / 4, 12);
    expect(squaredAzimuth(-0.3)).toBeCloseTo(-Math.PI / 4, 12);
    expect(squaredAzimuth(-5)).toBeCloseTo(-7 * Math.PI / 4, 12);
    expect(squaredAzimuth(7)).toBeCloseTo(9 * Math.PI / 4, 12);
  });

  it("turns back an eighth from a resting azimuth, as it always did, however the quarter turns were summed", () => {
    for (let quarters = -9; quarters <= 9; quarters += 1) {
      let summed = 0;
      for (let i = 0; i < Math.abs(quarters); i += 1) {
        summed += Math.sign(quarters) * (Math.PI / 2);
      }
      expect(squaredAzimuth(summed), `${quarters} quarter turns`).toBeCloseTo(summed - Math.PI / 4, 12);
      expect(squaredAzimuth(quarters * (Math.PI / 2))).toBeCloseTo(quarters * (Math.PI / 2) - Math.PI / 4, 12);
    }
  });

  it("leaves a squared view unchanged", () => {
    for (const squared of [Math.PI / 4, -Math.PI / 4, 3 * Math.PI / 4, -9 * Math.PI / 4]) {
      expect(squaredAzimuth(squared)).toBeCloseTo(squared, 12);
    }
  });

  it("looks down squared, and back up to where it looked down from when the camera has not turned", () => {
    const from = { theta: -0.6, phi: 0.9 };
    const above = lookDown(from);
    expect(above).toEqual({ theta: squaredAzimuth(-0.6), phi: TOP_DOWN });
    expect(lookUp(above, { from, above })).toEqual(from);
  });

  it("counts as looking down only straight above with the board squared", () => {
    expect(looksDown({ theta: Math.PI / 4, phi: TOP_DOWN })).toBe(true);
    expect(looksDown({ theta: -9 * Math.PI / 4, phi: TOP_DOWN })).toBe(true);
    expect(looksDown({ theta: 0.3, phi: TOP_DOWN }), "dragged to straight above at another azimuth").toBe(false);
    expect(looksDown({ theta: Math.PI / 4, phi: REST_ELEVATION })).toBe(false);
  });

  it("squares the board where it stands when dragged to straight above, and then looks up rather than back to the drag", () => {
    const dragged = { theta: 0.3, phi: TOP_DOWN };
    const above = lookDown(dragged);
    expect(above).toEqual({ theta: Math.PI / 4, phi: TOP_DOWN });
    const up = lookUp(above, { from: dragged, above });
    expect(up.theta).toBeCloseTo(Math.PI / 2, 12);
    expect(up.phi).toBe(REST_ELEVATION);
  });

  it("goes on an eighth turn to the resting elevation when the camera turned above, or nothing is known of how it got there", () => {
    const from = { theta: 0, phi: REST_ELEVATION };
    const above = lookDown(from);
    const turned = { theta: above.theta + Math.PI / 2, phi: TOP_DOWN };
    const up = lookUp(turned, { from, above });
    expect(up.theta).toBeCloseTo(Math.PI / 2, 12);
    expect(up.phi).toBe(REST_ELEVATION);
    expect(lookUp(above)).toEqual({ theta: above.theta + Math.PI / 4, phi: REST_ELEVATION });
  });
});

describe("solids", () => {
  it("lights the top brightest, the underside darkest, and the walls in between", () => {
    const camera = { theta: 0, phi: REST_ELEVATION };
    expect(shade(camera, [0, 0, 1])).toBe(1);
    expect(shade(camera, [0, 0, -1])).toBe(0.15);
    const wall = shade(camera, [1, 0, 0]);
    expect(wall).toBeGreaterThan(0.15);
    expect(wall).toBeLessThan(1);
  });

  it("orders a box's faces far to near, with the top last from above", () => {
    const camera = { theta: 0, phi: 1.2 };
    const faces = cuboidFaces(camera, pivot, { x: 100, y: 100, w: 80, d: 80, z0: 40, h: 80 });
    expect(faces).toHaveLength(6);
    for (let i = 1; i < faces.length; i += 1) {
      expect(faces[i].depth).toBeGreaterThanOrEqual(faces[i - 1].depth);
    }
    expect(faces[faces.length - 1].normal).toEqual([0, 0, 1]);
  });
});

describe("curves and polygons", () => {
  it("runs a Bezier from its first point to its last", () => {
    const curve: [[number, number, number], [number, number, number], [number, number, number], [number, number, number]] = [[0, 0, 0], [10, 0, 5], [20, 10, 5], [30, 10, 0]];
    expect(bezierAt(curve, 0)).toEqual([0, 0, 0]);
    expect(bezierAt(curve, 1)).toEqual([30, 10, 0]);
    expect(bezierAt(curve, 0.5)[2]).toBeGreaterThan(0);
  });

  it("tells inside from outside a polygon", () => {
    const square: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]];
    expect(pointInPolygon(square, [5, 5])).toBe(true);
    expect(pointInPolygon(square, [15, 5])).toBe(false);
  });
});

describe("wall door aperture projection", () => {
  it("projects 3D board points to viewport coordinates with SVG origin offset", () => {
    const camera = { theta: 0.4, phi: REST_ELEVATION };
    const screen = { x: 180, y: 120, k: 1.35 };
    const origin: [number, number] = [24, 56];
    const point: [number, number, number] = [520, 310, 88];
    const expected = toScreen(screen, project(camera, pivot, point[0], point[1], point[2]));
    const actual = screenPointOf3D(camera, pivot, screen, point, origin);
    expect(actual[0]).toBeCloseTo(expected[0] + origin[0], 10);
    expect(actual[1]).toBeCloseTo(expected[1] + origin[1], 10);
  });

  it("returns exact co-centered wall-plane corners and 10x10 glyph corners across walls and camera bearings", () => {
    const screen = { x: 240, y: 150, k: 0.9 };
    const origin: [number, number] = [12, 48];
    const anchor: [number, number, number] = [640, 420, 88];
    const cases: Array<{ camera: { theta: number; phi: number }; normal: [number, number] }> = [
      { camera: { theta: 0, phi: REST_ELEVATION }, normal: [1, 0] },
      { camera: { theta: 0, phi: REST_ELEVATION }, normal: [0, 1] },
      { camera: { theta: Math.PI, phi: REST_ELEVATION }, normal: [-1, 0] },
      { camera: { theta: Math.PI, phi: REST_ELEVATION }, normal: [0, -1] },
      { camera: { theta: 0.35, phi: 0.85 }, normal: [3, 4] }
    ];

    for (const { camera, normal } of cases) {
      expect(facing(camera, normal)).toBeGreaterThan(0);
      const aperture = projectWallAperture(camera, pivot, screen, anchor, normal, 5, origin);
      const [tl, tr, br, bl] = aperture.corners;
      const [gtl, gtr, gbr, gbl] = aperture.glyphCorners;

      // Exact centroid match against anchor center (< 1e-10 px error).
      expect((tl[0] + tr[0] + br[0] + bl[0]) / 4).toBeCloseTo(aperture.center[0], 10);
      expect((tl[1] + tr[1] + br[1] + bl[1]) / 4).toBeCloseTo(aperture.center[1], 10);
      expect((gtl[0] + gtr[0] + gbr[0] + gbl[0]) / 4).toBeCloseTo(aperture.center[0], 10);
      expect((gtl[1] + gtr[1] + gbr[1] + gbl[1]) / 4).toBeCloseTo(aperture.center[1], 10);

      // Glyph corners form the exact 10x10 px fixed-size SVG port box.
      expect(gtr[0] - gtl[0]).toBeCloseTo(10, 10);
      expect(gbl[1] - gtl[1]).toBeCloseTo(10, 10);

      // Wall-plane corners run left-to-right and top-to-bottom with parallel opposite edges.
      expect(tr[0]).toBeGreaterThan(tl[0]);
      expect(bl[1]).toBeGreaterThan(tl[1]);
      expect(br[0] - bl[0]).toBeCloseTo(tr[0] - tl[0], 10);
      expect(br[1] - bl[1]).toBeCloseTo(tr[1] - tl[1], 10);
      expect(bl[0]).toBeCloseTo(tl[0], 10);
      expect(bl[1] - tl[1]).toBeCloseTo(10 * Math.cos(camera.phi), 10);

      // Normalized outward horizontal normal.
      expect(Math.hypot(aperture.wallNormal[0], aperture.wallNormal[1])).toBeCloseTo(1, 10);
      expect(aperture.wallNormal[2]).toBe(0);
    }
  });

  it("collapses vertical wall span cleanly at top-down while keeping fixed-size glyph corners intact", () => {
    const camera = { theta: Math.PI / 4, phi: TOP_DOWN };
    const screen = { x: 100, y: 100, k: 1 };
    const aperture = projectWallAperture(camera, pivot, screen, [700, 450, 88], [1, 0], 5);
    expect(aperture.corners[3][1] - aperture.corners[0][1]).toBeCloseTo(0, 9);
    expect(aperture.glyphCorners[2][0] - aperture.glyphCorners[0][0]).toBeCloseTo(10, 10);
    expect(aperture.glyphCorners[2][1] - aperture.glyphCorners[0][1]).toBeCloseTo(10, 10);
  });
});

describe("continuous semantic zoom LOD and pan-frame settle gating", () => {
  it("classifies projected piece span into L0-L3 with hysteresis around every boundary", () => {
    expect(worldZoomLodBand(16)).toBe("L0");
    expect(worldZoomLodBand(25.9)).toBe("L0");
    expect(worldZoomLodBand(26)).toBe("L1");
    expect(worldZoomLodBand(38.9)).toBe("L1");
    expect(worldZoomLodBand(39)).toBe("L2");
    expect(worldZoomLodBand(149.9)).toBe("L2");
    expect(worldZoomLodBand(150)).toBe("L3");

    // Hysteresis holds inside deadbands so slow wheel scrubbing never chatters.
    expect(worldZoomLodBand(27.5, "L0")).toBe("L0");
    expect(worldZoomLodBand(29, "L0")).toBe("L0");
    expect(worldZoomLodBand(29.1, "L0")).toBe("L1");
    expect(worldZoomLodBand(24, "L1")).toBe("L1");
    expect(worldZoomLodBand(22.9, "L1")).toBe("L0");
    expect(worldZoomLodBand(41, "L1")).toBe("L1");
    expect(worldZoomLodBand(42.1, "L1")).toBe("L2");
    expect(worldZoomLodBand(37, "L2")).toBe("L2");
    expect(worldZoomLodBand(35.9, "L2")).toBe("L1");
    expect(worldZoomLodBand(159, "L2")).toBe("L2");
    expect(worldZoomLodBand(160.1, "L2")).toBe("L3");
    expect(worldZoomLodBand(142, "L3")).toBe("L3");
    expect(worldZoomLodBand(139.9, "L3")).toBe("L2");

    // Large programmatic jumps cross multiple bands directly.
    expect(worldZoomLodBand(220, "L0")).toBe("L3");
    expect(worldZoomLodBand(16, "L3")).toBe("L0");
  });

  it("scales door port radius continuously across L1-L3 and caps extreme zoom cleanly", () => {
    expect(worldDoorPortRadiusPx(26, "L1")).toBeCloseTo(3.5, 10);
    expect(worldDoorPortRadiusPx(39, "L1")).toBeCloseTo(5, 10);
    expect(worldDoorPortRadiusPx(39, "L2")).toBeCloseTo(5, 10);
    expect(worldDoorPortRadiusPx(150, "L2")).toBeCloseTo(5, 10);
    expect(worldDoorPortRadiusPx(150, "L3")).toBeCloseTo(5, 10);
    expect(worldDoorPortRadiusPx(300, "L3")).toBeCloseTo(10, 10);
    expect(worldDoorPortRadiusPx(600, "L3")).toBeCloseTo(20, 10);
    expect(worldDoorPortRadiusPx(2000, "L3")).toBe(28);
  });

  it("aligns L3 wall door SVG transforms to projectWallAperture corners and stays non-degenerate at top-down", () => {
    const camera = { theta: 0, phi: REST_ELEVATION };
    const anchor: [number, number, number] = [640, 420, 88];
    const normal: [number, number] = [1, 0];

    // At L2, emits uniform translate+scale.
    const l2Screen = { x: 100, y: 80, k: 120 / WORLD_LOD_BASE_PIECE_PX };
    expect(doorPortSvgTransform(camera, pivot, l2Screen, anchor, normal, "L2")).toMatch(/^translate\(/u);

    // At deep L3 (piecePx >= 260), the SVG matrix maps (-5,-5)..(+5,+5) exactly onto projectWallAperture corners.
    const l3Screen = { x: 240, y: 150, k: 300 / WORLD_LOD_BASE_PIECE_PX };
    const halfPx = worldDoorPortRadiusPx(300, "L3", 5);
    const aperture = projectWallAperture(camera, pivot, l3Screen, anchor, normal, halfPx);
    const matrixText = doorPortSvgTransform(camera, pivot, l3Screen, anchor, normal, "L3", 5);
    const match = /^matrix\(([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+)\)$/u.exec(matrixText);
    expect(match).not.toBeNull();
    const [a, b, c, d, e, f] = match!.slice(1).map(Number);
    const mapCorner = (u: number, v: number): [number, number] => toScreen(l3Screen, [a * u + c * v + e, b * u + d * v + f]);
    const mapped = [mapCorner(-5, -5), mapCorner(5, -5), mapCorner(5, 5), mapCorner(-5, 5)];
    for (let i = 0; i < 4; i += 1) {
      expect(mapped[i][0]).toBeCloseTo(aperture.corners[i][0], 8);
      expect(mapped[i][1]).toBeCloseTo(aperture.corners[i][1], 8);
    }

    // At top-down in L3, wall projection flattens vertically so transform stays uniform with positive determinant.
    const topDownMatrix = doorPortSvgTransform({ theta: Math.PI / 4, phi: TOP_DOWN }, pivot, l3Screen, anchor, normal, "L3", 5);
    const tdMatch = /^matrix\(([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+) /u.exec(topDownMatrix);
    expect(tdMatch).not.toBeNull();
    const [ta, tb, tc, td] = tdMatch!.slice(1).map(Number);
    expect(ta * td - tb * tc).toBeGreaterThan(0);
  });

  it("clamps L3 door port radius on thin slabs and 5+ door walls while leaving sparse cubes untouched", () => {
    const camera = { theta: 0, phi: REST_ELEVATION };
    const anchor: [number, number, number] = [640, 420, 50];
    const normal: [number, number] = [1, 0];
    const k = 300 / WORLD_LOD_BASE_PIECE_PX;
    const screen = { x: 240, y: 150, k };
    const rawHalfPx = worldDoorPortRadiusPx(300, "L3", 5);

    // Sparse cube (h = 84, wallCount = 4): unclamped and transform identical to default.
    const cubeHeightPx = 84 * Math.cos(camera.phi) * k;
    const cubeSpanPx = 84 * Math.SQRT1_2 * k;
    expect(clampDoorPortRadiusPx(rawHalfPx, cubeHeightPx, cubeSpanPx, 4)).toBe(rawHalfPx);
    expect(doorPortSvgTransform(camera, pivot, screen, anchor, normal, "L3", 5, rawHalfPx))
      .toBe(doorPortSvgTransform(camera, pivot, screen, anchor, normal, "L3", 5));

    // Thin tile slab (h = 8): port half-size stays <= 0.36 * wallHeightPx so diameter never overhangs top/bottom lips.
    const tileHeightPx = 8 * Math.cos(camera.phi) * k;
    const tileHalf = clampDoorPortRadiusPx(rawHalfPx, tileHeightPx, cubeSpanPx, 2);
    expect(tileHalf).toBeCloseTo(tileHeightPx * 0.36, 10);
    expect(tileHalf * 2).toBeLessThan(tileHeightPx);
    const clampedAperture = projectWallAperture(camera, pivot, screen, anchor, normal, tileHalf);
    const clampedMatrix = doorPortSvgTransform(camera, pivot, screen, anchor, normal, "L3", 5, tileHalf);
    const match = /^matrix\(([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+) ([-0-9.e+]+)\)$/u.exec(clampedMatrix);
    expect(match).not.toBeNull();
    const [a, b, c, d, e, f] = match!.slice(1).map(Number);
    const mappedTopLeft = toScreen(screen, [a * -5 + c * -5 + e, b * -5 + d * -5 + f]);
    const mappedBottomLeft = toScreen(screen, [a * -5 + c * 5 + e, b * -5 + d * 5 + f]);
    expect(mappedTopLeft[1]).toBeCloseTo(clampedAperture.corners[0][1], 8);
    expect(Math.abs(mappedBottomLeft[1] - mappedTopLeft[1])).toBeLessThan(tileHeightPx);

    // Dense 13-door cube wall: clamps against actual pitch reserving 2 px stroke + >= 2 px visible gap,
    // and the outermost port stays strictly inside the vertical wall corner inset.
    const denseHalf = clampDoorPortRadiusPx(rawHalfPx, cubeHeightPx, cubeSpanPx, 13);
    const pitchPx = (cubeSpanPx * 0.80) / 12;
    expect(denseHalf).toBeCloseTo((pitchPx - 4) / 2, 10);
    expect(denseHalf * 2 + 2).toBeLessThanOrEqual(pitchPx - 2 + 1e-9);
    expect(denseHalf).toBeLessThanOrEqual(cubeSpanPx * 0.10 * 0.85);
    // Dense 11-door L3 wall at 11.7 px pitch (146.25 px span) leaves >= 2 px gap between stroked ports.
    const pitch11 = wallPortPitchPx(146.25, 11);
    expect(pitch11).toBeCloseTo(11.7, 6);
    const half11 = clampDoorPortRadiusPx(5, 120, 146.25, 11);
    expect(half11).toBeCloseTo((11.7 - 4) / 2, 6);
    expect(pitch11 - (half11 * 2 + 2)).toBeGreaterThanOrEqual(2 - 1e-9);
    // Count 4 skips pitch clamping; count 5 enables it when wallSpanPx is tight.
    expect(clampDoorPortRadiusPx(rawHalfPx, cubeHeightPx, 60, 4)).toBe(rawHalfPx);
    const pitch5 = wallPortPitchPx(60, 5);
    expect(clampDoorPortRadiusPx(rawHalfPx, cubeHeightPx, 60, 5)).toBeCloseTo((pitch5 - 4) / 2, 10);
    // Dense L2 thin slab and 9-port wall clamp cleanly with minHalfPx = 1.6.
    const l2TileHalf = clampDoorPortRadiusPx(5, 8 * Math.cos(camera.phi) * 0.7, 84 * Math.SQRT1_2 * 0.7, 1, 1.6);
    expect(l2TileHalf).toBeCloseTo(8 * Math.cos(camera.phi) * 0.7 * 0.36, 10);
    expect(clampDoorPortRadiusPx(5, 50, 84 * Math.SQRT1_2 * 0.6, 9, 1.6)).toBeLessThanOrEqual((84 * Math.SQRT1_2 * 0.6) / (9 * 2.25));

    // Top-down guard (infinite wallHeightPx) avoids crushing ports, while minHalfPx prevents invisible zero-width ports.
    expect(clampDoorPortRadiusPx(rawHalfPx, Number.POSITIVE_INFINITY, cubeSpanPx, 2)).toBe(rawHalfPx);
    expect(clampDoorPortRadiusPx(rawHalfPx, 1, cubeSpanPx, 2)).toBe(1.5);
  });

  it("skips fixed-glyph rescaling and synchronous label settling on pure pan frames", () => {
    expect(cameraUpdateNeedsSettle(0.85, 0.85, true)).toEqual({ updateFixed: false, settleLabels: false });
    expect(cameraUpdateNeedsSettle(0.85, 0.9, true)).toEqual({ updateFixed: true, settleLabels: true });
    expect(cameraUpdateNeedsSettle(0.85, 0.85, false)).toEqual({ updateFixed: false, settleLabels: true });
    expect(cameraUpdateNeedsSettle(Number.NaN, 0.85, true)).toEqual({ updateFixed: true, settleLabels: true });

    const bands: WorldZoomLodBand[] = ["L0", "L1", "L2", "L3"];
    expect(bands).toHaveLength(4);
  });

  it("preserves exact 1x LOD span on desktop viewports while keeping resting small boards legible on narrow phones", () => {
    expect(WORLD_LOD_PHONE_REF_WIDTH).toBe(760);

    // Desktop (>= 760 px) and unspecified viewports keep exact 1.0x span.
    expect(worldEffectivePiecePx(17.8, 1280)).toBeCloseTo(17.8, 10);
    expect(worldEffectivePiecePx(25.9, 760)).toBeCloseTo(25.9, 10);
    expect(worldEffectivePiecePx(22, undefined)).toBeCloseTo(22, 10);
    expect(worldZoomLodBand(worldEffectivePiecePx(17.8, 1280))).toBe("L0");

    // Narrow 390 px phone lifts resting small-board spans out of dense-enterprise L0 macro culling,
    // while still entering L0 cleanly when the viewer zooms far out.
    const phoneResting = worldEffectivePiecePx(17.8, 390);
    const phoneEstate = worldEffectivePiecePx(23.3, 390);
    const phoneFarOut = worldEffectivePiecePx(10, 390);
    expect(phoneResting).toBeCloseTo(17.8 * (760 / 390), 8);
    expect(worldZoomLodBand(phoneResting)).toBe("L1");
    expect(worldZoomLodBand(phoneEstate)).toBe("L2");
    expect(worldZoomLodBand(phoneFarOut)).toBe("L0");

    // Extremely narrow widths clamp the scaling denominator at 240 px, and invalid inputs stay safe.
    expect(worldEffectivePiecePx(20, 120)).toBeCloseTo(20 * (760 / 240), 8);
    expect(worldEffectivePiecePx(-5, 390)).toBe(0);
    expect(worldEffectivePiecePx(Number.NaN, 390)).toBe(0);
    expect(worldEffectivePiecePx(24, 0)).toBe(24);
  });
});

describe("3D-point orbit pivot and height-plane unprojection", () => {
  it("inverts project(x, y, z) accurately at any height z across azimuths and elevations", () => {
    for (const theta of [0, 0.6, Math.PI / 2, -1.9]) {
      for (const phi of [REST_ELEVATION, 0.85, TOP_DOWN]) {
        const camera = { theta, phi };
        for (const z of [0, 55, 88, 130]) {
          const [px, py] = project(camera, pivot, 420, 610, z);
          const [x, y, rz] = unprojectAtHeight(camera, pivot, px, py, z);
          expect(x).toBeCloseTo(420, 6);
          expect(y).toBeCloseTo(610, 6);
          expect(rz).toBe(z);
        }
      }
    }
  });

  it("keeps a 3D anchored building point dead-still (0 px drift) across elevation tilt and azimuth rotation", () => {
    const startCamera = { theta: 0.25, phi: REST_ELEVATION };
    const startScreen = { x: 480, y: 310, k: 0.92 };
    const buildingCenter: [number, number, number] = [540, 380, 88];
    const startScreenPoint = toScreen(startScreen, project(startCamera, pivot, ...buildingCenter));
    const anchor: OrbitPivot3D = { s: startScreenPoint, w: buildingCenter };

    for (const theta of [-1.8, -0.5, 0, 0.8, 2.4]) {
      for (const phi of [MIN_ELEVATION, REST_ELEVATION, 0.9, 1.25, TOP_DOWN]) {
        const nextCamera = { theta, phi };
        const nextScreen = turnScreenAroundPivot(nextCamera, pivot, startScreen, anchor);
        const after = toScreen(nextScreen, project(nextCamera, pivot, ...buildingCenter));
        expect(Math.hypot(after[0] - startScreenPoint[0], after[1] - startScreenPoint[1])).toBeLessThan(1e-9);
      }
    }
  });
});

describe("front-wall road splitting and dense-wall port collapse", () => {
  const regularPolygon = (cx: number, cy: number, r: number, sides: number): Point2[] =>
    Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as Point2;
    });

  it("subdivides cubic Béziers exactly with de Casteljau and measures linear arc length accurately", () => {
    const curve: Cubic2 = [[0, 0], [30, 90], [110, 80], [160, 10]];
    const [left, right] = splitCubic2(curve, 0.35);
    const mid = evalCubic2(curve, 0.35);
    expect(left[3][0]).toBeCloseTo(mid[0], 9);
    expect(left[3][1]).toBeCloseTo(mid[1], 9);
    expect(right[0][0]).toBeCloseTo(mid[0], 9);
    expect(right[0][1]).toBeCloseTo(mid[1], 9);
    for (const u of [0, 0.25, 0.5, 0.75, 1]) {
      const pLeft = evalCubic2(left, u);
      const pOrig = evalCubic2(curve, u * 0.35);
      expect(Math.hypot(pLeft[0] - pOrig[0], pLeft[1] - pOrig[1])).toBeLessThan(1e-9);
    }
    const sub = subCubic2(curve, 0.2, 0.8);
    expect(Math.hypot(sub[0][0] - evalCubic2(curve, 0.2)[0], sub[0][1] - evalCubic2(curve, 0.2)[1])).toBeLessThan(1e-9);
    expect(Math.hypot(sub[3][0] - evalCubic2(curve, 0.8)[0], sub[3][1] - evalCubic2(curve, 0.8)[1])).toBeLessThan(1e-9);
    expect(evalCubic2Tangent(curve, 0)).toEqual([90, 270]);
    expect(evalCubic2Tangent(curve, 1)).toEqual([150, -210]);

    const line: Cubic2 = [[0, 0], [100, 0], [200, 0], [300, 0]];
    expect(cubic2ArcLength(line, 0, 1)).toBeCloseTo(300, 9);
    expect(cubic2ArcLength(line, 0.25, 0.75)).toBeCloseTo(150, 9);
    expect(cubic2ArcLength(line, 0.75, 0.25)).toBe(0);
  });

  it("finds outward silhouette crossings for cuboids, 32-gon tanks, near-tangent exits, immediate top-down exits, and fully enclosed curves", () => {
    const cuboid: Point2[] = [[0, 0], [100, 0], [100, 80], [0, 80]];
    const straightExit: Cubic2 = [[50, 40], [100, 40], [150, 40], [200, 40]];
    const tCuboid = firstOutwardCubicCrossing(straightExit, cuboid);
    expect(evalCubic2(straightExit, tCuboid)[0]).toBeCloseTo(100, 2);

    const tank = regularPolygon(0, 0, 50, 32);
    const radialExit: Cubic2 = [[0, 0], [40, 20], [80, 40], [120, 60]];
    const tTank = firstOutwardCubicCrossing(radialExit, tank);
    const tankPt = evalCubic2(radialExit, tTank);
    expect(Math.hypot(tankPt[0], tankPt[1])).toBeGreaterThan(49);
    expect(Math.hypot(tankPt[0], tankPt[1])).toBeLessThan(50.2);

    // Near-tangent curve grazing the top edge before crossing outside.
    const nearTangent: Cubic2 = [[10, 2], [45, 0.5], [80, 0.2], [110, -1]];
    const tTan = firstOutwardCubicCrossing(nearTangent, cuboid);
    expect(tTan).toBeGreaterThan(0.5);
    expect(tTan).toBeLessThan(1);
    expect(pointInPolygon(cuboid, evalCubic2(nearTangent, Math.max(0, tTan - 0.01)))).toBe(true);
    expect(pointInPolygon(cuboid, evalCubic2(nearTangent, Math.min(1, tTan + 0.02)))).toBe(false);

    // Straight top-down (phi = TOP_DOWN = pi/2) wall edge exiting immediately returns 0.
    const immediateExit: Cubic2 = [[100.01, 40], [140, 40], [180, 40], [220, 40]];
    expect(firstOutwardCubicCrossing(immediateExit, cuboid)).toBe(0);

    // Fully enclosed curve returns 1.
    const insideOnly: Cubic2 = [[20, 20], [40, 30], [60, 50], [80, 60]];
    expect(firstOutwardCubicCrossing(insideOnly, cuboid)).toBe(1);
  });

  it("splits front-wall segments without overlap on touching silhouettes, keeps prefixLength accurate, and skips null back-facing ends", () => {
    const leftBox: Point2[] = [[0, 0], [100, 0], [100, 80], [0, 80]];
    const rightBox: Point2[] = [[100, 0], [200, 0], [200, 80], [100, 80]];
    const overlapBox: Point2[] = [[80, 0], [200, 0], [200, 80], [80, 80]];
    const line: Cubic2 = [[50, 40], [83, 40], [117, 40], [150, 40]];

    const touching = splitFrontWallRoadSegments(line, leftBox, rightBox);
    expect(touching.start).not.toBeNull();
    expect(touching.end).not.toBeNull();
    expect(touching.start!.t0).toBe(0);
    expect(touching.start!.prefixLength).toBe(0);
    expect(touching.end!.t1).toBe(1);
    expect(touching.start!.t1).toBeLessThanOrEqual(touching.end!.t0);
    expect(touching.end!.prefixLength).toBeCloseTo(cubic2ArcLength(line, 0, touching.end!.t0), 6);

    const overlapping = splitFrontWallRoadSegments(line, leftBox, overlapBox);
    expect(overlapping.start).not.toBeNull();
    expect(overlapping.end).not.toBeNull();
    expect(overlapping.start!.t1).toBeLessThanOrEqual(overlapping.end!.t0);

    const backStart = splitFrontWallRoadSegments(line, null, rightBox);
    expect(backStart.start).toBeNull();
    expect(backStart.end).not.toBeNull();

    const bothBack = splitFrontWallRoadSegments(line, null, null);
    expect(bothBack).toEqual({ start: null, end: null });
  });

  it("computes positive dashPhaseOffsetPx phase-locked across zoom and flow animation periods", () => {
    expect(dashPhaseOffsetPx(0, 1.5, 12)).toBe(0);
    expect(dashPhaseOffsetPx(10, 1.5, 12)).toBeCloseTo(3, 9);
    expect(dashPhaseOffsetPx(10, 3, 24)).toBeCloseTo(6, 9);
    expect(dashPhaseOffsetPx(-2, 1, 12)).toBeCloseTo(10, 9);
    expect(dashPhaseOffsetPx(10, 1, 0)).toBe(0);
    expect(dashPhaseOffsetPx(Number.NaN, 1, 12)).toBe(0);
  });

  it("collapses dense-wall ports monotonically by projected pitch and vertical slab height across L0–L3", () => {
    expect(MIN_WALL_PORT_PITCH_PX).toBe(9.0);
    expect(MIN_WALL_PORT_HEIGHT_PX).toBe(6.0);
    // Single ports never use capsules; multi-port tight walls collapse across L0/L1 too so focus never dumps a blob.
    expect(shouldCollapseWallPorts(1, 10, 2)).toBe(false);
    expect(shouldCollapseWallPorts(15, 20, 12)).toBe(true);
    // Thin flat slab collapses regardless of wide span until height clears 6 px.
    expect(shouldCollapseWallPorts(3, 120, 4.5)).toBe(true);
    expect(shouldCollapseWallPorts(3, 120, 8)).toBe(false);
    // 5 ports on a tight 38 px wall (6.1 px pitch) collapse; once expanded to 60 px they fit.
    expect(shouldCollapseWallPorts(5, 38, 24)).toBe(true);
    expect(shouldCollapseWallPorts(5, 60, 32)).toBe(false);
    // 10 ports on an 80 px wall (7.0 px pitch) collapse; once expanded to 110 px they fit.
    expect(shouldCollapseWallPorts(10, 80, 36)).toBe(true);
    expect(shouldCollapseWallPorts(10, 110, 48)).toBe(false);
    // Extreme 25-port wall stays collapsed even at L3 until pitch clears 9.0 px.
    expect(shouldCollapseWallPorts(25, 220, 48)).toBe(true);
    expect(shouldCollapseWallPorts(25, 280, 48)).toBe(false);
    // Strictly monotonic in zoom scale: once expanded, zooming further in never re-collapses.
    let expanded = false;
    for (let scale = 0.2; scale <= 5.0; scale += 0.1) {
      const collapsed = shouldCollapseWallPorts(10, 30 * scale, 20 * scale);
      if (expanded) {
        expect(collapsed).toBe(false);
      } else if (!collapsed) {
        expanded = true;
      }
    }
    expect(expanded).toBe(true);
    // Tank rim uses full usable span (no cuboid edge inset).
    expect(shouldCollapseWallPorts(6, 30, 24, true)).toBe(true);
    expect(shouldCollapseWallPorts(6, 50, 24, true)).toBe(false);
  });
});
