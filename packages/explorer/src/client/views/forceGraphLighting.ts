/**
 * Low-cost 3D spatial perspective lighting:
 *
 * 1. **Architectural 3-light rig (`spatialLightRig`)**: replaces flat overhead-only lighting with an angled overhead
 *    `DirectionalLight`, a `HemisphereLight` (sky + stage bounce), and tuned `AmbientLight` derived exclusively from
 *    `activePalette()` and the active World Map sky (`sun` vs. `moon`). Zero hardcoded hues.
 * 2. **Paper / light-ground stage bounce (`SPATIAL_LIGHTING_FRAGMENT`)**: on light palettes (`groundKey === "light"`),
 *    dark ink spheres absorb multiplicative Lambertian light and would otherwise read as stark phase-contrast cutouts
 *    against the bright backdrop. Soft grazing Fresnel stage reflection, underside stage bounce, and a broad studio
 *    softbox sheen wrap the surrounding paper light onto dark spheres while keeping every kind's hue distinct.
 * 3. **Continuous World Map sky doorway illumination**: spheres serving external World Map openings (`hasExternalDoorway`,
 *    matching 2D's `isSymbolDoorway` rule) catch direct window light oriented toward their actual wall aperture anchor
 *    (`uWindowPos`), falling back cleanly to the sky vector when the chamber is off. Physical visibility is separated from
 *    resting frontier dimming so doorways inside unhovered resting frontier shells stay visibly sunlit while hover/path
 *    isolation still calms unrelated clutter.
 * 4. **The room's own light (`roomLight.ts`)**: worked out once at rest and read by every material from two small
 *    3D textures (`ROOM_LIGHT_PARS`). On a light ground there is none: that palette is a drawing, for paper.
 *
 * Pure module: no DOM.
 */

import { Color, Data3DTexture, DataUtils, HalfFloatType, LinearFilter, RGBAFormat, Vector3 } from "three";

import { OPENING_KINDS, SQL_OBJECT_KINDS } from "@live-documentation/engine/live-docs/openings";

import {
  hasExternalRuntimeDoorway,
  isSymbolOpeningDoorway,
  runtimeEntriesOf,
  type DoorwayCandidateEntry,
  type DoorwayCandidateNode,
  type DoorwayCandidateSymbol
} from "../../shared/graph";
import { channels, groundKey, type Palette } from "../palette";
import { ROOM_CELLS, sunWay, type ChamberShape, type RoomLight, type RoomWindow } from "./roomLight";

export type { DoorwayCandidateEntry, DoorwayCandidateNode, DoorwayCandidateSymbol };

/** Whether the World Map sky above the 3D Local Map shines daytime sunlight or nighttime moonlight. */
export type WorldSky = "sun" | "moon";

/** Maximum number of wall-aperture world anchors uploaded for directional doorway catchlights. */
export const MAX_WINDOW_ANCHORS = 12;

/** Default opacity split separating out-of-focus context (`< cutoff`) from crisp foreground (`>= cutoff`). */
export const DEFAULT_FOCUS_CUTOFF = 0.45;

/** Translate the document's `data-world-sky` attribute (`"dark"` vs. `"light"`/absent) into a `WorldSky`. */
export function worldSkyFromDataset(value: string | undefined | null): WorldSky {
  return value === "dark" ? "moon" : "sun";
}

/** Context options for {@link hasExternalDoorway}. */
export interface ExternalDoorwayOptions {
  /** World Map room shape primitive; inside a database `"drum"`, SQL objects act as the drum's exterior openings. */
  roomShape?: ChamberShape;
}

/**
 * Whether a node carries at least one exterior runtime World Map doorway (shared single-source predicate):
 * - Non-SQL served `openings` (`route`, hosted `service-contract`, hosted `address`, or non-SQL attached openings).
 * - Runtime execution `entries` (`reason` in `"command" | "program" | "declared"` — never build-time `"module"` exports).
 * - Database objects (`SQL_OBJECT_KINDS`: tables, views, procedures, functions, sequences, SQL types) return `false`
 *   in regular service/library rooms because SQL foundations sit at the basal floor, EXCEPT when `roomShape === "drum"`
 *   (inside a database drum piece, its SQL tables/procedures ARE that drum's exterior openings).
 */
