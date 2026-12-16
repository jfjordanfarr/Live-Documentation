import { describe, expect, it } from "vitest";

import { GRAPHITE_VIVID, groundKey, MOONLIT_INK, PALETTES, PAPER } from "../palette";
import {
  applySpatialLightingUniforms,
  CLUSTER_EMIT_OPACITY_FLOOR,
  computeClusterLights,
  computeDoorLights,
  createSpatialLightingUniforms,
  defocusTreatmentCode,
  DOOR_BOUNCE_OPACITY_FLOOR,
  externalDoorwayOpeningCount,
  hasExternalDoorway,
  MAX_CLUSTER_LIGHTS,
  MAX_DOOR_LIGHTS,
  MAX_WINDOW_ANCHORS,
  OPTICAL_DEFOCUS_TREATMENTS,
  SPATIAL_LIGHTING_FRAGMENT,
  spatialLightRig,
  uploadClusterLights,
  uploadDoorLights,
  uploadWindowAnchors,
  worldSkyFromDataset,
  type ClusterLightBody,
  type DoorwayLightBody
} from "./forceGraphLighting";

describe("3D spatial perspective lighting (2026-12-07)", () => {
  it("maps html[data-world-sky] to sun or moon cleanly", () => {
    expect(worldSkyFromDataset("dark")).toBe("moon");
    expect(worldSkyFromDataset("light")).toBe("sun");
    expect(worldSkyFromDataset(undefined)).toBe("sun");
    expect(worldSkyFromDataset(null)).toBe("sun");
    expect(worldSkyFromDataset("")).toBe("sun");
  });

  it("identifies non-SQL openings and canonical entries as doorways, keeps SQL basal outside drums, and lights SQL inside drums", () => {
    expect(hasExternalDoorway(undefined)).toBe(false);
    expect(hasExternalDoorway({})).toBe(false);
    expect(hasExternalDoorway({ publicSymbolsExtended: [] })).toBe(false);
    // Shared-library interface with no openings is NOT a doorway.
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "interface", openings: [] }] })).toBe(false);
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "method" }, { kind: "class" }] })).toBe(false);
    // Non-SQL openings (HTTP route, hosted SOAP contract, service address) ARE doorways in every room shape.
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] }] })).toBe(true);
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "class", openings: [{ name: "{urn:hub}IPaymentHub", kind: "service-contract" }] }] })).toBe(true);
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "route" }] })).toBe(true);
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "address" }] })).toBe(true);
    // SQL objects sit on the basal floor and are NOT sunlit doorways in default/cube/tile rooms...
    for (const kind of ["table", "view", "procedure", "sql-function", "sequence", "sql-type"]) {
      expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind }] }), `${kind} default`).toBe(false);
      expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind }] }, { roomShape: "cube" }), `${kind} cube`).toBe(false);
      expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind }] }, { roomShape: "tile" }), `${kind} tile`).toBe(false);
      // ...EXCEPT inside a database "drum", where SQL objects ARE that drum's openings.
      expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind }] }, { roomShape: "drum" }), `${kind} drum`).toBe(true);
    }
    // Attached SQL openings also respect roomShape.
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "class", openings: [{ name: "dbo.Payments", kind: "table" }] }] })).toBe(false);
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "class", openings: [{ name: "dbo.Payments", kind: "table" }] }] }, { roomShape: "drum" })).toBe(true);
    // Runtime execution entries light up as doorways; build-time module exports and tooling/test entries do not.
    for (const reason of ["command", "declared", "program"]) {
      expect(hasExternalDoorway({ entries: [{ reason, command: "live-docs" }] }), `entry ${reason}`).toBe(true);
    }
    for (const reason of ["module", "tooling", "test", "config", ""]) {
      expect(hasExternalDoorway({ entries: [{ reason }] }), `non-door entry ${reason}`).toBe(false);
    }
    // Pure SQL scripts stay basal outside a database drum even if declared as entries.
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "table" }], entries: [{ reason: "declared" }] })).toBe(false);
    expect(hasExternalDoorway({ publicSymbolsExtended: [{ kind: "table" }], entries: [{ reason: "declared" }] }, { roomShape: "drum" })).toBe(true);
  });

  it("derives valid, distinct sun and moon light rigs from every palette without assuming hues", () => {
    const hex = /^#[0-9a-f]{6}$/;
    for (const [name, palette] of Object.entries(PALETTES)) {
      const sun = spatialLightRig(palette, "sun");
      const moon = spatialLightRig(palette, "moon");
      const isLight = groundKey(palette) === "light";
      expect(sun.lightGround, name).toBe(isLight);
      expect(moon.lightGround, name).toBe(isLight);
      expect(sun.stageBounceStrength, name).toBe(isLight ? 1 : 0);
      expect(moon.stageBounceStrength, name).toBe(isLight ? 1 : 0);
      for (const rig of [sun, moon]) {
        for (const colour of [
          rig.clearColor, rig.ambientColor, rig.hemisphereSkyColor, rig.hemisphereGroundColor,
          rig.directionalColor, rig.stageBounceColor, rig.doorwayBeamColor, rig.doorwayWashColor
        ]) {
          expect(colour, `${name} ${rig.sky}`).toMatch(hex);
        }
        expect(rig.hemisphereIntensity).toBeGreaterThan(0);
        expect(rig.directionalIntensity).toBeGreaterThan(0);
        expect(rig.directionalPosition[1]).toBeGreaterThan(0);
      }
      expect(sun.doorwayBeamColor, `${name} sun vs moon beam`).not.toBe(moon.doorwayBeamColor);
      expect(sun.doorwayWashColor, `${name} sun vs moon wash`).not.toBe(moon.doorwayWashColor);
      expect(sun.hemisphereSkyColor, `${name} sun vs moon sky`).not.toBe(moon.hemisphereSkyColor);
      expect(sun.directionalColor, `${name} sun vs moon key`).not.toBe(moon.directionalColor);
    }
    // Paper carries stronger hemisphere stage bounce and lower directional harshness than dark palettes.
    const paperSun = spatialLightRig(PAPER, "sun");
    const graphiteSun = spatialLightRig(GRAPHITE_VIVID, "sun");
    expect(paperSun.hemisphereIntensity).toBeGreaterThan(graphiteSun.hemisphereIntensity);
    expect(paperSun.hemisphereGroundColor).toBe(PAPER.scene.ground);
    expect(paperSun.doorwayBeamColor).not.toBe(graphiteSun.doorwayBeamColor);
  });

  it("extracts up to 6 prominent settled cluster bounce lights, preserving cluster hues and excluding dimmed bodies", () => {
    expect(computeClusterLights([])).toEqual([]);
    // Dimmed bodies at or below CLUSTER_EMIT_OPACITY_FLOOR never emit cluster bounce.
    const allDimmed: ClusterLightBody[] = [
      { x: 0, y: 0, z: 0, radius: 12, r: 0.2, g: 0.6, b: 1, opacity: 0.14 },
      { x: 10, y: 0, z: 0, radius: 12, r: 0.2, g: 0.6, b: 1, opacity: CLUSTER_EMIT_OPACITY_FLOOR }
    ];
    expect(computeClusterLights(allDimmed)).toEqual([]);

    // Two distinct bright clusters + one dimmed cluster: only the two bright clusters emit, each keeping its hue and centroid.
    const clusterA: ClusterLightBody[] = Array.from({ length: 12 }, (_, i) => ({
      x: -300 + (i % 4) * 8, y: Math.floor(i / 4) * 8, z: 0, radius: 8,
      r: 0.02, g: 0.30, b: 0.96, opacity: 0.94
    }));
    const clusterB: ClusterLightBody[] = Array.from({ length: 8 }, (_, i) => ({
      x: 320 + (i % 4) * 8, y: Math.floor(i / 4) * 8, z: 40, radius: 7,
      r: 0.72, g: 0.16, b: 0.85, opacity: 0.94
    }));
    const dimmedCluster: ClusterLightBody[] = Array.from({ length: 15 }, (_, i) => ({
      x: 0, y: 400 + i * 4, z: 0, radius: 10,
      r: 0.9, g: 0.9, b: 0.1, opacity: 0.14
    }));
    const lights = computeClusterLights([...clusterA, ...clusterB, ...dimmedCluster]);
    expect(lights).toHaveLength(2);
    // Heavier blue cluster ranks first; purple cluster ranks second; dimmed yellow cluster is absent.
    expect(lights[0].x).toBeLessThan(-250);
    expect(lights[0].b).toBeGreaterThan(lights[0].r * 4);
    expect(lights[1].x).toBeGreaterThan(280);
    expect(lights[1].r).toBeGreaterThan(0.5);
    expect(lights[1].b).toBeGreaterThan(0.6);
    expect(lights[0].intensity).toBeGreaterThan(lights[1].intensity);

    // Deterministic under shuffled input order.
    const reversed = computeClusterLights([...dimmedCluster, ...clusterB.slice().reverse(), ...clusterA.slice().reverse()]);
    expect(reversed).toHaveLength(lights.length);
    for (let i = 0; i < lights.length; i++) {
      expect(reversed[i].x).toBeCloseTo(lights[i].x, 5);
      expect(reversed[i].y).toBeCloseTo(lights[i].y, 5);
      expect(reversed[i].z).toBeCloseTo(lights[i].z, 5);
      expect(reversed[i].intensity).toBeCloseTo(lights[i].intensity, 5);
    }

    // Never exceeds MAX_CLUSTER_LIGHTS even with 12 widely separated clusters.
    const manyClusters: ClusterLightBody[] = Array.from({ length: 12 }, (_, idx) => ({
      x: (idx % 4) * 500, y: Math.floor(idx / 4) * 500, z: (idx % 3) * 400,
      radius: 10 + (idx % 3), r: 0.3, g: 0.6, b: 0.9, opacity: 0.94
    }));
    expect(computeClusterLights(manyClusters).length).toBeLessThanOrEqual(MAX_CLUSTER_LIGHTS);
  });

  it("uploads cluster lights on dark grounds and disables them cleanly on light grounds (Paper)", () => {
    const uniforms = createSpatialLightingUniforms();
    const lights = computeClusterLights([
      { x: -200, y: 0, z: 0, radius: 10, r: 0.1, g: 0.5, b: 0.95, opacity: 0.94 },
      { x: 200, y: 0, z: 0, radius: 8, r: 0.8, g: 0.2, b: 0.6, opacity: 0.94 }
    ]);

    const darkRig = applySpatialLightingUniforms(uniforms, MOONLIT_INK, "moon");
    uploadClusterLights(uniforms, lights, darkRig.lightGround);
    expect(uniforms.uGroundLight.value).toBe(0);
    expect(uniforms.uStageBounce.value).toBe(0);
    expect(uniforms.uClusterCount.value).toBe(2);
    expect(uniforms.uClusterPosRad.value[0].x).toBeCloseTo(-200, 4);
    expect(uniforms.uClusterColInt.value[0].w).toBeGreaterThan(0);
    expect(uniforms.uClusterColInt.value[2].w).toBe(0);

    // Switching to Paper zeros cluster bounce and activates warm stage bounce.
    const lightRig = applySpatialLightingUniforms(uniforms, PAPER, "sun");
    uploadClusterLights(uniforms, lights, lightRig.lightGround);
    expect(uniforms.uGroundLight.value).toBe(1);
    expect(uniforms.uStageBounce.value).toBe(1);
    expect(uniforms.uClusterCount.value).toBe(0);
  });

  it("gates both cluster bounce and doorway illumination behind the opacity dimming ramp and leaves hollow outlines unlit", () => {
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("if (vHollow <= 0.5)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("smoothstep(0.35, 0.85, vSpatialOpacity)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("(dot(spNormal, spL) + 0.35) / 1.35");
  });

  it("preserves ink body chroma on light-ground Paper doorways via a restrained crown crescent and crisp catchlight", () => {
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("spCrownCrescent");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("spCrispSpec");
    expect(SPATIAL_LIGHTING_FRAGMENT).not.toContain("0.64 * spApical");
  });

  it("counts distinct served openings per file without collapsing multi-route controllers into one opening", () => {
    expect(externalDoorwayOpeningCount(undefined)).toBe(0);
    expect(externalDoorwayOpeningCount({ publicSymbolsExtended: [{ kind: "interface", openings: [] }] })).toBe(0);
    // Multi-route controller (GET + POST on one file) reports 2 openings rather than collapsing to 1.
    expect(externalDoorwayOpeningCount({
      publicSymbolsExtended: [
        { kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] },
        { kind: "method", openings: [{ name: "GET api/payments/{paymentId}", kind: "route" }] }
      ]
    })).toBe(2);
    // Duplicate route declaration on the same file deduplicates cleanly.
    expect(externalDoorwayOpeningCount({
      publicSymbolsExtended: [
        { kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] },
        { kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] }
      ]
    })).toBe(1);
    // SQL scripts count 0 in cube/tile rooms and their actual opening count inside a drum.
    const sqlNode = { publicSymbolsExtended: [{ kind: "table" }, { kind: "procedure" }] };
    expect(externalDoorwayOpeningCount(sqlNode, { roomShape: "cube" })).toBe(0);
    expect(externalDoorwayOpeningCount(sqlNode, { roomShape: "drum" })).toBe(2);
  });

  it("computes local fluorescent doorway bounce emitters decoupled from rest-frontier dimming, invariant to hover shifts, and capped at 8", () => {
    expect(computeDoorLights([], GRAPHITE_VIVID, "sun")).toEqual([]);
    // Hover-isolated clutter (<= 0.20) emits nothing, while resting frontier shell doorways (~0.3116) DO emit!
    const restFrontierShellDoor: DoorwayLightBody = {
      x: 120, y: 30, z: -20, radius: 6, r: 0.05, g: 0.35, b: 0.95, opacity: 0.3116
    };
    const hoverIsolatedDoor: DoorwayLightBody = {
      x: -200, y: 10, z: 0, radius: 6, r: 0.05, g: 0.35, b: 0.95, opacity: DOOR_BOUNCE_OPACITY_FLOOR
    };
    const lights = computeDoorLights([restFrontierShellDoor, hoverIsolatedDoor], GRAPHITE_VIVID, "sun");
    expect(lights).toHaveLength(1);
    expect(lights[0].x).toBeCloseTo(120, 4);
    expect(lights[0].intensity).toBeGreaterThan(0.4);
    expect(lights[0].radius).toBeGreaterThanOrEqual(16);
    expect(lights[0].radius).toBeLessThanOrEqual(76);

    // Hovering one member of a two-door local cluster never shifts its centroid.
    const restPair: DoorwayLightBody[] = [
      { x: 0, y: 0, z: 0, radius: 6, r: 0.1, g: 0.4, b: 0.9, opacity: 0.3116 },
      { x: 10, y: 0, z: 0, radius: 6, r: 0.1, g: 0.4, b: 0.9, opacity: 0.3116 }
    ];
    const hoveredPair: DoorwayLightBody[] = [
      { ...restPair[0], opacity: 0.94 },
      restPair[1]
    ];
    const restCluster = computeDoorLights(restPair, GRAPHITE_VIVID, "sun");
    const hoverCluster = computeDoorLights(hoveredPair, GRAPHITE_VIVID, "sun");
    expect(restCluster).toHaveLength(1);
    expect(hoverCluster).toHaveLength(1);
    expect(hoverCluster[0].x).toBeCloseTo(restCluster[0].x, 5);
    expect(hoverCluster[0].intensity).toBeGreaterThan(restCluster[0].intensity);

    // Paper keeps doorway bounce restrained relative to dark palettes; moon hue differs from sun.
    const paperLights = computeDoorLights([restFrontierShellDoor], PAPER, "sun");
    const moonLights = computeDoorLights([restFrontierShellDoor], MOONLIT_INK, "moon");
    expect(paperLights[0].intensity).toBeLessThan(lights[0].intensity);
    expect(moonLights[0].b).toBeGreaterThan(lights[0].b);

    // Never exceeds MAX_DOOR_LIGHTS even with 16 spread-out doorways.
    const many = Array.from({ length: 16 }, (_, i) => ({
      x: (i % 4) * 200, y: Math.floor(i / 4) * 200, z: 0, radius: 6, r: 0.2, g: 0.5, b: 0.9, opacity: 0.94
    }));
    expect(computeDoorLights(many, GRAPHITE_VIVID, "sun").length).toBeLessThanOrEqual(MAX_DOOR_LIGHTS);

    // Uniform uploads & defocus mode helpers behave cleanly.
    const uniforms = createSpatialLightingUniforms();
    uploadDoorLights(uniforms, lights, true);
    expect(uniforms.uDoorLightCount.value).toBe(1);
    expect(uniforms.uDoorLightPosRad.value[0].x).toBeCloseTo(120, 4);
    uploadDoorLights(uniforms, lights, false);
    expect(uniforms.uDoorLightCount.value).toBe(0);
    expect(uniforms.uDoorLightColInt.value[0].w).toBe(0);

    const anchors = Array.from({ length: MAX_WINDOW_ANCHORS + 4 }, (_, i) => ({ x: i * 10, y: 50, z: -100 }));
    uploadWindowAnchors(uniforms, anchors);
    expect(uniforms.uWindowCount.value).toBe(MAX_WINDOW_ANCHORS);
    expect(uniforms.uWindowPos.value[3].x).toBe(30);

    expect(OPTICAL_DEFOCUS_TREATMENTS).toEqual(["clear", "frost", "dof", "dof-pure", "original"]);
    expect(OPTICAL_DEFOCUS_TREATMENTS.map(defocusTreatmentCode)).toEqual([0, 1, 2, 4, 3]);
  });

  it("includes continuous window-anchor aiming, dim-receiver rest crown lift, neighbor bounce with olive-drab guard, and switchable defocus modes including pure-optical DoF", () => {
    expect(DOOR_BOUNCE_OPACITY_FLOOR).toBe(0.20);
    expect(MAX_DOOR_LIGHTS).toBe(8);
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("uWindowPos");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("normalize(spBestToWin) * 0.85 + spSkyDir * 0.15");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("1.0 - smoothstep(0.34, 0.45, vSpatialOpacity)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("mix(0.84, 1.00, spDimReceiver)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("mix(0.62, 0.74, spDimReceiver)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("uDoorLightPosRad");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("spGreenDom");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("uDefocusMode");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("uFocusPass");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("smoothstep(0.08, 0.32, vSpatialOpacity)");
    // Pure-optical DoF separates spOriginal (3) from spDofPure (4), keeps full physical opacity with near-lens calm,
    // skips Step 5 desaturation/dimming, and gently lifts bounce visibility while keeping Paper cap <= 0.28.
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("bool spOriginal = uDefocusMode > 2.5 && uDefocusMode < 3.5;");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("bool spDofPure = uDefocusMode > 3.5;");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("0.92 * spVisGate * spLensCalm");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("if (!spOriginal && !spDofPure && uDimmingActive > 0.5 && vSpatialOpacity < uFocusCutoff)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("clamp(length(spCleanLight) * 0.30 * spRimLift * spBounceRecv * spEmitterDamp, 0.0, 0.28)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("1.22 * spRimLift * spBounceRecv * spEmitterDamp");
  });

  it("keeps dimmed unfocused doorways and clusters physically emitting in pure-optical DoF mode", () => {
    const dimmedDoor = { x: 100, y: 20, z: -40, radius: 6, r: 0.2, g: 0.6, b: 0.9, opacity: 0.14 };
    const invisibleDoor = { x: -100, y: 20, z: -40, radius: 6, r: 0.2, g: 0.6, b: 0.9, opacity: 0.005 };
    expect(computeDoorLights([dimmedDoor, invisibleDoor], GRAPHITE_VIVID, "sun")).toEqual([]);
    const pureDoors = computeDoorLights([dimmedDoor, invisibleDoor], GRAPHITE_VIVID, "sun", MAX_DOOR_LIGHTS, { pureOptical: true });
    expect(pureDoors).toHaveLength(1);
    expect(pureDoors[0].x).toBeCloseTo(100, 4);
    expect(pureDoors[0].intensity).toBeGreaterThan(0.8);

    const dimmedCluster = [
      { x: 50, y: 10, z: 20, radius: 6, r: 0.1, g: 0.5, b: 0.9, opacity: 0.14 },
      { x: 58, y: 12, z: 24, radius: 6, r: 0.1, g: 0.5, b: 0.9, opacity: 0.14 }
    ];
    expect(computeClusterLights(dimmedCluster)).toEqual([]);
    const pureClusters = computeClusterLights(dimmedCluster, 6, { pureOptical: true });
    expect(pureClusters).toHaveLength(1);
    expect(pureClusters[0].intensity).toBeGreaterThan(0.5);
  });
});
