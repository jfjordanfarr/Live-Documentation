import { BackSide, Mesh, Raycaster, Scene, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { GRAPHITE_VIVID, groundKey, PALETTES, PAPER } from "../palette";
import {
  CHAMBER_SHAPES,
  CHAMBER_STYLES,
  chamberPaletteTokens,
  clusterDoorwayLoci,
  computeChamberApertures,
  computeChamberBounds,
  computeContactShadows,
  createSpatialChamber,
  MAX_CHAMBER_APERTURES,
  MAX_CHAMBER_SHADOWS,
  type ChamberBody,
  type ChamberDoorwayPoint
} from "./forceGraphChamber";

const SKY_DIR: readonly [number, number, number] = [-0.38, 0.86, 0.48];

describe("3D World-Primitive architectural chamber (2026-12-07)", () => {
  const sampleBodies: ChamberBody[] = [
    { x: -120, y: -60, z: -80, radius: 10, opacity: 0.94 },
    { x: 110, y: 90, z: 70, radius: 12, opacity: 0.94, doorway: true },
    { x: 0, y: 10, z: 0, radius: 18, opacity: 0.94 },
    { x: -50, y: -55, z: 95, radius: 8, opacity: 0.94 }
  ];

  it("computes generously margined room bounds matching World Map cube, tile, and drum primitives", () => {
    expect(computeChamberBounds([], "cube")).toBeNull();
    expect(computeChamberBounds([{ x: Number.NaN, y: 0, z: 0, radius: 5, opacity: 1 }], "cube")).toBeNull();

    const cube = computeChamberBounds(sampleBodies, "cube")!;
    const tile = computeChamberBounds(sampleBodies, "tile")!;
    const drum = computeChamberBounds(sampleBodies, "drum")!;

    expect(cube.halfW).toBeCloseTo(cube.halfD, 6);
    expect(tile.halfW).toBeGreaterThan(tile.halfD);
    expect(tile.height / (tile.halfW * 2)).toBeLessThan(cube.height / (cube.halfW * 2));
    expect(drum.radius).toBe(drum.halfW);
    expect(drum.halfW).toBe(drum.halfD);

    for (const bounds of [cube, tile, drum]) {
      for (const b of sampleBodies) {
        expect(b.y - b.radius, `${bounds.shape} floor clearance`).toBeGreaterThan(bounds.floorY);
        expect(b.y + b.radius, `${bounds.shape} ceiling clearance`).toBeLessThan(bounds.ceilingY);
        if (bounds.shape === "drum") {
          expect(Math.hypot(b.x - bounds.cx, b.z - bounds.cz) + b.radius).toBeLessThan(bounds.radius);
        } else {
          expect(Math.abs(b.x - bounds.cx) + b.radius).toBeLessThan(bounds.halfW);
          expect(Math.abs(b.z - bounds.cz) + b.radius).toBeLessThan(bounds.halfD);
        }
      }
    }
  });

  it("coalesces many doorway nodes deterministically into <= MAX_CHAMBER_APERTURES windows and draws none when there are zero doorways", () => {
    const bounds = computeChamberBounds(sampleBodies, "cube")!;
    expect(clusterDoorwayLoci([], bounds)).toEqual([]);

    // Simulate 49 CLI entry scripts scattered across the upper graph.
    const manyDoors: ChamberDoorwayPoint[] = Array.from({ length: 49 }, (_, i) => ({
      x: ((i % 7) - 3) * 55,
      y: 65 + (i % 3) * 14,
      z: (Math.floor(i / 7) - 3) * 55,
      radius: 6 + (i % 4),
      opacity: 0.94
    }));
    const clusters = clusterDoorwayLoci(manyDoors, bounds);
    expect(clusters.length).toBeGreaterThan(0);
    expect(clusters.length).toBeLessThanOrEqual(MAX_CHAMBER_APERTURES);
    expect(clusters.reduce((sum, c) => sum + c.count, 0)).toBe(49);

    // Deterministic under reversed input order.
    const reversed = clusterDoorwayLoci(manyDoors.slice().reverse(), bounds);
    expect(reversed).toHaveLength(clusters.length);
    for (let i = 0; i < clusters.length; i++) {
      expect(reversed[i].count).toBe(clusters[i].count);
      expect(reversed[i].x).toBeCloseTo(clusters[i].x, 5);
      expect(reversed[i].y).toBeCloseTo(clusters[i].y, 5);
      expect(reversed[i].z).toBeCloseTo(clusters[i].z, 5);
    }
  });

  it("collimates terrarium light shafts strictly along the World Map sky vector and keeps plinth spills short", () => {
    const skyNorm = new Vector3(SKY_DIR[0], SKY_DIR[1], SKY_DIR[2]).normalize();
    for (const shape of CHAMBER_SHAPES) {
      const bounds = computeChamberBounds(sampleBodies, shape)!;
      const clusters = clusterDoorwayLoci(
        [
          { x: -40, y: 75, z: -20, radius: 10, opacity: 0.94 },
          { x: 95, y: 40, z: 60, radius: 10, opacity: 0.94 }
        ],
        bounds
      );
      const terrarium = computeChamberApertures(clusters, bounds, "terrarium", SKY_DIR);
      const drafting = computeChamberApertures(clusters, bounds, "drafting", SKY_DIR);
      const plinth = computeChamberApertures(clusters, bounds, "plinth", SKY_DIR);

      expect(terrarium).toHaveLength(clusters.length);
      for (const ap of terrarium) {
        const ray = new Vector3(
          ap.anchor[0] - ap.target[0],
          ap.anchor[1] - ap.target[1],
          ap.anchor[2] - ap.target[2]
        ).normalize();
        expect(ray.dot(skyNorm), `${shape} collimated ray aligns with sky vector`).toBeGreaterThan(0.999);
        const nLen = Math.hypot(ap.normal[0], ap.normal[1], ap.normal[2]);
        expect(nLen).toBeCloseTo(1, 5);
      }

      // Plinth grazing spill stays strictly shorter than full drafting shafts.
      for (let i = 0; i < drafting.length; i++) {
        const lenDraft = Math.hypot(
          drafting[i].target[0] - drafting[i].anchor[0],
          drafting[i].target[1] - drafting[i].anchor[1],
          drafting[i].target[2] - drafting[i].anchor[2]
        );
        const lenPlinth = Math.hypot(
          plinth[i].target[0] - plinth[i].anchor[0],
          plinth[i].target[1] - plinth[i].anchor[1],
          plinth[i].target[2] - plinth[i].anchor[2]
        );
        expect(lenPlinth, `${shape} plinth spill shorter than drafting beam`).toBeLessThan(lenDraft * 0.5);
      }

      expect(computeChamberApertures(clusters, bounds, "off", SKY_DIR)).toEqual([]);
      expect(computeChamberApertures([], bounds, "terrarium", SKY_DIR)).toEqual([]);
    }
  });

  it("projects height-aware contact shadows shifted along the sky vector in terrarium and clipped inside the footprint", () => {
    const lowBody: ChamberBody = { x: 0, y: -40, z: 0, radius: 12, opacity: 0.94 };
    const highBody: ChamberBody = { x: 0, y: 120, z: 0, radius: 12, opacity: 0.94 };
    const bounds = computeChamberBounds([lowBody, highBody], "cube")!;
    const shadows = computeContactShadows([lowBody, highBody], bounds, "terrarium", SKY_DIR);
    expect(shadows).toHaveLength(2);
    // Lower sphere casts firmer, tighter shadow than high floating sphere.
    expect(shadows[0].opacity).toBeGreaterThan(shadows[1].opacity);
    expect(shadows[0].radius).toBeLessThan(shadows[1].radius);
    // Sky light sits at (-0.38, +0.86, +0.48), so terrarium shadows shift toward (+X, -Z).
    expect(shadows[1].x).toBeGreaterThan(shadows[0].x);
    expect(shadows[1].z).toBeLessThan(shadows[0].z);

    // Drum footprint clipping keeps extreme edge shadows inside the circular disc.
    const drumBounds = computeChamberBounds([lowBody, highBody, { x: 180, y: 180, z: -180, radius: 10, opacity: 0.94 }], "drum")!;
    const drumShadows = computeContactShadows([lowBody, highBody, { x: 180, y: 180, z: -180, radius: 10, opacity: 0.94 }], drumBounds, "terrarium", SKY_DIR);
    for (const s of drumShadows) {
      expect(Math.hypot(s.x - drumBounds.cx, s.z - drumBounds.cz)).toBeLessThanOrEqual(drumBounds.radius);
    }

    // Never exceeds MAX_CHAMBER_SHADOWS even with 400 bodies.
    const crowd: ChamberBody[] = Array.from({ length: 400 }, (_, i) => ({
      x: (i % 20) * 15, y: Math.floor(i / 20) * 10, z: (i % 7) * 15, radius: 5, opacity: 0.94
    }));
    expect(computeContactShadows(crowd, computeChamberBounds(crowd, "cube")!, "drafting", SKY_DIR).length).toBeLessThanOrEqual(MAX_CHAMBER_SHADOWS);
  });

  it("derives all chamber colours strictly from active palettes across dark and light grounds with sun/moon distinction", () => {
    const hex = /^#[0-9a-f]{6}$/;
    for (const [name, palette] of Object.entries(PALETTES)) {
      const sun = chamberPaletteTokens(palette, "sun");
      const moon = chamberPaletteTokens(palette, "moon");
      expect(sun.lightGround, name).toBe(groundKey(palette) === "light");
      for (const tokens of [sun, moon]) {
        for (const colour of [
          tokens.floorColor, tokens.wallColor, tokens.wallLitColor, tokens.seamColor,
          tokens.shadowColor, tokens.apertureCoreColor, tokens.apertureWashColor, tokens.shaftColor
        ]) {
          expect(colour, name).toMatch(hex);
        }
      }
      expect(sun.apertureCoreColor, `${name} sun vs moon`).not.toBe(moon.apertureCoreColor);
      expect(sun.shaftColor, `${name} shaft sun vs moon`).not.toBe(moon.shaftColor);
    }
    expect(chamberPaletteTokens(PAPER, "sun").floorColor).not.toBe(chamberPaletteTokens(GRAPHITE_VIVID, "sun").floorColor);
    expect(chamberPaletteTokens(PAPER, "sun").shadowColor).toBe(PAPER.ground.shade);
  });

  it("attaches strictly <= 4 non-pickable THREE.Mesh objects tagged for oracle isolation and respects zero-doorway honesty", () => {
    const scene = new Scene();
    const chamber = createSpatialChamber(scene, "terrarium", "cube");

    expect(scene.children).toHaveLength(4);
    for (const child of scene.children) {
      expect((child as Mesh).isMesh, child.name).toBe(true);
      expect(child.userData.spatialBatch).toEqual({ kind: "chamber", entries: [] });
      const hits: unknown[] = [];
      child.raycast(new Raycaster(new Vector3(0, 0, 500), new Vector3(0, 0, -1)), hits as never);
      expect(hits, `${child.name} is non-pickable`).toEqual([]);
    }
    const shell = scene.getObjectByName("Spatial chamber shell") as Mesh;
    expect((shell.material as { side: number }).side).toBe(BackSide);

    // Sync with zero doorways: only shell + shadows draw (2 draw calls, 0 apertures, 0 shafts).
    chamber.sync({ bodies: sampleBodies, doorways: [], dimmingActive: false });
    const noDoorState = chamber.getState();
    expect(noDoorState.visible).toBe(true);
    expect(noDoorState.apertureCount).toBe(0);
    expect(noDoorState.shaftCount).toBe(0);
    expect(noDoorState.shadowCount).toBe(sampleBodies.length);
    expect(noDoorState.drawCalls).toBe(2);

    // Sync with doorways: at most 4 draw calls total across every active variation and shape;
    // wall-piercing rays draw an aperture frame, while open-top skylights emit only the shaft (no floating oval).
    const doorway: ChamberDoorwayPoint = { x: 110, y: 90, z: 70, radius: 12, opacity: 0.94 };
    chamber.sync({
      bodies: sampleBodies,
      doorways: [doorway],
      dimmingActive: false
    });
    for (const style of CHAMBER_STYLES) {
      chamber.setStyle(style);
      for (const shape of CHAMBER_SHAPES) {
        chamber.setShape(shape);
        const state = chamber.getState();
        if (style === "off") {
          expect(state.visible).toBe(false);
          expect(state.drawCalls).toBe(0);
        } else {
          expect(state.visible).toBe(true);
          expect(state.drawCalls).toBeLessThanOrEqual(4);
          expect(state.shaftCount).toBe(1);
          const expectedWallApertures = computeChamberApertures(
            clusterDoorwayLoci([doorway], state.bounds!, MAX_CHAMBER_APERTURES),
            state.bounds!,
            style,
            SKY_DIR
          ).filter(a => !a.isSkylight).length;
          expect(state.apertureCount, `${style}/${shape} wall apertures`).toBe(expectedWallApertures);
        }
      }
    }

    // Open-top skylight doorway in `terrarium`: draws the collimated shaft without a floating oval quad in empty air.
    chamber.setStyle("terrarium");
    chamber.setShape("cube");
    const skylightState = chamber.getState();
    expect(skylightState.visible).toBe(true);
    expect(skylightState.apertureCount).toBe(0);
    expect(skylightState.shaftCount).toBe(1);
    expect(skylightState.drawCalls).toBe(3);

    // Wall-piercing doorway near the `-X` wall in `terrarium`: draws both the wall aperture frame and shaft.
    const cubeBounds = skylightState.bounds!;
    chamber.sync({
      bodies: sampleBodies,
      doorways: [{ x: cubeBounds.cx - cubeBounds.halfW + 12, y: cubeBounds.floorY + 20, z: cubeBounds.cz, radius: 10, opacity: 0.94 }],
      dimmingActive: false
    });
    const wallState = chamber.getState();
    expect(wallState.apertureCount).toBe(1);
    expect(wallState.shaftCount).toBe(1);
    expect(wallState.drawCalls).toBe(4);

    chamber.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
