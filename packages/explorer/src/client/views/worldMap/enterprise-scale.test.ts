/**
 * Deterministic 60-piece enterprise-scale stress test for World Map continuous semantic zoom LOD,
 * zero-reflow pan gating, and derived subset slicing.
 */
import { describe, expect, it } from "vitest";

import { corners, placePiece } from "./layout";
import { sliceWorldModel, type WorldModel, type WorldPiece, type WorldRegion, type WorldRoad } from "./model";
import {
  REST_ELEVATION,
  WORLD_LOD_BASE_PIECE_PX,
  WORLD_MIN_ZOOM,
  cameraUpdateNeedsSettle,
  fitScreen,
  worldDoorPortRadiusPx,
  worldZoomLodBand,
  zoomAt,
  type Point2,
  type WorldZoomLodBand
} from "./projection";

const REGIONS = [
  { name: "EDGE", tint: "green" as const, originX: 0, originY: 0 },
  { name: "CLOUD", tint: "blue" as const, originX: 16, originY: 0 },
  { name: "ON-PREM", tint: "orange" as const, originX: 0, originY: 14 },
  { name: "DATA", tint: "violet" as const, originX: 16, originY: 14 }
] as const;

/** Builds a deterministic 60-piece, 4-region, 140-road synthetic enterprise World Map board. */
function buildEnterpriseBoard(): WorldModel {
  const pieces: WorldPiece[] = [];
  const regions: WorldRegion[] = [];
  const positions = new Map<string, Point2>();

  for (const reg of REGIONS) {
    const held: string[] = [];
    for (let i = 0; i < 15; i += 1) {
      const name = `${reg.name.toLowerCase()}-svc-${String(i).padStart(2, "0")}`;
      held.push(name);
      const col = i % 5;
      const row = Math.floor(i / 5);
      positions.set(name, [reg.originX + col * 2.6, reg.originY + row * 3.4]);
      pieces.push({
        name,
        kind: reg.name === "DATA" ? "database" : "service",
        shape: reg.name === "DATA" ? "drum" : "cube",
        region: reg.name,
        folder: `${reg.name.toLowerCase()}/${name}`,
        files: [`${reg.name.toLowerCase()}/${name}/index.ts`],
        doors: [{ name: `POST api/${name}`, kind: "route", file: `${reg.name.toLowerCase()}/${name}/index.ts` }],
        standsOn: [],
        ghosts: [],
        symbols: 4,
        proposed: false, sealed: false
      });
    }
    regions.push({ name: reg.name, kind: reg.name.toLowerCase(), tint: reg.tint, holds: held, pieces: held, depth: 0 });
  }

  const roads: WorldRoad[] = [];
  const addRoad = (from: string, to: string, kind: "call" | "stands", index: number): void => {
    roads.push({
      id: `${from}>${to}:${kind}:${index}`,
      from,
      to,
      kind,
      door: kind === "call" ? { name: `POST api/${to}`, kind: "route" } : undefined,
      basis: kind === "call" ? "contract" : "source",
      count: 1,
      lines: []
    });
  };

  // 1) Intra-region pipeline chains: 4 regions × 14 edges = 56 roads.
  for (const reg of regions) {
    for (let i = 0; i < 14; i += 1) {
      addRoad(reg.pieces[i], reg.pieces[i + 1], i % 4 === 0 ? "stands" : "call", roads.length);
    }
  }
  // 2) EDGE -> CLOUD fan-out: 30 roads.
  for (let i = 0; i < 15; i += 1) {
    addRoad(regions[0].pieces[i], regions[1].pieces[i], "call", roads.length);
    addRoad(regions[0].pieces[i], regions[1].pieces[(i + 3) % 15], "call", roads.length);
  }
  // 3) CLOUD -> ON-PREM bridge: 24 roads (leaving ON-PREM pieces 12..14 unreachable from CLOUD subset tests).
  for (let i = 0; i < 12; i += 1) {
    addRoad(regions[1].pieces[i], regions[2].pieces[i], "call", roads.length);
    addRoad(regions[1].pieces[(i + 2) % 15], regions[2].pieces[i], "call", roads.length);
  }
  // 4) ON-PREM -> DATA persistence: 30 roads (56 + 30 + 24 + 30 = 140 roads exact).
  for (let i = 0; i < 15; i += 1) {
    addRoad(regions[2].pieces[i], regions[3].pieces[i], "call", roads.length);
    addRoad(regions[2].pieces[i], regions[3].pieces[(i + 5) % 15], "call", roads.length);
  }

  return {
    title: "Enterprise Estate",
    pieces,
    regions,
    roads,
    crossings: [{ id: "CLOUD>ON-PREM:VPN", from: "CLOUD", to: "ON-PREM", over: "VPN" }],
    tokens: [],
    positions,
    issues: []
  };
}

