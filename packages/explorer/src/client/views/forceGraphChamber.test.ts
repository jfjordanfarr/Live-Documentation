import { BackSide, FrontSide, InstancedMesh, Mesh, PerspectiveCamera, Raycaster, Scene, ShaderMaterial, Vector2, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { channels, GRAPHITE_VIVID, groundKey, PALETTES, PAPER } from "../palette";
import {
  CHAMBER_EXPAND_DURATION_MS,
  CHAMBER_SHAPES,
  CHAMBER_SHRINK_TAU_MS,
  CHAMBER_STYLES,
  chamberOpeningLight,
  chamberPaletteTokens,
  clusterDoorwayLoci,
  computeChamberApertures,
  computeChamberBounds,
  computeContactShadows,
  contactShadowKernel,
  countDistinctDoorways,
  createChamberBoundsMotion,
  createSpatialChamber,
  MAX_CHAMBER_APERTURES,
  MAX_CHAMBER_SHADOWS,
  MAX_SHADOW_STACK_DEPTH,
  normalizeChamberStyle,
  stepChamberBounds,
  type ChamberBody,
  type ChamberBounds,
  type ChamberDoorwayPoint
} from "./forceGraphChamber";

const SKY_DIR: readonly [number, number, number] = [-0.38, 0.86, 0.48];

describe("3D Terrarium architectural chamber (2026-12-07)", () => {
  const sampleBodies: ChamberBody[] = [
    { x: -120, y: -60, z: -80, radius: 10, opacity: 0.94 },
    { x: 110, y: 90, z: 70, radius: 12, opacity: 0.94, doorway: true },
    { x: 0, y: 10, z: 0, radius: 18, opacity: 0.94 },
    { x: -50, y: -55, z: 95, radius: 8, opacity: 0.94 }
  ];

  it("normalizes retired legacy style choices to terrarium and preserves off", () => {
    expect(CHAMBER_STYLES).toEqual(["terrarium", "off"]);
    expect(normalizeChamberStyle("terrarium")).toBe("terrarium");
    expect(normalizeChamberStyle("drafting")).toBe("terrarium");
    expect(normalizeChamberStyle("plinth")).toBe("terrarium");
    expect(normalizeChamberStyle("open-horizon")).toBe("terrarium");
    expect(normalizeChamberStyle(undefined)).toBe("terrarium");
    expect(normalizeChamberStyle(null)).toBe("terrarium");
    expect(normalizeChamberStyle("off")).toBe("off");
  });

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

  it("coalesces many doorway nodes deterministically into <= MAX_CHAMBER_APERTURES windows and carries sorted fileIds", () => {
    const bounds = computeChamberBounds(sampleBodies, "cube")!;
    expect(clusterDoorwayLoci([], bounds)).toEqual([]);

    const manyDoors: ChamberDoorwayPoint[] = Array.from({ length: 49 }, (_, i) => ({
      x: ((i % 7) - 3) * 55,
      y: 65 + (i % 3) * 14,
      z: (Math.floor(i / 7) - 3) * 55,
      radius: 6 + (i % 4),
      opacity: 0.94,
      fileId: `svc/route-${String(i).padStart(2, "0")}.ts`
    }));
    const clusters = clusterDoorwayLoci(manyDoors, bounds);
    expect(clusters.length).toBeGreaterThan(0);
    expect(clusters.length).toBeLessThanOrEqual(MAX_CHAMBER_APERTURES);
    expect(clusters.reduce((sum, c) => sum + c.count, 0)).toBe(49);
    const allIds = clusters.flatMap(c => c.fileIds).sort();
    expect(allIds).toEqual(manyDoors.map(d => d.fileId!).sort());

    // Deterministic under reversed input order.
    const reversed = clusterDoorwayLoci(manyDoors.slice().reverse(), bounds);
    expect(reversed).toHaveLength(clusters.length);
    for (let i = 0; i < clusters.length; i++) {
      expect(reversed[i].count).toBe(clusters[i].count);
      expect(reversed[i].x).toBeCloseTo(clusters[i].x, 5);
      expect(reversed[i].y).toBeCloseTo(clusters[i].y, 5);
      expect(reversed[i].z).toBeCloseTo(clusters[i].z, 5);
      expect(reversed[i].fileIds).toEqual(clusters[i].fileIds);
    }
  });

  it("anchors every aperture flush on an interior wall (wall-piercing sky rays + upper-wall clerestories, zero floating ceiling ovals)", () => {
    const skyNorm = new Vector3(SKY_DIR[0], SKY_DIR[1], SKY_DIR[2]).normalize();
    for (const shape of CHAMBER_SHAPES) {
      const bounds = computeChamberBounds(sampleBodies, shape)!;
      const wallPiercingDoor: ChamberDoorwayPoint = {
        x: bounds.cx - bounds.halfW + 14,
        y: bounds.floorY + bounds.height * 0.22,
        z: bounds.cz,
        radius: 10,
        opacity: 0.94,
        fileId: "svc/WallPiercing.ts"
      };
      const highCeilingDoor: ChamberDoorwayPoint = {
        x: bounds.cx + bounds.halfW * 0.45,
        y: bounds.ceilingY - bounds.height * 0.16,
        z: bounds.cz - bounds.halfD * 0.35,
        radius: 10,
        opacity: 0.94,
        fileId: "svc/HighOutward.ts"
      };
      const centerCeilingDoor: ChamberDoorwayPoint = {
        x: bounds.cx,
        y: bounds.ceilingY - bounds.height * 0.18,
        z: bounds.cz,
        radius: 10,
        opacity: 0.94,
        fileId: "svc/CenterSky.ts"
      };

      const clusters = clusterDoorwayLoci([wallPiercingDoor, highCeilingDoor, centerCeilingDoor], bounds);
      const apertures = computeChamberApertures(clusters, bounds, "terrarium", SKY_DIR);
      expect(apertures).toHaveLength(clusters.length);

      for (const ap of apertures) {
        // Strictly horizontal inward wall normal: zero floating ceiling ovals.
        expect(ap.normal[1], `${shape} normal is horizontal`).toBe(0);
        expect(Math.hypot(ap.normal[0], ap.normal[1], ap.normal[2])).toBeCloseTo(1, 5);
        expect(ap.anchor[1]).toBeGreaterThan(bounds.floorY);
        expect(ap.anchor[1]).toBeLessThan(bounds.ceilingY);
        expect(ap.fileIds.length).toBeGreaterThan(0);

        // Anchor lies flush on an actual wall perimeter.
        if (shape === "drum") {
          expect(Math.hypot(ap.anchor[0] - bounds.cx, ap.anchor[2] - bounds.cz)).toBeCloseTo(bounds.radius, 4);
        } else {
          const onXWall = Math.abs(Math.abs(ap.anchor[0] - bounds.cx) - bounds.halfW) < 1e-4;
          const onZWall = Math.abs(Math.abs(ap.anchor[2] - bounds.cz) - bounds.halfD) < 1e-4;
          expect(onXWall || onZWall, `${shape} anchor sits flush on cuboid wall`).toBe(true);
        }

        if (!ap.isClerestory) {
          const ray = new Vector3(
            ap.anchor[0] - ap.target[0],
            ap.anchor[1] - ap.target[1],
            ap.anchor[2] - ap.target[2]
          ).normalize();
          expect(ray.dot(skyNorm), `${shape} wall-piercing ray aligns with sky vector`).toBeGreaterThan(0.999);
        }
      }

      const wallHit = apertures.find(a => a.fileIds.includes("svc/WallPiercing.ts"))!;
      const clerestoryHit = apertures.find(a => a.fileIds.includes("svc/HighOutward.ts"))!;
      expect(wallHit.isClerestory).toBe(false);
      expect(clerestoryHit.isClerestory).toBe(true);
      expect(clerestoryHit.anchor[1]).toBeGreaterThan(bounds.floorY + bounds.height * 0.65);
      expect(clerestoryHit.anchor[1], `${shape} high clerestory stays above its cluster`).toBeGreaterThan(highCeilingDoor.y);

      // A mid-room cluster whose steep sky ray exits the ceiling gets a lower-cornice upper-wall clerestory (still
      // above the cluster and >= 75% of wall height) so isometric arrival cameras keep the wall door framed inside view.
      const midClerestoryDoor: ChamberDoorwayPoint = {
        x: bounds.cx + bounds.halfW * 0.35,
        y: bounds.floorY + bounds.height * 0.42,
        z: bounds.cz - bounds.halfD * 0.35,
        radius: 10,
        opacity: 0.94,
        fileId: "svc/MidClerestory.ts"
      };
      const midApertures = computeChamberApertures(clusterDoorwayLoci([midClerestoryDoor], bounds), bounds, "terrarium", SKY_DIR);
      expect(midApertures).toHaveLength(1);
      expect(midApertures[0].isClerestory).toBe(true);
      expect(midApertures[0].anchor[1]).toBeGreaterThan(midClerestoryDoor.y);
      expect(midApertures[0].anchor[1]).toBeGreaterThanOrEqual(bounds.floorY + bounds.height * 0.75 - 1e-4);
      expect(midApertures[0].anchor[1]).toBeLessThan(clerestoryHit.anchor[1]);

      expect(computeChamberApertures(clusters, bounds, "off", SKY_DIR)).toEqual([]);
      expect(computeChamberApertures([], bounds, "terrarium", SKY_DIR)).toEqual([]);
    }
  });

  it("projects height-aware contact shadows shifted along the sky vector with soft penumbra for small elevated spheres", () => {
    const lowBody: ChamberBody = { x: 0, y: -40, z: 0, radius: 12, opacity: 0.94 };
    const highBody: ChamberBody = { x: 0, y: 120, z: 0, radius: 12, opacity: 0.94 };
    const smallElevated: ChamberBody = { x: 40, y: 90, z: -20, radius: 4, opacity: 0.94 };
    const bounds = computeChamberBounds([lowBody, highBody, smallElevated], "cube")!;
    const shadows = computeContactShadows([lowBody, highBody, smallElevated], bounds, "terrarium", SKY_DIR);
    expect(shadows).toHaveLength(3);
    // Lower sphere casts firmer, tighter shadow than high floating sphere.
    expect(shadows[0].opacity).toBeGreaterThan(shadows[1].opacity);
    expect(shadows[0].radius).toBeLessThan(shadows[1].radius);
    // Small elevated sphere still receives a cohesive soft minimum penumbra (not a tiny dot).
    expect(shadows[2].radius).toBeGreaterThan(24);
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
    expect(computeContactShadows(crowd, computeChamberBounds(crowd, "cube")!, "terrarium", SKY_DIR).length).toBeLessThanOrEqual(MAX_CHAMBER_SHADOWS);
    expect(computeContactShadows(crowd, computeChamberBounds(crowd, "cube")!, "off", SKY_DIR)).toEqual([]);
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

  it("attaches <= 4 oracle-isolated meshes (BackSide shell + FrontSide shadows for under-floor look-up) and picks visible back-wall doors only", () => {
    const scene = new Scene();
    const chamber = createSpatialChamber(scene, "terrarium", "cube");

    expect(scene.children).toHaveLength(4);
    for (const child of scene.children) {
      expect((child as Mesh).isMesh, child.name).toBe(true);
      expect(child.userData.spatialBatch).toEqual({ kind: "chamber", entries: [] });
      const hits: unknown[] = [];
      child.raycast(new Raycaster(new Vector3(0, 0, 500), new Vector3(0, 0, -1)), hits as never);
      expect(hits, `${child.name} is isolated from Three scene raycast`).toEqual([]);
    }
    const shell = scene.getObjectByName("Spatial chamber shell") as Mesh;
    const shadows = scene.getObjectByName("Spatial chamber shadows") as InstancedMesh;
    const apertureMesh = scene.getObjectByName("Spatial chamber apertures") as InstancedMesh;
    const shaftMesh = scene.getObjectByName("Spatial chamber shafts") as InstancedMesh;
    expect((shell.material as ShaderMaterial).side).toBe(BackSide);
    expect((shadows.material as ShaderMaterial).side).toBe(FrontSide);

    // Sync with zero doorways: only shell + shadows draw (2 draw calls, 0 apertures, 0 shafts).
    chamber.sync({ bodies: sampleBodies, doorways: [], dimmingActive: false });
    const noDoorState = chamber.getState();
    expect(noDoorState.visible).toBe(true);
    expect(noDoorState.apertureCount).toBe(0);
    expect(noDoorState.shaftCount).toBe(0);
    expect(noDoorState.shadowCount).toBe(sampleBodies.length);
    expect(noDoorState.drawCalls).toBe(2);

    // Sync with two doors: one on visible `-X` back wall, one on culled `+X` front wall (from `+X,+Y,+Z` camera).
    const bounds = noDoorState.bounds!;
    chamber.sync({
      bodies: sampleBodies,
      doorways: [
        { x: bounds.cx - bounds.halfW + 14, y: bounds.floorY + 30, z: bounds.cz, radius: 10, opacity: 0.94, fileId: "svc/BackWall.ts" },
        { x: bounds.cx + bounds.halfW - 14, y: bounds.ceilingY - 25, z: bounds.cz, radius: 10, opacity: 0.94, fileId: "svc/FrontWall.ts" }
      ],
      dimmingActive: false
    });
    const state = chamber.getState();
    expect(state.apertureCount).toBe(2);
    expect(state.shaftCount).toBe(2);
    expect(state.drawCalls).toBe(4);

    const apertures = chamber.getApertures();
    expect(apertures).toHaveLength(2);
    const backIdx = apertures.findIndex(a => a.fileIds.includes("svc/BackWall.ts"));
    const frontIdx = apertures.findIndex(a => a.fileIds.includes("svc/FrontWall.ts"));
    expect(backIdx).toBeGreaterThanOrEqual(0);
    expect(frontIdx).toBeGreaterThanOrEqual(0);
    const backAp = apertures[backIdx];
    const frontAp = apertures[frontIdx];
    expect(backAp.normal[0]).toBe(1);
    expect(frontAp.normal[0]).toBe(-1);

    const camera = new PerspectiveCamera(50, 1, 0.1, 10000);
    camera.position.set(bounds.cx + bounds.halfW + 300, bounds.floorY + bounds.height * 0.8, bounds.cz + bounds.halfD + 300);
    camera.lookAt(bounds.cx, bounds.floorY + bounds.height * 0.4, bounds.cz);
    camera.updateMatrixWorld();

    const rayTo = (target: readonly [number, number, number]): Raycaster => {
      const p = new Vector3(target[0], target[1], target[2]).project(camera);
      const ray = new Raycaster();
      ray.setFromCamera(new Vector2(p.x, p.y), camera);
      return ray;
    };

    // Non-interactive chamber (no World Map board) is never pickable.
    expect(chamber.pickAperture(rayTo(backAp.anchor), camera)).toBeNull();

    // Interactive chamber picks visible back-wall door and rejects vanished front-wall door.
    chamber.setInteractive(true);
    expect((apertureMesh.material as ShaderMaterial).uniforms.uInteractive.value).toBe(1);
    const picked = chamber.pickAperture(rayTo(backAp.anchor), camera);
    expect(picked).not.toBeNull();
    expect(picked!.index).toBe(backIdx);
    expect(picked!.fileIds).toEqual(["svc/BackWall.ts"]);
    expect(picked!.count).toBe(1);
    expect(picked!.distance).toBeGreaterThan(0);

    // Front wall door is back-face culled from this camera position -> NEVER pickable.
    expect(chamber.pickAperture(rayTo(frontAp.anchor), camera)).toBeNull();

    // Ray aimed far away from any aperture misses cleanly.
    expect(chamber.pickAperture(rayTo([bounds.cx, bounds.floorY, bounds.cz]), camera)).toBeNull();

    // Looking up from beneath `floorY` (~120° polar): back-wall door remains pickable, front-wall door remains culled.
    camera.position.set(bounds.cx + bounds.halfW + 280, bounds.floorY - 180, bounds.cz + bounds.halfD + 280);
    camera.lookAt(bounds.cx, bounds.floorY + bounds.height * 0.5, bounds.cz);
    camera.updateMatrixWorld();
    expect(chamber.pickAperture(rayTo(backAp.anchor), camera)?.index).toBe(backIdx);
    expect(chamber.pickAperture(rayTo(frontAp.anchor), camera)).toBeNull();

    // Hover feedback updates both aperture and shaft shader uniforms.
    expect(chamber.setHoveredAperture(backIdx)).toBe(true);
    expect(chamber.setHoveredAperture(backIdx)).toBe(false);
    expect((apertureMesh.material as ShaderMaterial).uniforms.uHoveredIndex.value).toBe(backIdx);
    expect((shaftMesh.material as ShaderMaterial).uniforms.uHoveredIndex.value).toBe(backIdx);
    expect(chamber.getState().hoveredAperture).toBe(backIdx);

    // Legacy style names normalize to terrarium; switching to off clears hover and hides all draw calls.
    expect(chamber.setStyle("plinth")).toBe(false);
    expect(chamber.setStyle("off")).toBe(true);
    expect(chamber.getState().visible).toBe(false);
    expect(chamber.getState().drawCalls).toBe(0);
    expect(chamber.getState().hoveredAperture).toBe(-1);
    expect(chamber.pickAperture(rayTo(backAp.anchor), camera)).toBeNull();

    // Re-enabling across every shape keeps draw calls strictly <= 4.
    expect(chamber.setStyle("terrarium")).toBe(true);
    for (const shape of CHAMBER_SHAPES) {
      chamber.setShape(shape);
      const s = chamber.getState();
      expect(s.visible).toBe(true);
      expect(s.drawCalls).toBeLessThanOrEqual(4);
      expect(s.apertureCount).toBe(s.shaftCount);
    }

    chamber.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it("scales chamber interior ambient light by n / (n + 3) over distinct visible doorways before the 12-aperture cap with zero extra draw calls", () => {
    expect(chamberOpeningLight(0)).toBe(0);
    expect(chamberOpeningLight(-4)).toBe(0);
    expect(chamberOpeningLight(1)).toBeCloseTo(0.25, 6);
    expect(chamberOpeningLight(3)).toBeCloseTo(0.50, 6);
    expect(chamberOpeningLight(9)).toBeCloseTo(0.75, 6);

    // Deduplicates by fileId (or rounded coordinates when absent) and ignores hidden/non-finite points.
    expect(countDistinctDoorways([
      { x: 10, y: 20, z: 30, radius: 6, opacity: 0.94, fileId: "a.cs" },
      { x: 12, y: 22, z: 31, radius: 6, opacity: 0.94, fileId: "a.cs" },
      { x: 50, y: 20, z: 30, radius: 6, opacity: 0.005, fileId: "hidden.cs" },
      { x: Number.NaN, y: 0, z: 0, radius: 6, opacity: 0.94, fileId: "nan.cs" },
      { x: 70, y: 10, z: 5, radius: 6, opacity: 0.94 },
      { x: 70.1, y: 10.1, z: 4.9, radius: 6, opacity: 0.94 },
      { x: -40, y: 10, z: 5, radius: 6, opacity: 0.94, fileId: "b.cs" }
    ])).toBe(3);

    const scene = new Scene();
    const chamber = createSpatialChamber(scene, "terrarium", "cube");
    const shell = scene.getObjectByName("Spatial chamber shell") as Mesh;
    const shellMat = shell.material as ShaderMaterial;

    // 0-opening room (e.g. Contracts): openingCount = 0, openingLight = 0.
    chamber.sync({ bodies: sampleBodies, doorways: [], dimmingActive: false });
    expect(chamber.getState().openingCount).toBe(0);
    expect(chamber.getState().openingLight).toBe(0);
    expect(shellMat.uniforms.uOpeningLight.value).toBe(0);

    // 3-opening room (e.g. Gateway): openingCount = 3, openingLight = 0.50.
    chamber.sync({
      bodies: sampleBodies,
      doorways: [
        { x: -60, y: 40, z: 0, radius: 8, opacity: 0.94, fileId: "Gateway/A.cs" },
        { x: 0, y: 50, z: 30, radius: 8, opacity: 0.94, fileId: "Gateway/B.cs" },
        { x: 60, y: 45, z: -20, radius: 8, opacity: 0.94, fileId: "Gateway/C.cs" }
      ],
      dimmingActive: false
    });
    expect(chamber.getState().openingCount).toBe(3);
    expect(chamber.getState().openingLight).toBeCloseTo(0.5, 6);
    expect(shellMat.uniforms.uOpeningLight.value).toBeCloseTo(0.5, 6);
    expect(chamber.getState().drawCalls).toBeLessThanOrEqual(4);
    expect(scene.children).toHaveLength(4);

    // 27 distinct doorways: apertures cap at 12, while openingCount counts all 27 -> 27 / 30 = 0.90.
    const many = Array.from({ length: 27 }, (_, i) => ({
      x: (i % 9) * 30 - 120,
      y: 40 + (i % 3) * 15,
      z: Math.floor(i / 9) * 40 - 40,
      radius: 6,
      opacity: 0.94,
      fileId: `svc/door-${i}.cs`
    }));
    chamber.sync({ bodies: sampleBodies, doorways: many, dimmingActive: false });
    expect(chamber.getState().apertureCount).toBeLessThanOrEqual(MAX_CHAMBER_APERTURES);
    expect(chamber.getState().openingCount).toBe(27);
    expect(chamber.getState().openingLight).toBeCloseTo(27 / 30, 6);
    expect(shellMat.uniforms.uOpeningLight.value).toBeCloseTo(27 / 30, 6);

    // Turning chamber off resets openingCount/openingLight cleanly.
    chamber.setStyle("off");
    expect(chamber.getState().openingCount).toBe(0);
    expect(chamber.getState().openingLight).toBe(0);
    expect(shellMat.uniforms.uOpeningLight.value).toBe(0);

    chamber.dispose();
  });

  it("counts multi-opening files accurately, keeps wall window centroids invariant under hover, separates rest-frontier shafts from hover isolation, and gates DoF passes cleanly", () => {
    // Multi-route controller (GET + POST = 2) + outgoing hub caller (1) = 3 openings (Gateway parity),
    // while duplicate entries for the same fileId take max rather than double-counting.
    expect(countDistinctDoorways([
      { x: -30, y: 40, z: 0, radius: 7, opacity: 0.94, fileId: "Gateway/Controllers/PaymentsController.cs", openingCount: 2 },
      { x: -30, y: 40, z: 0, radius: 7, opacity: 0.94, fileId: "Gateway/Controllers/PaymentsController.cs", openingCount: 1 },
      { x: 40, y: 30, z: 10, radius: 6, opacity: 0.94, fileId: "Gateway/Web.config", openingCount: 1 }
    ])).toBe(3);

    // Hovering one member of a doorway cluster must NEVER shift the cluster centroid or wall window anchor.
    const bounds = computeChamberBounds(sampleBodies, "cube")!;
    const restPair: ChamberDoorwayPoint[] = [
      { x: -50, y: 30, z: 10, radius: 6, opacity: 0.3116, fileId: "client/a.ts" },
      { x: -30, y: 36, z: 14, radius: 6, opacity: 0.3116, fileId: "client/b.ts" }
    ];
    const hoverPair: ChamberDoorwayPoint[] = [
      { ...restPair[0], opacity: 0.94 },
      restPair[1]
    ];
    const restClusters = clusterDoorwayLoci(restPair, bounds);
    const hoverClusters = clusterDoorwayLoci(hoverPair, bounds);
    expect(restClusters).toHaveLength(1);
    expect(hoverClusters).toHaveLength(1);
    expect(hoverClusters[0].x).toBeCloseTo(restClusters[0].x, 6);
    expect(hoverClusters[0].y).toBeCloseTo(restClusters[0].y, 6);
    expect(hoverClusters[0].z).toBeCloseTo(restClusters[0].z, 6);
    const restAps = computeChamberApertures(restClusters, bounds, "terrarium", [-0.38, 0.86, 0.48]);
    const hoverAps = computeChamberApertures(hoverClusters, bounds, "terrarium", [-0.38, 0.86, 0.48]);
    expect(hoverAps[0].anchor).toEqual(restAps[0].anchor);

    // Resting frontier shell doorway (opacity ~0.3116, dimmingActive true, attentionIsolated false) keeps full beam
    // legibility (uBeamDim = 1.0, shaft alpha >= 0.76), whereas original mode reproduces the pre-fix dimming cliff.
    const scene = new Scene();
    const chamber = createSpatialChamber(scene, "terrarium", "cube");
    const shellMesh = scene.getObjectByName("Spatial chamber shell") as Mesh;
    const shadowMesh = scene.getObjectByName("Spatial chamber shadows") as InstancedMesh;
    const apertureMesh = scene.getObjectByName("Spatial chamber apertures") as InstancedMesh;
    const shaftMesh = scene.getObjectByName("Spatial chamber shafts") as InstancedMesh;
    const shaftMat = shaftMesh.material as ShaderMaterial;
    const apMat = apertureMesh.material as ShaderMaterial;

    chamber.sync({
      bodies: sampleBodies,
      doorways: [{ x: -50, y: 30, z: 10, radius: 6, opacity: 0.3116, fileId: "client/entry.ts" }],
      dimmingActive: true,
      attentionIsolated: false
    });
    expect(shaftMat.uniforms.uBeamDim.value).toBe(1);
    expect(shaftMesh.geometry.getAttribute("aShaftParams").getZ(0)).toBeCloseTo(0.76, 5);

    chamber.setOriginalMode(true);
    expect(shaftMat.uniforms.uBeamDim.value).toBeCloseTo(0.24, 4);
    expect(shaftMesh.geometry.getAttribute("aShaftParams").getZ(0)).toBeCloseTo(0.3116, 4);
    chamber.setOriginalMode(false);
    expect(shaftMat.uniforms.uBeamDim.value).toBe(1);

    // DoF pass gating hides walls & floor shadows in Pass 2 (foreground) and restores them in Pass 0/1.
    chamber.setFocusPass(2);
    expect(shellMesh.visible).toBe(false);
    expect(shadowMesh.visible).toBe(false);
    expect(apMat.uniforms.uFocusPass.value).toBe(2);
    expect(shaftMat.uniforms.uFocusPass.value).toBe(2);
    chamber.setFocusPass(0);
    expect(shellMesh.visible).toBe(true);
    expect(shadowMesh.visible).toBe(true);
    expect(scene.children).toHaveLength(4);

    // Pure-optical DoF mode keeps wall shafts at full physical luminance even under hover/path attention isolation,
    // while still splitting focused vs unfocused shafts via aShaftFocus.
    chamber.sync({
      bodies: sampleBodies,
      doorways: [{ x: -50, y: 30, z: 10, radius: 6, opacity: 0.14, fileId: "client/entry.ts" }],
      dimmingActive: true,
      attentionIsolated: true
    });
    expect(shaftMat.uniforms.uBeamDim.value).toBeCloseTo(0.42, 4);
    chamber.setPureOpticalMode(true);
    expect(shaftMat.uniforms.uBeamDim.value).toBe(1);
    expect(shaftMesh.geometry.getAttribute("aShaftParams").getZ(0)).toBeCloseTo(0.88, 5);
    expect(shaftMesh.geometry.getAttribute("aShaftFocus").getX(0)).toBe(0);
    chamber.setPureOpticalMode(false);
    expect(shaftMat.uniforms.uBeamDim.value).toBeCloseTo(0.42, 4);

    chamber.dispose();
  });

  it("keeps the chamber floor free of projected cluster footprint discs while preserving contact shadows across palettes (2026-12-17)", () => {
    const clustered: ChamberBody[] = [
      { x: -120, y: 30, z: -60, radius: 34, opacity: 0.94 },
      { x: 110, y: 20, z: 80, radius: 26, opacity: 0.38 },
      { x: 0, y: 12, z: 0, radius: 7, opacity: 0.94 },
      { x: 18, y: 14, z: 12, radius: 7, opacity: 0.94 }
    ];
    const scene = new Scene();
    const chamber = createSpatialChamber(scene, "terrarium", "cube");
    chamber.sync({ bodies: clustered, doorways: [], dimmingActive: false });
    const state = chamber.getState();
    const shell = scene.getObjectByName("Spatial chamber shell") as Mesh;
    const shellMat = shell.material as ShaderMaterial;
    expect(scene.children).toHaveLength(4);
    expect(state.drawCalls).toBe(2);
    expect(state.shadowCount).toBe(4);
    expect(shellMat.uniforms).not.toHaveProperty("uFootprintCount");
    expect(shellMat.uniforms).not.toHaveProperty("uFootprints");
    expect(shellMat.fragmentShader).not.toContain("uFootprints");
    chamber.setPalette(GRAPHITE_VIVID, "moon");
    expect(shellMat.uniforms.uGroundLight.value).toBe(0);
    chamber.setPalette(GRAPHITE_VIVID, "sun");
    expect(shellMat.uniforms.uGroundLight.value).toBe(0);
    chamber.setPalette(PAPER, "sun");
    expect(shellMat.uniforms.uGroundLight.value).toBe(1);
    expect(scene.children).toHaveLength(4);
    chamber.dispose();
  });

  it("eases displayed chamber bounds smoothly without clipping bodies, holds last good bounds on empty rebuilds, and resets cleanly (2026-12-17)", () => {
    const box = (minX: number, maxX: number, floorY: number, ceilingY: number, minZ: number, maxZ: number): ChamberBounds => ({
      shape: "cube",
      cx: (minX + maxX) * 0.5,
      cz: (minZ + maxZ) * 0.5,
      halfW: (maxX - minX) * 0.5,
      halfD: (maxZ - minZ) * 0.5,
      radius: Math.max((maxX - minX) * 0.5, (maxZ - minZ) * 0.5),
      floorY,
      ceilingY,
      height: ceilingY - floorY
    });
    const small = box(-100, 100, -80, 120, -100, 100);
    const large = box(-260, 300, -320, 200, -240, 240);

    // 1. First non-null bounds snap immediately and start settled.
    let m = stepChamberBounds(createChamberBoundsMotion(), small, { dtMs: 16 });
    expect(m.settled).toBe(true);
    expect(m.displayed).toEqual(small);

    // 2. Expansion follows smoothstep s = t^2(3 - 2t) over CHAMBER_EXPAND_DURATION_MS.
    const halfDt = CHAMBER_EXPAND_DURATION_MS * 0.5;
    m = stepChamberBounds(m, large, { dtMs: halfDt });
    expect(m.settled).toBe(false);
    expect(m.displayed!.floorY).toBeCloseTo(small.floorY + (large.floorY - small.floorY) * 0.5, 5);
    const quarterAfter = CHAMBER_EXPAND_DURATION_MS * 0.25;
    const t34 = 0.75;
    const s34 = t34 * t34 * (3 - 2 * t34);
    m = stepChamberBounds(m, large, { dtMs: quarterAfter });
    expect(m.displayed!.floorY).toBeCloseTo(small.floorY + (large.floorY - small.floorY) * s34, 5);
    const settled = stepChamberBounds(m, large, { dtMs: quarterAfter });
    expect(settled.settled).toBe(true);
    expect(settled.displayed!.floorY).toBeCloseTo(large.floorY, 5);

    // 3. Mid-flight reversal starts from the last painted bounds (no snap back to original `from`) and decays via 1 - exp(-dt / 140 ms).
    const paintedFloor = m.displayed!.floorY;
    const rev = stepChamberBounds(m, small, { dtMs: CHAMBER_SHRINK_TAU_MS });
    expect(rev.settled).toBe(false);
    const expectedAlpha = 1 - Math.exp(-1);
    expect(rev.displayed!.floorY).toBeCloseTo(paintedFloor + (small.floorY - paintedFloor) * expectedAlpha, 5);
    // Repeated post-settle steps converge cleanly to `small`.
    let tail = rev;
    for (let i = 0; i < 120 && !tail.settled; i++) tail = stepChamberBounds(tail, small, { dtMs: 32 });
    expect(tail.settled).toBe(true);
    expect(tail.displayed!.floorY).toBeCloseTo(small.floorY, 4);

    // 4. Mixed expand + shrink reserves the union first (never collapses the receding face while expanding the opposite face).
    const shifted = box(-40, 260, -80, 120, -100, 100);
    const mixStart = stepChamberBounds(createChamberBoundsMotion(), small, { dtMs: 0 });
    const mixMid = stepChamberBounds(mixStart, shifted, { dtMs: halfDt });
    expect(mixMid.displayed!.cx - mixMid.displayed!.halfW).toBeCloseTo(-100, 5);
    expect(mixMid.displayed!.cx + mixMid.displayed!.halfW).toBeCloseTo(180, 5);
    const mixDone = stepChamberBounds(mixMid, shifted, { dtMs: halfDt });
    expect(mixDone.displayed!.cx - mixDone.displayed!.halfW).toBeCloseTo(-100, 5);
    expect(mixDone.displayed!.cx + mixDone.displayed!.halfW).toBeCloseTo(260, 5);
    const mixShrink = stepChamberBounds(mixDone, shifted, { dtMs: CHAMBER_SHRINK_TAU_MS });
    expect(mixShrink.displayed!.cx - mixShrink.displayed!.halfW).toBeGreaterThan(-100);

    // 5. Never interpolates through an active body sphere (cube and drum), and settles cleanly even if requested is tighter.
    const deepBody: ChamberBody = { x: 240, y: -260, z: -180, radius: 18, opacity: 0.94 };
    const guarded = stepChamberBounds(mixStart, large, { dtMs: 16, bodies: [deepBody] });
    expect(guarded.displayed!.floorY).toBeLessThanOrEqual(deepBody.y - deepBody.radius);
    expect(guarded.displayed!.cx + guarded.displayed!.halfW).toBeGreaterThanOrEqual(deepBody.x + deepBody.radius);
    // Floor padding beyond the body still eases smoothly instead of teleporting straight to `large.floorY`.
    expect(guarded.displayed!.floorY).toBeGreaterThan(large.floorY);

    const drumSmall = { ...small, shape: "drum" as const, radius: 100 };
    const drumLarge = { ...large, shape: "drum" as const, cx: 0, cz: 0, halfW: 320, halfD: 320, radius: 320 };
    const drumState = stepChamberBounds(createChamberBoundsMotion(), drumSmall, { dtMs: 0 });
    const drumBody: ChamberBody = { x: 200, y: 0, z: 120, radius: 16, opacity: 0.94 };
    const drumGuarded = stepChamberBounds(drumState, drumLarge, { dtMs: 16, bodies: [drumBody] });
    const dist = Math.hypot(drumBody.x - drumGuarded.displayed!.cx, drumBody.z - drumGuarded.displayed!.cz);
    expect(drumGuarded.displayed!.radius).toBeGreaterThanOrEqual(dist + drumBody.radius - 1e-6);

    const tightSettled = stepChamberBounds(createChamberBoundsMotion(), small, { dtMs: 16, bodies: [deepBody] });
    expect(tightSettled.settled).toBe(true);
    const tightAgain = stepChamberBounds(tightSettled, small, { dtMs: 16, bodies: [deepBody] });
    expect(tightAgain.settled).toBe(true);

    // 6. Empty rebuild keeps last good bounds and stays settled; reducedMotion and shape switches snap immediately.
    const held = stepChamberBounds(rev, null, { dtMs: 16 });
    expect(held.settled).toBe(true);
    expect(held.displayed).toEqual(rev.displayed);

    const snapped = stepChamberBounds(rev, large, { dtMs: 16, reducedMotion: true });
    expect(snapped.settled).toBe(true);
    expect(snapped.displayed).toEqual(large);

    const shapeSwitched = stepChamberBounds(rev, drumLarge, { dtMs: 16 });
    expect(shapeSwitched.settled).toBe(true);
    expect(shapeSwitched.displayed).toEqual(drumLarge);

    // 7. Live SpatialChamber tracks easing via stepBounds/isBoundsSettled, preserves bounds on empty sync, and resets on scan change.
    const scene = new Scene();
    const chamber = createSpatialChamber(scene, "terrarium", "cube");
    expect(chamber.isBoundsSettled()).toBe(true);
    chamber.sync({ bodies: [{ x: 0, y: 0, z: 0, radius: 10, opacity: 0.94 }], doorways: [], dimmingActive: false }, { nowMs: 100 });
    expect(chamber.isBoundsSettled()).toBe(true);
    const initialFloor = chamber.getState().bounds!.floorY;

    chamber.sync({
      bodies: [
        { x: 0, y: 0, z: 0, radius: 10, opacity: 0.94 },
        { x: 0, y: -300, z: 0, radius: 12, opacity: 0.94 }
      ],
      doorways: [],
      dimmingActive: false
    }, { nowMs: 200 });
    expect(chamber.isBoundsSettled()).toBe(false);
    const firstFloor = chamber.getState().bounds!.floorY;
    expect(firstFloor).toBeLessThanOrEqual(-312);
    expect(firstFloor).toBeLessThan(initialFloor);
    expect(chamber.stepBounds(280)).toBe(true);
    expect(chamber.getState().bounds!.floorY).toBeLessThan(firstFloor);
    // 240 ms smoothstep floor expansion + ~860 ms exponential ceiling shrink tail (tau = 140 ms, eps = 0.05).
    for (let t = 340; t <= 1800 && !chamber.isBoundsSettled(); t += 40) chamber.stepBounds(t);
    expect(chamber.isBoundsSettled()).toBe(true);

    // Empty sync holds the last good room bounds (zero flicker) while clearing contact shadows; reset clears completely.
    const beforeEmpty = chamber.getState().bounds!;
    chamber.sync({ bodies: [], doorways: [], dimmingActive: false }, { nowMs: 2000 });
    expect(chamber.getState().visible).toBe(true);
    expect(chamber.getState().bounds).toEqual(beforeEmpty);
    expect(chamber.getState().shadowCount).toBe(0);
    chamber.reset();
    expect(chamber.getState().visible).toBe(false);
    expect(chamber.getState().bounds).toBeNull();
    expect(chamber.isBoundsSettled()).toBe(true);
    chamber.dispose();
  });

  it("bounds stacked contact-shadow darkening on dark and light grounds while leaving isolated shadows unchanged (2026-12-17)", () => {
    const compositeAt = (
      shadows: ReturnType<typeof computeContactShadows>,
      x: number,
      z: number,
      strength: number
    ): number => {
      let transmit = 1;
      for (const s of shadows) {
        const dx = x - s.x;
        const dz = z - s.z;
        const r2 = (dx * dx + dz * dz) / (s.radius * s.radius);
        if (r2 >= 1) continue;
        const a = Math.min(0.36, contactShadowKernel(r2, s.softness) * s.opacity * strength);
        if (a < 0.004) continue;
        transmit *= 1 - a;
      }
      return 1 - transmit;
    };

    // 1. An isolated shadow placed far from a companion is bit-for-bit unchanged vs a 1-body call.
    const lone: ChamberBody = { x: -400, y: 10, z: -400, radius: 12, opacity: 0.94 };
    const far: ChamberBody = { x: 400, y: 10, z: 400, radius: 12, opacity: 0.94 };
    const wideBounds = computeChamberBounds([lone, far], "cube")!;
    const solo = computeContactShadows([lone], wideBounds, "terrarium", SKY_DIR);
    const pair = computeContactShadows([lone, far], wideBounds, "terrarium", SKY_DIR);
    expect(pair).toHaveLength(2);
    expect(pair[0]).toEqual(solo[0]);

    // 2. 50 coincident bodies stack smoothly at halved maximum darkening on both dark (0.33) and Paper (0.155) grounds.
    const stack: ChamberBody[] = Array.from({ length: 50 }, () => ({ x: 0, y: 6, z: 0, radius: 12, opacity: 0.94 }));
    const stackBounds = computeChamberBounds(stack, "cube")!;
    const stackShadows = computeContactShadows(stack, stackBounds, "terrarium", SKY_DIR);
    expect(stackShadows.length).toBeGreaterThan(0);
    expect(stackShadows.length).toBeLessThan(stack.length);
    for (const s of stackShadows) expect(s.opacity).toBeGreaterThanOrEqual(0.03);
    const center = stackShadows[0];
    const darkAlpha = compositeAt(stackShadows, center.x, center.z, 0.33);
    const paperAlpha = compositeAt(stackShadows, center.x, center.z, 0.155);
    expect(MAX_SHADOW_STACK_DEPTH).toBe(0.80);
    expect(darkAlpha).toBeGreaterThan(0.14);
    expect(darkAlpha).toBeLessThanOrEqual(0.28);
    expect(paperAlpha).toBeGreaterThan(0.06);
    expect(paperAlpha).toBeLessThanOrEqual(0.17);

    // 3. Dense offset ring (50 discs clustered around the center) also plateaus instead of clipping to dark pools,
    // and tightened diffuse penumbra (exp(-2.05 * r2)) leaves clearer tonal separation away from each core.
    const ring: ChamberBody[] = Array.from({ length: 50 }, (_, i) => {
      const ang = (i / 50) * Math.PI * 2;
      return { x: Math.cos(ang) * 14, y: 8 + (i % 4) * 6, z: Math.sin(ang) * 14, radius: 10, opacity: 0.94 };
    });
    const ringBounds = computeChamberBounds(ring, "cube")!;
    const ringShadows = computeContactShadows(ring, ringBounds, "terrarium", SKY_DIR);
    let maxRingDark = 0;
    for (const s of ringShadows) {
      expect(s.opacity).toBeGreaterThanOrEqual(0.03);
      maxRingDark = Math.max(maxRingDark, compositeAt(ringShadows, s.x, s.z, 0.33));
    }
    expect(maxRingDark).toBeLessThanOrEqual(0.32);
    // Exact analytic value for exp(-2.05 * 0.5) at softness 0.8 (tightened from ~0.2736 under exp(-1.35 * 0.5)).
    expect(contactShadowKernel(0.5, 0.8)).toBeCloseTo(0.19728, 4);
  });

  it("holds composited wall (~1.15-1.25:1) and floor (~1.35-1.45:1) luminance separation from scene.ground across all palettes (2026-12-18)", () => {
    const toLin = (v: number): number => {
      const n = v / 255;
      return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    };
    const contrastOver = (fg: string, bg: string, alpha: number): number => {
      const cf = channels(fg).map(toLin);
      const cb = channels(bg).map(toLin);
      const l1 = 0.2126 * (cf[0] * alpha + cb[0] * (1 - alpha))
        + 0.7152 * (cf[1] * alpha + cb[1] * (1 - alpha))
        + 0.0722 * (cf[2] * alpha + cb[2] * (1 - alpha));
      const l2 = 0.2126 * cb[0] + 0.7152 * cb[1] + 0.0722 * cb[2];
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    };
    for (const [name, palette] of Object.entries(PALETTES)) {
      const tokens = chamberPaletteTokens(palette, "sun");
      const wallAlpha = tokens.lightGround ? 0.72 : 0.70;
      const floorAlpha = tokens.lightGround ? 0.92 : 0.90;
      const wallCr = contrastOver(tokens.wallColor, palette.scene.ground, wallAlpha);
      const floorCr = contrastOver(tokens.floorColor, palette.scene.ground, floorAlpha);
      expect(wallCr, `${name} wall contrast`).toBeGreaterThanOrEqual(1.15);
      expect(wallCr, `${name} wall contrast`).toBeLessThanOrEqual(1.25);
      expect(floorCr, `${name} floor contrast`).toBeGreaterThanOrEqual(1.35);
      expect(floorCr, `${name} floor contrast`).toBeLessThanOrEqual(1.45);
    }
  });

  it("hides resting shafts until hover/attention, fades edge/grazing apertures, and skips picking grazing slivers (2026-12-17)", () => {
    const scene = new Scene();
    const chamber = createSpatialChamber(scene, "terrarium", "cube");
    const apertureMesh = scene.getObjectByName("Spatial chamber apertures") as InstancedMesh;
    const apertureMat = apertureMesh.material as ShaderMaterial;
    const shaftMesh = scene.getObjectByName("Spatial chamber shafts") as InstancedMesh;
    const shaftMat = shaftMesh.material as ShaderMaterial;

    chamber.sync({ bodies: sampleBodies, doorways: [], dimmingActive: false });
    const bounds = chamber.getState().bounds!;
    const doorways: ChamberDoorwayPoint[] = [
      { x: bounds.cx - bounds.halfW + 14, y: bounds.floorY + 30, z: bounds.cz, radius: 10, opacity: 0.94, fileId: "svc/BackWall.ts" },
      { x: bounds.cx + bounds.halfW - 14, y: bounds.ceilingY - 25, z: bounds.cz, radius: 10, opacity: 0.94, fileId: "svc/FrontWall.ts" }
    ];
    chamber.sync({ bodies: sampleBodies, doorways, dimmingActive: false });

    const apertures = chamber.getApertures();
    const normalAttr = shaftMesh.geometry.getAttribute("aShaftWallNormal");
    expect(normalAttr).toBeDefined();
    for (let i = 0; i < apertures.length; i++) {
      expect(normalAttr.getX(i)).toBeCloseTo(apertures[i].normal[0], 6);
      expect(normalAttr.getY(i)).toBeCloseTo(apertures[i].normal[1], 6);
      expect(normalAttr.getZ(i)).toBeCloseTo(apertures[i].normal[2], 6);
    }

    expect(shaftMat.uniforms.uIsDrum.value).toBe(0);
    expect(shaftMat.uniforms.uAttentionIsolated.value).toBe(0);
    expect(apertureMat.uniforms.uAttentionIsolated.value).toBe(0);
    expect((shaftMat.uniforms.uCenter.value as Vector3).toArray()).toEqual([bounds.cx, bounds.floorY, bounds.cz]);
    expect((shaftMat.uniforms.uHalf.value as Vector3).toArray()).toEqual([bounds.halfW, bounds.height, bounds.halfD]);
    chamber.sync({ bodies: sampleBodies, doorways, dimmingActive: true, attentionIsolated: true });
    expect(shaftMat.uniforms.uAttentionIsolated.value).toBe(1);
    expect(apertureMat.uniforms.uAttentionIsolated.value).toBe(1);
    chamber.sync({ bodies: sampleBodies, doorways, dimmingActive: false });
    expect(shaftMat.uniforms.uAttentionIsolated.value).toBe(0);
    expect(apertureMat.uniforms.uAttentionIsolated.value).toBe(0);

    // Grazing camera (dot / dist ~ 0.04 < 0.08) must NOT pick an edge-on aperture sliver.
    const backAp = chamber.getApertures().find(a => a.fileIds.includes("svc/BackWall.ts"))!;
    chamber.setInteractive(true);
    const grazeCam = new PerspectiveCamera(50, 1, 0.1, 10000);
    grazeCam.position.set(backAp.anchor[0] + backAp.normal[0] * 8, backAp.anchor[1], backAp.anchor[2] + 200);
    grazeCam.lookAt(backAp.anchor[0], backAp.anchor[1], backAp.anchor[2]);
    grazeCam.updateMatrixWorld();
    const grazeRay = new Raycaster(
      grazeCam.position.clone(),
      new Vector3(backAp.anchor[0], backAp.anchor[1], backAp.anchor[2]).sub(grazeCam.position).normalize()
    );
    expect(chamber.pickAperture(grazeRay, grazeCam)).toBeNull();

    chamber.setShape("drum");
    expect(shaftMat.uniforms.uIsDrum.value).toBe(1);

    expect(shaftMat.vertexShader).toContain("aShaftWallNormal");
    expect(shaftMat.fragmentShader).toContain("cameraPosition - vAnchorWorld");
    expect(shaftMat.fragmentShader).toContain("if (camDot <= 0.0) discard;");
    expect(shaftMat.fragmentShader).toContain("if (roomEdge <= 0.0) discard;");
    expect(shaftMat.fragmentShader).toContain("roomFeather");
    expect(shaftMat.fragmentShader).toContain("hovered * mix(0.24, 0.28, uGroundLight)");
    expect(shaftMat.fragmentShader).not.toContain("max(hovered, uAttentionIsolated * vFocus)");
    expect(shaftMat.fragmentShader).toContain("mix(0.115, 0.165, uGroundLight)");

    expect(apertureMat.vertexShader).toContain("vClipPos");
    expect(apertureMat.vertexShader).toContain("vWallNormal");
    expect(apertureMat.fragmentShader).toContain("float engaged = max(hovered, uAttentionIsolated * vFocus * 0.32);");
    expect(apertureMat.fragmentShader).toContain("float restFill =");
    expect(apertureMat.fragmentShader).toContain("float restFrame =");
    expect(apertureMat.fragmentShader).toContain("float restCap = mix(0.22, 0.30, uGroundLight);");
    expect(apertureMat.fragmentShader).toContain("smoothstep(0.96, 0.84, ndc.y)");
    expect(apertureMat.fragmentShader).toContain("smoothstep(-0.96, -0.76, ndc.y)");
    expect(apertureMat.fragmentShader).toContain("smoothstep(0.97, 0.90, abs(ndc.x))");
    expect(apertureMat.fragmentShader).toContain("hardClipEdge");
    expect(apertureMat.fragmentShader).toContain("smoothstep(0.08, 0.34, facing)");
    chamber.dispose();
  });
});
