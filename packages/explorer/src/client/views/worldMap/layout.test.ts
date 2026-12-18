import { describe, expect, it } from "vitest";

import { BUNDLE_EXPAND_L1_PIECE_PX, BUNDLE_EXPAND_MAX_VISIBLE_PIECES, MIN_BUNDLE_ROAD_COUNT, UNIT, autoPlace, boxOverlapArea, buildZoneRoadBundles, bundleStrokeWidth, clampOrbitGroundPoint, clampStubArmLength, clearDock, corners, countPointsInBox, coveredArea, createSpatialBoxGrid, createSpatialPointGrid, dockScale, doorLabelGap, drawOrder, ensureTopLabelClearance, forEachSpatialBox, framePinSubjects, groundCurve, hitPieceFootprint, hitPieceSurface3D, inRect, insertSpatialBox, isBarelyPeekingPiece, isCacheableLabelMove, labelAnchor, labelMoves, nearerOccludingPieces, nearestRoads, panelBeside, panelDocked, pieceFootprintSilhouette, pixelsToUnits, placePiece, polygonBounds, rectAround, roadBundleKindOf, roadCurve, shouldBundleZoneRoads, shouldPanOnlyOnCanvasPin, shouldResetLabelSlots, silhouette, solidFor, sortWallDoors, spanWithin, spreadTokens, tankRimAnchors, tokenLabelSteps, unitsToPixels, wallOf, wallPoint, wallSlotFraction, zoneBundleCurve, zoneBundleEndpoints, zoneHeaderAnchor, type IndexedPoint, type Rect, type ScreenBox } from "./layout";
import { MIN_ELEVATION, REST_ELEVATION, TOP_DOWN, WORLD_LOD_BASE_PIECE_PX, bezierAt, fitScreen, pointInPolygon, project, ring, toScreen, turnScreenAroundPivot, worldZoomLodBand, type Point2, type WorldZoomLodBand } from "./projection";

describe("solids and placement", () => {
  it("gives every shape word a solid, the tile flat and the drum round", () => {
    expect(solidFor("cube")).toMatchObject({ form: "block", w: 84, h: 84 });
    expect(solidFor("tile").h).toBeLessThan(solidFor("cube").h);
    expect(solidFor("drum")).toMatchObject({ form: "tank", r: 40 });
    expect(solidFor("figure").h).toBeGreaterThan(solidFor("figure").w);
  });

  it("places a piece around its centre, floating, and higher while dragged", () => {
    const piece = placePiece("portal", "cube", [300, 200]);
    expect(piece).toMatchObject({ cx: 300, cy: 200, x: 258, y: 158, w: 84, d: 84, z0: 46 });
    expect(placePiece("portal", "cube", [300, 200], true).z0).toBeGreaterThan(piece.z0);
  });

  it("converts board units to pixels and back, rounding to two decimals", () => {
    expect(unitsToPixels([2, 1.5])).toEqual([120, 90]);
    expect(pixelsToUnits([121, 90])).toEqual([2.02, 1.5]);
  });

  it("wraps a padded rectangle around rectangles and none around nothing", () => {
    expect(rectAround([{ x: 10, y: 10, w: 20, d: 20 }, { x: 50, y: 5, w: 10, d: 10 }], 5)).toEqual({ x: 5, y: 0, w: 60, d: 35 });
    expect(rectAround([], 5)).toBeUndefined();
    expect(inRect({ x: 0, y: 0, w: 10, d: 10 }, [5, 5])).toBe(true);
    expect(inRect({ x: 0, y: 0, w: 10, d: 10 }, [15, 5])).toBe(false);
  });

  it("places unplaced things in rows below what is placed, a region's members together", () => {
    const positions = autoPlace([{ names: ["a", "b", "c", "d", "e"] }, { names: ["f"] }], [[1, 1], [4, 1]], 4, 3);
    expect(positions.get("a")).toEqual([1, 5]);
    expect(positions.get("d")).toEqual([10, 5]);
    expect(positions.get("e")).toEqual([1, 8]);
    expect(positions.get("f")).toEqual([1, 12]);
    expect(autoPlace([{ names: ["x"] }], [])).toEqual(new Map([["x", [1, 1]]]));
  });

  it("keeps 1–3 non-empty groups stacked vertically (ignoring empty groups) and wraps 4+ into a non-overlapping 2D grid", () => {
    const three = autoPlace(
      [{ names: ["a"] }, { names: [] }, { names: ["b"] }, { names: [] }, { names: ["c"] }],
      [],
      4,
      3
    );
    expect(three.get("a")).toEqual([1, 1]);
    expect(three.get("b")).toEqual([1, 5]);
    expect(three.get("c")).toEqual([1, 9]);

    const makeGroups = (count: number, perGroup: number) =>
      Array.from({ length: count }, (_, g) => ({
        names: Array.from({ length: perGroup }, (_, i) => `r${g}-p${i}`)
      }));

    for (const [regionCount, perGroup] of [[4, 12], [8, 25]] as const) {
      const groups = makeGroups(regionCount, perGroup);
      const placed = autoPlace(groups, [], 4, 3);
      expect(placed.size).toBe(regionCount * perGroup);
      const coords = [...placed.values()];
      const distinctX = new Set(coords.map(([x]) => x));
      const distinctY = new Set(coords.map(([, y]) => y));
      const expectedCols = regionCount === 4 ? 2 : 4;
      const expectedRows = 2;
      expect(distinctX.size).toBe(expectedCols * 4);
      expect(distinctY.size).toBe(expectedRows * Math.ceil(perGroup / 4));

      const spanX = Math.max(...coords.map(([x]) => x)) - Math.min(...coords.map(([x]) => x));
      const spanY = Math.max(...coords.map(([, y]) => y)) - Math.min(...coords.map(([, y]) => y));
      expect(Math.max(spanX, spanY) / Math.min(spanX, spanY)).toBeLessThan(2.2);

      // Padded region rectangles (cube half 42 + pad 48 + bottom 18) must not overlap across wrapped regions.
      const regionBoxes: ScreenBox[] = groups.map((group) => {
        const pts = group.names.map((name) => placed.get(name)!);
        return {
          left: Math.min(...pts.map(([x]) => x)) * UNIT - 90,
          right: Math.max(...pts.map(([x]) => x)) * UNIT + 90,
          top: Math.min(...pts.map(([, y]) => y)) * UNIT - 90,
          bottom: Math.max(...pts.map(([, y]) => y)) * UNIT + 108
        };
      });
      for (let i = 0; i < regionBoxes.length; i += 1) {
        for (let j = i + 1; j < regionBoxes.length; j += 1) {
          expect(boxOverlapArea(regionBoxes[i], regionBoxes[j]), `${regionCount} regions ${i}/${j}`).toBe(0);
        }
      }
    }

    // Best-fit multi-row grid minimizes empty slots, never collapses to 1 row on primes, and favors cols >= rows.
    for (const [count, expectedCols, expectedRows] of [[4, 2, 2], [5, 3, 2], [6, 3, 2], [7, 4, 2], [8, 4, 2], [9, 3, 3], [12, 4, 3]] as const) {
      const placed = autoPlace(makeGroups(count, 1), [], 4, 3);
      const pts = [...placed.values()];
      expect(new Set(pts.map(([x]) => x)).size, `${count} cols`).toBe(expectedCols);
      expect(new Set(pts.map(([, y]) => y)).size, `${count} rows`).toBe(expectedRows);
    }
  });
});