export function hasExternalDoorway(
  node: DoorwayCandidateNode | undefined,
  options?: ExternalDoorwayOptions
): boolean {
  return hasExternalRuntimeDoorway(node, { includeSql: options?.roomShape === "drum" });
}

/** Whether a node serves at least one symbol opening (used when detecting outgoing cross-room calls to remote openings). */
export function hasServedOpening(
  node: DoorwayCandidateNode | undefined,
  includeSql = true
): boolean {
  const symbols = node?.publicSymbolsExtended;
  if (!symbols?.length) return false;
  for (let i = 0; i < symbols.length; i++) {
    if (isSymbolOpeningDoorway(symbols[i], includeSql)) return true;
  }
  return false;
}

/**
 * Count the actual distinct served exterior openings and runtime entries on a node, rather than collapsing
 * multiple served routes on one controller (such as `GET` + `POST` on `PaymentsController.cs`) into `1`.
 * Guaranteed to be `> 0` if and only if {@link hasExternalDoorway} returns `true`.
 */
export function externalDoorwayOpeningCount(
  node: DoorwayCandidateNode | undefined,
  options?: ExternalDoorwayOptions
): number {
  if (!node) return 0;
  const includeSql = options?.roomShape === "drum";
  const symbols = node.publicSymbolsExtended;
  const seenOpenings = new Set<string>();
  let hasSql = false;
  if (symbols?.length) {
    for (let i = 0; i < symbols.length; i++) {
      const sym = symbols[i];
      if (!sym) continue;
      if (sym.openings && sym.openings.length > 0) {
        for (let j = 0; j < sym.openings.length; j++) {
          const opening = sym.openings[j];
          const kind = typeof opening === "object" && opening !== null && "kind" in opening
            ? (opening as { kind?: unknown }).kind
            : undefined;
          const name = typeof opening === "object" && opening !== null && "name" in opening
            ? (opening as { name?: unknown }).name
            : undefined;
          if (typeof kind === "string" && SQL_OBJECT_KINDS.has(kind)) {
            if (!includeSql) {
              hasSql = true;
              continue;
            }
          }
          seenOpenings.add(`${typeof kind === "string" ? kind : "opening"}:${typeof name === "string" && name.length > 0 ? name : `${i}:${j}`}`);
        }
        continue;
      }
      if (sym.kind !== undefined && OPENING_KINDS.has(sym.kind)) {
        if (SQL_OBJECT_KINDS.has(sym.kind) && !includeSql) {
          hasSql = true;
          continue;
        }
        seenOpenings.add(`sym:${sym.kind}:${i}`);
      }
    }
  }
  if (seenOpenings.size > 0) return seenOpenings.size;
  if (hasSql && !includeSql) return 0;
  const entries = runtimeEntriesOf(node.entries);
  if (entries.length === 0) return 0;
  const seenEntries = new Set<string>();
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    seenEntries.add(`${e.reason ?? ""}:${e.command ?? ""}:${e.symbol ?? i}`);
  }
  return seenEntries.size;
}

/** Blend two `#rrggbb` palette colours in sRGB space and return a `#rrggbb` string. */
export function blendHex(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const ca = channels(a), cb = channels(b);
  return `#${ca.map((v, i) => Math.round(v + (cb[i] - v) * clamped).toString(16).padStart(2, "0")).join("")}`;
}

/** Scene light rig parameters derived strictly from the active palette and World Map sky. */
export interface SpatialLightRig {
  lightGround: boolean;
  sky: WorldSky;
  /** Round the graph where there is no room. */
  clearColor: string;
  /** Round a room: what stands round the board, so that one comes in from the same world. */
  aroundRoom: string;
  ambientColor: string;
  ambientIntensity: number;
  hemisphereSkyColor: string;
  hemisphereGroundColor: string;
  hemisphereIntensity: number;
  directionalColor: string;
  directionalIntensity: number;
  /** World-space position of the overhead key directional light (angled slightly front-left, predominantly `+Y`). */
  directionalPosition: readonly [number, number, number];
  /** Stage bounce colour for light-ground wrap/Fresnel sheen (`scene.ground` lifted gently toward `scene.labelGround`). */
  stageBounceColor: string;
  /** Strength of light-ground stage bounce sheen (0 on dark grounds, positive on light grounds). */
  stageBounceStrength: number;
  /** What stands outside the windows: the board by day, and the moon's light, dimmer, by night. */
  outsideColor: string;
  outsideStrength: number;
  /** Doorway apical beam colour for the active World Map sky. */
  doorwayBeamColor: string;
  /** Doorway soft wash colour for the active World Map sky. */
  doorwayWashColor: string;
}

