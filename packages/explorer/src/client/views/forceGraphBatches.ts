/**
 * Packs the 3D Local Map's spheres, round-capped wires, citation arrows,
 * frontier and backing rings, and translucent wrappers into shared GPU instance
 * buffers.
 *
 * Reads mutable layout coordinates once per frame into contiguous typed arrays,
 * depth-sorts transparent passes in place, and reuses the uploaded matrices for
 * raycast picking and frozen perspective-transition capture.
 */

import { BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color, ConeGeometry, DataTexture, DoubleSide, DynamicDrawUsage, FloatType, FrontSide, Frustum, InstancedBufferAttribute, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NearestFilter, PlaneGeometry, Points, Quaternion, RGBAFormat, RingGeometry, ShaderMaterial, Sphere, SphereGeometry, Vector2, Vector3, Vector4, type Camera, type Intersection, type Raycaster, type Scene, type WebGLRenderer } from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { LineSegmentsGeometry } from "three/addons/lines/LineSegmentsGeometry.js";

import { activePalette, marblesDrawn, unitChannels } from "../palette";
import type { SpatialLayout } from "../types";
import { CHANGED_RIM_FRAGMENT, containedSpherePrimitive, ContainedSphereMaterial, HOLLOW_SPHERE_FRAGMENT } from "./containedSphere";
import { MARBLE_COLOUR, MARBLE_FRAGMENT_PARS, MARBLE_SHINE, MARBLE_VERTEX, MARBLE_VERTEX_PARS, type Marble } from "./forceGraphAppearance";
import { BACKING_GAP_LINES, BACKING_GLOW_LINES, backingLine, backingRingCode, backingStrength, NO_BACKING, type SphereBacking } from "./forceGraphBackingMarks";
import type { ChamberBody, ChamberDoorwayPoint, ChamberSceneInput } from "./forceGraphChamber";
import { createClouds, type Leaning } from "./forceGraphClouds";
import type { Placed, SpatialNode } from "./forceGraphLayout";
import {
  applySpatialLightingUniforms,
  computeClusterLights,
  computeDoorLights,
  createSpatialLightingUniforms,
  defocusTreatmentCode,
  DOOR_BOUNCE_MEMBRANE_UNIFORMS_PARS,
  DOOR_BOUNCE_OPACITY_FLOOR,
  externalDoorwayOpeningCount,
  MAX_DOOR_LIGHTS,
  SPATIAL_LIGHTING_FRAGMENT,
  SPATIAL_LIGHTING_FRAGMENT_PARS,
  SPATIAL_LIGHTING_VERTEX,
  SPATIAL_LIGHTING_VERTEX_PARS,
  spatialLightRig,
  uploadClusterLights,
  uploadDoorLights,
  uploadWindowAnchors,
  type ChamberShape,
  type ClusterBounceLight,
  type ClusterLightBody,
  type DoorwayBounceLight,
  type DoorwayCandidateNode,
  type DoorwayLightBody,
  type OpticalDefocusTreatment,
  type SpatialLightingUniforms,
  type WindowAnchorPoint,
  type WorldSky
} from "./forceGraphLighting";
import { collectMembraneGroups, membranePaletteTokens, OUTER_SKIN_AREA_END, OUTER_SKIN_AREA_START, OUTER_SKIN_MAX_ATTENUATION, type MembraneCollectLink, type MembraneCollectNode, type MembraneSceneInput } from "./forceGraphMembranes";
import { clipSpatialWireDepth, pickSpatialWire, spatialSizeScale } from "./forceGraphSizing";
import { computeKindWeights, hullExit, mergeWrappers, unitChamberSdf, wrapperAt, type ChamberSdfMesh, type GroupWrappers, type VeiledBagContents, type WrapperGeometry, type WrapperHull } from "./forceGraphWrappers";
import type { FrozenBodyMesh, FrozenBodyUnit, FrozenSpatialBody } from "./perspectiveBodies";

/** Default independent frostedness for veiled concave electron-density leaf chambers (2026-12-06; concave SDF 2026-12-14). */
export const DEFAULT_VEIL_FROST = 0.65;

/** The outer edge of a frontier ring, in its sphere's drawn-radius units. */
export const SPATIAL_RING_OUTER_RADIUS = 1.6;

/** The endpoints already resolved by the graph feed. */
export interface SpatialDrawLink<N> { source: string | N; target: string | N }

/** A stable datum-to-buffer binding for picking; its slot follows the uploaded depth order. */
export interface SpatialDrawEntry<T> {
  data: T;
  slot: number;
  enabled: boolean;
  order: number;
}

/** Geometry shares a GPU batch; numeric working arrays keep preparation independent of graph-object shapes. */
export interface SpatialDrawBatch<T> {
  mesh: InstancedMesh<BufferGeometry, MeshLambertMaterial | MeshBasicMaterial | LineMaterial | ShaderMaterial>;
  entries: SpatialDrawEntry<T>[];
  ordered: number[];
  visible: number[];
  unseen: number[];
  depths: Float64Array;
  serials: Float64Array;
  /** RGB, alpha and physical radius or wire width, in membership order. */
  appearance: Float64Array;
  enabled: Uint8Array;
  capacity: number;
  /**
   * A batch of spheres that may be drawn as marbles (2026-11-17): each sphere's glass, its two veins' shares, its seed
   * and whether it is a marble, seven values in membership order; absent for a batch that draws none.
   */
  marbles?: Float64Array;
  /**
   * The rim each sphere carries this frame, two values a sphere in membership order, present on sphere batches: the rim,
   * 0 none, 1 the history's change rim (2026-11-24), 2 plus its line's width in CSS pixels for the documentation's
   * (2026-11-27); and the documentation's rim's strength by the sphere's size on screen (`CHANGED_RIM_FRAGMENT`).
   */
  changed?: Float32Array;
  /** Whether each sphere draws as a hollow outline (unsupported files, 2026-12-05), in membership order. */
  hollow?: Uint8Array;
  /** Whether each sphere carries an external World Map doorway (2026-12-07), in membership order. */
  doorway?: Uint8Array;
  /** Distinct exterior opening count carried by each doorway sphere, in membership order. */
  doorwayOpenings?: Uint16Array;
  /** Whether each instance is exempt from distant aerial-perspective depth fog (2026-11-25), in membership order. */
  fogExempt?: Uint8Array;
}

/** The values a marble carries to its sphere's shaders, after its glass's three channels: its two shares, its seed, and one for a marble. */
const MARBLE_VALUES = 7;

/** A mesh sphere's own point, handed to the fragment for the marble's pattern; compiled, as the marble's chunks are, only while marbles are drawn. */
const MARBLE_LOCAL_PARS = "#ifdef MARBLES\nvarying vec3 vMarbleLocal;\n#endif";

/** Values with visual meaning, supplied by the view without involving the force model. */
export interface SpatialDrawStyle<N, L> {
  radius: (node: N) => number;
  nodeColor: (node: N) => string;
  linkColor: (link: L) => string;
  linkWidth: (link: L) => number;
  linkVisible: (link: L) => boolean;
  arrowLength: (link: L) => number;
  /** The colour of the ring around a sphere that has more behind it, or null for no ring (2026-11-02). */
  ring: (node: N) => string | null;
  /**
   * The marble a sphere is drawn as, or null for a plain sphere (the marble trial, 2026-11-17): its colour (`nodeColor`)
   * is then its far tint, and its glass and veins are drawn on it at close range.
   */
  marble?: (node: N) => Marble | null;
  /** Whether a sphere wears the history change rim in `history.changed` (2026-11-24). */
  changed?: (node: N) => boolean;
  /** Whether a sphere draws as a hollow outline rather than a solid ball (unsupported files, 2026-12-05). */
  hollow?: (node: N) => boolean;
  /** Whether a sphere carries an external World Map doorway (defaults to reading `node.publicSymbolsExtended`, 2026-12-07). */
  doorway?: (node: N) => boolean;
  /** Distinct exterior opening count carried by a sphere (defaults to `externalDoorwayOpeningCount`). */
  doorwayOpenings?: (node: N) => number;
  /**
   * The marks of its backing a sphere wears (the trial of 2026-11-27, `forceGraphBackingMarks.ts`): the documentation's rim
   * on its silhouette, drawn unless it wears the history's, and its rings outside it, held in pixels on screen and drawn
   * only on a sphere large enough on screen to carry them, at the weight and strength its size gives them (`backingLine`,
   * `backingStrength`). None when absent.
   */
  backing?: (node: N) => SphereBacking;
  /** How many files use a file, which its cloud shows, wherever it is drawn (`forceGraphClouds.ts`). None when absent. */
  leaning?: (id: string) => Leaning | undefined;
  /** Whether a sphere stays at full colour and contrast regardless of camera depth (2026-11-25). */
  fogExempt?: (node: N) => boolean;
  /** Whether a wire stays at full colour and contrast regardless of camera depth (2026-11-25). */
  linkFogExempt?: (link: L) => boolean;
  /**
   * Whether a node is drawn as a sphere (every node, unless said): a directory shell is drawn as its wrapper alone
   * (2026-11-05), its radius kept for its wires, which end at its body rather than at a sphere drawn under the zoom's resistance.
   */
  sphere?: (node: N) => boolean;
}

/**
 * How the wrapped groups are drawn this frame (2026-11-05): each wrapper's opacity, as its seed's, and the growth of one
 * bursting open; the seed under the pointer or keyboard focus, whose wrapper the cloud with a rim outlines; and the
 * seeds bursting open, drawn but no longer picked.
 */
export interface SpatialWrapperStyle {
  alpha: (seed: string) => number;
  scale: (seed: string) => number;
  hovered: string | null;
  popping: ReadonlySet<string>;
  /**
   * How the skin itself carries the step of the history shown (2026-11-11), apart from what it shows within it: lit when
   * it is the innermost thing drawn for a change, and the share of its alpha it keeps where the mode dims. Plain when absent.
   */
  skin?: (seed: string) => { lit: boolean; alpha: number };
}

/** A skin that carries no step of the history. */
const PLAIN_SKIN = { lit: false, alpha: 1 } as const;

/**
 * One unit a wrapper shows within its skin (2026-11-06), relative to its centre: a file, drawn as a sphere in its colour
 * at the size a sphere draws, never past the room it keeps, or a subdirectory's balloon, drawn at its body's size in the
 * skin's look.
 */
export interface SpatialWrapperUnit {
  id: string;
  kind: "file" | "directory";
  x: number;
  y: number;
  z: number;
  radius: number;
  reach: number;
  color?: string;
  /** The inner bubble a unit stands in, and how many bubbles deep it stands. */
  parent?: string;
  depth?: number;
  /** A bubble whose files are not drawn, which is drawn veiled so that it never looks as if it held few (2026-11-06, second round). */
  veiled?: boolean;
  /**
   * Under the step of the history shown (2026-11-11): a bubble lit as the innermost thing drawn for a change, in the skin's
   * own look, and a bubble's own share of its alpha, lower where the mode dims one holding no change. A file's dot carries
   * the step in its `color`, alpha included, as a sphere's colour does.
   */
  lit?: boolean;
  alpha?: number;
  /** A file drawn as a marble (2026-11-17), its `color` then its far tint, as a sphere's is. */
  marble?: Marble;
  /** An unsupported file drawn as a hollow outline cell inside a shell (2026-12-05). */
  hollow?: boolean;
  /** Whether a file inside a shell serves an external World Map doorway (2026-12-07). */
  doorway?: boolean;
  /** Distinct exterior opening count carried by a doorway file inside a shell (defaults to 1 when `doorway` is true). */
  openingCount?: number;
  /** Semantic `#rrggbb` tint for dark-ground cluster bounce emitters, derived from `activePalette().kind` (2026-12-06). */
  veilTint?: string;
  /** Hidden interior dot summary for spatially localized 3D kind-density veiled leaf weights (2026-12-06; 3D SDF 2026-12-14). */
  veilContents?: VeiledBagContents;
  /** Cached bottom-up concave electron-density SDF mesh for this nested directory or veiled leaf chamber (2026-12-14). */
  chamber?: ChamberSdfMesh;
}

/** Live world-space geometry of one drawn interior file sphere inside a closed shell, used by In-Place Interior Peek. */
export interface DrawnUnitFileInfo {
  seed: string;
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  alpha: number;
  doorway: boolean;
  hollow: boolean;
}

/** One pooled live wire segment drawn from an active interior peek file to a sibling or external target. */
export interface SpatialPeekWire {
  ax: number;
  ay: number;
  az: number;
  ar: number;
  bx: number;
  by: number;
  bz: number;
  br: number;
  color: string;
  /** Optional target-end colour for role-gradient segments (`offers` / `uses`); defaults to `color`. */
  colorEnd?: string;
  width: number;
  opacity: number;
  internal: boolean;
}

/** A visible wire end on a sphere rim, in world coordinates. */
export interface FocusedWireEndpoint extends Placed {
  role: "offers" | "uses";
  /** Optional visual emphasis in `[0, 1]` (defaults to `1`); competing glyphs fade while hovering one focused wire. */
  opacity?: number;
}

/** One depth-tested point per port. The role stroke has a page-coloured keyline on both edges. */
function focusedPorts(scene: Scene, onChange?: () => void) {
  const offers = new Color(), uses = new Color(), page = new Color();
  const recolour = (): void => {
    const palette = activePalette();
    offers.set(palette.role.offers);
    uses.set(palette.role.uses);
    page.set(palette.ground.page);
  };
  recolour();
  const ratio = { value: 1 };
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, toneMapped: false,
    uniforms: { uOffers: { value: offers }, uUses: { value: uses }, uPage: { value: page }, uRatio: ratio },
    vertexShader: `
      attribute float offer;
      attribute float emphasis;
      varying float vOffer;
      varying float vEmphasis;
      uniform float uRatio;
      void main() {
        vOffer = offer;
        vEmphasis = emphasis;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = 10.0 * uRatio;
      }`,
    fragmentShader: `
      varying float vOffer;
      varying float vEmphasis;
      uniform vec3 uOffers, uUses, uPage;
      void main() {
        vec2 p = abs(gl_PointCoord - 0.5) * 10.0;
        float d = mix(length(p), max(p.x, p.y), vOffer);
        float edge = abs(d - 3.2);
        float aa = max(0.01, 0.5 * fwidth(d));
        float alpha = (1.0 - smoothstep(1.65 - aa, 1.65 + aa, edge)) * clamp(vEmphasis, 0.0, 1.0);
        if (alpha <= 0.0) discard;
        float stroke = 1.0 - smoothstep(1.05 - aa, 1.05 + aa, edge);
        gl_FragColor = vec4(mix(uPage, mix(uUses, uOffers, vOffer), stroke), alpha);
        #include <colorspace_fragment>
      }`
  });
  const points = new Points(new BufferGeometry(), material);
  points.name = "Spatial focused ports";
  points.geometry.setDrawRange(0, 0);
  points.visible = points.frustumCulled = false;
  points.renderOrder = 13;
  points.raycast = () => {};
  points.onBeforeRender = renderer => { ratio.value = renderer.getPixelRatio(); };

  // Compare at buffer precision so repeated projections of a stationary selection leave the renderer idle.
  function setFocusedEndpoints(ends: readonly FocusedWireEndpoint[]): void {
    const count = ends.length;
    let changed = count !== points.geometry.drawRange.count;
    if (!count) {
      points.visible = false;
      points.geometry.setDrawRange(0, 0);
      if (changed) onChange?.();
      return;
    }
    if (count > (points.geometry.attributes.position?.count ?? 0)) {
      const capacity = 2 ** Math.ceil(Math.log2(count));
      points.geometry.dispose();
      points.geometry = new BufferGeometry()
        .setAttribute("position", new BufferAttribute(new Float32Array(3 * capacity), 3).setUsage(DynamicDrawUsage))
        .setAttribute("offer", new BufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage))
        .setAttribute("emphasis", new BufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage));
    }
    const { position, offer, emphasis } = points.geometry.attributes;
    for (let i = 0; i < count; i++) {
      const { x, y, z, role, opacity } = ends[i];
      const square = role === "offers" ? 1 : 0;
      const op = opacity === undefined ? 1 : Math.max(0, Math.min(1, opacity));
      if (position.getX(i) === Math.fround(x) && position.getY(i) === Math.fround(y) &&
          position.getZ(i) === Math.fround(z) && offer.getX(i) === square &&
          emphasis.getX(i) === Math.fround(op)) continue;
      changed = true;
      position.setXYZ(i, x, y, z);
      offer.setX(i, square);
      emphasis.setX(i, op);
    }
    if (changed) {
      position.needsUpdate = offer.needsUpdate = emphasis.needsUpdate = true;
      points.geometry.setDrawRange(0, count);
      if (!points.parent) scene.add(points);
      points.visible = true;
      onChange?.();
    }
  }
  return { points, recolour, setFocusedEndpoints, dispose(): void {
    points.removeFromParent();
    points.geometry.dispose();
    material.dispose();
  } };
}

/** Return from the overview to a file's own radius without zoom resistance. */
export function overviewRadius(base: number, cap: number, distance: number, arrival: number): number {
  if (!Number.isFinite(arrival)) return Math.min(base, cap);
  const t = Math.min(1, Math.max(0, (distance / Math.max(1, arrival) - .25) / .45));
  return base + (Math.min(base, cap) - base) * t*t*(3 - 2*t);
}