describe("doors and wires", () => {
  const camera = { theta: 0, phi: REST_ELEVATION };

  it("puts a door on the wall that faces the counterpart among the walls the viewer sees", () => {
    const piece = placePiece("a", "cube", [0, 0]);
    expect(wallOf(camera, piece, [500, 0])).toBe("E");
    expect(wallOf(camera, piece, [0, 500])).toBe("S");
    expect(wallOf({ theta: 0, phi: TOP_DOWN }, piece, [-500, 0])).toBe("W");
  });

  it("sits the door at mid-height at a fraction along the wall, pointing outward", () => {
    const piece = placePiece("a", "cube", [0, 0]);
    const anchor = wallPoint(camera, piece, "E", [500, 0], 0.5);
    expect(anchor.p).toEqual([42, 0, 46 + 42]);
    expect(anchor.out).toEqual([1, 0]);
    const drum = placePiece("db", "drum", [0, 0]);
    const rim = wallPoint(camera, drum, "E", [500, 0], 0.5);
    expect(Math.hypot(rim.p[0], rim.p[1])).toBeCloseTo(40, 6);
  });

  it("spreads block wall pairs symmetrically while keeping single doors centered and clear of corners", () => {
    expect(wallSlotFraction(0, 1)).toBe(0.5);
    expect(wallSlotFraction(0, 2)).toBeCloseTo(0.24, 6);
    expect(wallSlotFraction(1, 2)).toBeCloseTo(0.76, 6);
    expect(wallSlotFraction(1, 2) - wallSlotFraction(0, 2)).toBeGreaterThan(0.5);
    expect(wallSlotFraction(0, 3)).toBeCloseTo(0.18, 6);
    expect(wallSlotFraction(1, 3)).toBeCloseTo(0.5, 6);
    expect(wallSlotFraction(2, 3)).toBeCloseTo(0.82, 6);
    expect(wallSlotFraction(0, 4)).toBeCloseTo(0.18, 6);
    expect(wallSlotFraction(3, 4)).toBeCloseTo(0.82, 6);
    expect(wallSlotFraction(0, 5)).toBeCloseTo(0.18, 6);
    expect(wallSlotFraction(4, 5)).toBeCloseTo(0.82, 6);

    // Dense walls (6+) smoothly widen usable wall span toward 0.10..0.90 symmetrically.
    expect(wallSlotFraction(0, 6)).toBeCloseTo(0.165, 6);
    expect(wallSlotFraction(5, 6)).toBeCloseTo(0.835, 6);
    expect(wallSlotFraction(0, 9)).toBeCloseTo(0.12, 6);
    expect(wallSlotFraction(8, 9)).toBeCloseTo(0.88, 6);
    expect(wallSlotFraction(0, 11)).toBeCloseTo(0.10, 6);
    expect(wallSlotFraction(10, 11)).toBeCloseTo(0.90, 6);
    expect(wallSlotFraction(0, 13)).toBeCloseTo(0.10, 6);
    expect(wallSlotFraction(12, 13)).toBeCloseTo(0.90, 6);
    for (let i = 1; i < 13; i += 1) {
      expect(wallSlotFraction(i, 13)).toBeGreaterThan(wallSlotFraction(i - 1, 13));
    }
  });

  it("keeps adjacent round-tank rim doors separated across camera azimuths instead of stacking on a tangent", () => {
    const drum = placePiece("sqlserver", "drum", [960, 420]);
    const pivot = { x: 600, y: 360 };
    const k = 0.74;
    // Two doors toward the same western caller plus one toward an eastern peer (Estate sqlserver shape).
    const targets: Point2[] = [[660, 420], [660, 420], [1260, 420]];
    for (const theta of [0, -0.5, -0.35, 0.35, Math.PI / 4, Math.PI / 2, Math.PI]) {
      const view = { theta, phi: REST_ELEVATION };
      const anchors = tankRimAnchors(view, drum, targets);
      expect(anchors).toHaveLength(3);
      const pts = anchors.map((anchor) => project(view, pivot, anchor.p[0], anchor.p[1], anchor.p[2]));
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const distPx = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) * k;
          expect(distPx, `theta=${theta} pair ${i}-${j}`).toBeGreaterThanOrEqual(14);
        }
      }
    }
    const topDown = tankRimAnchors({ theta: 0, phi: TOP_DOWN }, drum, targets);
    expect(topDown).toHaveLength(3);
    const angles = topDown.map((a) => Math.atan2(a.out[1], a.out[0])).sort((a, b) => a - b);
    expect(angles[1] - angles[0]).toBeGreaterThanOrEqual(0.77);

    // Estate payments -> sqlserver: staggered tangent ports keep wires clear of the neighbor's 12 px hit circle
    // while staying within the 3 px pick tie at arc-length 0.4 for alternative-wire selection.
    const pay = placePiece("payments", "cube", unitsToPixels([13, 1]));
    const sql = placePiece("sqlserver", "drum", unitsToPixels([16, 1]));
    const payAnc = wallPoint(camera, pay, "E", [sql.cx, sql.cy], 0.5);
    const [sqlA, sqlB] = tankRimAnchors(camera, sql, [[pay.cx, pay.cy], [pay.cx, pay.cy]]);
    const sA = project(camera, pivot, ...sqlA.p);
    const sB = project(camera, pivot, ...sqlB.p);
    expect(Math.hypot(sA[0] - sB[0], sA[1] - sB[1]) * 0.664).toBeGreaterThanOrEqual(14);
    const curveA = roadCurve(sqlA, payAnc);
    const curveB = roadCurve(sqlB, payAnc);
    const samples = Array.from({ length: 101 }, (_, i) => project(camera, pivot, ...bezierAt(curveA, i / 100)));
    const minToB = Math.min(...samples.map((pt) => Math.hypot(pt[0] - sB[0], pt[1] - sB[1]) * 0.664));
    expect(minToB).toBeGreaterThan(12);
    const cum = [0];
    for (let i = 1; i < samples.length; i += 1) cum.push(cum[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
    const at40 = samples[cum.findIndex((v) => v >= 0.4 * cum[cum.length - 1])];
    expect(nearestRoads(at40, [{ id: "a", curve: curveA, dim: false }, { id: "b", curve: curveB, dim: false }], camera, pivot, 0.664).sort()).toEqual(["a", "b"]);
  });

  it("orders tied block-wall targets by outward signed angle to avoid wire crossings and clamps stub arms off neighbors", () => {
    const ga = placePiece("github-actions", "cube", unitsToPixels([8, 9]));
    const ld = placePiece("live-documentation", "cube", unitsToPixels([3, 4]));
    const gp = placePiece("github-pages", "cube", unitsToPixels([13, 4]));
    const ordered = sortWallDoors(
      [
        { key: "uses:ga:gp", toward: [gp.cx, gp.cy] },
        { key: "uses:ga:ld", toward: [ld.cx, ld.cy] }
      ],
      ga,
      "E"
    );
    expect(ordered.map((d) => d.key)).toEqual(["uses:ga:ld", "uses:ga:gp"]);

    const blocker: Point2[] = [[116, 95], [140, 95], [140, 120], [116, 120]];
    expect(clampStubArmLength([100, 100], [1, 0], [blocker], 11, 25, 9)).toBe(11);
    expect(clampStubArmLength([100, 100], [1, 0], [], 11, 25, 9)).toBe(25);
    expect(clampStubArmLength([100, 100], [-1, 0], [blocker], 11, 25, 9)).toBe(25);
  });

  it("hangs a wire between two doors, leaving each along its outward direction", () => {
    const from = { p: [0, 0, 88] as [number, number, number], out: [1, 0] as [number, number] };
    const to = { p: [400, 0, 88] as [number, number, number], out: [-1, 0] as [number, number] };
    const curve = roadCurve(from, to);
    expect(curve[0]).toEqual(from.p);
    expect(curve[3]).toEqual(to.p);
    expect(curve[1][0]).toBeGreaterThan(0);
    expect(curve[2][0]).toBeLessThan(400);
    expect(curve[1][2]).toBeLessThan(88);
  });

  it("keeps adjacent stations straight, separates a direct dependency from a chain, and moves smoothly while dragging", () => {
    const a: Point2 = [480, 0];
    const b: Point2 = [240, 0];
    const c: Point2 = [0, 0];
    const room = { x: -120, y: -120, w: 700, d: 240 };
    const chain = [a, b, c];
    const direct = groundCurve(a, c, room, chain);
    const point = (station: Point2) => bezierAt(groundCurve(a, c, room, [station]), 0.5);
    expect(bezierAt(groundCurve(a, b, room, chain), 0.5)).toEqual([360, 0, 0]);
    expect(direct[0]).toEqual([...a, 0]);
    expect(direct[3]).toEqual([...c, 0]);
    expect(point(b)[1]).toBeGreaterThan(42);
    expect(point([240, 1])[1]).toBeCloseTo(point(b)[1] - 1);
    expect(point([240, 200])).toEqual([...b, 0]);
    expect(point([-100, 0])).toEqual([...b, 0]);
    expect(groundCurve(b, b, room, chain, true).every(([x, y, z]) => x === b[0] && y === b[1] && z === 0)).toBe(true);
    expect(groundCurve(a, c, room, [b, b, b, b]).every(([x, y, z]) => inRect(room, [x, y]) && z === 0)).toBe(true);
    const go = bezierAt(groundCurve(a, b, room, chain, true), 0.5);
    const back = bezierAt(groundCurve(b, a, room, chain, true), 0.5);
    expect(go[1]).toBeGreaterThan(0);
    expect(back[1]).toBeCloseTo(-go[1]);
    // Parallel links for test and application references must both remain selectable.
    const sample = bezierAt(groundCurve(a, b, room, chain, true, 1), 0.5);
    expect(sample[1]).toBeGreaterThan(go[1] + 12);
  });

  it("picks by distance in the current projection, keeps ties and never lets a faded road eclipse the subject", () => {
    const pivot = { x: 0, y: 0 };
    const room = { x: -100, y: -100, w: 800, d: 800 };
    const make = (id: string, y: number) => ({ id, curve: groundCurve([0, y], [480, y], room), dim: false });
    const a = make("a", 0);
    const b = make("b", 10);
    for (const theta of [0, Math.PI / 2, Math.PI, -Math.PI / 4]) {
      const view = { ...camera, theta };
      const at = (y: number, zoom: number, hits = [a, b]) => nearestRoads(project(view, pivot, 240, y), hits, view, pivot, zoom);
      expect(at(10, 1)).toEqual(["b"]);
      expect(at(10, 1, [b, a])).toEqual(["b"]);
      expect(at(5, 1).sort()).toEqual(["a", "b"]);
      expect(at(10, 0.2)).toEqual(["b", "a"]);
      expect(at(10, 1, [a, { ...b, dim: true }])).toEqual(["b"]);
      expect(at(10, 0.2, [a, { ...b, dim: true }])).toEqual(["a", "b"]);
      expect(at(10, 1, [{ ...a, dim: true }, { ...b, dim: true }])).toEqual(["b"]);
    }
  });

  it("draws far pieces first", () => {
    const near = placePiece("near", "cube", [900, 900]);
    const far = placePiece("far", "cube", [100, 100]);
    expect(drawOrder(camera, { x: 500, y: 500 }, [near, far]).map((piece) => piece.name)).toEqual(["far", "near"]);
  });

  it("spreads tokens clear of pieces and of each other, inside the board", () => {
    const bounds = { x: 0, y: 0, w: 1000, d: 1400 };
    const tokens = spreadTokens([[500, 400], [500, 400]], [[500, 400]], 150, 200, bounds);
    expect(tokens).toHaveLength(2);
    for (const [x, y] of tokens) {
      expect(Math.hypot(x - 500, y - 400)).toBeGreaterThanOrEqual(199);
      expect(x).toBeGreaterThanOrEqual(60);
      expect(y).toBeLessThanOrEqual(1340);
    }
    expect(Math.hypot(tokens[0][0] - tokens[1][0], tokens[0][1] - tokens[1][1])).toBeGreaterThanOrEqual(149);
  });
});