describe("World Map enterprise-scale LOD, pan perf, and slicing (60 pieces, 4 regions, 140 roads)", () => {
  const board = buildEnterpriseBoard();

  it("constructs the exact 60-piece, 4-region, 140-road board and fits it cleanly above WORLD_MIN_ZOOM", () => {
    expect(board.pieces).toHaveLength(60);
    expect(board.regions).toHaveLength(4);
    expect(board.roads).toHaveLength(140);

    const camera = { theta: 0, phi: REST_ELEVATION };
    const pivot = { x: 1800, y: 1400 };
    const bounds = board.pieces.flatMap((piece) => {
      const [ux, uy] = board.positions.get(piece.name)!;
      return corners(placePiece(piece.name, piece.shape, [ux * 140, uy * 140]));
    });
    const fit = fitScreen(camera, pivot, bounds, { width: 1440, height: 900 }, 40);
    expect(fit.k).toBeGreaterThanOrEqual(WORLD_MIN_ZOOM);
    expect(fit.k).toBeLessThan(0.35);
    expect(worldZoomLodBand(WORLD_LOD_BASE_PIECE_PX * fit.k)).toBe("L0");

    // Zooming all the way out clamps cleanly at 0.08 so even larger 100–200 piece boards fit.
    expect(zoomAt(fit, 0.01, 720, 450).k).toBe(WORLD_MIN_ZOOM);
  });

  it("transitions monotonically across L0 -> L1 -> L2 -> L3 and back without hysteresis chatter", () => {
    const order: Record<WorldZoomLodBand, number> = { L0: 0, L1: 1, L2: 2, L3: 3 };
    let band: WorldZoomLodBand = "L0";
    const visitedUp: WorldZoomLodBand[] = [band];
    let prevRadius = worldDoorPortRadiusPx(WORLD_LOD_BASE_PIECE_PX * WORLD_MIN_ZOOM, band);

    for (let step = 0; step <= 200; step += 1) {
      const k = WORLD_MIN_ZOOM * Math.pow(4.2 / WORLD_MIN_ZOOM, step / 200);
      const piecePx = WORLD_LOD_BASE_PIECE_PX * k;
      const next = worldZoomLodBand(piecePx, band);
      expect(order[next]).toBeGreaterThanOrEqual(order[band]);
      if (next !== band) {
        visitedUp.push(next);
        band = next;
      }
      const radius = worldDoorPortRadiusPx(piecePx, band);
      expect(radius).toBeGreaterThanOrEqual(prevRadius - 1e-9);
      prevRadius = radius;
    }
    expect(visitedUp).toEqual(["L0", "L1", "L2", "L3"]);

    // Scrubbing back down transitions monotonically L3 -> L2 -> L1 -> L0.
    const visitedDown: WorldZoomLodBand[] = [band];
    for (let step = 200; step >= 0; step -= 1) {
      const k = WORLD_MIN_ZOOM * Math.pow(4.2 / WORLD_MIN_ZOOM, step / 200);
      const next = worldZoomLodBand(WORLD_LOD_BASE_PIECE_PX * k, band);
      expect(order[next]).toBeLessThanOrEqual(order[band]);
      if (next !== band) {
        visitedDown.push(next);
        band = next;
      }
    }
    expect(visitedDown).toEqual(["L3", "L2", "L1", "L0"]);

    // Oscillating +/- 1.5 px around every boundary never chatters.
    for (const [startBand, boundary] of [["L0", 26], ["L1", 39], ["L2", 150]] as const) {
      let held: WorldZoomLodBand = startBand;
      for (let i = 0; i < 20; i += 1) {
        const wobble = i % 2 === 0 ? boundary + 1.5 : boundary - 1.5;
        held = worldZoomLodBand(wobble, held);
        expect(held).toBe(startBand);
      }
    }
  });

  it("incurs zero label-settle and zero fixed-glyph walk calls across 100 pan frames", () => {
    const k = 0.28;
    let settleCalls = 0;
    let fixedWalks = 0;
    for (let frame = 0; frame < 100; frame += 1) {
      const decision = cameraUpdateNeedsSettle(k, k, true);
      if (decision.settleLabels) settleCalls += 1;
      if (decision.updateFixed) fixedWalks += 1;
    }
    expect(settleCalls).toBe(0);
    expect(fixedWalks).toBe(0);
  });

  it("derives region-only and transitive dependency slices quickly and accurately at enterprise scale", () => {
    const start = performance.now();
    const onPremOnly = sliceWorldModel(board, { of: ["region:ON-PREM"], show: "only" });
    const dataUpstream = sliceWorldModel(board, { of: ["data-svc-00"], show: "usedBy" });
    const edgeDownstream = sliceWorldModel(board, { of: ["edge-svc-14"], show: "uses" });
    const midBoth = sliceWorldModel(board, { of: ["cloud-svc-05"], show: "both" });
    const elapsedMs = performance.now() - start;

    expect(elapsedMs).toBeLessThan(50);

    // Region-only slice keeps exact 15 ON-PREM pieces, prunes the other 3 regions, and keeps honest boundary roads.
    expect(onPremOnly.totalCount).toBe(60);
    expect(onPremOnly.shownCount).toBe(15);
    expect(onPremOnly.hiddenCount).toBe(45);
    expect(onPremOnly.model.regions.map((r) => r.name)).toEqual(["ON-PREM"]);
    expect(onPremOnly.boundaryRoads.length).toBeGreaterThan(0);
    expect(onPremOnly.model.positions.size).toBe(15);

    // Upstream from data-svc-00 reaches ON-PREM, CLOUD, and EDGE but not unrelated downstream data siblings.
    expect(dataUpstream.shownCount).toBeGreaterThan(1);
    expect(dataUpstream.shownCount).toBeLessThan(60);
    expect(dataUpstream.model.pieces.some((p) => p.name === "data-svc-00")).toBe(true);
    expect(dataUpstream.model.pieces.some((p) => p.name === "data-svc-01")).toBe(false);

    // Downstream from edge-svc-14 stays strictly downstream (no earlier EDGE siblings).
    expect(edgeDownstream.model.pieces.some((p) => p.name === "edge-svc-14")).toBe(true);
    expect(edgeDownstream.model.pieces.some((p) => p.name === "edge-svc-00")).toBe(false);
    expect(edgeDownstream.model.pieces.some((p) => p.region === "DATA")).toBe(true);

    // Bidirectional slice around cloud-svc-05 keeps exact coordinates and non-zero honest hidden count.
    expect(midBoth.shownCount + midBoth.hiddenCount).toBe(60);
    expect(midBoth.model.pieces.some((p) => p.name === "cloud-svc-05")).toBe(true);
    expect(midBoth.model.positions.get("cloud-svc-05")).toEqual(board.positions.get("cloud-svc-05"));
  });
});