/** Pack documented nodes and wires straight into three instance buffers; camera changes never build scene proxies. */
export function createSpatialBuffers<N extends SpatialNode, L extends SpatialDrawLink<N>>(scene: Scene, style: SpatialDrawStyle<N, L>, renderer?: WebGLRenderer, onPortsChanged?: () => void) {
  const ports = focusedPorts(scene, onPortsChanged);
  // The spheres' linear-light uniforms shared by every sphere material (marbles' two roles, the history change rim and
  // the documentation's rim), converted from sRGB by Three's `Color.set` and updated from the palette in force (`recolour`).
  const sphereColours = { uMarbleOffers: { value: new Color() }, uMarbleUses: { value: new Color() }, uChanged: { value: new Color() }, uDocumented: { value: new Color() } };
  // The backing rings' two colours (2026-11-27), as the skins' are: their own channels, which an unlit shader writes as they are.
  const backingColours = { uTests: { value: new Vector3() }, uDocs: { value: new Vector3() } };
  // Aerial-perspective depth fog uniforms for free spheres and wires (`nodes`, `lines`, 2026-11-25): blends distant
  // non-exempt geometry gently toward `scene.ground`, with light-ground wire clarity calibration (2026-12-07).
  const fogUniforms = { uSceneGround: { value: new Color() }, uFogNear: { value: 900 }, uFogFar: { value: 2850 }, uGroundLight: { value: 0 } };
  // Spatial perspective lighting uniforms shared by free spheres and contained shell files (2026-12-07):
  // Paper stage-bounce sheen, World Map sky doorway apical catchlight, and dark-ground cluster bounce emitters.
  const lightingUniforms = createSpatialLightingUniforms();
  let worldSky: WorldSky = "sun";
  let roomShape: ChamberShape = "cube";
  let defocusTreatment: OpticalDefocusTreatment = "clear";
  let neighborBounceEnabled = true;
  let attentionIsolatedState = false;
  let sceneHasDefocusedContext = false;
  let explicitClusterLights: readonly ClusterBounceLight[] | null = null;
  let computedClusterLights: ClusterBounceLight[] = [];
  let computedDoorLights: DoorwayBounceLight[] = [];
  let lightRevision = 0;
  let lastLightSignature = "";
  let lastLightComputeAt = -Infinity;
  let clusterLightsPending = false;
  let lastDoorLightSignature = "";
  let lastDoorLightComputeAt = -Infinity;
  let doorLightsPending = false;
  let lastWindowCount = 0;
  let lastLightGround = false;
  let lastChamberSignature = "";
  let membraneDataRevision = 0;
  let lastMembraneEnabledNodes = 0;
  let lastMembranePosHash = 0;
  let lastMembraneRadHash = 0;
  let lastMembraneFlowLinks = 0;
  let lastMembraneFlowLinkHash = 0;
  let lastUnitDoorways: ChamberDoorwayPoint[] = [];
  let lastUnitDoorLightBodies: DoorwayLightBody[] = [];
  let lastWrapperBodies: Array<ChamberBody & { seed: string }> = [];
  let hoveredUnitId: string | null = null;
  let selectedUnitId: string | null = null;
  let lastDrawnUnitFiles: DrawnUnitFileInfo[] = [];
  const paintSpheres = (): void => {
    const palette = activePalette();
    const { role, history, scene: scenePalette, hasTests, hasDocs } = palette;
    sphereColours.uMarbleOffers.value.set(role.offers);
    sphereColours.uMarbleUses.value.set(role.uses);
    sphereColours.uChanged.value.set(history.changed);
    sphereColours.uDocumented.value.set(hasDocs.mark);
    backingColours.uTests.value.set(...unitChannels(hasTests.mark));
    backingColours.uDocs.value.set(...unitChannels(hasDocs.mark));
    fogUniforms.uSceneGround.value.set(scenePalette.ground);
    const rig = applySpatialLightingUniforms(lightingUniforms, palette, worldSky);
    fogUniforms.uGroundLight.value = rig.lightGround ? 1 : 0;
    lastLightGround = rig.lightGround;
    uploadClusterLights(lightingUniforms, explicitClusterLights ?? computedClusterLights, rig.lightGround);
    lastDoorLightSignature = "";
    lastDoorLightComputeAt = -Infinity;
  };
  paintSpheres();
  /**
   * A transparent instanced material whose alpha each instance carries; a lit one that `marbled` may draw its spheres as
   * marbles (2026-11-17), draws the history change rim in `uChanged` (2026-11-24), and evaluates shared spatial
   * perspective lighting (`SPATIAL_LIGHTING_FRAGMENT`, 2026-12-07). When `fogged`, distant non-exempt spheres gently
   * recede toward `uSceneGround` for aerial-perspective depth cues (2026-11-25).
   */
  const alphaMaterial = (lit = true, marbled = false, fogged = false): MeshLambertMaterial | MeshBasicMaterial => {
    const material = lit ? new MeshLambertMaterial({ transparent: true }) : new MeshBasicMaterial({ transparent: true, depthWrite: false });
    const spatialLit = lit && marbled;
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute float spatialOpacity;\nvarying float vSpatialOpacity;\nvarying float vViewDepth;${marbled ? `\nattribute vec2 spatialChanged;\nattribute float spatialHollow;\nvarying vec2 vChanged;\nvarying float vHollow;${spatialLit ? SPATIAL_LIGHTING_VERTEX_PARS : ""}${MARBLE_VERTEX_PARS}\n${MARBLE_LOCAL_PARS}` : ""}${fogged ? "\nattribute float spatialFogExempt;\nvarying float vFogExempt;" : ""}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvSpatialOpacity = spatialOpacity;${marbled ? `\nvChanged = spatialChanged;\nvHollow = spatialHollow;${spatialLit ? SPATIAL_LIGHTING_VERTEX : ""}${MARBLE_VERTEX}\n#ifdef MARBLES\nvMarbleLocal = position;\n#endif` : ""}${fogged ? "\nvFogExempt = spatialFogExempt;" : ""}`)
        .replace("#include <project_vertex>", "#include <project_vertex>\nvViewDepth = -mvPosition.z;");
      const focusPars = spatialLit ? "" : "\nuniform float uFocusPass;\nuniform float uFocusCutoff;";
      const focusGate = spatialLit ? "" : "\nif (uFocusPass > 0.5) { bool spInFocus = vSpatialOpacity >= uFocusCutoff; if (uFocusPass < 1.5 && spInFocus) discard; if (uFocusPass > 1.5 && !spInFocus) discard; }";
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying float vSpatialOpacity;\nvarying float vViewDepth;${focusPars}${marbled ? `\nuniform vec3 uChanged;\nuniform vec3 uDocumented;\nvarying vec2 vChanged;\nvarying float vHollow;${spatialLit ? SPATIAL_LIGHTING_FRAGMENT_PARS : ""}${MARBLE_FRAGMENT_PARS}\n${MARBLE_LOCAL_PARS}\n#define MARBLE_LOCAL normalize(vMarbleLocal)` : ""}${fogged ? "\nuniform vec3 uSceneGround;\nuniform float uFogNear;\nuniform float uFogFar;\nvarying float vFogExempt;" : ""}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\ndiffuseColor.a *= vSpatialOpacity;${marbled ? MARBLE_COLOUR : ""}`);
      const fogFragment = fogged
        ? "\nfloat fogFactor = (1.0 - vFogExempt) * clamp((vViewDepth - uFogNear) / max(1.0, uFogFar - uFogNear), 0.0, 1.0) * 0.52;\noutgoingLight = mix(outgoingLight, uSceneGround, fogFactor);"
        : "";
      shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `${focusGate}${marbled ? `${spatialLit ? SPATIAL_LIGHTING_FRAGMENT : ""}${MARBLE_SHINE}${HOLLOW_SPHERE_FRAGMENT}${CHANGED_RIM_FRAGMENT}` : ""}${fogFragment}\n#include <opaque_fragment>`);
      if (marbled) Object.assign(shader.uniforms, sphereColours);
      if (spatialLit) Object.assign(shader.uniforms, lightingUniforms);
      else {
        shader.uniforms.uFocusPass = lightingUniforms.uFocusPass;
        shader.uniforms.uFocusCutoff = lightingUniforms.uFocusCutoff;
      }
      if (fogged) Object.assign(shader.uniforms, fogUniforms);
    };
    material.customProgramCacheKey = () => `spatial-instance-alpha-${lit ? "lit" : "flat"}${marbled ? "-marbled-rims-hollow" : ""}${spatialLit ? "-spatial-lit-v2" : "-focus-gate"}${fogged ? "-fog" : ""}`;
    return material;
  };
  /** A marbled mesh's two instance attributes beside its colour: each marble's glass, and its veins (`MARBLE_VALUES`). */
  const marbleAttributes = (geometry: BufferGeometry, capacity: number): void => {
    geometry.setAttribute("spatialMarbleGlass", new InstancedBufferAttribute(new Float32Array(3 * capacity), 3).setUsage(DynamicDrawUsage));
    geometry.setAttribute("spatialMarbleVeins", new InstancedBufferAttribute(new Float32Array(4 * capacity), 4).setUsage(DynamicDrawUsage));
  };
  /** Write a marble's seven values, or none, into a marbled mesh's attributes at a slot. */
  const writeMarble = (geometry: BufferGeometry, slot: number, values: ArrayLike<number>, at: number): void => {
    const glass = geometry.getAttribute("spatialMarbleGlass").array as Float32Array, veins = geometry.getAttribute("spatialMarbleVeins").array as Float32Array;
    glass[3 * slot] = values[at]; glass[3 * slot + 1] = values[at + 1]; glass[3 * slot + 2] = values[at + 2];
    veins[4 * slot] = values[at + 3]; veins[4 * slot + 1] = values[at + 4]; veins[4 * slot + 2] = values[at + 5]; veins[4 * slot + 3] = values[at + 6];
  };
  const markMarbles = (geometry: BufferGeometry): void => {
    geometry.getAttribute("spatialMarbleGlass").needsUpdate = true; geometry.getAttribute("spatialMarbleVeins").needsUpdate = true;
  };
  /** Give a batch room for `capacity` instances: its matrices, colours, alphas and widths, afresh. */
  const allocate = <T>(batch: SpatialDrawBatch<T>, capacity: number): void => {
    const mesh = batch.mesh;
    if (batch.capacity) { mesh.dispose(); mesh.geometry.dispose(); }
    batch.capacity = capacity;
    const matrices = new Float32Array(16 * batch.capacity);
    for (let i = 0; i < matrices.length; i += 16) matrices[i] = matrices[i + 5] = matrices[i + 10] = matrices[i + 15] = 1;
    mesh.instanceMatrix = new InstancedBufferAttribute(matrices, 16).setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(3 * batch.capacity), 3).setUsage(DynamicDrawUsage);
    mesh.geometry.setAttribute("spatialOpacity", new InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(DynamicDrawUsage));
    if (mesh.material instanceof LineMaterial) {
      mesh.geometry.setAttribute("spatialWidth", new InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(DynamicDrawUsage));
    }
    if (batch.marbles) { marbleAttributes(mesh.geometry, batch.capacity); batch.marbles = new Float64Array(MARBLE_VALUES * batch.capacity); }
    if (batch.changed) { mesh.geometry.setAttribute("spatialChanged", new InstancedBufferAttribute(new Float32Array(2 * batch.capacity), 2).setUsage(DynamicDrawUsage)); batch.changed = new Float32Array(2 * batch.capacity); }
    if (batch.hollow) { mesh.geometry.setAttribute("spatialHollow", new InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(DynamicDrawUsage)); batch.hollow = new Uint8Array(batch.capacity); }
    if (batch.doorway) {
      mesh.geometry.setAttribute("spatialDoorway", new InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(DynamicDrawUsage));
      batch.doorway = new Uint8Array(batch.capacity);
      batch.doorwayOpenings = new Uint16Array(batch.capacity);
    }
    // A backing ring's code, its line's width, its sphere's radius on screen and its strength (2026-11-27).
    if (mesh.geometry.getAttribute("spatialBacking")) mesh.geometry.setAttribute("spatialBacking", new InstancedBufferAttribute(new Float32Array(4 * batch.capacity), 4).setUsage(DynamicDrawUsage));
    if (batch.fogExempt) { mesh.geometry.setAttribute("spatialFogExempt", new InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(DynamicDrawUsage)); batch.fogExempt = new Uint8Array(batch.capacity); }
    batch.depths = new Float64Array(batch.capacity); batch.serials = new Float64Array(batch.capacity);
    batch.appearance = new Float64Array(5 * batch.capacity); batch.enabled = new Uint8Array(batch.capacity);
  };
  const make = <T>(kind: string, geometry: BufferGeometry, material: MeshLambertMaterial | MeshBasicMaterial | LineMaterial | ShaderMaterial, renderOrder = 0, marbled = false, fogged = false): SpatialDrawBatch<T> => {
    const mesh = new InstancedMesh(geometry, material, 1);
    mesh.name = `Spatial ${kind}`; mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = renderOrder;
    const batch: SpatialDrawBatch<T> = { mesh, entries: [], ordered: [], visible: [], unseen: [], depths: new Float64Array(),
      serials: new Float64Array(), appearance: new Float64Array(), enabled: new Uint8Array(), capacity: 0,
      ...(marbled ? { marbles: new Float64Array(), changed: new Float32Array(), hollow: new Uint8Array(), doorway: new Uint8Array(), doorwayOpenings: new Uint16Array() } : null),
      ...(fogged ? { fogExempt: new Uint8Array() } : null) };
    mesh.userData.spatialBatch = { kind, entries: batch.entries };
    mesh.raycast = () => {};
    scene.add(mesh);
    // The instance attributes exist from the first draw, even with nothing to draw: the renderer compiles a mesh's
    // program on its first frame whatever its count, and the wire shader reads the instance colour, which Three
    // declares only for a mesh that has one. A first piece of one sphere has no wires (2026-10-31).
    allocate(batch, 1);
    return batch;
  };
  // Solid spheres, shell files, and arrows draw first (writing depth); semi-transparent wires draw next with
  // `depthTest: true, depthWrite: false` so solid spheres cleanly occlude wires behind them, wires in front blend over
  // spheres, and dense crossing wire clusters never z-fight (2026-12-07).
  const nodes = make<N>("nodes", new SphereGeometry(1, 12, 12), alphaMaterial(true, true, true), 8, true, true);
  const lineSource = new MeshLambertMaterial({ transparent: true, depthWrite: false, depthTest: true });
  const lines = make<L>("links", new BufferGeometry().copy(new LineSegmentsGeometry()), screenWireMaterial(lineSource, fogUniforms, lightingUniforms), 9, false, true);
  // Pooled 1-draw-call live wires for In-Place Interior Peek (`count = 0` and hidden when not peeking).
  const peekWireMaterial = screenWireMaterial(lineSource, fogUniforms, lightingUniforms, true);
  lineSource.dispose();
  let peekWireCap = 1;
  const initPeekWireGeometry = (cap: number): BufferGeometry => {
    const geom = new BufferGeometry().copy(new LineSegmentsGeometry());
    geom.setAttribute("spatialOpacity", new InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(DynamicDrawUsage));
    geom.setAttribute("spatialWidth", new InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(DynamicDrawUsage));
    geom.setAttribute("spatialFogExempt", new InstancedBufferAttribute(new Float32Array(cap), 1).setUsage(DynamicDrawUsage));
    geom.setAttribute("spatialColorEnd", new InstancedBufferAttribute(new Float32Array(3 * cap), 3).setUsage(DynamicDrawUsage));
    return geom;
  };
  const peekWiresMesh = new InstancedMesh(initPeekWireGeometry(peekWireCap), peekWireMaterial, peekWireCap);
  peekWiresMesh.name = "Spatial peek wires";
  peekWiresMesh.count = 0;
  peekWiresMesh.visible = false;
  peekWiresMesh.frustumCulled = false;
  peekWiresMesh.renderOrder = 10;
  peekWiresMesh.raycast = () => {};
  peekWiresMesh.instanceMatrix.setUsage(DynamicDrawUsage);
  peekWiresMesh.instanceColor = new InstancedBufferAttribute(new Float32Array(3 * peekWireCap), 3).setUsage(DynamicDrawUsage);
  peekWiresMesh.userData.spatialBatch = { kind: "peek-wires", entries: [] };
  peekWiresMesh.userData.peekWireCount = 0;
  scene.add(peekWiresMesh);
  const arrows = make<L>("arrows", new ConeGeometry(.25, 1, 8).translate(0, .5, 0).rotateX(Math.PI / 2), alphaMaterial(), 8);
  // A ring around a sphere that has more behind it (the owner's choice of 2026-11-02): flat, turned to the camera, unlit
  // so that it reads the same from every side, drawn after the spheres and writing no depth, so that it cuts no wire.
  // One entry per sphere, enabled while the style gives it a colour, so that the set of rings follows the appearance.
  const rings = make<N>("rings", new RingGeometry(1.35, SPATIAL_RING_OUTER_RADIUS, 32), alphaMaterial(false), 11);
  // The rings of a sphere's backing (the trial of 2026-11-27): a second batch of the rings' kind, one entry per sphere in
  // the spheres' order, enabled while the sphere wears a ring of its backing. Its rings are held in pixels on screen, where
  // the sign of more is drawn in its sphere's radii, so it has a shader of its own; it takes no pointer, as no ring does.
  const backingGeometry = new PlaneGeometry(2, 2);
  backingGeometry.setAttribute("spatialBacking", new InstancedBufferAttribute(new Float32Array(4), 4));
  const backing = make<N>("backing", backingGeometry, backingRingMaterial(backingColours, lightingUniforms), 11);
  const clouds = createClouds(scene, lightingUniforms);
  const nodeEntries = new WeakMap<N, SpatialDrawEntry<N>>(), linkEntries = new WeakMap<L, SpatialDrawEntry<L>>(), arrowEntries = new WeakMap<L, SpatialDrawEntry<L>>();
  const ringEntries = new WeakMap<N, SpatialDrawEntry<N>>(), backingEntries = new WeakMap<N, SpatialDrawEntry<N>>();
  /** Each sphere's rim by the style (`changed`'s codes, the documentation's as 2) and its backing rings' code, in membership order. */
  let nodeRims = new Uint8Array(), ringCodes = new Uint8Array();
  /** Each sphere's silhouette radius this frame, in the picture's units and in CSS pixels on screen. */
  let silhouettes = new Float64Array(), pixelRadii = new Float64Array();
  const colors = new Map<string, { color: Color; alpha: number }>();
  let serial = 0, appearanceDirty = true;
  let wireScale = 1;
  let positions = new Float64Array(), clips = new Float64Array(), drawnRadii = new Float64Array(), nodeSeen = new Uint8Array();
  /** Each node's wrapper hull this frame, where one is drawn about it, at which its wires end (2026-11-27). */
  const endHulls: Array<WrapperHull | undefined> = [];
  const billboard = new Quaternion();
  let lineEnds = new Uint32Array(), arrowEnds = new Uint32Array(), lineBounds = new Float64Array(), lineTrims = new Float64Array();
  const matrix = new Matrix4(), projection = new Matrix4(), rotation = new Matrix4();
  const clipStart = new Vector4(), clipEnd = new Vector4(), bounds: number[] = [];
  const frustum = new Frustum(), sphere = new Sphere(), point = new Vector3(), end = new Vector3(), scale = new Vector3(), quaternion = new Quaternion();
  const viewport = new Vector2(), up = new Vector3(0, 1, 0);
  const pickProxy = new Mesh(nodes.mesh.geometry, nodes.mesh.material);
  // Collapsed concave electron-density skins (2026-11-05; unified SDF + zero-copy DataTexture 2026-12-14):
  // static local-space vertices upload once per membership change; per-frame transforms, opacity, History `lit`,
  // approach dissolve, and hover stream in a tiny NearestFilter RGBAFloat DataTexture (`width = cap, height = 2`).
  let wrapperDataCap = 16;
  let wrapperDataArray = new Float32Array(wrapperDataCap * 2 * 4);
  const makeWrapperDataTex = (data: Float32Array, width: number): DataTexture => {
    const tex = new DataTexture(data, width, 2, RGBAFormat, FloatType);
    tex.magFilter = NearestFilter;
    tex.minFilter = NearestFilter;
    tex.wrapS = ClampToEdgeWrapping;
    tex.wrapT = ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  };
  let wrapperDataTex = makeWrapperDataTex(wrapperDataArray, wrapperDataCap);
  const wrapperMaterial = wrapperSkinShader(wrapperDataTex, wrapperDataCap, lightingUniforms);
  const applyWrapperPalette = (): void => {
    const palette = activePalette();
    const tokens = membranePaletteTokens(palette);
    const rig = spatialLightRig(palette, worldSky);
    wrapperMaterial.uniforms.uGroundLight.value = tokens.lightGround ? 1 : 0;
    (wrapperMaterial.uniforms.uBodyColor.value as Color).set(tokens.bodyColor);
    (wrapperMaterial.uniforms.uRimColor.value as Color).set(tokens.rimColor);
    (wrapperMaterial.uniforms.uSpecColor.value as Color).set(tokens.specColor);
    (wrapperMaterial.uniforms.uChanged.value as Color).set(palette.history.changed);
    (wrapperMaterial.uniforms.uHoverRim.value as Color).set(palette.scene.hoverRim);
    (wrapperMaterial.uniforms.uKeyLightDir.value as Vector3).set(rig.directionalPosition[0], rig.directionalPosition[1], rig.directionalPosition[2]).normalize();
  };
  applyWrapperPalette();
  const wrappers = new Mesh(new BufferGeometry(), wrapperMaterial);
  wrappers.name = "Spatial wrappers"; wrappers.frustumCulled = false; wrappers.renderOrder = 12; wrappers.visible = false;
  wrappers.raycast = () => {};
  wrappers.userData.spatialWrappers = { look: "off", seeds: [] as string[], popping: [] as string[], vertices: 0, triangles: 0, ranges: [] as unknown[] };
  scene.add(wrappers);
  let lastWrapperSeeds: string[] = [];
  let lastWrapperHulls: WrapperHull[] = [];
  let lastWrapperOrder: number[] = [];
  let baseWrapperIndices: Uint32Array = new Uint32Array(0);
  let sortedWrapperIndices: Uint32Array = new Uint32Array(0);
  // What a directory shell shows within its skin (2026-11-06): its own files as lit spheres in their kinds' colours, drawn
  // with the spheres and writing depth as they do, and its subdirectories as balloons in the skin's own look, drawn after
  // them and before the skins, writing none, so that each veil blends over what stands inside it. A shell whose skin is
  // not built yet stands as one balloon of its body, so that a shell born of a pop is seen at once.
  const unitMesh = (name: string, geometry: BufferGeometry, material: Material, renderOrder: number): InstancedMesh => {
    const mesh = new InstancedMesh(geometry, material, 1);
    mesh.name = name; mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = renderOrder; mesh.raycast = () => {};
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(3), 3).setUsage(DynamicDrawUsage);
    geometry.setAttribute("spatialOpacity", new InstancedBufferAttribute(new Float32Array(1), 1).setUsage(DynamicDrawUsage));
    mesh.userData.spatialUnits = [];
    scene.add(mesh);
    return mesh;
  };
  const containedFile = containedSpherePrimitive(renderer);
  if (containedFile.material) Object.assign(containedFile.material.uniforms, sphereColours, lightingUniforms);
  const unitFiles = unitMesh("Spatial shell files", containedFile.geometry, containedFile.material ?? alphaMaterial(true, true), 8);
  marbleAttributes(unitFiles.geometry, 1);
  unitFiles.geometry.setAttribute("spatialChanged", new InstancedBufferAttribute(new Float32Array(2), 2).setUsage(DynamicDrawUsage));
  unitFiles.geometry.setAttribute("spatialHollow", new InstancedBufferAttribute(new Float32Array(1), 1).setUsage(DynamicDrawUsage));
  unitFiles.geometry.setAttribute("spatialDoorway", new InstancedBufferAttribute(new Float32Array(1), 1).setUsage(DynamicDrawUsage));
  /**
   * The two materials that may draw a marble compile its code in only while marbles are drawn (`MARBLES`, which every
   * chunk of the marble stands inside): with marbles off their programs are what they were before marbles, at no cost
   * to a frame. A change of the choice builds each program again once, at the next frame.
   */
  const compileMarbles = (): void => {
    const drawn = marblesDrawn();
    for (const material of [nodes.mesh.material as Material, unitFiles.material as Material]) {
      const defines: Record<string, unknown> = (material.defines ??= {});
      if (drawn === "MARBLES" in defines) continue;
      if (drawn) defines.MARBLES = ""; else delete defines.MARBLES;
      material.needsUpdate = true;
    }
  };
  compileMarbles();
  let veilFrost = DEFAULT_VEIL_FROST;
  let balloonDataCap = 16;
  let balloonDataArray = new Float32Array(balloonDataCap * 2 * 4);
  let balloonDataTex = makeWrapperDataTex(balloonDataArray, balloonDataCap);
  const balloonMaterial = balloonChamberShader(balloonDataTex, balloonDataCap, lightingUniforms);
  const applyBalloonPalette = (): void => {
    const palette = activePalette();
    const tokens = membranePaletteTokens(palette);
    const rig = spatialLightRig(palette, worldSky);
    balloonMaterial.uniforms.uFrost.value = Math.max(0, Math.min(1, veilFrost));
    balloonMaterial.uniforms.uGroundLight.value = tokens.lightGround ? 1 : 0;
    (balloonMaterial.uniforms.uBodyColor.value as Color).set(tokens.bodyColor);
    (balloonMaterial.uniforms.uRimColor.value as Color).set(tokens.rimColor);
    (balloonMaterial.uniforms.uSpecColor.value as Color).set(tokens.specColor);
    (balloonMaterial.uniforms.uChanged.value as Color).set(palette.history.changed);
    (balloonMaterial.uniforms.uKeyLightDir.value as Vector3).set(rig.directionalPosition[0], rig.directionalPosition[1], rig.directionalPosition[2]).normalize();
    (balloonMaterial.uniforms.uKindImpl.value as Color).set(palette.kind.implementation);
    (balloonMaterial.uniforms.uKindTest.value as Color).set(palette.kind.test);
    (balloonMaterial.uniforms.uKindDoc.value as Color).set(palette.kind.document);
    (balloonMaterial.uniforms.uKindOther.value as Color).set(palette.kind.other);
  };
  applyBalloonPalette();
  const unitBalloons = new Mesh(new BufferGeometry(), balloonMaterial);
  unitBalloons.name = "Spatial shell balloons"; unitBalloons.visible = false; unitBalloons.frustumCulled = false; unitBalloons.renderOrder = 11; unitBalloons.raycast = () => {};
  unitBalloons.userData.spatialUnits = [];
  unitBalloons.userData.spatialBalloons = { count: 0, veiledCount: 0, vertices: 0, triangles: 0 };
  scene.add(unitBalloons);
  interface BalloonRange {
    seed: string;
    id: string;
    kind: FrozenBodyUnit["kind"];
    slot: number;
    vertexStart: number;
    vertexCount: number;
    indexStart: number;
    indexCount: number;
    parent?: string;
    level?: number;
  }
  let lastBalloonSeeds: string[] = [];
  let lastBalloonIds: string[] = [];
  let lastBalloonMeshes: ChamberSdfMesh[] = [];
  let lastBalloonOrder: number[] = [];
  let baseBalloonPositions = new Float32Array(0);
  let baseBalloonIndices: Uint32Array = new Uint32Array(0);
  let sortedBalloonIndices: Uint32Array = new Uint32Array(0);
  let balloonRanges: BalloonRange[] = [];
  const syntheticVeilSdfCache = new WeakMap<VeiledBagContents, ChamberSdfMesh>();
  const unitBindings = new Map<InstancedMesh, readonly { seed: string; id: string; kind: FrozenBodyUnit["kind"]; parent?: string; level?: number }[]>();
  let wrapperSeeds: readonly string[] = [], wrapperHullOf: (seed: string) => WrapperHull | undefined = () => undefined, wrapperLook: GroupWrappers = "off";
  let wrapperPlaceOf: (seed: string) => Placed | undefined = () => undefined;
  let wrapperUnitsOf: (seed: string) => readonly SpatialWrapperUnit[] | undefined = () => undefined;
  /** The zoom's resistance on a sphere this frame, which a shell's files within its skin draw at as the spheres do. */
  let sphereScale = 1;
  let wrapperStyle: SpatialWrapperStyle = { alpha: () => 1, scale: () => 1, hovered: null, popping: new Set() };
  const skinOf = (seed: string): { lit: boolean; alpha: number } => wrapperStyle.skin?.(seed) ?? PLAIN_SKIN;
  let wrapperDrawn: WrapperGeometry = mergeWrappers([], () => undefined, () => undefined);
  const nodeIndex = new Map<string, number>();
  const seedPlace = { x: 0, y: 0, z: 0 };
  const hits: Intersection[] = [];
  const entryFor = <T extends object>(cache: WeakMap<T, SpatialDrawEntry<T>>, data: T): SpatialDrawEntry<T> => {
    let entry = cache.get(data);
    if (!entry) { entry = { data, slot: -1, enabled: true, order: serial++ }; cache.set(data, entry); }
    return entry;
  };
  const colorOf = (text: string): { color: Color; alpha: number } => {
    let found = colors.get(text);
    if (found) return found;
    let alpha = 1, rgb = text;
    if (/^#[\da-f]{8}$/i.test(text)) { alpha = parseInt(text.slice(7), 16) / 255; rgb = text.slice(0, 7); }
    const rgba = /^rgba\(([^,]+),\s*([^,]+),\s*([^,]+),\s*([^)]+)\)$/.exec(text);
    if (rgba) { rgb = `rgb(${rgba[1]},${rgba[2]},${rgba[3]})`; alpha = Number(rgba[4]); }
    found = { color: new Color(rgb), alpha }; colors.set(text, found); return found;
  };
  const reserve = <T>(batch: SpatialDrawBatch<T>): void => {
    if (batch.entries.length > batch.capacity) allocate(batch, Math.max(batch.entries.length, 2 * batch.capacity));
    batch.ordered.length = batch.entries.length;
    for (let i = 0; i < batch.entries.length; i++) { batch.ordered[i] = i; batch.serials[i] = batch.entries[i].order; }
  };
  const refreshStyle = (): void => {
    if (!appearanceDirty) return;
    appearanceDirty = false;
    const read = <T>(batch: SpatialDrawBatch<T>, color: (data: T) => string, size: (data: T) => number,
      visible: (data: T) => boolean, alpha: number): void => {
      for (let i = 0; i < batch.entries.length; i++) {
        const entry = batch.entries[i], tint = colorOf(color(entry.data)), at = i * 5;
        batch.appearance[at] = tint.color.r; batch.appearance[at + 1] = tint.color.g; batch.appearance[at + 2] = tint.color.b;
        batch.appearance[at + 3] = alpha * tint.alpha; batch.appearance[at + 4] = size(entry.data);
        batch.enabled[i] = Number(entry.enabled = visible(entry.data));
      }
    };
    read(nodes, style.nodeColor, style.radius, style.sphere ?? (() => true), .94);
    // A marble's glass and veins, in linear light as the instance colour is; a plain sphere's all zero.
    const marbles = nodes.marbles!, hollow = nodes.hollow!, doorway = nodes.doorway!, doorwayOpenings = nodes.doorwayOpenings!, fogExempt = nodes.fogExempt!;
    for (let i = 0; i < nodes.entries.length; i++) {
      const node = nodes.entries[i].data, marks = style.backing?.(node) ?? NO_BACKING;
      // The history's rim wins the sphere's edge; the documentation's is drawn where the sphere is large enough (`update`).
      nodeRims[i] = style.changed?.(node) ? 1 : marks.rim ? 2 : 0;
      ringCodes[i] = backingRingCode(marks.rings);
      hollow[i] = style.hollow?.(node) ? 1 : 0;
      const openings = style.doorwayOpenings
        ? Math.max(0, Math.floor(style.doorwayOpenings(node)))
        : style.doorway
          ? (style.doorway(node) ? 1 : 0)
          : externalDoorwayOpeningCount(node as DoorwayCandidateNode, { roomShape });
      doorway[i] = openings > 0 ? 1 : 0;
      doorwayOpenings[i] = Math.min(65535, openings);
      fogExempt[i] = style.fogExempt?.(node) ? 1 : 0;
      const marble = style.marble?.(node) ?? null, at = MARBLE_VALUES * i;
      if (!marble) { marbles.fill(0, at, at + MARBLE_VALUES); continue; }
      const glass = colorOf(marble.glass).color;
      marbles[at] = glass.r; marbles[at + 1] = glass.g; marbles[at + 2] = glass.b;
      marbles[at + 3] = marble.offers; marbles[at + 4] = marble.uses; marbles[at + 5] = marble.seed; marbles[at + 6] = 1;
    }
    read(lines, style.linkColor, link => Math.ceil(style.linkWidth(link) * 10) / 10, style.linkVisible, 1);
    const lineFogExempt = lines.fogExempt!;
    for (let i = 0; i < lines.entries.length; i++) {
      lineFogExempt[i] = style.linkFogExempt?.(lines.entries[i].data) ? 1 : 0;
    }
    read(arrows, style.linkColor, style.arrowLength, style.linkVisible, 3);
    // A ring takes its sphere's radius, read above, and its own colour and alpha; no colour, no ring.
    for (let i = 0; i < rings.entries.length; i++) {
      const ring = style.ring(rings.entries[i].data), tint = ring === null ? null : colorOf(ring), at = i * 5;
      rings.appearance[at] = tint?.color.r ?? 0; rings.appearance[at + 1] = tint?.color.g ?? 0; rings.appearance[at + 2] = tint?.color.b ?? 0;
      rings.appearance[at + 3] = tint?.alpha ?? 0; rings.appearance[at + 4] = nodes.appearance[at + 4];
      rings.enabled[i] = Number(rings.entries[i].enabled = tint !== null);
    }
    // A backing ring takes its sphere's radius and its sphere's opacity, so that it fades as its sphere does; its colours
    // are its kinds', in its shader.
    for (let i = 0; i < backing.entries.length; i++) {
      const at = i * 5;
      backing.appearance.fill(0, at, at + 3);
      backing.appearance[at + 3] = nodes.appearance[at + 3] / .94; backing.appearance[at + 4] = nodes.appearance[at + 4];
      backing.enabled[i] = Number(backing.entries[i].enabled = ringCodes[i] > 0 && nodes.enabled[i] === 1);
    }
  };
  const setData = (data: { nodes: N[]; links: L[] }): void => {
    const byId = new Map(data.nodes.map((node, index) => [node.id, index]));
    nodeIndex.clear();
    for (const [id, index] of byId) nodeIndex.set(id, index);
    nodes.entries.length = lines.entries.length = arrows.entries.length = rings.entries.length = backing.entries.length = 0;
    for (const node of data.nodes) {
      nodes.entries.push(entryFor(nodeEntries, node)); rings.entries.push(entryFor(ringEntries, node)); backing.entries.push(entryFor(backingEntries, node));
    }
    for (const link of data.links) {
      lines.entries.push(entryFor(linkEntries, link));
      if (style.arrowLength(link) > 0) arrows.entries.push(entryFor(arrowEntries, link));
    }
    reserve(nodes); reserve(lines); reserve(arrows); reserve(rings); reserve(backing);
    if (positions.length < nodes.capacity * 3) {
      positions = new Float64Array(nodes.capacity * 3); clips = new Float64Array(nodes.capacity * 4); drawnRadii = new Float64Array(nodes.capacity);
      nodeSeen = new Uint8Array(nodes.capacity);
      nodeRims = new Uint8Array(nodes.capacity); ringCodes = new Uint8Array(nodes.capacity);
      silhouettes = new Float64Array(nodes.capacity); pixelRadii = new Float64Array(nodes.capacity);
    }
    if (lineEnds.length < lines.capacity * 2) {
      lineEnds = new Uint32Array(lines.capacity * 2);
      lineBounds = new Float64Array(lines.capacity * 4);
      lineTrims = new Float64Array(lines.capacity * 2);
    }
    if (arrowEnds.length < arrows.capacity * 2) arrowEnds = new Uint32Array(arrows.capacity * 2);
    const bind = (entries: SpatialDrawEntry<L>[], ends: Uint32Array): void => {
      for (let i = 0; i < entries.length; i++) {
        const link = entries[i].data;
        const a = byId.get(typeof link.source === "string" ? link.source : link.source.id), b = byId.get(typeof link.target === "string" ? link.target : link.target.id);
        if (a === undefined || b === undefined) throw new Error("A drawn wire needs two nodes in the displayed graph.");
        ends[2 * i] = a; ends[2 * i + 1] = b;
      }
    };
    bind(lines.entries, lineEnds); bind(arrows.entries, arrowEnds);
    appearanceDirty = true;
    lightRevision++;
    membraneDataRevision++;
    lastLightComputeAt = -Infinity;
  };
  const depthOf = (x: number, y: number, z: number): number => {
    const e = projection.elements;
    return (e[2] * x + e[6] * y + e[10] * z + e[14]) / (e[3] * x + e[7] * y + e[11] * z + e[15]);
  };
  const sort = <T>(batch: SpatialDrawBatch<T>): void => {
    const { depths, serials, visible, unseen, ordered } = batch;
    visible.sort((a, b) => depths[b] - depths[a] || serials[a] - serials[b]);
    batch.mesh.count = visible.length;
    // Keep double-precision depth and the original tie order, starting the next sort from this one.
    let i = 0;
    for (const index of visible) ordered[i++] = index;
    for (const index of unseen) ordered[i++] = index;
  };
  const upload = <T>(
    batch: SpatialDrawBatch<T>,
    write: (array: InstancedBufferAttribute["array"], offset: number, index: number) => void,
    opacityScale?: (index: number) => number
  ): void => {
    const { mesh, ordered, appearance } = batch, opacity = mesh.geometry.getAttribute("spatialOpacity"), width = mesh.geometry.getAttribute("spatialWidth"), changedAttr = mesh.geometry.getAttribute("spatialChanged"), hollowAttr = mesh.geometry.getAttribute("spatialHollow"), doorwayAttr = mesh.geometry.getAttribute("spatialDoorway"), fogExemptAttr = mesh.geometry.getAttribute("spatialFogExempt");
    if (!batch.entries.length) { mesh.count = 0; return; }
    const matrices = mesh.instanceMatrix.array, colors = mesh.instanceColor!.array, alphas = opacity.array, widths = width?.array, marbles = batch.marbles, changed = batch.changed, changedValues = changedAttr?.array;
    const hollow = batch.hollow, hollowValues = hollowAttr?.array, doorway = batch.doorway, doorwayValues = doorwayAttr?.array, fogExempt = batch.fogExempt, fogExemptValues = fogExemptAttr?.array;
    for (let slot = 0; slot < ordered.length; slot++) {
      const index = ordered[slot], at = index * 5, c = slot * 3;
      batch.entries[index].slot = slot;
      write(matrices, slot * 16, index);
      colors[c] = appearance[at]; colors[c + 1] = appearance[at + 1]; colors[c + 2] = appearance[at + 2];
      alphas[slot] = appearance[at + 3] * (opacityScale ? opacityScale(index) : 1);
      if (widths) widths[slot] = appearance[at + 4];
      if (marbles) writeMarble(mesh.geometry, slot, marbles, MARBLE_VALUES * index);
      if (changedValues && changed) { changedValues[2 * slot] = changed[2 * index]; changedValues[2 * slot + 1] = changed[2 * index + 1]; }
      if (hollowValues && hollow) hollowValues[slot] = hollow[index];
      if (doorwayValues && doorway) doorwayValues[slot] = doorway[index];
      if (fogExemptValues && fogExempt) fogExemptValues[slot] = fogExempt[index];
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; opacity.needsUpdate = true;
    if (width) width.needsUpdate = true;
    if (marbles) markMarbles(mesh.geometry);
    if (changedAttr) changedAttr.needsUpdate = true;
    if (hollowAttr) hollowAttr.needsUpdate = true;
    if (doorwayAttr) doorwayAttr.needsUpdate = true;
    if (fogExemptAttr) fogExemptAttr.needsUpdate = true;
  };
  const update = (camera: Camera, width: number, height: number, nodeResistance: number, wireResistance: number, target: Vector3): void => {
    refreshStyle(); viewport.set(width, height);
    const camDist = Math.max(10, camera.position.distanceTo(target));
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth);
    const pixelScale = Math.abs(camera.projectionMatrix.elements[5]) * height / 2;
    const nodeScale = sphereScale = spatialSizeScale(target, camera, height, nodeResistance);
    wireScale = spatialSizeScale(target, camera, height, wireResistance);
    nodes.visible.length = nodes.unseen.length = lines.visible.length = lines.unseen.length = arrows.visible.length = arrows.unseen.length = rings.visible.length = rings.unseen.length = 0;
    backing.visible.length = backing.unseen.length = 0;
    const eye = camera.position, changed = nodes.changed!;
    let nodePosHash = 0;
    let membraneEnabledNodes = 0;
    let membranePosHash = 0;
    let membraneRadHash = 0;
    // Read each mutable layout position once. The far larger wire pass uses only contiguous numeric inputs.
    for (let i = 0; i < nodes.entries.length; i++) {
      const node = nodes.entries[i].data, p = i * 3, c = i * 4;
      const x = positions[p] = node.x ?? 0, y = positions[p + 1] = node.y ?? 0, z = positions[p + 2] = node.z ?? 0;
      const baseRadius = nodes.appearance[i * 5 + 4];
      clipStart.set(x, y, z, 1).applyMatrix4(projection).toArray(clips, c);
      let r = baseRadius * (nodes.enabled[i] ? nodeScale : 1);
      const star = node.overview;
      if (star && nodes.enabled[i] && clipStart.w > 0 && pixelScale > 0) {
        // Invert the grazing cone used below, so a foreground star obeys the same pixel limit.
        const distance = Math.hypot(x-eye.x, y-eye.y, z-eye.z);
        const cap = star.maxPx * clipStart.w / pixelScale;
        const small = Math.min(baseRadius, cap * distance / Math.hypot(distance, cap));
        r = overviewRadius(baseRadius, small, camDist, star.baseDist);
      }
      drawnRadii[i] = r;
      const posTerm = Math.fround(x) * 1.13 + Math.fround(y) * 2.37 + Math.fround(z) * 3.71;
      nodePosHash += posTerm;
      if (nodes.enabled[i]) {
        membraneEnabledNodes++;
        membranePosHash += posTerm;
        membraneRadHash += Math.fround(baseRadius) * (i + 1);
      }
      endHulls[i] = wrapperLook === "off" ? undefined : wrapperHullOf(node.id);
      nodes.depths[i] = clipStart.z / clipStart.w;
      // The silhouette's radius in the plane through the centre facing the camera, from the cone that grazes the sphere,
      // and on screen: what the backing marks are held against (2026-11-27).
      const tangent = (x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 - r * r;
      silhouettes[i] = tangent > 0 ? r * Math.sqrt((tangent + r * r) / tangent) : r;
      pixelRadii[i] = tangent > 0 && clipStart.w > 0 ? silhouettes[i] * pixelScale / clipStart.w : Infinity;
      const strength = nodeRims[i] === 2 ? backingStrength(pixelRadii[i]) : 0;
      changed[2 * i] = nodeRims[i] === 2 ? (strength > 0 ? 2 + backingLine(pixelRadii[i]) : 0) : nodeRims[i];
      changed[2 * i + 1] = strength;
    }
    // Calibrate aerial-perspective depth fog dynamically to the visible cluster's true view-space depth (2026-11-25):
    // front ~15% of the cluster stays crisp and vivid while the rear recedes smoothly behind foreground spheres.
    // Scale-invariant per-free-node near-lens fade (2026-12-15): smoothly dissolves a free foreground sphere only when
    // it grazes the camera lens (`viewDepth / radius` <= 2.4) or swells past ~22%..36% of the viewport's smaller axis
    // into a lens-blocking wall, leaving `alphaMaterial` pure for contained-sphere references and ordinary close-ups.
    const smooth01 = (edge0: number, edge1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };
    const minViewportDim = Math.max(1, Math.min(width, height));
    const mv = camera.matrixWorldInverse.elements;
    const nodeLensFade = new Float32Array(nodes.entries.length);
    let minDepth = Infinity, maxDepth = -Infinity;
    let fallbackMin = Infinity, fallbackMax = -Infinity;
    for (const i of nodes.ordered) {
      const p = i * 3;
      const radius = drawnRadii[i];
      sphere.center.fromArray(positions, p); sphere.radius = radius;
      const viewDepth = -(mv[2] * positions[p] + mv[6] * positions[p + 1] + mv[10] * positions[p + 2] + mv[14]);
      const depthFade = radius > 0 ? smooth01(1.25, 2.5, viewDepth / radius) : 1;
      const screenRatio = pixelRadii[i] / minViewportDim;
      const coverageFade = Number.isFinite(screenRatio) ? 1 - smooth01(0.22, 0.36, screenRatio) : 0;
      const lensFade = depthFade * coverageFade;
      nodeLensFade[i] = lensFade;
      const seen = frustum.intersectsSphere(sphere) && lensFade >= 0.02;
      nodeSeen[i] = Number(seen);
      (seen && nodes.enabled[i] ? nodes.visible : nodes.unseen).push(i);
      if (seen) {
        if (viewDepth > 0) {
          if (viewDepth < fallbackMin) fallbackMin = viewDepth;
          if (viewDepth > fallbackMax) fallbackMax = viewDepth;
          if (nodes.enabled[i] && nodes.entries[i].data.shellFiles === undefined) {
            if (viewDepth < minDepth) minDepth = viewDepth;
            if (viewDepth > maxDepth) maxDepth = viewDepth;
          }
        }
      }
    }
    if (!Number.isFinite(minDepth)) {
      if (Number.isFinite(fallbackMin)) { minDepth = fallbackMin; maxDepth = fallbackMax; }
      else { minDepth = camDist * 0.7; maxDepth = camDist * 1.4; }
    }
    const span = Math.max(80, maxDepth - minDepth);
    fogUniforms.uFogNear.value = minDepth + 0.12 * span;
    fogUniforms.uFogFar.value = Math.max(minDepth + span, maxDepth) + 0.08 * span;
    /**
     * Where a wire leaving a node toward (dx, dy, dz) begins: on the skin of the wrapper drawn about it, where the ray from
     * its centre leaves the hull, at the wrapper's growth this frame (2026-11-27), so that a wire to a bubble reaches the
     * skin the eye sees; else on its drawn sphere.
     */
    const endRadius = (index: number, dx: number, dy: number, dz: number): number => {
      const hull = endHulls[index];
      if (hull) {
        const exit = hullExit(hull, dx, dy, dz);
        if (exit !== undefined) return exit * wrapperStyle.scale(nodes.entries[index].data.id);
      }
      return drawnRadii[index];
    };
    let membraneFlowLinks = 0;
    let membraneFlowLinkHash = 0;
    for (const i of lines.ordered) {
      const a = lineEnds[2 * i], b = lineEnds[2 * i + 1];
      if (lines.enabled[i] && nodes.enabled[a] && nodes.enabled[b]) {
        const kind = (lines.entries[i].data as { kind?: string }).kind;
        if (kind !== "containment") {
          membraneFlowLinks++;
          membraneFlowLinkHash += (a + 1) * 31 + (b + 1) * 17;
        }
      }
      clipStart.fromArray(clips, a * 4); clipEnd.fromArray(clips, b * 4);
      // The wire runs from the drawn surface of one sphere to the other's (2026-10-30): it neither pierces its own
      // spheres nor is cut by them, and two spheres that touch or overlap have no wire between them to draw. A bubble's
      // surface is its skin (2026-11-27).
      const pa = a * 3, pb = b * 3;
      const dx = positions[pb] - positions[pa], dy = positions[pb + 1] - positions[pa + 1], dz = positions[pb + 2] - positions[pa + 2];
      const length = Math.hypot(dx, dy, dz);
      const ra = endRadius(a, dx, dy, dz), rb = endRadius(b, -dx, -dy, -dz);
      const apart = length > ra + rb;
      lineTrims[2 * i] = apart ? ra / length : 0; lineTrims[2 * i + 1] = apart ? 1 - rb / length : 0;
      lines.depths[i] = (clipStart.z + clipEnd.z) / (clipStart.w + clipEnd.w);
      const visible = Boolean(lines.enabled[i]) && lines.appearance[i * 5 + 3] >= 0.004 && apart && screenWireEndpointsInFrustum(clipStart, clipEnd, lines.appearance[i * 5 + 4] * wireScale, viewport, pixelScale, bounds);
      if (visible) lineBounds.set(bounds, i * 4);
      (visible ? lines.visible : lines.unseen).push(i);
    }
    // An arrow takes its target sphere's units: as the sphere resists the zoom, so does the arrow, and its tip stands
    // at the drawn surface (2026-10-30; before, an arrow kept its physical length and sank into a sphere drawn larger).
    const arrowMatrix = (i: number): Matrix4 => {
      const a = arrowEnds[2 * i], b = arrowEnds[2 * i + 1], base = nodes.appearance[b * 5 + 4];
      const length = arrows.appearance[i * 5 + 4] * (base > 0 ? drawnRadii[b] / base : 1);
      point.fromArray(positions, a * 3); end.fromArray(positions, b * 3);
      const distance = point.distanceTo(end);
      if (distance) point.lerp(end, (distance - drawnRadii[b] - length) / distance);
      rotation.lookAt(end, point, up); quaternion.setFromRotationMatrix(rotation);
      return matrix.compose(point, quaternion, scale.set(length, length, length));
    };
    for (const i of arrows.ordered) {
      arrowMatrix(i); sphere.center.set(0, 0, .5).applyMatrix4(matrix); sphere.radius = scale.x;
      arrows.depths[i] = depthOf(sphere.center.x, sphere.center.y, sphere.center.z);
      (arrows.enabled[i] && arrows.appearance[i * 5 + 3] >= 0.004 && frustum.intersectsSphere(sphere) ? arrows.visible : arrows.unseen).push(i);
    }
    // A ring stands where its sphere stands, at the sphere's depth, turned to the camera.
    camera.getWorldQuaternion(billboard);
    for (const i of rings.ordered) { rings.depths[i] = nodes.depths[i]; (rings.enabled[i] && nodeSeen[i] ? rings.visible : rings.unseen).push(i); }
    // A backing ring likewise, on a sphere large enough on screen to carry it.
    for (const i of backing.ordered) {
      backing.depths[i] = nodes.depths[i];
      (backing.enabled[i] && nodeSeen[i] && backingStrength(pixelRadii[i]) > 0 ? backing.visible : backing.unseen).push(i);
    }
    sort(nodes); sort(lines); sort(arrows); sort(rings); sort(backing);
    upload(rings, (array, at, i) => {
      const r = drawnRadii[i];
      matrix.compose(point.fromArray(positions, i * 3), billboard, scale.set(r, r, r)).toArray(array, at);
    }, i => nodeLensFade[i]);
    // Its shader turns its square to the camera and grows it to hold its rings in pixels, so its instance carries only
    // its sphere's centre and silhouette, and beside them its code, its line's width, its sphere's radius on screen and
    // the strength that radius gives it.
    const backingValues = backing.mesh.geometry.getAttribute("spatialBacking") as InstancedBufferAttribute;
    upload(backing, (array, at, i) => {
      const s = silhouettes[i], p = i * 3, slot = at / 16;
      array.fill(0, at, at + 16);
      array[at] = array[at + 5] = array[at + 10] = s; array[at + 15] = 1;
      array[at + 12] = positions[p]; array[at + 13] = positions[p + 1]; array[at + 14] = positions[p + 2];
      backingValues.setXYZW(slot, ringCodes[i], backingLine(pixelRadii[i]), Math.min(pixelRadii[i], 1e6), backingStrength(pixelRadii[i]));
    }, i => nodeLensFade[i]);
    backingValues.needsUpdate = true;
    upload(nodes, (array, at, i) => {
      const p = i * 3;
      array[at] = array[at + 5] = array[at + 10] = drawnRadii[i];
      array[at + 12] = positions[p]; array[at + 13] = positions[p + 1]; array[at + 14] = positions[p + 2];
    }, i => nodeLensFade[i]);
    upload(lines, (array, at, i) => {
      const a = lineEnds[2 * i] * 3, b = lineEnds[2 * i + 1] * 3, from = lineTrims[2 * i], span = lineTrims[2 * i + 1] - from;
      const dx = positions[b] - positions[a], dy = positions[b + 1] - positions[a + 1], dz = positions[b + 2] - positions[a + 2];
      array[at + 8] = dx * span; array[at + 9] = dy * span; array[at + 10] = dz * span;
      array[at + 12] = positions[a] + dx * from; array[at + 13] = positions[a + 1] + dy * from; array[at + 14] = positions[a + 2] + dz * from;
    });
    upload(arrows, (array, at, i) => { arrowMatrix(i).toArray(array, at); });
    const material = lines.mesh.material as LineMaterial;
    material.resolution.copy(viewport); material.uniforms.spatialWidthScale.value = wireScale;
    if (peekWiresMesh.visible) {
      peekWireMaterial.resolution.copy(viewport);
      peekWireMaterial.uniforms.spatialWidthScale.value = wireScale;
    }
    updateWrappers(camera);
    clouds.draw(style.leaning, function* () {
      for (const i of nodes.visible) yield { id: nodes.entries[i].data.id, x: positions[3 * i], y: positions[3 * i + 1], z: positions[3 * i + 2], radius: drawnRadii[i], alpha: nodes.appearance[5 * i + 3] / .94 * nodeLensFade[i] };
      if (unitFiles.visible) yield* lastDrawnUnitFiles;
    });
    // Track whether the current visible scene actually splits into focused foreground and defocused context,
    // so optical treatments (and Dual-Kawase DoF's 0-pass-when-unscoped guarantee) stay automatic and exact.
    const focusCutoff = lightingUniforms.uFocusCutoff.value;
    let focusedBodies = 0;
    let defocusedBodies = 0;
    for (let k = 0; k < nodes.visible.length; k++) {
      const i = nodes.visible[k];
      if (nodes.appearance[i * 5 + 3] < focusCutoff) defocusedBodies++;
      else focusedBodies++;
    }
    for (let k = 0; k < lastWrapperBodies.length; k++) {
      const wb = lastWrapperBodies[k];
      if (wb.opacity < focusCutoff && wrapperStyle.hovered !== wb.seed) defocusedBodies++;
      else focusedBodies++;
    }
    sceneHasDefocusedContext = defocusedBodies > 0 && focusedBodies > 0;
    lightingUniforms.uDimmingActive.value = (defocusedBodies > 0 || attentionIsolatedState) ? 1 : 0;
    lastMembraneEnabledNodes = membraneEnabledNodes;
    lastMembranePosHash = membranePosHash;
    lastMembraneRadHash = membraneRadHash;
    lastMembraneFlowLinks = membraneFlowLinks;
    lastMembraneFlowLinkHash = membraneFlowLinkHash;
    lastChamberSignature = `${lightRevision}|${roomShape}|${attentionIsolatedState ? 1 : 0}|${nodes.entries.length}|${Math.fround(nodePosHash)}|${lastWrapperBodies.length}|${lastUnitDoorways.length}|${Math.fround(lastUnitPosHash)}`;
    syncClusterLights(nodePosHash);
    syncDoorLights(nodePosHash);
  };
  /** Recompute up to 6 prominent cluster bounce light sources ONLY when settled positions or appearance change (never per camera orbit frame). */
  const srgbToLinear = (value: number): number => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  let lastUnitLightBodies: ClusterLightBody[] = [];
  let lastUnitPosHash = 0;
  const syncClusterLights = (nodePosHash: number): void => {
    if (explicitClusterLights !== null || lastLightGround) return;
    const pureOptical = defocusTreatment === "dof-pure";
    const signature = `${lightRevision}|${pureOptical ? 1 : 0}|${nodes.entries.length}|${Math.fround(nodePosHash)}|${lastUnitLightBodies.length}|${Math.fround(lastUnitPosHash)}`;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    if (signature === lastLightSignature) {
      if (!clusterLightsPending) return;
    } else {
      lastLightSignature = signature;
      if (now - lastLightComputeAt < 110) {
        clusterLightsPending = true;
        return;
      }
    }
    clusterLightsPending = false;
    lastLightComputeAt = now;
    const bodies: ClusterLightBody[] = [];
    const hollow = nodes.hollow!;
    const floor = pureOptical ? 0.01 : 0.35;
    for (let i = 0; i < nodes.entries.length; i++) {
      if (!nodes.enabled[i] || hollow[i]) continue;
      const at = i * 5, opacity = nodes.appearance[at + 3];
      if (opacity <= floor) continue;
      const p = i * 3;
      bodies.push({
        x: positions[p], y: positions[p + 1], z: positions[p + 2],
        radius: nodes.appearance[at + 4],
        r: nodes.appearance[at], g: nodes.appearance[at + 1], b: nodes.appearance[at + 2],
        opacity
      });
    }
    for (let i = 0; i < lastUnitLightBodies.length; i++) bodies.push(lastUnitLightBodies[i]);
    computedClusterLights = computeClusterLights(bodies, undefined, { pureOptical });
    uploadClusterLights(lightingUniforms, computedClusterLights, false);
  };
  /** Recompute up to 8 local fluorescent doorway bounce emitters ONLY when settled positions or appearance change (0 orbit CPU cost). */
  const syncDoorLights = (nodePosHash: number): void => {
    const pureOptical = defocusTreatment === "dof-pure";
    const signature = `${lightRevision}|${pureOptical ? 1 : 0}|${worldSky}|${lastLightGround ? 1 : 0}|${nodes.entries.length}|${Math.fround(nodePosHash)}|${lastUnitDoorLightBodies.length}|${Math.fround(lastUnitPosHash)}`;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    if (signature === lastDoorLightSignature) {
      if (!doorLightsPending) return;
    } else {
      lastDoorLightSignature = signature;
      if (now - lastDoorLightComputeAt < 110) {
        doorLightsPending = true;
        return;
      }
    }
    doorLightsPending = false;
    lastDoorLightComputeAt = now;
    const bodies: DoorwayLightBody[] = [];
    const hollow = nodes.hollow!;
    const doorway = nodes.doorway!;
    const floor = pureOptical ? 0.01 : DOOR_BOUNCE_OPACITY_FLOOR;
    for (let i = 0; i < nodes.entries.length; i++) {
      if (!nodes.enabled[i] || hollow[i] || !doorway[i]) continue;
      const at = i * 5, opacity = nodes.appearance[at + 3];
      if (!(opacity > floor)) continue;
      const p = i * 3;
      bodies.push({
        x: positions[p], y: positions[p + 1], z: positions[p + 2],
        radius: drawnRadii[i] || nodes.appearance[at + 4],
        r: nodes.appearance[at], g: nodes.appearance[at + 1], b: nodes.appearance[at + 2],
        opacity
      });
    }
    for (let i = 0; i < lastUnitDoorLightBodies.length; i++) bodies.push(lastUnitDoorLightBodies[i]);
    computedDoorLights = computeDoorLights(bodies, activePalette(), worldSky, MAX_DOOR_LIGHTS, { pureOptical });
    uploadDoorLights(lightingUniforms, computedDoorLights, neighborBounceEnabled && defocusTreatment !== "original");
  };
  /** Update zero-copy local-space concave SDF wrappers: upload vertices only on membership change, stream DataTexture per frame. */
  const updateWrappers = (camera: Camera): void => {
    // Off, with nothing drawn, is the picture as it was before wrappers: nothing is written.
    if (wrapperLook === "off" && !wrappers.visible && !unitFiles.visible && !unitBalloons.visible) {
      lastUnitLightBodies = [];
      lastUnitDoorways = [];
      lastUnitDoorLightBodies = [];
      lastWrapperBodies = [];
      lastDrawnUnitFiles = [];
      lastUnitPosHash = 0;
      return;
    }
    const placeOf = (seed: string): Placed | undefined => {
      const index = nodeIndex.get(seed);
      if (index === undefined) return wrapperPlaceOf(seed);
      seedPlace.x = positions[3 * index]; seedPlace.y = positions[3 * index + 1]; seedPlace.z = positions[3 * index + 2];
      return seedPlace;
    };
    const eye = camera.position;
    const active: Array<{ seed: string; hull: WrapperHull; x: number; y: number; z: number; scale: number; dist: number }> = [];
    if (wrapperLook !== "off") {
      for (const seed of wrapperSeeds) {
        const hull = wrapperHullOf(seed);
        if (!hull) continue;
        const at = placeOf(seed);
        if (!at || !Number.isFinite(at.x) || !Number.isFinite(at.y) || !Number.isFinite(at.z)) continue;
        active.push({
          seed,
          hull,
          x: at.x,
          y: at.y,
          z: at.z,
          scale: wrapperStyle.scale(seed),
          dist: Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z)
        });
      }
    }

    // 1. Rebuild static local-space vertex buffers ONLY when the (seed, hull) membership changes (0 ms during orbit/physics).
    let membershipChanged = active.length !== lastWrapperSeeds.length;
    if (!membershipChanged) {
      for (let i = 0; i < active.length; i++) {
        if (active[i].seed !== lastWrapperSeeds[i] || active[i].hull !== lastWrapperHulls[i]) {
          membershipChanged = true;
          break;
        }
      }
    }
    const geometry = wrappers.geometry;
    if (membershipChanged) {
      const seeds = active.map(item => item.seed);
      const hullBySeed = new Map(active.map(item => [item.seed, item.hull]));
      const centreBySeed = new Map(active.map(item => [item.seed, { x: item.x, y: item.y, z: item.z }]));
      const scaleBySeed = new Map(active.map(item => [item.seed, item.scale]));
      wrapperDrawn = mergeWrappers(seeds, s => hullBySeed.get(s), s => centreBySeed.get(s), s => scaleBySeed.get(s) ?? 1);
      lastWrapperSeeds = seeds;
      lastWrapperHulls = active.map(item => item.hull);
      lastWrapperOrder = [];
      baseWrapperIndices = wrapperDrawn.indices;
      sortedWrapperIndices = new Uint32Array(baseWrapperIndices.length);

      const uploadAttr = (name: string, array: Float32Array, size: number): void => {
        const current = geometry.getAttribute(name) as BufferAttribute | undefined;
        if (current && current.array.length === array.length) {
          (current.array as Float32Array).set(array);
          current.needsUpdate = true;
        } else {
          geometry.setAttribute(name, new BufferAttribute(array, size).setUsage(DynamicDrawUsage));
        }
      };
      uploadAttr("position", wrapperDrawn.positions, 3);
      uploadAttr("normal", wrapperDrawn.normals, 3);
      uploadAttr("wrapperGroup", wrapperDrawn.groups, 1);
      const idxAttr = geometry.getIndex();
      if (!idxAttr || idxAttr.array.length !== sortedWrapperIndices.length) {
        geometry.setIndex(new BufferAttribute(sortedWrapperIndices, 1).setUsage(DynamicDrawUsage));
      }
      geometry.setDrawRange(0, sortedWrapperIndices.length);
    } else {
      // Update live range transforms in place (0 TypedArray allocations, 0 vertex uploads!).
      for (let i = 0; i < active.length; i++) {
        const item = active[i];
        const range = wrapperDrawn.ranges[i];
        range.centre.x = item.x;
        range.centre.y = item.y;
        range.centre.z = item.z;
        range.scale = item.scale;
        range.radius = item.hull.radius * item.scale;
      }
    }

    // 2. Preserve back-to-front translucent draw order via index-only reorder ONLY when permutation changes.
    const slotCount = wrapperDrawn.ranges.length;
    if (slotCount > 0) {
      const order = Array.from({ length: slotCount }, (_, i) => i);
      order.sort((a, b) => active[b].dist - active[a].dist || (active[a].seed < active[b].seed ? -1 : active[a].seed > active[b].seed ? 1 : 0));
      let orderChanged = order.length !== lastWrapperOrder.length;
      if (!orderChanged) {
        for (let i = 0; i < order.length; i++) {
          if (order[i] !== lastWrapperOrder[i]) { orderChanged = true; break; }
        }
      }
      if (orderChanged) {
        const idxAttr = geometry.getIndex() as BufferAttribute;
        const dst = idxAttr.array as Uint32Array;
        let out = 0;
        for (let i = 0; i < order.length; i++) {
          const range = wrapperDrawn.ranges[order[i]];
          dst.set(baseWrapperIndices.subarray(range.indexStart, range.indexStart + range.indexCount), out);
          out += range.indexCount;
        }
        idxAttr.needsUpdate = true;
        lastWrapperOrder = order;
      }
    }

    // 3. Stream per-body transforms & style in the tiny NearestFilter RGBAFloat DataTexture (`width = cap, height = 2`).
    if (slotCount > wrapperDataCap) {
      let nextCap = wrapperDataCap;
      while (nextCap < slotCount) nextCap *= 2;
      wrapperDataCap = nextCap;
      wrapperDataArray = new Float32Array(wrapperDataCap * 2 * 4);
      wrapperDataTex.dispose();
      wrapperDataTex = makeWrapperDataTex(wrapperDataArray, wrapperDataCap);
      wrapperMaterial.uniforms.uWrapperData.value = wrapperDataTex;
      wrapperMaterial.uniforms.uWrapperDataInvWidth.value = 1 / wrapperDataCap;
    }
    const row1Base = wrapperDataCap * 4;
    const skinAlpha = (seed: string): number => wrapperStyle.alpha(seed) * skinOf(seed).alpha;
    for (let g = 0; g < slotCount; g++) {
      const item = active[g];
      const range = wrapperDrawn.ranges[g];
      const at0 = g * 4;
      wrapperDataArray[at0] = range.centre.x;
      wrapperDataArray[at0 + 1] = range.centre.y;
      wrapperDataArray[at0 + 2] = range.centre.z;
      wrapperDataArray[at0 + 3] = range.scale;

      const skin = skinOf(range.seed);
      const r = range.radius;
      const t = r > 0 ? Math.max(0, Math.min(1, (1.8 * r - item.dist) / (0.9 * r))) : 0;
      const isHovered = wrapperStyle.hovered === range.seed && !wrapperStyle.popping.has(range.seed);
      const at1 = row1Base + at0;
      wrapperDataArray[at1] = wrapperStyle.alpha(range.seed) * skin.alpha;
      wrapperDataArray[at1 + 1] = skin.lit ? 1 : 0;
      wrapperDataArray[at1 + 2] = t * t * (3 - 2 * t);
      wrapperDataArray[at1 + 3] = isHovered ? 1 : 0;
    }
    if (slotCount > 0) wrapperDataTex.needsUpdate = true;

    wrappers.visible = slotCount > 0;
    wrappers.userData.spatialWrappers = {
      look: wrapperLook,
      seeds: wrapperDrawn.ranges.map(range => range.seed).filter(seed => !wrapperStyle.popping.has(seed)).sort(),
      popping: wrapperDrawn.ranges.map(range => range.seed).filter(seed => wrapperStyle.popping.has(seed)).sort(),
      vertices: wrapperDrawn.groups.length,
      triangles: baseWrapperIndices.length / 3,
      ranges: wrapperDrawn.ranges.map(range => ({
        seed: range.seed,
        group: range.group,
        x: range.centre.x,
        y: range.centre.y,
        z: range.centre.z,
        scale: range.scale,
        radius: range.radius,
        alpha: skinAlpha(range.seed),
        lit: skinOf(range.seed).lit
      }))
    };
    updateUnits();
  };
  /**
   * Write what each skin shows within it this frame, at its place and growth, in its opacity (2026-11-06): under the Skin
   * look alone, since the clouds veil what they hold, and never for one bursting open, whose units now stand in the picture.
   */
  /** One unit's marble values, written into its slot. */
  const marbleValues = new Float64Array(MARBLE_VALUES);
  const updateUnits = (): void => {
    type DrawnFile = {
      seed: string; id: string; kind: "file"; x: number; y: number; z: number; radius: number;
      color: Color; alpha: number; lit: number; hollow: number; doorway: number; openingCount: number; depth: number;
      parent?: string; level?: number; marble?: Marble;
    };
    type DrawnBalloon = {
      seed: string; id: string; kind: "directory" | "body"; x: number; y: number; z: number; radius: number;
      scale: number; alpha: number; veil: number; lit: number; depth: number;
      parent?: string; level?: number; tintR: number; tintG: number; tintB: number;
      mesh: ChamberSdfMesh;
    };
    const files: DrawnFile[] = [], balloons: DrawnBalloon[] = [];
    const palette = activePalette();
    const defaultSkin = unitChannels(palette.scene.skin);
    const ranges = new Map(wrapperDrawn.ranges.map(range => [range.seed, range]));
    const fallbackBalloonMesh = (veil: boolean, contents?: VeiledBagContents): ChamberSdfMesh => {
      if (veil && contents) {
        let cached = syntheticVeilSdfCache.get(contents);
        if (!cached) {
          const base = unitChamberSdf();
          cached = { ...base, kindWeights: computeKindWeights(base.positions, 1, contents) };
          syntheticVeilSdfCache.set(contents, cached);
        }
        return cached;
      }
      return unitChamberSdf();
    };
    if (wrapperLook !== "off") for (const seed of wrapperSeeds) {
      // A body stands where its skin is drawn, or, before its hull is built, where its node stands.
      const range = ranges.get(seed), index = nodeIndex.get(seed);
      const centre = range?.centre ?? (index === undefined ? wrapperPlaceOf(seed) : { x: positions[3 * index], y: positions[3 * index + 1], z: positions[3 * index + 2] });
      if (!centre) continue;
      const scale = range ? wrapperStyle.scale(seed) : 1, alpha = wrapperStyle.alpha(seed);
      // A shell not drawn as a sphere whose skin is not built yet stands as one clear SDF sphere of its body,
      // carrying the step of the history as its skin will.
      if (!range && index !== undefined && !nodes.enabled[index]) {
        const skin = skinOf(seed);
        const bodyRadius = nodes.appearance[5 * index + 4];
        balloons.push({
          seed, id: seed, kind: "body", ...centre, radius: bodyRadius, scale: bodyRadius,
          alpha: alpha * skin.alpha, veil: 0, lit: skin.lit ? 1 : 0,
          depth: depthOf(centre.x, centre.y, centre.z),
          tintR: defaultSkin[0], tintG: defaultSkin[1], tintB: defaultSkin[2],
          mesh: unitChamberSdf()
        });
      }
      const units = wrapperLook === "skin" && !wrapperStyle.popping.has(seed) ? wrapperUnitsOf(seed) : undefined;
      if (!units) continue;
      for (const unit of units) {
        const x = centre.x + unit.x * scale, y = centre.y + unit.y * scale, z = centre.z + unit.z * scale;
        if (unit.kind === "file") {
          const tint = colorOf(unit.color ?? palette.history.changed);
          const isDoor = Boolean(unit.doorway);
          const openingCount = isDoor ? Math.max(1, Math.floor(unit.openingCount ?? 1)) : 0;
          files.push({
            seed, id: unit.id, kind: "file", x, y, z,
            radius: Math.min(unit.radius * sphereScale, unit.reach) * scale,
            color: tint.color, alpha: .82 * tint.alpha * alpha, lit: unit.lit ? 1 : 0,
            hollow: unit.hollow ? 1 : 0, doorway: isDoor ? 1 : 0, openingCount,
            depth: depthOf(x, y, z), parent: unit.parent, level: unit.depth,
            ...(unit.marble ? { marble: unit.marble } : null)
          });
        } else {
          const veil = unit.veiled ? 1 : 0;
          const veilRgb = veil && unit.veilTint ? unitChannels(unit.veilTint) : defaultSkin;
          const mesh = unit.chamber ?? fallbackBalloonMesh(veil > 0, unit.veilContents);
          const worldRadius = unit.radius * scale;
          // Pre-baked `unit.chamber` vertices live at body-local scale `unit.radius`; fallback unit spheres scale by `worldRadius`.
          const drawScale = unit.chamber ? scale : worldRadius;
          balloons.push({
            seed, id: unit.id, kind: "directory", x, y, z, radius: worldRadius, scale: drawScale,
            alpha: (unit.alpha ?? 1) * alpha, veil, lit: unit.lit ? 1 : 0,
            depth: depthOf(x, y, z), parent: unit.parent, level: unit.depth,
            tintR: veilRgb[0], tintG: veilRgb[1], tintB: veilRgb[2], mesh
          });
        }
      }
    }

    // Write instanced contained file spheres (`unitFiles`), farthest first.
    files.sort((a, b) => b.depth - a.depth || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
    if (hoveredUnitId !== null || selectedUnitId !== null) {
      const highlightedSeeds = new Set<string>();
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        if (f.id === hoveredUnitId || f.id === selectedUnitId) highlightedSeeds.add(f.seed);
      }
      if (highlightedSeeds.size > 0) {
        for (let i = 0; i < files.length; i++) {
          const f = files[i];
          if (!highlightedSeeds.has(f.seed)) continue;
          if (f.id === hoveredUnitId || f.id === selectedUnitId) f.alpha = 1;
          else f.alpha = Math.min(f.alpha, f.alpha * 0.62);
        }
      }
    }
    lastDrawnUnitFiles = files.map(f => ({
      seed: f.seed,
      id: f.id,
      x: f.x,
      y: f.y,
      z: f.z,
      radius: f.radius,
      alpha: f.alpha,
      doorway: f.doorway > 0,
      hollow: f.hollow > 0
    }));
    if (files.length > unitFiles.instanceMatrix.count) {
      const capacity = Math.max(files.length, 2 * unitFiles.instanceMatrix.count);
      unitFiles.dispose();
      unitFiles.instanceMatrix = new InstancedBufferAttribute(new Float32Array(16 * capacity), 16).setUsage(DynamicDrawUsage);
      unitFiles.instanceColor = new InstancedBufferAttribute(new Float32Array(3 * capacity), 3).setUsage(DynamicDrawUsage);
      unitFiles.geometry.setAttribute("spatialOpacity", new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage));
      marbleAttributes(unitFiles.geometry, capacity);
      unitFiles.geometry.setAttribute("spatialChanged", new InstancedBufferAttribute(new Float32Array(2 * capacity), 2).setUsage(DynamicDrawUsage));
      unitFiles.geometry.setAttribute("spatialHollow", new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage));
      unitFiles.geometry.setAttribute("spatialDoorway", new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage));
    }
    const fMatrices = unitFiles.instanceMatrix.array, fColors = unitFiles.instanceColor!.array;
    const fOpacity = unitFiles.geometry.getAttribute("spatialOpacity") as InstancedBufferAttribute;
    const fChanged = unitFiles.geometry.getAttribute("spatialChanged") as InstancedBufferAttribute;
    const fHollow = unitFiles.geometry.getAttribute("spatialHollow") as InstancedBufferAttribute;
    const fDoorway = unitFiles.geometry.getAttribute("spatialDoorway") as InstancedBufferAttribute;
    for (let slot = 0; slot < files.length; slot++) {
      const unit = files[slot];
      const at = 16 * slot;
      fMatrices.fill(0, at, at + 16);
      fMatrices[at] = fMatrices[at + 5] = fMatrices[at + 10] = unit.radius; fMatrices[at + 15] = 1;
      fMatrices[at + 12] = unit.x; fMatrices[at + 13] = unit.y; fMatrices[at + 14] = unit.z;
      fColors[3 * slot] = unit.color.r; fColors[3 * slot + 1] = unit.color.g; fColors[3 * slot + 2] = unit.color.b;
      fOpacity.array[slot] = unit.alpha;
      const { marble } = unit, glass = marble ? colorOf(marble.glass).color : null;
      marbleValues[0] = glass?.r ?? 0; marbleValues[1] = glass?.g ?? 0; marbleValues[2] = glass?.b ?? 0;
      marbleValues[3] = marble?.offers ?? 0; marbleValues[4] = marble?.uses ?? 0; marbleValues[5] = marble?.seed ?? 0; marbleValues[6] = marble ? 1 : 0;
      writeMarble(unitFiles.geometry, slot, marbleValues, 0);
      fChanged.array[2 * slot] = unit.lit; fChanged.array[2 * slot + 1] = 0;
      fHollow.array[slot] = unit.hollow;
      fDoorway.array[slot] = unit.doorway;
    }
    markMarbles(unitFiles.geometry); fChanged.needsUpdate = true; fHollow.needsUpdate = true; fDoorway.needsUpdate = true;
    unitFiles.count = files.length; unitFiles.visible = files.length > 0;
    unitBindings.set(unitFiles, files);
    unitFiles.instanceMatrix.needsUpdate = true; unitFiles.instanceColor!.needsUpdate = true; fOpacity.needsUpdate = true;
    unitFiles.userData.spatialUnits = files.map(({ seed, id, kind, x, y, z, radius, alpha, lit, hollow, parent, level }) => ({
      seed, id, kind, x, y, z, radius, alpha, veiled: false, lit: lit > 0,
      ...(hollow > 0 ? { hollow: true } : null),
      ...(level === undefined ? {} : { depth: level }), ...(parent === undefined ? {} : { parent })
    }));

    // Write merged concave SDF inner chambers & veiled leaves (`unitBalloons`):
    // 1. Rebuild static local-space buffers ONLY when active chamber membership or mesh instances change.
    const slotCount = balloons.length;
    let membershipChanged = slotCount !== lastBalloonMeshes.length;
    if (!membershipChanged) {
      for (let i = 0; i < slotCount; i++) {
        if (balloons[i].seed !== lastBalloonSeeds[i] || balloons[i].id !== lastBalloonIds[i] || balloons[i].mesh !== lastBalloonMeshes[i]) {
          membershipChanged = true;
          break;
        }
      }
    }
    const bGeo = unitBalloons.geometry;
    if (membershipChanged) {
      let totalVerts = 0, totalIndices = 0;
      for (let i = 0; i < slotCount; i++) {
        totalVerts += balloons[i].mesh.positions.length / 3;
        totalIndices += balloons[i].mesh.indices.length;
      }
      baseBalloonPositions = new Float32Array(totalVerts * 3);
      const normals = new Float32Array(totalVerts * 3);
      const groups = new Float32Array(totalVerts);
      const kindWeights = new Float32Array(totalVerts * 4);
      baseBalloonIndices = new Uint32Array(totalIndices);
      sortedBalloonIndices = new Uint32Array(totalIndices);
      balloonRanges = [];
      let vOff = 0, iOff = 0;
      for (let slot = 0; slot < slotCount; slot++) {
        const item = balloons[slot], m = item.mesh;
        const vCount = m.positions.length / 3, iCount = m.indices.length;
        baseBalloonPositions.set(m.positions, vOff * 3);
        normals.set(m.normals, vOff * 3);
        groups.fill(slot, vOff, vOff + vCount);
        kindWeights.set(m.kindWeights, vOff * 4);
        for (let k = 0; k < iCount; k++) baseBalloonIndices[iOff + k] = vOff + m.indices[k];
        balloonRanges.push({
          seed: item.seed, id: item.id, kind: item.kind, slot,
          vertexStart: vOff, vertexCount: vCount, indexStart: iOff, indexCount: iCount,
          parent: item.parent, level: item.level
        });
        vOff += vCount;
        iOff += iCount;
      }
      sortedBalloonIndices.set(baseBalloonIndices);
      bGeo.setAttribute("position", new BufferAttribute(baseBalloonPositions, 3));
      bGeo.setAttribute("normal", new BufferAttribute(normals, 3));
      bGeo.setAttribute("aChamberGroup", new BufferAttribute(groups, 1));
      bGeo.setAttribute("aKindWeights", new BufferAttribute(kindWeights, 4));
      bGeo.setIndex(new BufferAttribute(sortedBalloonIndices, 1).setUsage(DynamicDrawUsage));
      bGeo.setDrawRange(0, totalIndices);
      lastBalloonSeeds = balloons.map(b => b.seed);
      lastBalloonIds = balloons.map(b => b.id);
      lastBalloonMeshes = balloons.map(b => b.mesh);
      lastBalloonOrder = [];
    }

    // 2. Depth-ordered transparency stacking (index-only reorder when permutation changes):
    //    Tier 0: veiled leaf chambers (front-face only) farthest-to-nearest;
    //    Tier 1: unveiled inner chambers deepest nesting level first, then farthest-to-nearest.
    let veiledCount = 0;
    if (slotCount > 0) {
      const order = Array.from({ length: slotCount }, (_, i) => i);
      order.sort((ia, ib) => {
        const a = balloons[ia], b = balloons[ib];
        if (a.veil !== b.veil) return b.veil - a.veil;
        if (!a.veil) {
          const la = a.level ?? 0, lb = b.level ?? 0;
          if (la !== lb) return lb - la;
        }
        return b.depth - a.depth || ia - ib;
      });
      let orderChanged = membershipChanged || order.length !== lastBalloonOrder.length;
      if (!orderChanged) {
        for (let i = 0; i < order.length; i++) {
          if (order[i] !== lastBalloonOrder[i]) { orderChanged = true; break; }
        }
      }
      if (orderChanged) {
        const idxAttr = bGeo.getIndex() as BufferAttribute;
        const dst = idxAttr.array as Uint32Array;
        let out = 0;
        for (let i = 0; i < order.length; i++) {
          const r = balloonRanges[order[i]];
          dst.set(baseBalloonIndices.subarray(r.indexStart, r.indexStart + r.indexCount), out);
          out += r.indexCount;
        }
        idxAttr.needsUpdate = true;
        lastBalloonOrder = order;
      }

      // 3. Stream per-chamber transforms & style into the tiny NearestFilter RGBAFloat DataTexture (`width = cap, height = 2`).
      if (slotCount > balloonDataCap) {
        let nextCap = balloonDataCap;
        while (nextCap < slotCount) nextCap *= 2;
        balloonDataCap = nextCap;
        balloonDataArray = new Float32Array(balloonDataCap * 2 * 4);
        balloonDataTex.dispose();
        balloonDataTex = makeWrapperDataTex(balloonDataArray, balloonDataCap);
        balloonMaterial.uniforms.uBalloonData.value = balloonDataTex;
        balloonMaterial.uniforms.uBalloonDataInvWidth.value = 1 / balloonDataCap;
      }
      const bRow1 = balloonDataCap * 4;
      for (let slot = 0; slot < slotCount; slot++) {
        const b = balloons[slot];
        if (b.veil > 0) veiledCount++;
        const at0 = slot * 4;
        balloonDataArray[at0] = b.x;
        balloonDataArray[at0 + 1] = b.y;
        balloonDataArray[at0 + 2] = b.z;
        balloonDataArray[at0 + 3] = b.scale;
        const at1 = bRow1 + at0;
        balloonDataArray[at1] = b.alpha;
        balloonDataArray[at1 + 1] = b.lit;
        balloonDataArray[at1 + 2] = b.veil;
        balloonDataArray[at1 + 3] = Math.max(0, b.level ?? 0);
      }
      balloonDataTex.needsUpdate = true;
    }
    unitBalloons.visible = slotCount > 0;
    unitBalloons.userData.spatialUnits = balloons.map((b, slot) => ({
      seed: b.seed, id: b.id, kind: b.kind, x: b.x, y: b.y, z: b.z, radius: b.radius, alpha: b.alpha,
      veiled: b.veil > 0, lit: b.lit > 0, slot,
      ...(b.level === undefined ? {} : { depth: b.level }), ...(b.parent === undefined ? {} : { parent: b.parent })
    }));
    unitBalloons.userData.spatialBalloons = {
      count: slotCount,
      veiledCount,
      vertices: baseBalloonPositions.length / 3,
      triangles: baseBalloonIndices.length / 3
    };
    // Collect luminous interior units (open shell files + veiled community bags) for dark-ground cluster bounce,
    // plus wrapper bodies and contained doorway positions for the architectural chamber.
    const unitBodies: ClusterLightBody[] = [];
    const unitDoors: ChamberDoorwayPoint[] = [];
    const unitDoorLights: DoorwayLightBody[] = [];
    const wrapperBodies: Array<ChamberBody & { seed: string }> = [];
    let uHash = 0;
    for (let i = 0; i < wrapperDrawn.ranges.length; i++) {
      const r = wrapperDrawn.ranges[i];
      if (wrapperStyle.popping.has(r.seed)) continue;
      const alpha = wrapperStyle.alpha(r.seed) * skinOf(r.seed).alpha;
      const radius = r.radius * wrapperStyle.scale(r.seed);
      uHash += Math.fround(r.centre.x) * 1.13 + Math.fround(r.centre.y) * 2.37 + Math.fround(r.centre.z) * 3.71;
      wrapperBodies.push({ seed: r.seed, x: r.centre.x, y: r.centre.y, z: r.centre.z, radius, opacity: alpha });
    }
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (f.doorway > 0 && f.alpha > 0.01) {
        uHash += Math.fround(f.x) * 1.13 + Math.fround(f.y) * 2.37 + Math.fround(f.z) * 3.71;
        unitDoors.push({ x: f.x, y: f.y, z: f.z, radius: f.radius, opacity: f.alpha, fileId: f.id, openingCount: f.openingCount });
        if (!f.hollow) {
          unitDoorLights.push({
            x: f.x, y: f.y, z: f.z, radius: f.radius,
            r: f.color.r, g: f.color.g, b: f.color.b, opacity: f.alpha
          });
        }
      }
      if (f.hollow || f.alpha <= 0.01) continue;
      uHash += Math.fround(f.x) * 1.13 + Math.fround(f.y) * 2.37 + Math.fround(f.z) * 3.71;
      unitBodies.push({ x: f.x, y: f.y, z: f.z, radius: f.radius, r: f.color.r, g: f.color.g, b: f.color.b, opacity: f.alpha });
    }
    for (let i = 0; i < balloons.length; i++) {
      const b = balloons[i];
      if (b.kind === "body" && b.alpha > 0.05) {
        uHash += Math.fround(b.x) * 1.13 + Math.fround(b.y) * 2.37 + Math.fround(b.z) * 3.71;
        wrapperBodies.push({ seed: b.seed, x: b.x, y: b.y, z: b.z, radius: b.radius, opacity: b.alpha });
      }
      if (!b.veil || b.alpha <= 0.01) continue;
      uHash += Math.fround(b.x) * 1.13 + Math.fround(b.y) * 2.37 + Math.fround(b.z) * 3.71;
      unitBodies.push({
        x: b.x, y: b.y, z: b.z, radius: b.radius,
        r: srgbToLinear(b.tintR), g: srgbToLinear(b.tintG), b: srgbToLinear(b.tintB),
        opacity: b.alpha, weight: 0.45
      });
    }
    lastUnitLightBodies = unitBodies;
    lastUnitDoorways = unitDoors;
    lastUnitDoorLightBodies = unitDoorLights;
    lastWrapperBodies = wrapperBodies;
    lastUnitPosHash = uHash;
  };
  /** The wrapper the ray meets first in the last picture uploaded, leaving out those bursting open (2026-11-05) or skipped by `ignore`; `pickedAt` weighs it against the spheres. */
  const pickWrapper = (raycaster: Raycaster, ignore?: (seed: string) => boolean): { seed: string; distance: number } | null =>
    wrappers.visible ? wrapperAt(wrapperDrawn, raycaster.ray.origin, raycaster.ray.direction, seed => wrapperStyle.popping.has(seed) || Boolean(ignore?.(seed))) : null;
  const pickNodeHit = (raycaster: Raycaster): { node: N; distance: number } | undefined => {
    let picked: N | undefined, nearest = Infinity;
    for (let slot = 0; slot < nodes.visible.length; slot++) {
      nodes.mesh.getMatrixAt(slot, matrix);
      sphere.center.setFromMatrixPosition(matrix); sphere.radius = matrix.elements[0];
      if (!raycaster.ray.intersectsSphere(sphere)) continue;
      pickProxy.matrixWorld.copy(matrix); hits.length = 0; pickProxy.raycast(raycaster, hits);
      for (const hit of hits) if (hit.distance < nearest) { nearest = hit.distance; picked = nodes.entries[nodes.visible[slot]].data; }
    }
    return picked ? { node: picked, distance: nearest } : undefined;
  };
  /** Pick the nearest drawn interior file sphere inside a shell currently in In-Place Interior Peek. */
  const pickUnitFile = (
    raycaster: Raycaster,
    peekingSeeds: ReadonlySet<string>
  ): { seed: string; id: string; distance: number } | undefined => {
    if (!unitFiles.visible || peekingSeeds.size === 0 || lastDrawnUnitFiles.length === 0) return undefined;
    let best: { seed: string; id: string; distance: number } | undefined;
    let nearest = Infinity;
    for (let i = 0; i < lastDrawnUnitFiles.length; i++) {
      const f = lastDrawnUnitFiles[i];
      if (!peekingSeeds.has(f.seed) || f.alpha < 0.01) continue;
      sphere.center.set(f.x, f.y, f.z);
      sphere.radius = Math.max(f.radius * 1.15, 0.6);
      const hit = raycaster.ray.intersectSphere(sphere, point);
      if (!hit) continue;
      const dist = raycaster.ray.origin.distanceTo(hit);
      if (dist < nearest && dist >= raycaster.near && dist <= raycaster.far) {
        nearest = dist;
        best = { seed: f.seed, id: f.id, distance: dist };
      }
    }
    return best;
  };
  /** Highlight one interior file sphere inside a peeking shell on hover (`null` clears highlight). */
  const setHoveredUnit = (id: string | null): boolean => {
    if (id === hoveredUnitId) return false;
    hoveredUnitId = id;
    return true;
  };
  /** Keep one clicked interior file sphere highlighted in place inside its closed peeking shell (`null` clears). */
  const setSelectedUnit = (id: string | null): boolean => {
    if (id === selectedUnitId) return false;
    selectedUnitId = id;
    return true;
  };
  /** Read live world-space positions of drawn interior files belonging to shells currently in In-Place Interior Peek. */
  const getUnitFilePositions = (peekingSeeds: ReadonlySet<string>): DrawnUnitFileInfo[] => {
    if (!unitFiles.visible || peekingSeeds.size === 0 || lastDrawnUnitFiles.length === 0) return [];
    const out: DrawnUnitFileInfo[] = [];
    for (let i = 0; i < lastDrawnUnitFiles.length; i++) {
      const f = lastDrawnUnitFiles[i];
      if (peekingSeeds.has(f.seed)) out.push(f);
    }
    return out;
  };
  /** Read all currently drawn interior file spheres across every unveiled closed shell (for cross-shell peek wires). */
  const getAllDrawnUnitFiles = (): readonly DrawnUnitFileInfo[] => (unitFiles.visible ? lastDrawnUnitFiles : []);
  /** Upload pooled 1-draw-call live wires for an active interior peek file (`[]` hides at 0 GPU cost). */
  const setPeekWires = (wires: readonly SpatialPeekWire[]): void => {
    if (wires.length === 0) {
      peekWiresMesh.count = 0;
      peekWiresMesh.visible = false;
      peekWiresMesh.userData.peekWireCount = 0;
      return;
    }
    if (wires.length > peekWireCap) {
      const nextCap = Math.max(wires.length, peekWireCap * 2, 16);
      peekWireCap = nextCap;
      peekWiresMesh.dispose();
      peekWiresMesh.geometry.dispose();
      peekWiresMesh.geometry = initPeekWireGeometry(nextCap);
      const mats = new Float32Array(16 * nextCap);
      for (let i = 0; i < mats.length; i += 16) mats[i] = mats[i + 5] = mats[i + 10] = mats[i + 15] = 1;
      peekWiresMesh.instanceMatrix = new InstancedBufferAttribute(mats, 16).setUsage(DynamicDrawUsage);
      peekWiresMesh.instanceColor = new InstancedBufferAttribute(new Float32Array(3 * nextCap), 3).setUsage(DynamicDrawUsage);
    }
    const mats = peekWiresMesh.instanceMatrix.array as Float32Array;
    const cols = peekWiresMesh.instanceColor!.array as Float32Array;
    const endColAttr = peekWiresMesh.geometry.getAttribute("spatialColorEnd") as InstancedBufferAttribute;
    const endCols = endColAttr.array as Float32Array;
    const opAttr = peekWiresMesh.geometry.getAttribute("spatialOpacity") as InstancedBufferAttribute;
    const wAttr = peekWiresMesh.geometry.getAttribute("spatialWidth") as InstancedBufferAttribute;
    const fogAttr = peekWiresMesh.geometry.getAttribute("spatialFogExempt") as InstancedBufferAttribute;
    let slot = 0;
    for (let i = 0; i < wires.length; i++) {
      const w = wires[i];
      const dx = w.bx - w.ax, dy = w.by - w.ay, dz = w.bz - w.az;
      const len = Math.hypot(dx, dy, dz);
      if (!(len > w.ar + w.br + 0.1)) continue;
      const from = w.ar / len;
      const span = 1 - (w.ar + w.br) / len;
      const at = slot * 16;
      mats.fill(0, at, at + 16);
      mats[at] = mats[at + 5] = mats[at + 15] = 1;
      mats[at + 8] = dx * span;
      mats[at + 9] = dy * span;
      mats[at + 10] = dz * span;
      mats[at + 12] = w.ax + dx * from;
      mats[at + 13] = w.ay + dy * from;
      mats[at + 14] = w.az + dz * from;
      const tint = colorOf(w.color);
      const endTint = w.colorEnd ? colorOf(w.colorEnd) : tint;
      cols[slot * 3] = tint.color.r;
      cols[slot * 3 + 1] = tint.color.g;
      cols[slot * 3 + 2] = tint.color.b;
      endCols[slot * 3] = endTint.color.r;
      endCols[slot * 3 + 1] = endTint.color.g;
      endCols[slot * 3 + 2] = endTint.color.b;
      opAttr.array[slot] = Math.max(0.15, Math.min(1, w.opacity * tint.alpha));
      wAttr.array[slot] = w.width;
      fogAttr.array[slot] = 1;
      slot++;
    }
    peekWiresMesh.count = slot;
    peekWiresMesh.visible = slot > 0;
    peekWiresMesh.userData.peekWireCount = slot;
    if (slot > 0) {
      peekWiresMesh.instanceMatrix.needsUpdate = true;
      peekWiresMesh.instanceColor!.needsUpdate = true;
      endColAttr.needsUpdate = true;
      opAttr.needsUpdate = true;
      wAttr.needsUpdate = true;
      fogAttr.needsUpdate = true;
      peekWireMaterial.resolution.copy(viewport);
      peekWireMaterial.uniforms.spatialWidthScale.value = wireScale;
    }
  };
  const pickNode = (raycaster: Raycaster): N | undefined => pickNodeHit(raycaster)?.node;
  const pickLink = (raycaster: Raycaster, camera: Camera): L | undefined => {
    let picked: L | undefined, nearest = Infinity;
    raycaster.ray.at(1, point).project(camera);
    const x = point.x, y = point.y;
    for (let slot = 0; slot < lines.visible.length; slot++) {
      const i = lines.visible[slot], at = i * 4;
      if (x < lineBounds[at] || x > lineBounds[at + 1] || y < lineBounds[at + 2] || y > lineBounds[at + 3]) continue;
      lines.mesh.getMatrixAt(slot, matrix);
      const hit = pickSpatialWire(matrix, camera, viewport, lines.appearance[i * 5 + 4] * wireScale, raycaster.ray);
      if (hit && hit.distance < nearest && hit.distance >= raycaster.near && hit.distance <= raycaster.far) { picked = lines.entries[i].data; nearest = hit.distance; }
    }
    return picked;
  };
  /** Copy only the last uploaded skins and interior instances; capture never reconstructs hidden contents. */
  const captureBodies = (selected: ReadonlySet<string>): FrozenSpatialBody[] => {
    if (!selected.size) return [];
    const geometryOf = (geometry: BufferGeometry): Pick<FrozenBodyMesh, "positions" | "indices"> => ({
      positions: Float32Array.from(geometry.getAttribute("position").array),
      indices: Uint32Array.from(geometry.getIndex()!.array)
    });
    const units = new Map<string, FrozenBodyUnit[]>();
    const matrix = new Matrix4(), color = new Color();
    if (unitFiles.visible) {
      const geometry = geometryOf(unitFiles.geometry), bindings = unitBindings.get(unitFiles) ?? [];
      for (let slot = 0; slot < unitFiles.count; slot++) {
        const binding = bindings[slot];
        if (!binding || !selected.has(binding.seed)) continue;
        unitFiles.getMatrixAt(slot, matrix); matrix.premultiply(unitFiles.matrixWorld); unitFiles.getColorAt(slot, color);
        const group = units.get(binding.seed) ?? [];
        group.push({ ...geometry, matrix: [...matrix.elements], id: binding.id, kind: binding.kind,
          ...(unitFiles.material instanceof ContainedSphereMaterial ? { primitive: { kind: "sphere" as const, radius: unitFiles.material.sphereRadius } } : {}),
          frontSide: (unitFiles.material as Material).side === FrontSide, color: color.getStyle(), alpha: unitFiles.geometry.getAttribute("spatialOpacity").getX(slot),
          veiled: false, ...((unitFiles.geometry.getAttribute("spatialChanged")?.getX(slot) ?? 0) > 0 ? { lit: true } : {}),
          order: slot, depth: binding.level, parent: binding.parent });
        units.set(binding.seed, group);
      }
    }
    const pendingCenters = new Map<string, { x: number; y: number; z: number }>();
    if (unitBalloons.visible) {
      const bRow1 = balloonDataCap * 4;
      const skinColorStyle = colorOf(activePalette().history.changed).color.getStyle();
      const bWorld = [...unitBalloons.matrixWorld.elements];
      for (const br of balloonRanges) {
        if (!selected.has(br.seed)) continue;
        const at0 = br.slot * 4;
        const cx = balloonDataArray[at0], cy = balloonDataArray[at0 + 1], cz = balloonDataArray[at0 + 2], sc = balloonDataArray[at0 + 3];
        const at1 = bRow1 + at0;
        const alpha = balloonDataArray[at1];
        const lit = balloonDataArray[at1 + 1] > 0;
        const veiled = balloonDataArray[at1 + 2] > 0.5;
        const worldPositions = new Float32Array(br.vertexCount * 3);
        for (let i = 0; i < br.vertexCount; i++) {
          const src = 3 * (br.vertexStart + i), dst = 3 * i;
          worldPositions[dst] = cx + baseBalloonPositions[src] * sc;
          worldPositions[dst + 1] = cy + baseBalloonPositions[src + 1] * sc;
          worldPositions[dst + 2] = cz + baseBalloonPositions[src + 2] * sc;
        }
        const indices = Uint32Array.from(baseBalloonIndices.subarray(br.indexStart, br.indexStart + br.indexCount), index => index - br.vertexStart);
        const group = units.get(br.seed) ?? [];
        group.push({
          positions: worldPositions,
          indices,
          matrix: bWorld,
          id: br.id,
          kind: br.kind,
          frontSide: false,
          color: skinColorStyle,
          alpha,
          veiled,
          ...(lit ? { lit: true } : {}),
          order: br.slot,
          depth: br.level,
          parent: br.parent
        });
        units.set(br.seed, group);
        if (br.kind === "body") {
          const c = new Vector3(cx, cy, cz).applyMatrix4(unitBalloons.matrixWorld);
          pendingCenters.set(br.seed, { x: c.x, y: c.y, z: c.z });
        }
      }
    }
    const result: FrozenSpatialBody[] = [];
    const look = "skin" as const;
    const row1Base = wrapperDataCap * 4;
    if (wrappers.visible) for (const range of wrapperDrawn.ranges) {
      if (!selected.has(range.seed)) continue;
      const start = range.vertexStart;
      const at0 = range.group * 4;
      const cx = wrapperDataArray[at0], cy = wrapperDataArray[at0 + 1], cz = wrapperDataArray[at0 + 2], sc = wrapperDataArray[at0 + 3];
      const at1 = row1Base + at0;
      const alpha = wrapperDataArray[at1];
      const lit = wrapperDataArray[at1 + 1] > 0;
      const hovered = wrapperDataArray[at1 + 3] > 0.5;
      const worldPositions = new Float32Array(range.vertexCount * 3);
      for (let i = 0; i < range.vertexCount; i++) {
        const src = 3 * (start + i), dst = 3 * i;
        worldPositions[dst] = cx + wrapperDrawn.positions[src] * sc;
        worldPositions[dst + 1] = cy + wrapperDrawn.positions[src + 1] * sc;
        worldPositions[dst + 2] = cz + wrapperDrawn.positions[src + 2] * sc;
      }
      const center = new Vector3(cx, cy, cz).applyMatrix4(wrappers.matrixWorld);
      result.push({
        id: range.seed,
        kind: "skin",
        look,
        hovered,
        center: { x: center.x, y: center.y, z: center.z },
        matrix: [...wrappers.matrixWorld.elements],
        positions: worldPositions,
        indices: Uint32Array.from(baseWrapperIndices.slice(range.indexStart, range.indexStart + range.indexCount), index => index - start),
        alpha,
        ...(lit ? { lit: true } : {}),
        order: range.group,
        units: units.get(range.seed) ?? []
      });
      units.delete(range.seed);
    }
    // A pending hull is drawn as its uploaded body SDF sphere; preserve that exact fallback.
    for (const [id, group] of units) {
      const body = group.find(unit => unit.kind === "body");
      if (!body) continue;
      const center = pendingCenters.get(id) ?? { x: body.matrix[12], y: body.matrix[13], z: body.matrix[14] };
      result.push({ ...body, id, kind: "balloon", look, hovered: false, order: body.order, center,
        units: group.filter(unit => unit !== body) });
    }
    return result;
  };

  /**
   * Which groups are wrapped, their hulls, how they are drawn, where one stands whose node is not drawn, and what a skin
   * shows within it; drawn from the next update.
   */
  const setWrappers = (seeds: readonly string[], hullOf: (seed: string) => WrapperHull | undefined, look: GroupWrappers,
    placeOf: (seed: string) => Placed | undefined = () => undefined, unitsOf: (seed: string) => readonly SpatialWrapperUnit[] | undefined = () => undefined): void => {
    wrapperSeeds = seeds; wrapperHullOf = hullOf; wrapperLook = look; wrapperPlaceOf = placeOf; wrapperUnitsOf = unitsOf;
    lightRevision++;
    membraneDataRevision++;
  };
  const styleWrappers = (style: SpatialWrapperStyle): void => { wrapperStyle = style; lightRevision++; };
  const setVeilFrost = (frost: number): void => {
    if (!Number.isFinite(frost)) return;
    veilFrost = Math.max(0, Math.min(1, frost));
    applyBalloonPalette();
  };
  const setWorldSky = (sky: WorldSky): void => {
    if (sky === worldSky) return;
    worldSky = sky;
    applySpatialLightingUniforms(lightingUniforms, activePalette(), worldSky);
    applyWrapperPalette();
    applyBalloonPalette();
    lastDoorLightSignature = "";
    lastDoorLightComputeAt = -Infinity;
  };
  const setWindowAnchors = (anchors: readonly WindowAnchorPoint[]): void => {
    lastWindowCount = anchors.length;
    uploadWindowAnchors(lightingUniforms, anchors);
  };
  const setDefocusTreatment = (mode: OpticalDefocusTreatment): boolean => {
    if (mode === defocusTreatment) return false;
    defocusTreatment = mode;
    lightingUniforms.uDefocusMode.value = defocusTreatmentCode(mode);
    lastLightSignature = "";
    lastLightComputeAt = -Infinity;
    lastDoorLightSignature = "";
    lastDoorLightComputeAt = -Infinity;
    uploadDoorLights(lightingUniforms, computedDoorLights, neighborBounceEnabled && defocusTreatment !== "original");
    return true;
  };
  const setNeighborBounce = (enabled: boolean): boolean => {
    const next = Boolean(enabled);
    if (next === neighborBounceEnabled) return false;
    neighborBounceEnabled = next;
    lightingUniforms.uNeighborBounce.value = next ? 1 : 0;
    uploadDoorLights(lightingUniforms, computedDoorLights, neighborBounceEnabled && defocusTreatment !== "original");
    return true;
  };
  const setAttentionIsolated = (isolated: boolean): boolean => {
    const next = Boolean(isolated);
    if (next === attentionIsolatedState) return false;
    attentionIsolatedState = next;
    lightRevision++;
    return true;
  };
  const setRoomShape = (shape: ChamberShape): void => {
    if (shape === roomShape) return;
    roomShape = shape;
    appearanceDirty = true;
    lightRevision++;
    membraneDataRevision++;
    lastLightComputeAt = -Infinity;
  };
  const chamberSignature = (): string => lastChamberSignature;
  const collectChamberScene = (): ChamberSceneInput => {
    const wrappedSet = new Set<string>();
    const bodies: ChamberBody[] = [];
    let activeCount = 0;
    let dimmedCount = 0;
    for (let i = 0; i < lastWrapperBodies.length; i++) {
      const wb = lastWrapperBodies[i];
      wrappedSet.add(wb.seed);
      bodies.push(wb);
      if (wb.opacity > 0.35) activeCount++; else dimmedCount++;
    }
    const doorways: ChamberDoorwayPoint[] = lastUnitDoorways.slice();
    const doorwayFlags = nodes.doorway!;
    const openingCounts = nodes.doorwayOpenings!;
    for (let i = 0; i < nodes.entries.length; i++) {
      const entry = nodes.entries[i];
      const p = i * 3;
      const at = i * 5;
      const opacity = nodes.appearance[at + 3];
      const radius = nodes.appearance[at + 4];
      const isDoor = doorwayFlags[i] > 0;
      if (nodes.enabled[i]) {
        if (isDoor && opacity > 0.01) {
          doorways.push({
            x: positions[p], y: positions[p + 1], z: positions[p + 2],
            radius, opacity, fileId: entry.data.id,
            openingCount: Math.max(1, openingCounts[i])
          });
        }
        if (!wrappedSet.has(entry.data.id)) {
          bodies.push({ x: positions[p], y: positions[p + 1], z: positions[p + 2], radius, opacity, doorway: isDoor });
          if (opacity > 0.35) activeCount++; else dimmedCount++;
        }
      }
    }
    return {
      bodies,
      doorways,
      dimmingActive: dimmedCount > 0 && dimmedCount >= activeCount,
      attentionIsolated: attentionIsolatedState
    };
  };
  const membraneGeometrySignature = (mode: SpatialLayout): string =>
    mode === "flow"
      ? `${membraneDataRevision}|${wrapperLook}|${wrapperSeeds.length}|${lastMembraneEnabledNodes}|${Math.fround(lastMembranePosHash)}|${Math.fround(lastMembraneRadHash)}|${lastMembraneFlowLinks}|${Math.fround(lastMembraneFlowLinkHash)}`
      : `${membraneDataRevision}|${wrapperLook}|${wrapperSeeds.length}|${lastMembraneEnabledNodes}|${Math.fround(lastMembranePosHash)}|${Math.fround(lastMembraneRadHash)}`;

  const collectMembraneScene = (
    mode: SpatialLayout,
    enabled: boolean,
    loneNames: ReadonlySet<string>
  ): MembraneSceneInput => {
    if (!enabled) return { enabled: false, mode, groups: [] };
    const collectNodes: MembraneCollectNode[] = [];
    for (let i = 0; i < nodes.entries.length; i++) {
      const data = nodes.entries[i].data as SpatialNode & {
        codeRelativePath?: string;
        directoryPath?: string;
        shellFiles?: number;
      };
      const p = i * 3;
      collectNodes.push({
        id: data.id,
        x: positions[p],
        y: positions[p + 1],
        z: positions[p + 2],
        radius: nodes.appearance[i * 5 + 4],
        codeRelativePath: data.codeRelativePath ?? data.id,
        directoryPath: data.directoryPath,
        shellFiles: data.shellFiles,
        enabled: nodes.enabled[i] === 1
      });
    }
    const collectLinks: MembraneCollectLink[] = [];
    if (mode === "flow") {
      for (let i = 0; i < lines.entries.length; i++) {
        if (!lines.enabled[i]) continue;
        const a = lineEnds[2 * i];
        const b = lineEnds[2 * i + 1];
        const linkData = lines.entries[i].data as { kind?: string; count?: number; forward?: number; backward?: number };
        collectLinks.push({
          sourceId: nodes.entries[a].data.id,
          targetId: nodes.entries[b].data.id,
          kind: linkData.kind,
          count: linkData.count,
          forward: linkData.forward,
          backward: linkData.backward,
          enabled: true
        });
      }
    }
    const groups = collectMembraneGroups({
      mode,
      nodes: collectNodes,
      links: collectLinks,
      wrappedSeeds: wrapperLook === "off" ? new Set() : new Set(wrapperSeeds),
      loneNames
    });
    return { enabled: true, mode, groups };
  };

  const nodeAlphaOf = (id: string): number => {
    const index = nodeIndex.get(id);
    if (index === undefined || !nodes.enabled[index]) return 0;
    return Math.min(1, nodes.appearance[index * 5 + 3] / 0.94);
  };

  const setClusterLights = (lights: readonly ClusterBounceLight[] | null): void => {
    explicitClusterLights = lights ? lights.slice() : null;
    if (explicitClusterLights !== null) {
      uploadClusterLights(lightingUniforms, explicitClusterLights, lastLightGround);
    } else {
      lastLightSignature = "";
      lastLightComputeAt = -Infinity;
      uploadClusterLights(lightingUniforms, computedClusterLights, lastLightGround);
    }
  };
  return {
    nodes, lines, arrows, rings, backing, wrappers, lightingUniforms,
    focusedEndpoints: ports.points, setFocusedEndpoints: ports.setFocusedEndpoints,
    captureBodies, setData, update, pickNode, pickNodeHit, pickLink, pickWrapper,
    pickUnitFile, setHoveredUnit, setSelectedUnit, getUnitFilePositions, getAllDrawnUnitFiles, setPeekWires,
    setWrappers, styleWrappers, setVeilFrost, setWorldSky, setRoomShape,
    setWindowAnchors, setDefocusTreatment, defocusTreatment: () => defocusTreatment,
    setNeighborBounce, neighborBounce: () => neighborBounceEnabled,
    setAttentionIsolated, hasDefocusedContext: () => sceneHasDefocusedContext,
    doorLightCount: () => lightingUniforms.uDoorLightCount.value,
    windowCount: () => lastWindowCount,
    chamberSignature, collectChamberScene, membraneGeometrySignature, collectMembraneScene, nodeAlphaOf, setClusterLights,
    invalidateAppearance: (): void => { appearanceDirty = true; lightRevision++; lastLightComputeAt = -Infinity; lastDoorLightComputeAt = -Infinity; },
    /** The skins' colours again from the palette in force, and every accessor read again. */
    recolour: (): void => {
      ports.recolour();
      paintSpheres(); clouds.recolour(); compileMarbles();
      applyWrapperPalette();
      applyBalloonPalette();
      appearanceDirty = true;
      lightRevision++;
      lastLightComputeAt = -Infinity;
      lastDoorLightComputeAt = -Infinity;
    },
    dispose(): void {
    ports.dispose(); clouds.dispose();
    for (const batch of [nodes, lines, arrows, rings, backing]) { batch.mesh.removeFromParent(); batch.mesh.dispose(); batch.mesh.geometry.dispose(); batch.mesh.material.dispose(); }
    wrappers.removeFromParent(); wrappers.geometry.dispose(); wrapperMaterial.dispose(); wrapperDataTex.dispose();
    unitFiles.removeFromParent(); unitFiles.dispose(); unitFiles.geometry.dispose(); (unitFiles.material as Material).dispose();
    unitBalloons.removeFromParent(); unitBalloons.geometry.dispose(); balloonMaterial.dispose(); balloonDataTex.dispose();
    peekWiresMesh.removeFromParent(); peekWiresMesh.dispose(); peekWiresMesh.geometry.dispose(); peekWireMaterial.dispose();
  } };
}