describe("outlines and labels", () => {
  const pivot = { x: 0, y: 0 };
  const degrees = (value: number): number => (value * Math.PI) / 180;
  /** Every point a piece's faces are drawn through, on the picture plane. */
  const drawnPoints = (camera: { theta: number; phi: number }, piece: ReturnType<typeof placePiece>): Point2[] =>
    [piece.z0, piece.z0 + piece.h].flatMap((z) => (piece.form === "tank"
      ? ring(piece.cx, piece.cy, piece.r, z, 40).map((p) => project(camera, pivot, p[0], p[1], p[2]))
      : corners(piece).map(([x, y]) => project(camera, pivot, x, y, z))));
  const inOrOn = (polygon: Point2[], point: Point2): boolean =>
    pointInPolygon(polygon, point) || polygon.some((p) => Math.hypot(p[0] - point[0], p[1] - point[1]) < 1e-9);

  it("draws a cube at rest as a hexagon holding every corner, and seen from above as its lid", () => {
    const cube = placePiece("a", "cube", [100, 50]);
    const rest = { theta: 0.3, phi: REST_ELEVATION };
    const outline = silhouette(rest, pivot, cube);
    expect(outline).toHaveLength(6);
    for (const point of drawnPoints(rest, cube)) {
      expect(inOrOn(outline, point)).toBe(true);
    }
    // Straight down, the top and bottom corners coincide but for rounding: the outline is the lid.
    const down = { theta: 0, phi: TOP_DOWN };
    const lid = corners(cube).map(([x, y]) => project(down, pivot, x, y, cube.z0 + cube.h));
    for (const point of silhouette(down, pivot, cube)) {
      expect(lid.some((corner) => Math.hypot(corner[0] - point[0], corner[1] - point[1]) < 1e-6)).toBe(true);
    }
  });

  it("holds both rims of a drum", () => {
    const drum = placePiece("db", "drum", [0, 0]);
    const camera = { theta: 0, phi: REST_ELEVATION };
    const outline = silhouette(camera, pivot, drum);
    for (const point of drawnPoints(camera, drum)) {
      expect(inOrOn(outline, point)).toBe(true);
    }
  });

  it("stands a label over the piece's middle, above its whole outline, from every side and height", () => {
    for (const shape of ["cube", "tile", "sheet", "figure", "drum", "cloud"] as const) {
      const piece = placePiece("p", shape, [240, -60]);
      for (let azimuth = 0; azimuth < 360; azimuth += 15) {
        for (const elevation of [8, 20, 30, 42, 60, 90]) {
          const camera = { theta: degrees(azimuth), phi: degrees(elevation) };
          const [x, y] = labelAnchor(camera, pivot, piece);
          expect(x).toBeCloseTo(project(camera, pivot, piece.cx, piece.cy, piece.z0)[0], 9);
          for (const point of drawnPoints(camera, piece)) {
            expect(point[1]).toBeGreaterThanOrEqual(y - 1e-9);
          }
        }
      }
    }
  });

  it("stands a label higher than the middle of the lid, where it stood before and the lid's edges struck through it", () => {
    const cube = placePiece("a", "cube", [0, 0]);
    const camera = { theta: 0, phi: REST_ELEVATION };
    const lidMiddle = project(camera, pivot, cube.cx, cube.cy, cube.z0 + cube.h);
    // The lid's far corner is half the lid's diagonal, 42√2, behind its middle, foreshortened by the elevation.
    expect(labelAnchor(camera, pivot, cube)[1]).toBeCloseTo(lidMiddle[1] - 42 * Math.SQRT2 * Math.sin(REST_ELEVATION), 6);
  });

  it("includes a piece's lower ground footprint and strands gap in hit-testing, preferring foreground pieces", () => {
    const camera = { theta: 0, phi: REST_ELEVATION };
    const portal = placePiece("portal", "cube", [60, 60]);
    const contracts = placePiece("contracts", "tile", [420, 240]);
    const drum = placePiece("sqlserver", "drum", [960, 60]);
    const pieces = [portal, contracts, drum];

    // Points on each piece's ground footprint (z = 0) and shadow offset (+6, +6, 0) sit below its floating z0 = 46 solid
    // yet must resolve to that piece rather than falling through to an enclosing region.
    for (const piece of pieces) {
      const groundCenter = project(camera, pivot, piece.cx, piece.cy, 0);
      const shadowCenter = project(camera, pivot, piece.cx + 6, piece.cy + 6, 0);
      const strandsMid = project(camera, pivot, piece.cx, piece.cy, piece.z0 / 2);
      const hull = pieceFootprintSilhouette(camera, pivot, piece);
      expect(pointInPolygon(hull, groundCenter), `${piece.name} ground footprint`).toBe(true);
      expect(pointInPolygon(hull, shadowCenter), `${piece.name} shadow footprint`).toBe(true);
      expect(hitPieceFootprint(camera, pivot, pieces, groundCenter), `${piece.name} hit at ground`).toBe(piece.name);
      expect(hitPieceFootprint(camera, pivot, pieces, strandsMid), `${piece.name} hit in strands gap`).toBe(piece.name);
    }

    // Open region space well clear of every piece returns null so the region itself stays selectable.
    const empty = project(camera, pivot, 240, 240, 0);
    expect(hitPieceFootprint(camera, pivot, pieces, empty)).toBeNull();

    // When two pieces overlap in projection, the nearer piece wins.
    const far = placePiece("far", "cube", [100, 100]);
    const near = placePiece("near", "cube", [130, 130]);
    const shared = project(camera, pivot, 130, 130, 0);
    expect(hitPieceFootprint(camera, pivot, [far, near], shared)).toBe("near");
  });
});