/**
 * Compute the 3D scene's Three.js light rig and shader lighting tokens from the active palette and World Map sky.
 * Every hue is read strictly from `palette` (never hardcoded).
 */
export function spatialLightRig(palette: Palette, sky: WorldSky): SpatialLightRig {
  const lightGround = groundKey(palette) === "light";
  const door = palette.doorway[sky];
  const { scene } = palette;
  if (lightGround) {
    return {
      lightGround: true,
      sky,
      clearColor: scene.ground,
      aroundRoom: scene.ground,
      ambientColor: scene.ambientLight,
      ambientIntensity: 0.42 * Math.PI,
      hemisphereSkyColor: blendHex(scene.directionalLight, door.wash, 0.14),
      hemisphereGroundColor: scene.ground,
      hemisphereIntensity: 0.70 * Math.PI,
      directionalColor: blendHex(scene.directionalLight, door.beam, 0.10),
      directionalIntensity: 0.58 * Math.PI,
      directionalPosition: [-0.38, 0.86, 0.48],
      stageBounceColor: blendHex(scene.ground, scene.labelGround, 0.35),
      stageBounceStrength: 1.0,
      outsideColor: palette.world.light.board,
      outsideStrength: 0,
      doorwayBeamColor: door.beam,
      doorwayWashColor: door.wash
    };
  }
  return {
    lightGround: false,
    sky,
    clearColor: scene.ground,
    aroundRoom: (sky === "sun" ? palette.world.light : palette.world.dark).page,
    ambientColor: scene.ambientLight,
    ambientIntensity: 0.34 * Math.PI,
    hemisphereSkyColor: blendHex(scene.directionalLight, door.wash, 0.16),
    hemisphereGroundColor: blendHex(scene.ground, scene.skinShine, 0.30),
    hemisphereIntensity: 0.30 * Math.PI,
    directionalColor: blendHex(scene.directionalLight, door.beam, 0.14),
    directionalIntensity: 0.96 * Math.PI,
    directionalPosition: [-0.38, 0.86, 0.48],
    stageBounceColor: scene.ground,
    stageBounceStrength: 0.0,
    // By day the light indoors is the board's, a little warmed by the sun that comes with it; files keep their colours in it.
    outsideColor: sky === "sun" ? blendHex(palette.world.light.board, door.beam, 0.10) : door.beam,
    outsideStrength: sky === "sun" ? 1 : 0.42,
    doorwayBeamColor: door.beam,
    doorwayWashColor: door.wash
  };
}

/** Shared shader uniforms consumed identically by `ContainedSphereMaterial`, `MeshLambertMaterial`, wrappers, balloons, and membranes. */
export interface SpatialLightingUniforms {
  uGroundLight: { value: number };
  uStageBounce: { value: number };
  uStageColor: { value: Color };
  uDoorwayBeam: { value: Color };
  uDoorwayWash: { value: Color };
  uKeyLightDir: { value: Vector3 };
  /** 1 while the room has a light of its own, 0 on a light ground and without a room. */
  uRoomLit: { value: number };
  /** The room's light taken all together, by which lines gain what the walls behind them gain. */
  uRoomMean: { value: number };
  uRoomFill: { value: Data3DTexture };
  uRoomLean: { value: Data3DTexture };
  uRoomMin: { value: Vector3 };
  uRoomSize: { value: Vector3 };
  uWindowCount: { value: number };
  uWindowPos: { value: Vector3[] };
  /** The way into the room from each window, the way its sun takes, and half its width and height. */
  uWindowIn: { value: Vector3[] };
  uWindowSun: { value: Vector3[] };
  uWindowHalf: { value: Vector3[] };
  uDimmingActive: { value: number };
  uFocusCutoff: { value: number };
}