/**
 * Draw when the camera or the caller's picture revision changes, leaving stationary scenes out of the frame loop. Before
 * each frame's comparison, `beforeDraw` is told whether the picture or the camera moved since the last frame, so that it
 * may change the drawing buffer's size (the While Moving trial, 2026-12-04), which is drawn in the same frame.
 */
export function drawSpatialGraphOnChange(camera: Camera, renderer: WebGLRenderer, composer: { render(delta?: number): void }, picture: () => readonly number[],
  onFrame: () => void = () => {}, beforeDraw: (moving: boolean) => void = () => {}): void {
  const render = composer.render.bind(composer);
  const clear = new Color();
  let previousCamera: number[] = [];
  let previousLook: number[] = [];
  renderer.domElement.addEventListener("webglcontextrestored", () => { previousCamera = []; });
  // Setting a canvas size clears its drawing buffer even when rounded pixel dimensions stay the same.
  const setSize = renderer.setSize.bind(renderer);
  renderer.setSize = (...args): void => { previousCamera = []; setSize(...args); };
  // Guard the whole pass: RenderPass clears before invoking renderer.render, even if that inner draw is skipped.
  composer.render = (delta): void => {
    camera.updateMatrixWorld();
    // WebGL uploads these matrices as Float32. Damping continues in doubles long after the uploaded picture is
    // identical; compare at the actual upload precision, against the last drawn frame so small moves accumulate.
    // Keep revision counters at full precision; only uploaded camera values are rounded.
    const look = [...picture(), ...[...camera.matrixWorld.elements, ...camera.matrixWorldInverse.elements, ...camera.projectionMatrix.elements].map(Math.fround)];
    const moving = look.length !== previousLook.length || look.some((value, i) => value !== previousLook[i]);
    previousLook = look;
    beforeDraw(moving);
    renderer.getClearColor(clear);
    const view = [...look, ...[renderer.domElement.width, renderer.domElement.height, clear.r, clear.g, clear.b, renderer.getClearAlpha()].map(Math.fround)];
    const changed = view.length !== previousCamera.length || view.some((value, i) => value !== previousCamera[i]);
    if (changed) {
      previousCamera = view;
      render(delta);
    }
    // The frame is on screen, drawn now or unchanged since: what the picture holds at this moment (2026-10-28).
    onFrame();
  };
}