describe("a label's moves", () => {
  it.each([[1280, 618], [1280, 704], [1000, 752]])("finds space for a long built-on label above the hub and crossing at %i × %i", (width, height) => {
    // The estate board at rest. Station and tunnel positions recovered from the 1280 × 720 failure
    // (102px header). The anchors move with the board, but the browser's text boxes keep their size.
    const camera = { theta: 0, phi: REST_ELEVATION }, pivot = { x: 599, y: 130 };
    const board = corners({ x: -170, y: -170, w: 1538, d: 600 });
    const screen = fitScreen(camera, pivot, board, { width, height: height - Math.min(64, height / 10) }, 28);
    const [x, y] = toScreen(screen, project(camera, pivot, 398.2, 30.92));
    const [tx, ty] = toScreen(screen, [335.96, 27.91]);
    const [hx, hy] = toScreen(screen, labelAnchor(camera, pivot, placePiece("hub", "cube", [600, 60])));
    const rest = { left: x - 131.625, right: x + 131.625, top: y + 12, bottom: y + 25 };
    const tag = { left: tx - 62, right: tx + 62, top: ty - 26, bottom: ty - 13 };
    const hub = { left: hx - 13.915, right: hx + 13.915, top: hy - 33, bottom: hy - 18 };
    // At the rightmost shift, the old -88 slot cuts through the hub name.
    expect(rest.bottom - 88).toBeGreaterThan(hub.top);
    expect(rest.top - 88).toBeLessThan(hub.bottom);
    const steps = [...tokenLabelSteps(rest, [hub, tag], 0, height)];
    expect(steps[0]).toBe(0);
    const clear = steps.find(step => rest.bottom + step <= tag.top - 4);
    expect(clear).toBeDefined();
    expect(rest.bottom + clear!).toBeLessThan(hub.top);
    expect(steps.every(step => rest.top + step >= 0 && rest.bottom + step <= height)).toBe(true);
    expect([...tokenLabelSteps(rest, [hub, tag], tag.top, height)].every(step => rest.top + step >= tag.top)).toBe(true);
  });

  it("tries staying put first, then a quarter aside or a line up, then farther, left before right", () => {
    const moves = labelMoves([0, -14, -28], [0, -0.25, 0.25, -0.5, 0.5]).map((move) => [move.rise, move.shift]);
    expect(moves.slice(0, 5)).toEqual([[0, 0], [0, -0.25], [0, 0.25], [-14, 0], [-14, -0.25]]);
    expect(moves).toHaveLength(15);
    expect(moves[moves.length - 1]).toEqual([-28, 0.5]);
  });
});

describe("placing the name of a door", () => {
  const portal = { x: 392, y: 229, piece: "portal" };
  const gateway = { x: 465, y: 240, piece: "gateway" };
  const ports = [portal, gateway, { ...gateway, y: 218 }];

  it("rejects a label straddling two systems even when its nearest edge is slightly closer to its own door", () => {
    expect(doorLabelGap({ left: 347, right: 454, top: 265, bottom: 279 }, gateway, ports)).toBe(Infinity);
  });

  it("accepts a route next to a second door of the same system", () => {
    expect(doorLabelGap({ left: 462, right: 570, top: 293, bottom: 307 }, gateway, ports)).toBe(53);
  });
});

describe("covered area", () => {
  const box = { left: 0, top: 0, right: 20, bottom: 10 };

  it("is the polygon's area when the polygon lies inside the box, and the box's when the box lies inside it", () => {
    expect(coveredArea(box, [[2, 2], [6, 2], [6, 6], [2, 6]])).toBeCloseTo(16, 9);
    expect(coveredArea(box, [[-10, -10], [40, -10], [40, 40], [-10, 40]])).toBeCloseTo(200, 9);
  });

  it("counts only the part inside, and nothing for a polygon apart or for an empty box", () => {
    expect(coveredArea(box, [[10, -5], [30, -5], [30, 20], [10, 20]])).toBeCloseTo(100, 9);
    // A diamond about the box's right edge: half of it inside.
    expect(coveredArea(box, [[20, 0], [25, 5], [20, 10], [15, 5]])).toBeCloseTo(25, 9);
    expect(coveredArea(box, [[30, 0], [40, 0], [40, 10], [30, 10]])).toBe(0);
    expect(coveredArea({ left: 5, top: 5, right: 5, bottom: 9 }, [[0, 0], [10, 0], [10, 10], [0, 10]])).toBe(0);
  });
});

describe("how far a shape reaches within a band", () => {
  // A diamond: corners at (50, 0), (100, 25), (50, 50) and (0, 25).
  const diamond: Point2[] = [[50, 0], [100, 25], [50, 50], [0, 25]];

  it("is the widest reach inside the band, and nothing for a band the shape does not reach", () => {
    expect(spanWithin(diamond, 20, 30)).toEqual([0, 100]);
    const [left, right] = spanWithin(diamond, 0, 10)!;
    expect(left).toBeCloseTo(30, 9);
    expect(right).toBeCloseTo(70, 9);
    expect(spanWithin(diamond, 60, 70)).toBeUndefined();
  });
});

describe("a panel beside its subject", () => {
  const room = { left: 0, top: 50, right: 1000, bottom: 800 };
  const size = { width: 300, height: 200 };
  const covers = (at: { left: number; top: number }, box: { left: number; top: number; right: number; bottom: number }): boolean =>
    at.left < box.right && at.left + size.width > box.left && at.top < box.bottom && at.top + size.height > box.top;

  it("stands to the right of its subject, level with its top, when there is room", () => {
    const subject = { left: 200, top: 300, right: 280, bottom: 380 };
    expect(panelBeside(subject, size, room)).toEqual({ left: 294, top: 300 });
  });

  it("stands to the left of a subject at the right edge, and below one as wide as the room", () => {
    const right = { left: 900, top: 300, right: 980, bottom: 380 };
    const left = panelBeside(right, size, room);
    expect(left).toEqual({ left: 586, top: 300 });
    const wide = { left: 0, top: 100, right: 1000, bottom: 200 };
    expect(panelBeside(wide, size, room)).toEqual({ left: 0, top: 214 });
  });

  it("stays inside the room, and never on its subject while any side is free", () => {
    const low = { left: 400, top: 760, right: 480, bottom: 790 };
    const at = panelBeside(low, size, room);
    expect(at.top + size.height).toBeLessThanOrEqual(room.bottom);
    expect(at.top).toBeGreaterThanOrEqual(room.top);
    expect(covers(at, low)).toBe(false);
  });

  it("stands below and level with the subject's right edge when the room beside, above and below its left edge is taken", () => {
    const subject = { left: 600, top: 300, right: 680, bottom: 380 };
    // A chain going on below and to the right, neighbours up and to the left, and more above.
    const chain = [{ left: 690, top: 360, right: 1000, bottom: 800 }, { left: 0, top: 50, right: 590, bottom: 380 }, { left: 590, top: 50, right: 1000, bottom: 300 }];
    const at = panelBeside(subject, size, room, chain.map((box) => ({ box, weight: 1 })));
    expect(at).toEqual({ left: 380, top: 394 });
  });

  it("takes the side that covers less of what it is asked to avoid", () => {
    const subject = { left: 450, top: 300, right: 530, bottom: 380 };
    const neighbour = { left: 560, top: 320, right: 640, bottom: 400 };
    const at = panelBeside(subject, size, room, [{ box: neighbour, weight: 1 }]);
    expect(covers(at, neighbour)).toBe(false);
    expect(covers(at, subject)).toBe(false);
    expect(at.left + size.width).toBeLessThanOrEqual(subject.left);
  });

  it("keeps the file title clear even when this covers more of the card", () => {
    // On a 1080 px screen pathfind.ts runs past the bottom. The cheapest spot by area hides its name.
    const wire = { left: 297, top: 564, right: 309, bottom: 576 };
    const frame = { left: 273, top: 62, right: 1068, bottom: 718 };
    const card = { left: 430, top: 81, right: 912, bottom: 2051 };
    const title = { left: 444, top: 95, right: 898, bottom: 115 };
    const obstacles = [{ box: card, weight: 4 }, { box: title, weight: 1, priority: true }];
    const at = panelBeside(wire, { width: 341, height: 101 }, frame, obstacles);
    expect(at.top).toBeGreaterThanOrEqual(title.bottom);
    expect(at.top >= wire.bottom || at.top + 101 <= wire.top || at.left >= wire.right).toBe(true);
  });

  it("leaves the wire under the pointer clear even if that costs a title", () => {
    const point = { left: 144, top: 60, right: 156, bottom: 72 };
    const title = { left: 0, top: 264, right: 300, bottom: 284 };
    const frame = { left: 0, top: 50, right: 300, bottom: 286 };
    const obstacles = [{ box: title, weight: 1, priority: true }];
    const at = panelBeside(point, size, frame, obstacles);
    expect(covers(at, point)).toBe(false);
    expect(covers(at, title)).toBe(true);
  });

  it("steps diagonally into open board space when all eight edge-aligned sides hit neighbours or door labels", () => {
    const subject = { left: 600, top: 300, right: 680, bottom: 380 };
    const obstacles = [
      // Right of subject (payments)
      { left: 690, top: 280, right: 980, bottom: 460 },
      // Left of subject at its own height (gateway/contracts)
      { left: 260, top: 120, right: 590, bottom: 385 },
      // Directly under subject (door label)
      { left: 560, top: 390, right: 710, bottom: 420 },
      // Above subject
      { left: 500, top: 50, right: 900, bottom: 295 }
    ];
    const at = panelBeside(subject, size, room, obstacles.map((box) => ({ box, weight: 1 })));
    expect(covers(at, subject)).toBe(false);
    for (const box of obstacles) {
      expect(covers(at, box)).toBe(false);
    }
  });
});

