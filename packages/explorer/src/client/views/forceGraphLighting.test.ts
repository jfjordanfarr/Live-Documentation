import { describe, expect, it } from "vitest";

import { GRAPHITE_VIVID, groundKey, MOONLIT_INK, PALETTES, PAPER } from "../palette";
import {
  applySpatialLightingUniforms,
  CLUSTER_EMIT_OPACITY_FLOOR,
  computeClusterLights,
  createSpatialLightingUniforms,
  hasExternalDoorway,
  MAX_CLUSTER_LIGHTS,
  SPATIAL_LIGHTING_FRAGMENT,
  spatialLightRig,
  uploadClusterLights,
  worldSkyFromDataset,
  type ClusterLightBody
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
});