/** Clip a unit wire's axis in homogeneous coordinates, projecting its compensated world width and round caps. */
export function screenWireIntersectsFrustum(clipMatrix: Matrix4, width: number, viewport: Vector2, pixelScale = 1, bounds?: number[]): boolean {
  const start = new Vector4(0, 0, 0, 1).applyMatrix4(clipMatrix);
  const end = new Vector4(0, 0, 1, 1).applyMatrix4(clipMatrix);
  return screenWireEndpointsInFrustum(start, end, width, viewport, pixelScale, bounds);
}

/** Clip already-projected endpoints, shared between incident wires instead of multiplying a matrix for each wire. */
function screenWireEndpointsInFrustum(start: Vector4, end: Vector4, width: number, viewport: Vector2, pixelScale: number, bounds?: number[]): boolean {
  // Clip depth first so that a wire passing the camera uses its visible endpoint's pixel scale.
  const withinDepth = start.w > 0 && end.w > 0 && Math.abs(start.z) <= start.w && Math.abs(end.z) <= end.w;
  if (!withinDepth && !clipSpatialWireDepth(start, end)) return false;
  width *= pixelScale / Math.max(0.000001, Math.min(start.w, end.w));
  if (bounds) {
    bounds[0] = Math.min(start.x / start.w, end.x / end.w) - width / viewport.x;
    bounds[1] = Math.max(start.x / start.w, end.x / end.w) + width / viewport.x;
    bounds[2] = Math.min(start.y / start.w, end.y / end.w) - width / viewport.y;
    bounds[3] = Math.max(start.y / start.w, end.y / end.w) + width / viewport.y;
  }
  // The frustum is convex: two endpoints inside it always have a visible connecting stroke.
  if (Math.abs(start.x) <= start.w && Math.abs(start.y) <= start.w && Math.abs(end.x) <= end.w && Math.abs(end.y) <= end.w) return true;
  let low = 0, high = 1;
  const padding = [width / viewport.x, width / viewport.y, 0];
  for (let axis = 0; axis < 3; axis++) {
    for (const sign of [-1, 1]) {
      const a = start.w * (1 + padding[axis]) + sign * start.getComponent(axis);
      const b = end.w * (1 + padding[axis]) + sign * end.getComponent(axis);
      if (a < 0 && b < 0) return false;
      if (a < 0) low = Math.max(low, a / (a - b));
      else if (b < 0) high = Math.min(high, a / (a - b));
      if (low > high) return false;
    }
  }
  return true;
}