describe("a pinned inspector", () => {
  const room = { left: 0, top: 60, right: 1000, bottom: 800 };
  const dock = { left: 0, top: 500, right: 360, bottom: 800 };

  it("scales only to preserve a previously complete composition clipped by clearing the dock", () => {
    const visible = { left: 300, right: 920, top: 100, bottom: 710 };
    expect(dockScale([visible], dock, room, [10, -30])).toBe(1);
    expect(dockScale([{ ...visible, left: -50 }], dock, room, [10, -150])).toBe(1);
    const k = dockScale([visible], dock, room, [10, -150]);
    expect(dock.top + k * (visible.top - 150 - dock.top)).toBeCloseTo(room.top);
  });

  it("leaves a clear connection alone and clears obscured ends by the shortest pan that retains the other end", () => {
    const clear = { left: 500, right: 600, top: 400, bottom: 600 };
    const obscured = { left: 320, right: 400, top: 450, bottom: 590 };
    expect(clearDock([clear], dock, room)).toEqual([0, 0]);
    const [x, y] = clearDock([clear, obscured], dock, room);
    expect(x).toBe(40);
    expect(Math.abs(y)).toBe(0);
    expect(clearDock([{ ...clear, right: 990 }, obscured], dock, room)).toEqual([0, -90]);
    expect(clearDock([{ ...clear, right: 990, top: 100 }, obscured], dock, room)).toEqual([0, 0]);
  });

  it("frames 1-hop neighbours cleanly, enlarging small neighbourhoods when maxScale > 1 and preserving close-up or phone bounds", () => {
    const inView = { left: 500, right: 600, top: 200, bottom: 300 };
    expect(framePinSubjects([inView], [inView], dock, room)).toBeNull();

    // Small neighbourhood with desktop maxScale = 2.4 enlarges and centres cleanly inside the right-of-dock candidate.
    const enlarged = framePinSubjects([inView], [inView], dock, room, { minScale: 0.45, maxScale: 2.4, enlargeDeadzone: 1.15, pad: 20 });
    expect(enlarged).not.toBeNull();
    expect(enlarged!.scale).toBeGreaterThan(1.15);
    expect(enlarged!.scale).toBeLessThanOrEqual(2.4);
    const mapEnlargedX = (x: number): number => enlarged!.anchor[0] + (x - enlarged!.anchor[0]) * enlarged!.scale + enlarged!.dx;
    expect(mapEnlargedX(inView.left)).toBeGreaterThanOrEqual(dock.right + 20 - 1e-6);
    expect(mapEnlargedX(inView.right)).toBeLessThanOrEqual(room.right - 20 + 1e-6);

    // A neighbourhood already filling most of the dock-free box (within the 1.15 deadzone) does not jitter.
    const snug = { left: 400, right: 960, top: 100, bottom: 720 };
    expect(framePinSubjects([snug], [snug], dock, room, { minScale: 0.45, maxScale: 2.4, enlargeDeadzone: 1.15, pad: 20 })).toBeNull();

    // Wide 1-hop span extending past the right edge: pans + zooms out cleanly within desktop [0.45, 1.0].
    const leftEnd = { left: 420, right: 520, top: 200, bottom: 320 };
    const offscreenRight = { left: 1320, right: 1440, top: 200, bottom: 320 };
    const desktop = framePinSubjects([leftEnd, offscreenRight], [leftEnd, offscreenRight], dock, room, { minScale: 0.45, maxScale: 2.4 });
    expect(desktop).not.toBeNull();
    expect(desktop!.scale).toBeGreaterThanOrEqual(0.45);
    expect(desktop!.scale).toBeLessThan(1);
    const mapX = (x: number): number => desktop!.anchor[0] + (x - desktop!.anchor[0]) * desktop!.scale + desktop!.dx;
    expect(mapX(leftEnd.left)).toBeGreaterThanOrEqual(room.left);
    expect(mapX(offscreenRight.right)).toBeLessThanOrEqual(room.right);

    // Narrow phone viewport clamps relative zoom-out to >= 0.80 so pieces stay legible.
    const phoneRoom = { left: 8, top: 56, right: 382, bottom: 780 };
    const phoneDock = { left: 0, top: 520, right: 336, bottom: 800 };
    const phone = framePinSubjects([leftEnd, offscreenRight], [leftEnd, offscreenRight], phoneDock, phoneRoom, { minScale: 0.8, maxScale: 1 });
    expect(phone).not.toBeNull();
    expect(phone!.scale).toBeGreaterThanOrEqual(0.8);
    expect(phone!.scale).toBeLessThanOrEqual(1);
  });

  it("keeps zoom scale fixed (pan-only) when clicking a zoomed-in building directly on the canvas, while overview keeps 1-hop zoom-out", () => {
    const bigBuilding = { left: 100, right: 360, top: 500, bottom: 720 };
    const smallBuilding = { left: 500, right: 580, top: 200, bottom: 260 };
    // At overview (k = fitK) or modest zoom, allow full 1-hop framing even when clicking on the canvas.
    expect(shouldPanOnlyOnCanvasPin(1.0, 1.0, "L2", bigBuilding, room)).toBe(false);
    expect(shouldPanOnlyOnCanvasPin(1.5, 1.0, "L2", bigBuilding, room)).toBe(false);
    // Zoomed past 1.6x fitK on a tiny piece still allows framing; on a prominent piece or L3, lock scale (pan-only).
    expect(shouldPanOnlyOnCanvasPin(1.8, 1.0, "L2", smallBuilding, room)).toBe(false);
    expect(shouldPanOnlyOnCanvasPin(1.8, 1.0, "L2", bigBuilding, room)).toBe(true);
    expect(shouldPanOnlyOnCanvasPin(1.2, 1.0, "L3", smallBuilding, room)).toBe(true);

    // Passing only the clicked building with minScale = 1 clears the dock without shrinking (scale === 1).
    const farNeighbour = { left: 1900, right: 2100, top: 100, bottom: 260 };
    const panOnly = framePinSubjects([bigBuilding], [bigBuilding, farNeighbour], dock, room, { minScale: 1 });
    expect(panOnly).not.toBeNull();
    expect(panOnly!.scale).toBe(1);
    expect(panOnly!.dx !== 0 || panOnly!.dy !== 0).toBe(true);
  });
});

