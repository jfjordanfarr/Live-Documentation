import { DataUtils } from "three";
import { describe, expect, it } from "vitest";

import { GRAPHITE_VIVID, groundKey, MOONLIT_INK, PALETTES, PAPER } from "../palette";
import {
  applySpatialLightingUniforms,
  createSpatialLightingUniforms,
  externalDoorwayOpeningCount,
  hasExternalDoorway,
  MAX_WINDOW_ANCHORS,
  SPATIAL_LIGHTING_FRAGMENT,
  spatialLightRig,
  uploadRoomLight,
  uploadWindows,
  worldSkyFromDataset
} from "./forceGraphLighting";
import { ROOM_CELLS, type RoomLight, type RoomWindow } from "./roomLight";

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

  it("hands the room's light to every material on a dark ground, and none on paper", () => {
    const uniforms = createSpatialLightingUniforms(), places = ROOM_CELLS[0] * ROOM_CELLS[1] * ROOM_CELLS[2];
    const light: RoomLight = { min: [-10, 0, -20], size: [20, 30, 40], cells: ROOM_CELLS, fill: new Float32Array(4 * places).fill(0.5), lean: new Float32Array(4 * places) };
    applySpatialLightingUniforms(uniforms, MOONLIT_INK, "moon");
    uploadRoomLight(uniforms, light);
    expect(uniforms.uRoomLit.value).toBe(1);
    expect(uniforms.uRoomMean.value).toBeCloseTo(0.5, 6);
    expect(uniforms.uRoomMin.value.toArray()).toEqual([-10, 0, -20]);
    expect((uniforms.uRoomFill.value.image.data as Uint16Array)[0]).toBe(DataUtils.toHalfFloat(0.5));
    uploadRoomLight(uniforms, null);
    expect(uniforms.uRoomLit.value).toBe(0);
    expect(uniforms.uRoomMean.value).toBe(0);

    uploadRoomLight(uniforms, light);
    applySpatialLightingUniforms(uniforms, PAPER, "sun");
    expect(uniforms.uRoomLit.value).toBe(0);
    uploadRoomLight(uniforms, light);
    expect(uniforms.uRoomLit.value).toBe(0);
    expect(uniforms.uRoomMean.value).toBe(0);
  });

  it("stands a room in what stands round the board, light by day and dark by night", () => {
    for (const [name, palette] of Object.entries(PALETTES)) {
      if (groundKey(palette) === "light") { expect(spatialLightRig(palette, "sun").aroundRoom, name).toBe(palette.scene.ground); continue; }
      const day = spatialLightRig(palette, "sun"), night = spatialLightRig(palette, "moon");
      expect(day.aroundRoom, name).toBe(palette.world.light.page);
      expect(night.aroundRoom, name).toBe(palette.world.dark.page);
      expect(night.outsideStrength, name).toBeLessThan(0.6 * day.outsideStrength);
    }
  });

  it("leaves hollow outlines unlit and gates what a dimmed file takes", () => {
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("if (vHollow <= 0.5)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("smoothstep(0.35, 0.85, vSpatialOpacity)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("roomLight(spNormal * mat3(viewMatrix), 1.0)");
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

  it("tells every material where the windows are and which way their sun falls, up to as many as it can hold", () => {
    const uniforms = createSpatialLightingUniforms();
    const windows = Array.from({ length: MAX_WINDOW_ANCHORS + 4 }, (_, i): RoomWindow => ({ anchor: [i * 10, 50, -100], normal: [0, 0, 1], target: [i * 10, 10, -70], width: 20, height: 30, count: 1 }));
    uploadWindows(uniforms, windows);
    expect(uniforms.uWindowCount.value).toBe(MAX_WINDOW_ANCHORS);
    expect(uniforms.uWindowPos.value[3].x).toBe(30);
    expect(uniforms.uWindowSun.value[3].toArray().map(value => Number(value.toFixed(6)))).toEqual([0, -0.8, 0.6]);
    expect(uniforms.uWindowHalf.value[3].toArray()).toEqual([10, 15, 0]);
  });

  it("includes continuous window-anchor aiming, dim-receiver rest crown lift", () => {
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("uWindowPos");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("normalize(spBestToWin) * 0.85 + spSkyDir * 0.15");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("1.0 - smoothstep(0.34, 0.45, vSpatialOpacity)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("mix(0.84, 1.00, spDimReceiver)");
    expect(SPATIAL_LIGHTING_FRAGMENT).toContain("mix(0.62, 0.74, spDimReceiver)");
  });
});