/**
 * What a press or a hover at a point of the 3D map takes, given the nearest sphere and the nearest wrapper the ray meets
 * there: the sphere's node whenever the ray meets a normal (non-quiet) sphere, nearer or farther than any skin, and the
 * wrapper's seed where it meets no normal sphere (the root's ruling of 2026-11-23, "what is seen is what is pressed").
 * A quiet overview star (when `isQuiet` returns true) yields to a directly hit visible wrapper while remaining pickable
 * in empty space.
 */
export function pickedAt<N>(
  sphere: { node: N; distance: number } | undefined,
  wrapper: { seed: string; distance: number } | null,
  nodeOf: (seed: string) => N | undefined,
  isQuiet?: (node: N) => boolean
): N | undefined {
  if (sphere && !isQuiet?.(sphere.node)) return sphere.node;
  const wrapped = wrapper ? nodeOf(wrapper.seed) : undefined;
  if (wrapped) return wrapped;
  return sphere?.node;
}

/**
 * Unified electron-density Fresnel material for collapsed `"Spatial wrappers"` SDF skins (2026-12-14):
 * reads per-body `(cx, cy, cz, scale)` and `(alpha, lit, dissolve, hovered)` from a NearestFilter RGBAFloat
 * DataTexture (`uWrapperData`), shares `membranePaletteTokens` optical substance with live `"Spatial membranes"`
 * across dark palettes and `Paper` light ground, dissolves center haze on camera approach, and preserves
 * screen-space `fwidth(facing)` History solar-gold `vLit` rims and subtle hover rim lift.
 */