describe("a docked hover peek panel", () => {
  const room = { left: 16, top: 60, right: 1004, bottom: 784 };
  const size = { width: 320, height: 180 };
  const covers = (at: { left: number; top: number }, box: { left: number; top: number; right: number; bottom: number }): boolean =>
    at.left < box.right && at.left + size.width > box.left && at.top < box.bottom && at.top + size.height > box.top;

  it("docks in the bottom-left corner when clear of the subject and all obstacles", () => {
    const subject = { left: 350, top: 230, right: 420, bottom: 310 };
    const neighbour = { left: 500, top: 300, right: 575, bottom: 385 };
    const at = panelDocked(subject, size, room, [{ box: neighbour, weight: 1 }]);
    expect(at).toEqual({ left: room.left, top: room.bottom - size.height });
    expect(covers(at, subject)).toBe(false);
    expect(covers(at, neighbour)).toBe(false);
  });

  it("moves to another quiet corner when an obstacle occupies the bottom-left dock", () => {
    const subject = { left: 450, top: 300, right: 530, bottom: 380 };
    const blocker = { left: 80, top: 620, right: 240, bottom: 720 };
    const at = panelDocked(subject, size, room, [{ box: blocker, weight: 1 }]);
    expect(at).toEqual({ left: room.left, top: room.top });
    expect(covers(at, subject)).toBe(false);
    expect(covers(at, blocker)).toBe(false);
  });

  it("skips the bottom-left dock when the persistent Add another folder lot sits there", () => {
    const subject = { left: 450, top: 300, right: 530, bottom: 380 };
    const addLot = { left: 10, top: 736, right: 204, bottom: 784 };
    const at = panelDocked(subject, size, room, [{ box: addLot, weight: 4 }]);
    expect(at).toEqual({ left: room.left, top: room.top });
    expect(covers(at, addLot)).toBe(false);
    expect(covers(at, subject)).toBe(false);
  });

  it("falls back to panelBeside when every corner is occupied", () => {
    const subject = { left: 450, top: 300, right: 530, bottom: 380 };
    const cornersBlocked = [
      { left: 20, top: 650, right: 120, bottom: 750 },
      { left: 20, top: 70, right: 120, bottom: 160 },
      { left: 880, top: 70, right: 980, bottom: 160 },
      { left: 880, top: 650, right: 980, bottom: 750 }
    ];
    const at = panelDocked(subject, size, room, cornersBlocked.map((box) => ({ box, weight: 1 })));
    expect(covers(at, subject)).toBe(false);
    for (const box of cornersBlocked) {
      expect(covers(at, box)).toBe(false);
    }
  });
});

describe("zoom round-trip label-slot reset and slice top clearance", () => {
  it("preserves cached label slots across constant-scale orbiting and resets on LOD change or >8% zoom drift", () => {
    const startK = 56.07 / WORLD_LOD_BASE_PIECE_PX;
    // Constant-k orbiting keeps prior slots to avoid jitter.
    expect(shouldResetLabelSlots(startK, startK, "L1", "L1")).toBe(false);
    expect(shouldResetLabelSlots(startK, startK * 1.05, "L1", "L1")).toBe(false);

    // Relative zoom change > 8% or LOD change invalidates cached offsets.
    expect(shouldResetLabelSlots(startK, startK * 1.09, "L1", "L1")).toBe(true);
    expect(shouldResetLabelSlots(startK, startK * 0.91, "L1", "L1")).toBe(true);
    expect(shouldResetLabelSlots(startK, startK, "L1", "L2")).toBe(true);
    expect(shouldResetLabelSlots(Number.NaN, startK, "L2", "L1")).toBe(true);

    // Gradual 5% wheel steps from 56.07 px (L2) -> 300.85 px (L3) -> 56.07 px (L2) accumulate against baseline lastSlotK and reset cleanly.
    const startLod = worldZoomLodBand(WORLD_LOD_BASE_PIECE_PX * startK);
    let baselineK = startK;
    let baselineLod: WorldZoomLodBand = startLod;
    let resets = 0;
    const zoomSteps: number[] = [];
    for (let i = 0; i <= 35; i += 1) zoomSteps.push(startK * Math.pow(300.85 / 56.07, i / 35));
    for (let i = 34; i >= 0; i -= 1) zoomSteps.push(startK * Math.pow(300.85 / 56.07, i / 35));
    for (const k of zoomSteps) {
      const lod = worldZoomLodBand(WORLD_LOD_BASE_PIECE_PX * k, baselineLod);
      if (shouldResetLabelSlots(baselineK, k, baselineLod, lod)) {
        resets += 1;
        baselineK = k;
        baselineLod = lod;
      }
    }
    expect(resets).toBeGreaterThanOrEqual(10);
    expect(baselineLod).toBe(startLod);
  });

  it("refuses to cache extreme zoomed/off-screen side shifts while keeping normal label moves cacheable", () => {
    for (const move of [...labelMoves([0, -14], [0, -0.25, 0.25, -0.5, 0.5]), { rise: 60, shift: 1.5 }]) {
      expect(isCacheableLabelMove(move)).toBe(true);
    }
    expect(isCacheableLabelMove({ rise: 264, shift: -4.2 })).toBe(false);
    expect(isCacheableLabelMove({ rise: 0, shift: 3.1 })).toBe(false);
    expect(isCacheableLabelMove({ rise: 140, shift: 0 })).toBe(false);
  });

  it("keeps a small 2-piece Cloud slice's top piece label clear of the top HUD and bottom dock", () => {
    const camera = { theta: 0, phi: REST_ELEVATION };
    const portal = placePiece("portal", "cube", [120, 120]);
    const gateway = placePiece("gateway", "cube", [360, 180]);
    const pieces = [portal, gateway];
    const pivot = { x: 240, y: 150 };
    const bounds = pieces.flatMap((piece) => corners(piece));
    const width = 1280;
    const height = 720;
    const hudBottom = 56;
    const dockHeight = 220;
    const minTop = hudBottom + 8;
    const maxBottom = height - dockHeight - 8;

    // Raw fitScreen over ground corners clips portal's floating cube label above minTop when pinned dock is open.
    const raw = fitScreen(camera, pivot, bounds, { width, height: height - hudBottom - dockHeight }, 40);
    raw.y += hudBottom;
    const rawTopLabel = Math.min(...pieces.map((p) => toScreen(raw, labelAnchor(camera, pivot, p))[1] - 44));
    expect(rawTopLabel).toBeLessThan(minTop);

    // ensureTopLabelClearance guarantees every piece label sits >= minTop and every silhouette sits <= maxBottom.
    const safe = ensureTopLabelClearance(camera, pivot, raw, pieces, minTop, maxBottom, width);
    for (const piece of pieces) {
      const labelTop = toScreen(safe, labelAnchor(camera, pivot, piece))[1] - 44;
      const silBottom = Math.max(...silhouette(camera, pivot, piece).map((pt) => toScreen(safe, pt)[1])) + 12;
      expect(labelTop).toBeGreaterThanOrEqual(minTop - 1e-6);
      expect(silBottom).toBeLessThanOrEqual(maxBottom + 1e-6);
    }

    // A full board whose labels already clear minTop is left completely unchanged.
    const alreadyClear = { ...safe, k: safe.k * 0.5, y: safe.y + 80 };
    expect(ensureTopLabelClearance(camera, pivot, alreadyClear, pieces, minTop, maxBottom, width)).toBe(alreadyClear);
  });
});