/** What a material needs to read the room's light, shared by reference with every other. */
export function roomLightUniforms(shared: SpatialLightingUniforms): Pick<SpatialLightingUniforms, "uRoomLit" | "uRoomFill" | "uRoomLean" | "uRoomMin" | "uRoomSize"> {
  const { uRoomLit, uRoomFill, uRoomLean, uRoomMin, uRoomSize } = shared;
  return { uRoomLit, uRoomFill, uRoomLean, uRoomMin, uRoomSize };
}

/** One of the two small 3D pictures a room's light is kept in. */
function roomTexture(): Data3DTexture {
  const [width, height, depth] = ROOM_CELLS;
  const texture = new Data3DTexture(new Uint16Array(4 * width * height * depth), width, height, depth);
  texture.format = RGBAFormat;
  texture.type = HalfFloatType;
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Allocate one shared set of lighting uniforms for all sphere, shell, balloon, and membrane materials in a spatial scene. */
export function createSpatialLightingUniforms(): SpatialLightingUniforms {
  return {
    uGroundLight: { value: 0 },
    uStageBounce: { value: 0 },
    uStageColor: { value: new Color() },
    uDoorwayBeam: { value: new Color() },
    uDoorwayWash: { value: new Color() },
    uKeyLightDir: { value: new Vector3(-0.38, 0.86, 0.48).normalize() },
    uRoomLit: { value: 0 },
    uRoomMean: { value: 0 },
    uRoomFill: { value: roomTexture() },
    uRoomLean: { value: roomTexture() },
    uRoomMin: { value: new Vector3() },
    uRoomSize: { value: new Vector3(1, 1, 1) },
    uWindowCount: { value: 0 },
    uWindowPos: { value: Array.from({ length: MAX_WINDOW_ANCHORS }, () => new Vector3(0, 1, 0)) },
    uWindowIn: { value: Array.from({ length: MAX_WINDOW_ANCHORS }, () => new Vector3(1, 0, 0)) },
    uWindowSun: { value: Array.from({ length: MAX_WINDOW_ANCHORS }, () => new Vector3(0, -1, 0)) },
    uWindowHalf: { value: Array.from({ length: MAX_WINDOW_ANCHORS }, () => new Vector3(1, 1, 0)) },
    uDimmingActive: { value: 0 },
    uFocusCutoff: { value: DEFAULT_FOCUS_CUTOFF }
  };
}

/** Update palette- and sky-dependent lighting uniforms in linear light space. */
export function applySpatialLightingUniforms(uniforms: SpatialLightingUniforms, palette: Palette, sky: WorldSky): SpatialLightRig {
  const rig = spatialLightRig(palette, sky);
  uniforms.uGroundLight.value = rig.lightGround ? 1 : 0;
  uniforms.uStageBounce.value = rig.stageBounceStrength;
  uniforms.uStageColor.value.set(rig.stageBounceColor);
  uniforms.uDoorwayBeam.value.set(rig.doorwayBeamColor);
  uniforms.uDoorwayWash.value.set(rig.doorwayWashColor);
  uniforms.uKeyLightDir.value.set(rig.directionalPosition[0], rig.directionalPosition[1], rig.directionalPosition[2]).normalize();
  if (rig.lightGround) uniforms.uRoomLit.value = uniforms.uRoomMean.value = 0;
  return rig;
}

/** Give every material the light of the room, or none where there is no room or the ground is light. */
export function uploadRoomLight(uniforms: SpatialLightingUniforms, light: RoomLight | null): void {
  uniforms.uRoomLit.value = light && uniforms.uGroundLight.value < 0.5 ? 1 : 0;
  let sum = 0;
  if (uniforms.uRoomLit.value > 0) for (let i = 0; i < light!.fill.length; i += 4) sum += light!.fill[i + 1];
  uniforms.uRoomMean.value = light ? 4 * sum / light.fill.length : 0;
  if (!light) return;
  uniforms.uRoomMin.value.set(...light.min);
  uniforms.uRoomSize.value.set(...light.size);
  for (const [texture, values] of [[uniforms.uRoomFill.value, light.fill], [uniforms.uRoomLean.value, light.lean]] as const) {
    const halves = texture.image.data as Uint16Array;
    for (let i = 0; i < values.length; i++) halves[i] = DataUtils.toHalfFloat(values[i]);
    texture.needsUpdate = true;
  }
}

/** Where the windows are, so that a file that carries an opening faces its own and the sun lands where it falls. */
export function uploadWindows(uniforms: SpatialLightingUniforms, windows: readonly RoomWindow[]): void {
  const count = Math.min(MAX_WINDOW_ANCHORS, windows.length);
  uniforms.uWindowCount.value = count;
  for (let i = 0; i < count; i++) {
    const { anchor, normal, width, height } = windows[i];
    uniforms.uWindowPos.value[i].set(...anchor);
    uniforms.uWindowIn.value[i].set(...normal);
    uniforms.uWindowSun.value[i].set(...sunWay(windows[i]));
    uniforms.uWindowHalf.value[i].set(0.5 * width, 0.5 * height, 0);
  }
}

/**
 * The room's light, looked up in the vertex shader: at the middle of a file, and at each corner of a skin's or a
 * wall's mesh. It is smooth, so that is as good as asking at every pixel, and a page drawn without a graphics card
 * does not pay for it at every pixel.
 */
export const ROOM_LIGHT_VERTEX_PARS = `
precision highp sampler3D;
uniform float uRoomLit;
uniform sampler3D uRoomFill;
uniform sampler3D uRoomLean;
uniform vec3 uRoomMin;
uniform vec3 uRoomSize;
varying vec3 vRoomFill;
varying vec3 vRoomLean;
void roomAt(vec3 place) {
  vec3 at = clamp((place - uRoomMin) / uRoomSize, 0.0, 1.0);
  vRoomFill = uRoomLit > 0.5 ? texture(uRoomFill, at).rgb : vec3(0.0);
  vRoomLean = uRoomLit > 0.5 ? texture(uRoomLean, at).xyz : vec3(0.0);
}`;

/** What of it falls on a surface that faces a way (world space). \`turn\` is how much the way matters: all of it on a file, a little on a wall. */
export const ROOM_LIGHT_PARS = `
uniform float uRoomLit;
varying vec3 vRoomFill;
varying vec3 vRoomLean;
vec3 roomLight(vec3 facing, float turn) {
  return vRoomFill * max(0.14, 1.0 + 1.9 * turn * dot(vRoomLean, facing));
}`;

/** Vertex shader declarations for per-instance doorway illumination. */
export const SPATIAL_LIGHTING_VERTEX_PARS = `
attribute float spatialDoorway;
varying float vDoorway;
${ROOM_LIGHT_VERTEX_PARS}`;

/** Vertex shader hand-off for per-instance doorway illumination. */
export const SPATIAL_LIGHTING_VERTEX = `
vDoorway = spatialDoorway;
roomAt((modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz);`;

/** Fragment shader uniform and varying declarations shared by `ContainedSphereMaterial` and `MeshLambertMaterial`. */
export const SPATIAL_LIGHTING_FRAGMENT_PARS = `
uniform float uGroundLight;
uniform float uStageBounce;
uniform vec3 uStageColor;
uniform vec3 uDoorwayBeam;
uniform vec3 uDoorwayWash;
uniform vec3 uKeyLightDir;
${ROOM_LIGHT_PARS}
uniform int uWindowCount;
uniform vec3 uWindowPos[${MAX_WINDOW_ANCHORS}];
uniform float uDimmingActive;
uniform float uFocusCutoff;
varying float vDoorway;`;

/** How much of the fixed light stays where a room has its own, and how strongly the room's falls on a file. */
const ROOM_KEPT = 0.62, ROOM_ON_FILES = 1.5;

/**
 * Fragment shader spatial perspective lighting, evaluated in linear light right before `MARBLE_SHINE`,
 * `HOLLOW_SPHERE_FRAGMENT`, and `CHANGED_RIM_FRAGMENT` so hollow outlines stay unlit and history/doc rims stay crisp.
 *
 * Uses Three's view-space `normal`, `vViewPosition` (`-fragViewPos`), and `viewMatrix` so analytic per-sample
 * `ContainedSphereMaterial` spheres and native `MeshLambertMaterial` spheres shade identically.
 */
export const SPATIAL_LIGHTING_FRAGMENT = `
if (vHollow <= 0.5) {
  vec3 spNormal = normalize(normal);
  vec3 spViewDir = normalize(vViewPosition);
  vec3 spFragView = -vViewPosition;
  float spNdotV = clamp(dot(spNormal, spViewDir), 0.0, 1.0);
  float spDimGate = smoothstep(0.35, 0.85, vSpatialOpacity);
  vec3 spUpView = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
  vec3 spKeyView = normalize((viewMatrix * vec4(uKeyLightDir, 0.0)).xyz);

  // 1. Light-ground (Paper) stage bounce: wrap the bright surrounding paper light onto dark spheres via
  //    energy-conserving dielectric Fresnel sheen, underside paper bounce, and a broad studio softbox highlight.
  if (uGroundLight > 0.5 && uStageBounce > 0.001) {
    float spPaperGate = smoothstep(0.18, 0.85, vSpatialOpacity);
    float spFresnel = pow(1.0 - spNdotV, 2.1);
    float spWorldY = dot(spNormal, spUpView);
    float spUnderBounce = smoothstep(0.38, -0.82, spWorldY);
    vec3 spKeyHalf = normalize(spKeyView + spViewDir);
    float spSoftbox = pow(max(dot(spNormal, spKeyHalf), 0.0), 12.0) * smoothstep(-0.20, 0.75, dot(spNormal, spKeyView));
    float spAlbedoLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    float spDarkLift = 1.0 - smoothstep(0.02, 0.14, spAlbedoLum);
    outgoingLight *= (1.0 + 0.45 * spDarkLift * uStageBounce * spPaperGate);
    float spEnvMix = clamp((0.02 + 0.045 * spDarkLift + (0.18 + 0.14 * spDarkLift) * spFresnel + (0.04 + 0.07 * spDarkLift) * spUnderBounce) * uStageBounce * spPaperGate, 0.0, 0.42);
    outgoingLight = mix(outgoingLight, uStageColor, spEnvMix);
    outgoingLight += mix(uStageColor, uDoorwayWash, 0.12) * ((0.055 + 0.085 * spDarkLift) * spSoftbox * uStageBounce * spPaperGate);
  } else if (spDimGate > 0.001) {
    // Broad restrained directional highlight on dark-ground spheres to pair with a readable shadow hemisphere.
    vec3 spDarkHalf = normalize(spKeyView + spViewDir);
    float spBroadSpec = pow(max(dot(spNormal, spDarkHalf), 0.0), 10.0) * smoothstep(-0.20, 0.72, dot(spNormal, spKeyView));
    outgoingLight += mix(vec3(1.0), diffuseColor.rgb, 0.35) * (0.11 * spBroadSpec * spDimGate);
  }

  // 2. The room's own light, from where the windows are and from what they light.
  if (uRoomLit > 0.5) {
    vec3 spRoom = roomLight(spNormal * mat3(viewMatrix), 1.0);
    outgoingLight = outgoingLight * ${ROOM_KEPT.toFixed(2)} + mix(vec3(dot(diffuseColor.rgb, vec3(0.333))), diffuseColor.rgb, 0.86) * spRoom * (${ROOM_ON_FILES.toFixed(2)} * mix(0.35, 1.0, spDimGate));
  }

  // 3. World Map sky doorway illumination: spheres serving external openings catch direct window light pointed
  //    toward their actual wall aperture anchor (falling back to overhead sky when chamber is off or in original mode).
  //    Physical visibility is separated from resting frontier dimming so unhovered resting doorways inside frontier
  //    shells remain visibly sunlit while hover-isolated clutter still quiets down cleanly.
  if (vDoorway > 0.5) {
    float spDimReceiver = 1.0 - smoothstep(0.34, 0.45, vSpatialOpacity);
    float spDoorFloor = mix(0.84, 1.00, spDimReceiver);
    float spDoorGate = smoothstep(0.14, 0.28, vSpatialOpacity) * mix(spDoorFloor, 1.0, smoothstep(0.30, 0.82, vSpatialOpacity));
    if (spDoorGate > 0.001) {
      vec3 spSkyDir = normalize(spUpView * 0.86 + spKeyView * 0.14);
      if (uWindowCount > 0) {
        float spBestWinDistSq = 1e18;
        vec3 spBestToWin = vec3(0.0);
        for (int wi = 0; wi < ${MAX_WINDOW_ANCHORS}; wi++) {
          if (wi >= uWindowCount) break;
          vec3 spWinView = (viewMatrix * vec4(uWindowPos[wi], 1.0)).xyz;
          vec3 spToWin = spWinView - spFragView;
          float spWD2 = dot(spToWin, spToWin);
          if (spWD2 < spBestWinDistSq) {
            spBestWinDistSq = spWD2;
            spBestToWin = spToWin;
          }
        }
        if (spBestWinDistSq > 0.01 && spBestWinDistSq < 1e17) {
          spSkyDir = normalize(normalize(spBestToWin) * 0.85 + spSkyDir * 0.15);
        }
      }
      float spNdotSky = dot(spNormal, spSkyDir);
      float spApical = smoothstep(-0.15, 0.84, spNdotSky);
      vec3 spSkyHalf = normalize(spSkyDir + spViewDir);
      float spSkySpec = pow(max(dot(spNormal, spSkyHalf), 0.0), 20.0) * smoothstep(-0.05, 0.55, spNdotSky);
      float spCrownRim = pow(1.0 - spNdotV, 2.0) * smoothstep(0.06, 0.72, spNdotSky);
      if (uGroundLight > 0.5) {
        // On Paper, keep ink hue unmistakable: crisp window-facing crown crescent + tight catchlight,
        // lifting the crescent subtly on dim rest receivers (< 0.45) while keeping full-opacity hover untouched.
        vec3 spPaperSun = mix(uStageColor, uDoorwayWash, 0.44);
        vec3 spPaperRim = mix(uDoorwayBeam, uDoorwayWash, 0.52);
        float spGentleApical = pow(spApical, 1.85) * 0.19;
        float spCrownCrescent = pow(1.0 - spNdotV, 2.05) * smoothstep(0.12, 0.84, spNdotSky);
        float spPaperCrescentMax = uStageBounce > 0.5
          ? mix(0.62, 0.74, spDimReceiver)
          : 0.62;
        float spCrispSpec = pow(max(dot(spNormal, spSkyHalf), 0.0), 28.0) * smoothstep(0.06, 0.65, spNdotSky);
        outgoingLight = mix(outgoingLight, spPaperSun, spGentleApical * spDoorGate);
        outgoingLight = mix(outgoingLight, spPaperRim, clamp(spCrownCrescent * spPaperCrescentMax, 0.0, spPaperCrescentMax) * spDoorGate);
        outgoingLight += mix(uStageColor, uDoorwayWash, 0.55) * (0.44 * spCrispSpec * spDoorGate);
      } else {
        vec3 spDoorCrown = mix(uDoorwayWash, uDoorwayBeam, 0.40);
        float spCapWeight = clamp((0.82 * spApical + 0.32 * spCrownRim) * spDoorGate, 0.0, 0.92);
        outgoingLight = mix(min(outgoingLight, vec3(0.95)), spDoorCrown * 1.08, spCapWeight);
        outgoingLight += uDoorwayBeam * (0.34 * spSkySpec * spDoorGate);
      }
    }
  }

  // 4. Clear glass: what is not in question keeps a crisp edge and loses a little contrast and colour.
  if (uDimmingActive > 0.5 && vSpatialOpacity < uFocusCutoff) {
    float spUnrelated = 1.0 - smoothstep(0.34, uFocusCutoff + 0.05, vSpatialOpacity);
    float spCompress = spUnrelated * mix(1.0, 0.30, step(0.5, vDoorway));
    float spLum = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
    outgoingLight = mix(outgoingLight, vec3(spLum), 0.26 * spCompress);
    outgoingLight = mix(outgoingLight, mix(vec3(spLum), uStageColor, uGroundLight * 0.20), 0.10 * spCompress);
  }
}`;