function wrapperSkinShader(dataTex: DataTexture, capacity: number, lighting: SpatialLightingUniforms): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, side: DoubleSide,
    uniforms: {
      uWrapperData: { value: dataTex },
      uWrapperDataInvWidth: { value: 1 / capacity },
      uGroundLight: { value: 0 },
      uBodyColor: { value: new Color() },
      uRimColor: { value: new Color() },
      uSpecColor: { value: new Color() },
      uChanged: { value: new Color() },
      uHoverRim: { value: new Color() },
      uKeyLightDir: { value: new Vector3(-0.38, 0.86, 0.48).normalize() },
      uDoorLightCount: lighting.uDoorLightCount,
      uDoorLightPosRad: lighting.uDoorLightPosRad,
      uDoorLightColInt: lighting.uDoorLightColInt,
      uDoorwayWash: lighting.uDoorwayWash,
      uNeighborBounce: lighting.uNeighborBounce,
      uDefocusMode: lighting.uDefocusMode,
      uDimmingActive: lighting.uDimmingActive,
      uFocusPass: lighting.uFocusPass,
      uFocusCutoff: lighting.uFocusCutoff
    },
    vertexShader: `
      attribute float wrapperGroup;
      uniform sampler2D uWrapperData;
      uniform float uWrapperDataInvWidth;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vAlpha;
      varying float vLit;
      varying float vDissolve;
      varying float vHover;
      void main() {
        float u = (wrapperGroup + 0.5) * uWrapperDataInvWidth;
        vec4 xform = texture2D(uWrapperData, vec2(u, 0.25));
        vec4 style = texture2D(uWrapperData, vec2(u, 0.75));
        vec3 worldPos = xform.xyz + position * xform.w;
        vWorldPos = worldPos;
        vec4 view = modelViewMatrix * vec4(worldPos, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-view.xyz);
        vAlpha = style.x;
        vLit = style.y;
        // Combine camera-proximity dissolve (style.z, preserved verbatim in uWrapperData) with projected-area fill
        // attenuation matching outerSkinFillScale, keeping Fresnel silhouette rims intact with zero extra passes.
        vec4 centerView = modelViewMatrix * vec4(xform.xyz, 1.0);
        float centerDepth = max(1e-3, -centerView.z);
        float localRad = length(position) * xform.w;
        float areaFrac = 0.78539816 * (localRad * abs(projectionMatrix[0][0]) / centerDepth) * (localRad * abs(projectionMatrix[1][1]) / centerDepth);
        float areaDissolve = ${OUTER_SKIN_MAX_ATTENUATION.toFixed(2)} * smoothstep(${OUTER_SKIN_AREA_START.toFixed(2)}, ${OUTER_SKIN_AREA_END.toFixed(2)}, areaFrac);
        vDissolve = max(style.z, areaDissolve);
        vHover = style.w;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float uGroundLight;
      uniform vec3 uBodyColor;
      uniform vec3 uRimColor;
      uniform vec3 uSpecColor;
      uniform vec3 uChanged;
      uniform vec3 uHoverRim;
      uniform vec3 uKeyLightDir;
      ${DOOR_BOUNCE_MEMBRANE_UNIFORMS_PARS}
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vAlpha;
      varying float vLit;
      varying float vDissolve;
      varying float vHover;
      void main() {
        if (vAlpha < 0.004) discard;
        if (uFocusPass > 0.5) {
          bool inFocus = vAlpha >= uFocusCutoff || vHover > 0.5;
          if (uFocusPass < 1.5 && inFocus) discard;
          if (uFocusPass > 1.5 && !inFocus) discard;
        }
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(vView);
        vec3 keyView = normalize((viewMatrix * vec4(uKeyLightDir, 0.0)).xyz);
        float facing = clamp(abs(dot(n, v)), 0.0, 1.0);
        float rim = 1.0 - facing;
        bool isOriginal = uDefocusMode > 2.5 && uDefocusMode < 3.5;
        bool isDofPure = uDefocusMode > 3.5;
        bool isFrost = uDefocusMode > 0.5 && uDefocusMode < 1.5 && uDimmingActive > 0.5 && vAlpha < uFocusCutoff && vHover < 0.5;
        float frostAmt = isFrost ? (1.0 - smoothstep(0.10, uFocusCutoff, vAlpha)) : 0.0;
        float fresnel = pow(rim, mix(mix(2.45, 2.75, uGroundLight), mix(2.05, 2.35, uGroundLight), frostAmt));
        float sheen = pow(max(0.0, dot(n, keyView)), 7.0);
        float glaze = 0.5 + 0.5 * dot(n, normalize(vec3(-0.55, 0.82, 0.35)));
        float sideFactor = gl_FrontFacing ? 1.0 : mix(0.36, 0.20, uGroundLight);

        float rimTint = mix(clamp(glaze * 0.32 + fresnel * 0.68, 0.0, 1.0), smoothstep(0.32, 0.78, rim), uGroundLight);
        vec3 color = mix(uBodyColor, uRimColor, rimTint);
        color += uSpecColor * sheen * mix(0.12, 0.026, uGroundLight) * (1.0 - 0.65 * vDissolve);

        float faceFrost = mix(0.085, 0.045, uGroundLight) * frostAmt * (1.0 - 0.60 * vDissolve);
        float darkFace = (0.024 + 0.040 * glaze) * (1.0 - 0.78 * vDissolve) + 0.08 * sheen * (1.0 - 0.65 * vDissolve) + faceFrost;
        float paperFace = (0.008 + 0.013 * glaze) * (1.0 - 0.78 * vDissolve) + faceFrost;
        float paperEdge = 1.0 - smoothstep(0.0, 2.2 * max(fwidth(facing), 0.001), facing);
        float darkAlpha = darkFace + 0.38 * fresnel;
        float paperAlpha = paperFace + 0.60 * fresnel + 0.22 * paperEdge;
        float alpha = clamp(mix(darkAlpha, paperAlpha, uGroundLight) * sideFactor, 0.0, mix(0.68, 0.72, uGroundLight));

        // Internal fluorescent doorway bounce softly illuminates clear glass rims from within.
        if (!isOriginal && uNeighborBounce > 0.5 && uDoorLightCount > 0) {
          vec3 doorGlow = vec3(0.0);
          for (int di = 0; di < ${MAX_DOOR_LIGHTS}; di++) {
            if (di >= uDoorLightCount) break;
            vec3 dVec = vWorldPos - uDoorLightPosRad[di].xyz;
            float d2 = dot(dVec, dVec);
            float rad = max(uDoorLightPosRad[di].w, 16.0);
            if (d2 > rad * rad * 5.2) continue;
            float dist = sqrt(max(d2, 0.0001));
            float cut = 1.0 - smoothstep(0.55 * rad, 2.2 * rad, dist);
            float prox = ((rad * rad) / (d2 + rad * rad * 0.55)) * cut;
            doorGlow += uDoorLightColInt[di].rgb * (uDoorLightColInt[di].w * prox);
          }
          float glowMag = length(doorGlow);
          if (glowMag > 0.001) {
            if (uGroundLight > 0.5) {
              float paperMix = clamp(glowMag * 0.26 * (0.35 + 0.65 * fresnel), 0.0, 0.25);
              color = mix(color, mix(uRimColor, uDoorwayWash, 0.58), paperMix);
            } else {
              color += doorGlow * (0.34 + 0.78 * fresnel);
              alpha = clamp(alpha + glowMag * (0.052 + 0.18 * fresnel) * sideFactor, 0.0, 0.78);
            }
          }
        }

        float hoverRim = vHover * pow(rim, 2.6);
        color = mix(color, uHoverRim, hoverRim * 0.55);
        alpha += 0.28 * hoverRim;

        float edge = 1.0 - smoothstep(0.0, 2.5 * fwidth(facing), facing);
        if (vLit > 0.0) {
          color = mix(color, uChanged, vLit);
          alpha += 0.7 * vLit * edge;
        }
        float effectiveAlpha = isDofPure ? max(vAlpha, 0.90 * smoothstep(0.02, 0.08, vAlpha)) : vAlpha;
        float outAlpha = alpha * effectiveAlpha;
        if (outAlpha < 0.004) discard;
        gl_FragColor = vec4(color, outAlpha);
        #include <colorspace_fragment>
      }`
  });
}