describe("3D surface orbit anchor, ground clamp, and zoom-in overscroll friction", () => {
  it("intersects visible cube roofs, cube walls, and drum surfaces accurately with zero orbit drift", () => {
    const camera = { theta: 0.15, phi: REST_ELEVATION };
    const pivot = { x: 400, y: 300 };
    const screen = { x: 360, y: 240, k: 1.05 };
    const cube = placePiece("gateway", "cube", [320, 260]);
    const drum = placePiece("sqlserver", "drum", [540, 260]);
    const pieces = [cube, drum];

    // Roof center, east wall center, south wall center, and drum side all invert cleanly onto their 3D surface.
    const samplePoints: Array<{ expectedPiece: string; pt: [number, number, number] }> = [
      { expectedPiece: "gateway", pt: [cube.cx, cube.cy, cube.z0 + cube.h] },
      { expectedPiece: "gateway", pt: [cube.x + cube.w, cube.cy, cube.z0 + cube.h * 0.45] },
      { expectedPiece: "gateway", pt: [cube.cx, cube.y + cube.d, cube.z0 + cube.h * 0.55] },
      { expectedPiece: "sqlserver", pt: [drum.cx, drum.cy, drum.z0 + drum.h] }
    ];

    for (const sample of samplePoints) {
      const [px, py] = project(camera, pivot, ...sample.pt);
      const hit = hitPieceSurface3D(camera, pivot, pieces, px, py);
      expect(hit?.piece).toBe(sample.expectedPiece);
      expect(hit!.point[0]).toBeCloseTo(sample.pt[0], 5);
      expect(hit!.point[1]).toBeCloseTo(sample.pt[1], 5);
      expect(hit!.point[2]).toBeCloseTo(sample.pt[2], 5);

      // Orbiting both theta and phi keeps the locked 3D surface point under the press coordinate (<= 1e-8 px drift).
      const pressScreen = toScreen(screen, [px, py]);
      const tiltedCam = { theta: camera.theta - 0.9, phi: 1.15 };
      const nextScreen = turnScreenAroundPivot(tiltedCam, pivot, screen, { s: pressScreen, w: hit!.point });
      const after = toScreen(nextScreen, project(tiltedCam, pivot, ...hit!.point));
      expect(Math.hypot(after[0] - pressScreen[0], after[1] - pressScreen[1])).toBeLessThan(1e-8);
    }

    // Empty ground far from any piece returns null, and ground clamp bounds distant sky drags.
    const [farPx, farPy] = project(camera, pivot, 1400, 1400, 0);
    expect(hitPieceSurface3D(camera, pivot, pieces, farPx, farPy)).toBeNull();
    expect(clampOrbitGroundPoint([5000, -3000], { x: 0, y: 0, w: 900, d: 600 }, 120)).toEqual([1020, -120]);
    expect(clampOrbitGroundPoint([400, 300], { x: 0, y: 0, w: 900, d: 600 }, 120)).toEqual([400, 300]);

    // Low elevation tilt stays bounded without drift.
    const lowCam = { theta: 0.4, phi: MIN_ELEVATION };
    const lowHit = hitPieceSurface3D(lowCam, pivot, pieces, ...project(lowCam, pivot, cube.cx, cube.cy, cube.z0 + cube.h));
    expect(lowHit?.piece).toBe("gateway");
  });
});

describe("spatial-hash grids for label settling", () => {
  it("matches naive inclusive box point counts across negative, boundary, and ignored-key entries", () => {
    let seed = 0x12345678;
    const rand = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const keys = ["r0", "r1", "r2", "r3", ""];
    const points: IndexedPoint[] = [
      { x: 0, y: 0, key: "r0" },
      { x: 64, y: -64, key: "r1" },
      { x: -128, y: 192, key: "r2" },
      { x: 50_000_000, y: -50_000_000, key: "r3" }
    ];
    for (let i = 0; i < 500; i += 1) {
      points.push({ x: (rand() - 0.5) * 4000, y: (rand() - 0.5) * 4000, key: keys[i % keys.length] });
    }
    const grid = createSpatialPointGrid(points, 64);
    for (let q = 0; q < 60; q += 1) {
      const left = q === 0 ? -128 : (rand() - 0.5) * 4000;
      const top = q === 0 ? -64 : (rand() - 0.5) * 4000;
      const box: ScreenBox = q === 1
        ? { left: 49_000_000, right: 51_000_000, top: -51_000_000, bottom: -49_000_000 }
        : { left, top, right: left + (q === 0 ? 192 : rand() * 500), bottom: top + (q === 0 ? 256 : rand() * 500) };
      const ignoreKey = q % 3 === 0 ? "r1" : undefined;
      const naive = points.filter((p) => (!ignoreKey || p.key !== ignoreKey) && p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom).length;
      expect(countPointsInBox(grid, box, ignoreKey), `query ${q}`).toBe(naive);
    }
    expect(polygonBounds([[10, -5], [-2, 8], [4, 2]])).toEqual({ left: -2, top: -5, right: 10, bottom: 8 });
  });

  it("visits every strictly overlapping box exactly once without duplicates", () => {
    let seed = 0x9e3779b9;
    const rand = (): number => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const items = Array.from({ length: 60 }, (_, id) => {
      const left = (rand() - 0.5) * 2000;
      const top = (rand() - 0.5) * 2000;
      return { id, box: { left, top, right: left + 40 + rand() * 320, bottom: top + 20 + rand() * 320 }, stamp: 0 };
    });
    const grid = createSpatialBoxGrid<typeof items[number]>(128);
    for (const item of items) {
      insertSpatialBox(grid, item);
    }
    for (let q = 1; q <= 30; q += 1) {
      const left = (rand() - 0.5) * 2000;
      const top = (rand() - 0.5) * 2000;
      const query: ScreenBox = { left, top, right: left + rand() * 400, bottom: top + rand() * 400 };
      const visited: number[] = [];
      forEachSpatialBox(grid, query, q, (item) => visited.push(item.id));
      const expected = items.filter((item) => boxOverlapArea(query, item.box) > 0).map((item) => item.id).sort((a, b) => a - b);
      expect(visited.sort((a, b) => a - b), `box query ${q}`).toEqual(expected);
    }
  });
});

