import { BackSide, FrontSide, InstancedMesh, Mesh, PerspectiveCamera, Raycaster, Scene, ShaderMaterial, Vector2, Vector3 } from "three";
import { describe, expect, it } from "vitest";

import { GRAPHITE_VIVID, groundKey, PALETTES, PAPER } from "../palette";
import {
  CHAMBER_SHAPES,
  CHAMBER_STYLES,
  chamberOpeningLight,
  chamberPaletteTokens,
  clusterDoorwayLoci,
  computeChamberApertures,
  computeChamberBounds,
  computeClusterFootprints,
  computeContactShadows,
  countDistinctDoorways,
  createSpatialChamber,
  MAX_CHAMBER_APERTURES,
  MAX_CHAMBER_FOOTPRINTS,
  MAX_CHAMBER_SHADOWS,
  normalizeChamberStyle,
  type ChamberBody,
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

  it("projects cluster footprints onto the chamber floor shader with zero extra draw calls and caps at 16", () => {
    const clustered: ChamberBody[] = [
      { x: -120, y: 30, z: -60, radius: 34, opacity: 0.94, isCluster: true },
      { x: 110, y: 20, z: 80, radius: 26, opacity: 0.38, isCluster: true },
      { x: 0, y: 12, z: 0, radius: 7, opacity: 0.94 },
      { x: 18, y: 14, z: 12, radius: 7, opacity: 0.94 }
    ];
    const bounds = computeChamberBounds(clustered, "cube")!;
    const footprints = computeClusterFootprints(clustered, bounds);
    // 2 explicit cluster shells + 1 grouped XZ pair of loose spheres = 3 footprints.
    expect(footprints).toHaveLength(3);
    expect(footprints[0].radius).toBeGreaterThanOrEqual(footprints[1].radius);

    // Cap never exceeds MAX_CHAMBER_FOOTPRINTS even with 24 top-level clusters.
    const manyClusters: ChamberBody[] = Array.from({ length: 24 }, (_, i) => ({
      x: (i % 6) * 80, y: 20, z: Math.floor(i / 6) * 80, radius: 20 + (i % 5), opacity: 0.9, isCluster: true
    }));
    const manyBounds = computeChamberBounds(manyClusters, "cube")!;
    expect(computeClusterFootprints(manyClusters, manyBounds).length).toBeLessThanOrEqual(MAX_CHAMBER_FOOTPRINTS);

    // Rendered directly in shellMaterial floor shader -> strictly 4 chamber meshes and <= 4 draw calls.
    const scene = new Scene();
    const chamber = createSpatialChamber(scene, "terrarium", "cube");
    chamber.sync({ bodies: clustered, doorways: [], dimmingActive: false });
    const state = chamber.getState();
    const shell = scene.getObjectByName("Spatial chamber shell") as Mesh;
    const shellMat = shell.material as ShaderMaterial;
    expect(scene.children).toHaveLength(4);
    expect(state.footprintCount).toBe(3);
    expect(state.drawCalls).toBe(2);
    expect(shellMat.uniforms.uFootprintCount.value).toBe(3);
    expect(shellMat.uniforms.uIsDay.value).toBe(1);
    expect(shellMat.fragmentShader).toContain("uFootprints");
    expect(shellMat.fragmentShader).toContain("vWorldPos.xz");
    expect(shellMat.fragmentShader).toContain("uIsDay");
    expect(shellMat.fragmentShader).toContain("densityScale");
    // Palette/sky changes switch uIsDay and uGroundLight cleanly across Night, Day, and Paper while keeping 4 meshes.
    chamber.setPalette(GRAPHITE_VIVID, "moon");
    expect(shellMat.uniforms.uIsDay.value).toBe(0);
    expect(shellMat.uniforms.uGroundLight.value).toBe(0);
    chamber.setPalette(GRAPHITE_VIVID, "sun");
    expect(shellMat.uniforms.uIsDay.value).toBe(1);
    expect(shellMat.uniforms.uGroundLight.value).toBe(0);
    chamber.setPalette(PAPER, "sun");
    expect(shellMat.uniforms.uIsDay.value).toBe(1);
    expect(shellMat.uniforms.uGroundLight.value).toBe(1);
    expect(scene.children).toHaveLength(4);
    chamber.dispose();
  });
});