/**
 * Unified bottom-up concave SDF inner-chamber & veiled-leaf material (`"Spatial shell balloons"`, 2026-12-14, Slice 2B-2):
 * reads per-chamber `(worldX, worldY, worldZ, scale)` and `(alpha, lit, veiled, depthFactor)` from a NearestFilter
 * RGBAFloat DataTexture (`uBalloonData`).
 * - Veiled leaf chambers render front-face only with spatially localized 4-channel archetype weights (`aKindWeights`)
 *   mixed against live palette uniforms (`uKindImpl`, `uKindTest`, `uKindDoc`, `uKindOther`) and tunable `uFrost`
 *   — preserving 100% real 3D orbit parallax and `0 ms` palette switching while retiring the 2D `marbleAtlas`.
 * - Unveiled inner chambers render ultra-clear Fresnel glass (`membranePaletteTokens`) with attenuated back faces so
 *   deeply nested embryos stay legible inside outer `"Spatial wrappers"` while preserving per-chamber History `vLit`.
 */
function balloonChamberShader(dataTex: DataTexture, capacity: number, lighting: SpatialLightingUniforms): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: true, side: DoubleSide,
    uniforms: {
      uBalloonData: { value: dataTex },
      uBalloonDataInvWidth: { value: 1 / capacity },
      uFrost: { value: DEFAULT_VEIL_FROST },
      uGroundLight: { value: 0 },
      uBodyColor: { value: new Color() },
      uRimColor: { value: new Color() },
      uSpecColor: { value: new Color() },
      uChanged: { value: new Color() },
      uKeyLightDir: { value: new Vector3(-0.38, 0.86, 0.48).normalize() },
      uKindImpl: { value: new Color() },
      uKindTest: { value: new Color() },
      uKindDoc: { value: new Color() },
      uKindOther: { value: new Color() },
      uDoorLightCount: lighting.uDoorLightCount,
      uDoorLightPosRad: lighting.uDoorLightPosRad,
      uDoorLightColInt: lighting.uDoorLightColInt,
      uDoorwayWash: lighting.uDoorwayWash,
      uNeighborBounce: lighting.uNeighborBounce,
      uDefocusMode: lighting.uDefocusMode,
      uDimmingActive: lighting.uDimmingActive,
      uFocusPass: lighting.uFocusPass,
      uFocusCutoff: lighting.uFocusCutoff
    },
    vertexShader: `
      attribute float aChamberGroup;
      attribute vec4 aKindWeights;
      uniform sampler2D uBalloonData;
      uniform float uBalloonDataInvWidth;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec4 vKindWeights;
      varying float vAlpha;
      varying float vLit;
      varying float vVeil;
      varying float vDepthFactor;
      void main() {
        float u = (aChamberGroup + 0.5) * uBalloonDataInvWidth;
        vec4 xform = texture2D(uBalloonData, vec2(u, 0.25));
        vec4 style = texture2D(uBalloonData, vec2(u, 0.75));
        vec3 worldPos = xform.xyz + position * xform.w;
        vWorldPos = worldPos;
        vec4 view = modelViewMatrix * vec4(worldPos, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-view.xyz);
        vKindWeights = aKindWeights;
        vAlpha = style.x;
        vLit = style.y;
        vVeil = style.z;
        vDepthFactor = style.w;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float uFrost;
      uniform float uGroundLight;
      uniform vec3 uBodyColor;
      uniform vec3 uRimColor;
      uniform vec3 uSpecColor;
      uniform vec3 uChanged;
      uniform vec3 uKeyLightDir;
      uniform vec3 uKindImpl;
      uniform vec3 uKindTest;
      uniform vec3 uKindDoc;
      uniform vec3 uKindOther;
      ${DOOR_BOUNCE_MEMBRANE_UNIFORMS_PARS}
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec4 vKindWeights;
      varying float vAlpha;
      varying float vLit;
      varying float vVeil;
      varying float vDepthFactor;
      void main() {
        if (vAlpha < 0.004) discard;
        if (uFocusPass > 0.5) {
          bool inFocus = vAlpha >= uFocusCutoff;
          if (uFocusPass < 1.5 && inFocus) discard;
          if (uFocusPass > 1.5 && !inFocus) discard;
        }
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(vView);
        vec3 keyView = normalize((viewMatrix * vec4(uKeyLightDir, 0.0)).xyz);
        float facing = clamp(abs(dot(n, v)), 0.0, 1.0);
        float rim = 1.0 - facing;
        float glaze = 0.5 + 0.5 * dot(n, normalize(vec3(-0.55, 0.82, 0.35)));
        bool isOriginal = uDefocusMode > 2.5 && uDefocusMode < 3.5;
        bool isDofPure = uDefocusMode > 3.5;
        bool isFrost = uDefocusMode > 0.5 && uDefocusMode < 1.5 && uDimmingActive > 0.5 && vAlpha < uFocusCutoff;
        float frostAmt = isFrost ? (1.0 - smoothstep(0.10, uFocusCutoff, vAlpha)) : 0.0;
        vec3 color;
        float alpha;
        float activeFrost = clamp(uFrost, 0.0, 1.0);
        float activeFresnel = 0.0;
        if (vVeil > 0.5) {
          // Veiled concave leaf chambers draw front-face only with spatially localized 3D kind density and tunable frost.
          if (!gl_FrontFacing) discard;
          float frost = clamp(activeFrost + 0.24 * frostAmt, 0.0, 1.0);
          activeFrost = frost;
          float wSum = vKindWeights.x + vKindWeights.y + vKindWeights.z + vKindWeights.w;
          vec3 kindCol = wSum > 0.001
            ? (uKindImpl * vKindWeights.x + uKindTest * vKindWeights.y + uKindDoc * vKindWeights.z + uKindOther * vKindWeights.w) / wSum
            : uBodyColor;
          if (frostAmt > 0.001) {
            float kLum = dot(kindCol, vec3(0.2126, 0.7152, 0.0722));
            kindCol = mix(kindCol, vec3(kLum), 0.45 * frostAmt);
          }
          float fresnel = pow(rim, mix(2.8, 1.85, frost));
          activeFresnel = fresnel;
          float wrap = 0.48 + 0.52 * clamp(0.5 + 0.5 * dot(n, keyView), 0.0, 1.0);
          float sheen = pow(max(0.0, dot(n, keyView)), mix(22.0, 7.0, frost));
          vec3 darkCol = mix(kindCol * wrap, mix(kindCol, uRimColor, 0.62), fresnel * (0.44 + 0.24 * frost)) + uSpecColor * sheen * 0.22;
          vec3 paperTint = kindCol * (0.90 + 0.34 * wrap);
          vec3 paperEdge = mix(kindCol * 1.45, uRimColor, 0.35);
          vec3 paperCol = mix(paperTint, paperEdge, fresnel * (0.42 + 0.22 * frost)) + uSpecColor * sheen * 0.06;
          color = mix(darkCol, paperCol, uGroundLight);
          float darkAlpha = clamp(mix(0.32, 0.64, frost) + mix(0.28, 0.34, frost) * fresnel + 0.08 * sheen, 0.0, 0.90);
          float paperAlpha = clamp(mix(0.32, 0.56, frost) + mix(0.26, 0.32, frost) * fresnel, 0.0, 0.84);
          alpha = mix(darkAlpha, paperAlpha, uGroundLight);
        } else {
          // Unveiled inner concave chambers stay ultra-clear (~0.012 interior wash) with tighter rims and stronger depth attenuation than outer skins.
          float fresnel = pow(rim, mix(mix(3.15, 3.35, uGroundLight), mix(2.55, 2.75, uGroundLight), frostAmt));
          activeFresnel = fresnel;
          float sheen = pow(max(0.0, dot(n, keyView)), 8.0);
          float sideFactor = gl_FrontFacing ? 1.0 : mix(0.20, 0.12, uGroundLight);
          float depthStep = 1.0 / (1.0 + 0.24 * vDepthFactor);
          color = mix(uBodyColor, uRimColor, clamp(glaze * mix(0.22, 0.15, uGroundLight) + fresnel * mix(0.72, 0.82, uGroundLight), 0.0, 1.0));
          color += uSpecColor * sheen * mix(0.08, 0.02, uGroundLight);
          float darkInner = (0.012 + 0.016 * glaze + 0.04 * sheen + 0.22 * fresnel + 0.035 * frostAmt) * depthStep;
          float paperInner = (0.004 + 0.008 * glaze + 0.17 * fresnel + 0.018 * frostAmt) * depthStep;
          alpha = clamp(mix(darkInner, paperInner, uGroundLight) * sideFactor, 0.0, mix(0.36, 0.28, uGroundLight));
        }

        // Local fluorescent doorway bounce: warms unveiled glass rims and diffuses softly through uFrost veiled shells.
        if (!isOriginal && uNeighborBounce > 0.5 && uDoorLightCount > 0) {
          vec3 doorGlow = vec3(0.0);
          for (int di = 0; di < ${MAX_DOOR_LIGHTS}; di++) {
            if (di >= uDoorLightCount) break;
            vec3 dVec = vWorldPos - uDoorLightPosRad[di].xyz;
            float d2 = dot(dVec, dVec);
            float rad = max(uDoorLightPosRad[di].w, 16.0);
            if (d2 > rad * rad * 5.2) continue;
            float dist = sqrt(max(d2, 0.0001));
            float cut = 1.0 - smoothstep(0.55 * rad, 2.2 * rad, dist);
            float prox = ((rad * rad) / (d2 + rad * rad * 0.55)) * cut;
            doorGlow += uDoorLightColInt[di].rgb * (uDoorLightColInt[di].w * prox);
          }
          float glowMag = length(doorGlow);
          if (glowMag > 0.001) {
            if (vVeil > 0.5) {
              float scatter = 0.28 + 0.58 * activeFrost;
              if (uGroundLight > 0.5) {
                color = mix(color, max(color, uDoorwayWash), clamp(glowMag * 0.26 * scatter, 0.0, 0.25));
              } else {
                color += doorGlow * (0.54 * scatter + 0.38 * activeFresnel);
              }
            } else {
              if (uGroundLight > 0.5) {
                color = mix(color, mix(uRimColor, uDoorwayWash, 0.55), clamp(glowMag * 0.26 * (0.35 + 0.65 * activeFresnel), 0.0, 0.25));
              } else {
                color += doorGlow * (0.30 + 0.68 * activeFresnel);
                alpha = clamp(alpha + glowMag * (0.038 + 0.15 * activeFresnel), 0.0, 0.58);
              }
            }
          }
        }

        float edge = 1.0 - smoothstep(0.0, 2.5 * fwidth(facing), facing);
        if (vLit > 0.0) {
          color = mix(color, uChanged, vLit);
          alpha += 0.7 * vLit * edge;
        }
        float effectiveAlpha = isDofPure ? max(vAlpha, 0.90 * smoothstep(0.02, 0.08, vAlpha)) : vAlpha;
        float outAlpha = alpha * effectiveAlpha;
        if (outAlpha < 0.004) discard;
        gl_FragColor = vec4(color, outAlpha);
        #include <colorspace_fragment>
      }`
  });
}