describe("macro inter-zone road bundling", () => {
  it("aggregates actual inter-zone roads by ordered zone pair and relationship kind without merging directions or kinds", () => {
    expect(MIN_BUNDLE_ROAD_COUNT).toBe(2);
    expect(roadBundleKindOf({ kind: "call", basis: "contract" })).toBe("call");
    expect(roadBundleKindOf({ kind: "call", basis: "declared" })).toBe("declared");
    expect(roadBundleKindOf({ kind: "stands", basis: "source" })).toBe("stands");
    expect(roadBundleKindOf({ kind: "stands", basis: "declared" })).toBe("declared");

    const zones = new Map<string, string | undefined>([
      ["a1", "A"], ["a2", "A"], ["b1", "B"], ["b2", "B"], ["c1", "C"], ["loose", undefined]
    ]);
    const roads = [
      { id: "r1", from: "a1", to: "b1", kind: "call" as const, basis: "contract" },
      { id: "r2", from: "a2", to: "b1", kind: "call" as const, basis: "source" },
      { id: "r3", from: "a1", to: "b2", kind: "call" as const, basis: "configuration" },
      // Reverse direction B -> A stays separate from A -> B.
      { id: "r4", from: "b1", to: "a1", kind: "call" as const, basis: "contract" },
      { id: "r5", from: "b2", to: "a2", kind: "call" as const, basis: "contract" },
      // Declared A -> B stays separate from observed call A -> B.
      { id: "r6", from: "a1", to: "b1", kind: "call" as const, basis: "declared" },
      { id: "r7", from: "a2", to: "b2", kind: "call" as const, basis: "declared" },
      // Intra-zone, lone inter-zone (count 1), and unzoned edges are excluded from bundling.
      { id: "intra", from: "a1", to: "a2", kind: "call" as const, basis: "source" },
      { id: "lone", from: "a1", to: "c1", kind: "call" as const, basis: "source" },
      { id: "unzoned", from: "a1", to: "loose", kind: "call" as const, basis: "source" }
    ];
    const bundles = buildZoneRoadBundles(roads, zones);
    expect(bundles.map((b) => ({ id: b.id, count: b.count }))).toEqual([
      { id: "A>B:call", count: 3 },
      { id: "A>B:declared", count: 2 },
      { id: "B>A:call", count: 2 }
    ]);
    expect(bundles[0].roadIds).toEqual(["r1", "r2", "r3"]);
    expect(bundles[0].fromPieces.sort()).toEqual(["a1", "a2"]);
    expect(bundles[0].toPieces.sort()).toEqual(["b1", "b2"]);
  });

  it("uses capped sublinear width, separates reciprocal curves, and gates L1 expansion on projected density", () => {
    expect(bundleStrokeWidth(2)).toBeLessThan(bundleStrokeWidth(4));
    expect(bundleStrokeWidth(4)).toBeLessThan(bundleStrokeWidth(16));
    expect(bundleStrokeWidth(16) - bundleStrokeWidth(8)).toBeLessThan(bundleStrokeWidth(4) - bundleStrokeWidth(2) + 1e-6);
    expect(bundleStrokeWidth(60)).toBe(7.5);
    expect(bundleStrokeWidth(500)).toBe(7.5);

    const fwd = zoneBundleCurve([0, 0], [400, 0], true, 0);
    const rev = zoneBundleCurve([400, 0], [0, 0], true, 0);
    // Opposite directions bow onto opposite sides of y = 0.
    expect(fwd[1][1]).toBeGreaterThan(0);
    expect(rev[1][1]).toBeLessThan(0);

    // Small boards (<= 20 pieces) never bundle.
    expect(shouldBundleZoneRoads(7, "L0", 7, 18)).toBe(false);
    expect(shouldBundleZoneRoads(20, "L0", 20, 18)).toBe(false);
    // Dense boards always bundle at L0, never at L2/L3, and stay bundled at L1 until density clears.
    expect(shouldBundleZoneRoads(200, "L0", 200, 20)).toBe(true);
    expect(shouldBundleZoneRoads(200, "L1", BUNDLE_EXPAND_MAX_VISIBLE_PIECES + 1, 36)).toBe(true);
    expect(shouldBundleZoneRoads(200, "L1", 10, BUNDLE_EXPAND_L1_PIECE_PX - 1)).toBe(true);
    expect(shouldBundleZoneRoads(200, "L1", BUNDLE_EXPAND_MAX_VISIBLE_PIECES, BUNDLE_EXPAND_L1_PIECE_PX)).toBe(false);
    expect(shouldBundleZoneRoads(200, "L2", 200, 50)).toBe(false);
    expect(shouldBundleZoneRoads(200, "L3", 20, 180)).toBe(false);
  });

  it("spreads bundle endpoints along facing zone perimeters without crossing reciprocal pairs", () => {
    const rects = new Map<string, Rect>([
      ["A", { x: 0, y: 0, w: 200, d: 200 }],
      ["B", { x: 400, y: 0, w: 200, d: 200 }],
      ["C", { x: 400, y: -300, w: 200, d: 200 }]
    ]);
    const bundles = [
      { id: "A>B:call", fromZone: "A", toZone: "B", kind: "call" as const, roadIds: ["1", "2"], count: 2, fromPieces: ["a1"], toPieces: ["b1"] },
      { id: "B>A:call", fromZone: "B", toZone: "A", kind: "call" as const, roadIds: ["3", "4"], count: 2, fromPieces: ["b1"], toPieces: ["a1"] },
      { id: "A>B:declared", fromZone: "A", toZone: "B", kind: "declared" as const, roadIds: ["5", "6"], count: 2, fromPieces: ["a1"], toPieces: ["b1"] },
      { id: "A>C:call", fromZone: "A", toZone: "C", kind: "call" as const, roadIds: ["7", "8"], count: 2, fromPieces: ["a1"], toPieces: ["c1"] }
    ];
    const eps = zoneBundleEndpoints(bundles, rects);
    const ab = eps.get("A>B:call")!;
    const ba = eps.get("B>A:call")!;
    const abDecl = eps.get("A>B:declared")!;
    const ac = eps.get("A>C:call")!;
    // All sit on facing edges (A's E edge x=200, B's W edge x=400), never at interior center (100, 100).
    expect(ab.from[0]).toBe(200);
    expect(ab.to[0]).toBe(400);
    expect(ba.from[0]).toBe(400);
    expect(ba.to[0]).toBe(200);
    // Distinct y positions along the same edge — no single-point knot.
    expect(new Set([ac.from[1], ba.to[1], ab.from[1], abDecl.from[1]]).size).toBe(4);
    // Reciprocal ordering matches the right-hand bow: B->A (bows toward -y) stays strictly above A->B (bows toward +y) on both edges.
    expect(ba.to[1]).toBeLessThan(ab.from[1]);
    expect(ba.from[1]).toBeLessThan(ab.to[1]);
    // Sibling declared A->B sits further along +y than A->B call on both edges (matching larger bow).
    expect(ab.from[1]).toBeLessThan(abDecl.from[1]);
    expect(ab.to[1]).toBeLessThan(abDecl.to[1]);
  });

  it("anchors dense top-level region headers on open outer perimeter edges and detects barely-peeking pieces", () => {
    // 4x2 grid: middle-top cell has only N open; middle-bottom cell has only S open.
    const row0: Rect[] = [0, 1, 2, 3].map((c) => ({ x: c * 300, y: 0, w: 200, d: 200 }));
    const row1: Rect[] = [0, 1, 2, 3].map((c) => ({ x: c * 300, y: 300, w: 200, d: 200 }));
    const all = [...row0, ...row1];
    const boardCenter: Point2 = [550, 250];
    const topMid = zoneHeaderAnchor(row0[1], boardCenter, all, 40);
    expect(topMid).toEqual([400, -40]);
    const botMid = zoneHeaderAnchor(row1[2], boardCenter, all, 40);
    expect(botMid).toEqual([700, 540]);
    // Surrounded 3x3 center falls back to rect center.
    const center: Rect = { x: 300, y: 300, w: 200, d: 200 };
    const ring3: Rect[] = [
      { x: 0, y: 300, w: 200, d: 200 },
      { x: 600, y: 300, w: 200, d: 200 },
      { x: 300, y: 0, w: 200, d: 200 },
      { x: 300, y: 600, w: 200, d: 200 },
      center
    ];
    expect(zoneHeaderAnchor(center, [400, 400], ring3, 40)).toEqual([400, 400]);

    const vp: ScreenBox = { left: 0, top: 0, right: 1280, bottom: 800 };
    // Peeking 22 px on right edge with center outside -> true.
    expect(isBarelyPeekingPiece({ left: 1258, top: 300, right: 1340, bottom: 380 }, vp)).toBe(true);
    // Fully outside -> true.
    expect(isBarelyPeekingPiece({ left: 1300, top: 300, right: 1380, bottom: 380 }, vp)).toBe(true);
    // Substantially inside (center outside, 40 px visible width and 80 px height) -> false.
    expect(isBarelyPeekingPiece({ left: 1240, top: 300, right: 1340, bottom: 380 }, vp)).toBe(false);
    // Center inside -> false even if tiny.
    expect(isBarelyPeekingPiece({ left: 1270, top: 300, right: 1286, bottom: 316 }, vp)).toBe(false);
  });

  it("collects strictly nearer overlapping opaque pieces for door occlusion while skipping self, distant, and imagined pieces", () => {
    const ordered = ["rear", "imagined-mid", "front-overlap", "front-far"];
    const bounds = new Map<string, ScreenBox>([
      ["rear", { left: 0, top: 0, right: 80, bottom: 80 }],
      ["imagined-mid", { left: 20, top: 20, right: 100, bottom: 100 }],
      ["front-overlap", { left: 100, top: 0, right: 180, bottom: 80 }], // within 40-unit pad of rear
      ["front-far", { left: 260, top: 0, right: 340, bottom: 80 }]
    ]);
    const opaque = (name: string): boolean => name !== "imagined-mid";
    const orderIndex = new Map(ordered.map((n, i) => [n, i]));
    expect(nearerOccludingPieces("rear", ordered, bounds, opaque, 40, orderIndex)).toEqual(["front-overlap"]);
    expect(nearerOccludingPieces("front-overlap", ordered, bounds, opaque, 40, orderIndex)).toEqual([]);
    expect(nearerOccludingPieces("front-far", ordered, bounds, opaque, 40, orderIndex)).toEqual([]);
    expect(nearerOccludingPieces("rear", ordered, bounds, opaque, 10, orderIndex)).toEqual([]);
  });
});