/**
 * The backing rings' material (the trial of 2026-11-27): a square turned to the camera at its sphere's centre, grown in
 * its vertex shader to hold its rings, on which each fragment reads how many pixels it stands outside the sphere's
 * silhouette and draws the 2D card's ring at that distance (view-shared.css): a line `backingLine` wide,
 * `BACKING_GAP_LINES` lines off the silhouette with the kind's wash between, and a soft glow outside reaching
 * `BACKING_GLOW_LINES` lines, all at the strength the sphere's size on screen gives it (`backingStrength`). Code 1 is the
 * tests' ring, its line at 0.8 as a card's `--has-tests-line`; 2 the documentation's alone, under Rings, at full strength
 * as its edge is; 3 both, the tests' inside and the documentation's outside with one glow, in the documentation's colour,
 * round the whole, as Rings draws a card with both. Unlit, so that it reads the same from every side; it writes no depth,
 * so it cuts no wire, and is drawn after the spheres, which hide what of it stands behind them.
 */
function backingRingMaterial(colours: { uTests: { value: Vector3 }; uDocs: { value: Vector3 } }, lighting: SpatialLightingUniforms): ShaderMaterial {
  const gapLines = BACKING_GAP_LINES.toFixed(3), glowLines = BACKING_GLOW_LINES.toFixed(3);
  return new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { ...colours, uFocusPass: lighting.uFocusPass, uFocusCutoff: lighting.uFocusCutoff },
    vertexShader: `
      attribute float spatialOpacity;
      attribute vec4 spatialBacking;
      varying vec2 vLocal;
      varying float vAlpha;
      varying float vRawOpacity;
      varying vec4 vBacking;
      void main() {
        mat4 placed = modelViewMatrix * instanceMatrix;
        vec4 centre = placed * vec4(0.0, 0.0, 0.0, 1.0);
        float radius = length(placed[0].xyz), line = spatialBacking.y, pixels = max(spatialBacking.z, 1.0);
        // Two gaps and two lines, the glow, and a pixel to spare.
        float reach = 1.0 + ((2.0 * ${gapLines} + 2.0 + ${glowLines}) * line + 1.0) / pixels;
        vLocal = position.xy * reach;
        vAlpha = spatialOpacity * spatialBacking.w * smoothstep(8.0, 32.0, -centre.z);
        vRawOpacity = spatialOpacity;
        vBacking = spatialBacking;
        gl_Position = projectionMatrix * (centre + vec4(position.xy * reach * radius, 0.0, 0.0));
      }`,
    fragmentShader: `
      uniform vec3 uTests;
      uniform vec3 uDocs;
      uniform float uFocusPass;
      uniform float uFocusCutoff;
      varying vec2 vLocal;
      varying float vAlpha;
      varying float vRawOpacity;
      varying vec4 vBacking;
      float band(float d, float from, float to) { return clamp(d - from + 0.5, 0.0, 1.0) * clamp(to - d + 0.5, 0.0, 1.0); }
      void main() {
        if (uFocusPass > 0.5) {
          bool inFocus = vRawOpacity >= uFocusCutoff;
          if (uFocusPass < 1.5 && inFocus) discard;
          if (uFocusPass > 1.5 && !inFocus) discard;
        }
        // Pixels outside the sphere's silhouette.
        float d = (length(vLocal) - 1.0) * vBacking.z;
        float line = vBacking.y, gap = ${gapLines} * line;
        bool docsAlone = vBacking.x > 1.5 && vBacking.x < 2.5, both = vBacking.x > 2.5;
        vec3 first = docsAlone ? uDocs : uTests, glowColour = both ? uDocs : first;
        float inner = band(d, gap, gap + line) * (docsAlone ? 1.0 : 0.8);
        float outer = both ? band(d, 2.0 * gap + line, 2.0 * gap + 2.0 * line) : 0.0;
        float edge = both ? 2.0 * gap + 2.0 * line : gap + line;
        float wash = band(d, 0.0, gap) * (docsAlone ? 0.24 : 0.18);
        float glow = 0.32 * (1.0 - smoothstep(0.0, ${glowLines} * line, d - edge)) * step(edge, d);
        float alpha = inner + outer + wash + glow;
        if (alpha < 0.004) discard;
        vec3 colour = (first * (inner + wash) + uDocs * outer + glowColour * glow) / alpha;
        gl_FragColor = vec4(colour, min(alpha, 1.0) * vAlpha);
      }`
  });
}

/**
 * Use Three's near-plane-safe, round-capped straight wide-line shader with our batched transforms, widths, colours,
 * alpha, and dynamic cluster-calibrated depth fog (2026-11-25).
 */
function screenWireMaterial(
  source: MeshLambertMaterial,
  fogUniforms: { uSceneGround: { value: Color }; uFogNear: { value: number }; uFogFar: { value: number }; uGroundLight: { value: number } },
  lighting: SpatialLightingUniforms,
  endpointGradient = false
): LineMaterial {
  const material = new LineMaterial();
  material.uniforms.spatialWidthScale = { value: 1 };
  Object.assign(material.uniforms, fogUniforms);
  material.uniforms.uFocusPass = lighting.uFocusPass;
  material.uniforms.uFocusCutoff = lighting.uFocusCutoff;
  material.uniforms.uDefocusMode = lighting.uDefocusMode;
  // Copy the base material's blending/depth/clipping rules without replacing the line shader or its uniforms.
  Material.prototype.copy.call(material, source);
  material.vertexColors = false; // RGB comes from the instance attribute, not the line addon's endpoint colours.
  const endColorAttrDecl = endpointGradient ? "attribute vec3 spatialColorEnd;\n" : "";
  const colorAssign = endpointGradient
    ? "vSpatialColor = mix(instanceColor, spatialColorEnd, clamp(position.y, 0.0, 1.0));"
    : "vSpatialColor = instanceColor;";
  material.vertexShader = material.vertexShader
    .replace("uniform float linewidth;", `attribute float spatialWidth;\nattribute float spatialOpacity;\nattribute float spatialFogExempt;\n${endColorAttrDecl}uniform float spatialWidthScale;\nvarying float vSpatialOpacity;\nvarying vec3 vSpatialColor;\nvarying float vFogExempt;\nvarying float vViewDepth;\n#define linewidth spatialWidth`)
    .replace("void main() {", `void main() {\nvSpatialOpacity = spatialOpacity;\n${colorAssign}\nvFogExempt = spatialFogExempt;`)
    .replace("modelViewMatrix * vec4( instanceStart, 1.0 )", "modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)")
    .replace("modelViewMatrix * vec4( instanceEnd, 1.0 )", "modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 1.0, 1.0)")
    // Match CPU clipping before calculating endpoint widths. Three's camera-plane trim alone leaves
    // endpoints between the camera and near plane, whose widths distort the visible tapered segment.
    .replace(/\/\/ special case for perspective projection[\s\S]*?\/\/ ndc space/, `
      vec4 originalStart = start;
      vec4 clipStart = projectionMatrix * start;
      vec4 clipEnd = projectionMatrix * end;
      float low = 0.0, high = 1.0;
      for (int plane = 0; plane < 2; plane++) {
        float planeSign = plane == 0 ? -1.0 : 1.0;
        float a = clipStart.w + planeSign * clipStart.z;
        float b = clipEnd.w + planeSign * clipEnd.z;
        if (a < 0.0 && b < 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (a < 0.0) low = max(low, a / (a - b));
        else if (b < 0.0) high = min(high, a / (a - b));
      }
      if (low > high) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      start = mix(originalStart, end, low);
      end = mix(originalStart, end, high);
      clipStart = projectionMatrix * start;
      clipEnd = projectionMatrix * end;
      if (clipStart.w <= 0.0 || clipEnd.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      // ndc space`)
    // The two semicircular caps otherwise retain different radii and depths on an end-on segment.
    .replace("// direction", `
      if (length((ndcEnd.xy - ndcStart.xy) * vec2(aspect, 1.0)) <= 0.000001) {
        if (start.z >= end.z) { end = start; clipEnd = clipStart; ndcEnd = ndcStart; }
        else { start = end; clipStart = clipEnd; ndcStart = ndcEnd; }
      }
      // direction`)
    .replace("offset *= linewidth;", "float pixelScale = abs(projectionMatrix[1][1]) * resolution.y / (2.0 * max(0.000001, abs(position.y < 0.5 ? clipStart.w : clipEnd.w)));\noffset *= linewidth * spatialWidthScale * pixelScale;")
    // A wire viewed exactly end-on still has a finite round cap.
    .replace("dir = normalize( dir );", "dir = length(dir) > 0.000001 ? normalize(dir) : vec2(1.0, 0.0);")
    .replace("vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation", "vec4 mvPosition = ( position.y < 0.5 ) ? start : end;\nvViewDepth = -mvPosition.z;");
  material.fragmentShader = material.fragmentShader
    .replace("#include <color_fragment>", "")
    .replace("uniform float opacity;", "uniform float opacity;\nuniform vec3 uSceneGround;\nuniform float uFogNear;\nuniform float uFogFar;\nuniform float uGroundLight;\nuniform float uFocusPass;\nuniform float uFocusCutoff;\nuniform float uDefocusMode;\nvarying float vSpatialOpacity;\nvarying vec3 vSpatialColor;\nvarying float vFogExempt;\nvarying float vViewDepth;")
    .replace("gl_FragColor = vec4( diffuseColor.rgb, alpha );", `
      if (uFocusPass > 0.5) {
        bool wireInFocus = vFogExempt > 0.5 || vSpatialOpacity >= 0.14;
        if (uFocusPass < 1.5 && wireInFocus) discard;
        if (uFocusPass > 1.5 && !wireInFocus) discard;
      }
      float wireFog = (1.0 - vFogExempt) * clamp((vViewDepth - uFogNear) / max(1.0, uFogFar - uFogNear), 0.0, 1.0) * mix(0.76, 0.54, uGroundLight);
      vec3 wireColor = mix(diffuseColor.rgb * vSpatialColor, uSceneGround, wireFog);
      float baseWireOpacity = uDefocusMode > 3.5 && vSpatialOpacity > 0.004 && vSpatialOpacity < 0.14 ? max(vSpatialOpacity, 0.12) : vSpatialOpacity;
      float wireOpacity = uGroundLight > 0.5 && baseWireOpacity > 0.125 ? mix(baseWireOpacity, min(0.92, pow(baseWireOpacity, 0.80) * 1.18), 0.72) : baseWireOpacity;
      float outAlpha = alpha * wireOpacity * (1.0 - mix(0.70, 0.46, uGroundLight) * wireFog);
      gl_FragColor = vec4( wireColor, outAlpha );`);
  return material;
}
