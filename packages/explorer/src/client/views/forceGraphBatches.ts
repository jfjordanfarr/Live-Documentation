import { BufferAttribute, BufferGeometry, Color, ConeGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, FrontSide, Frustum, InstancedBufferAttribute, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, RingGeometry, ShaderMaterial, Sphere, SphereGeometry, Vector2, Vector3, Vector4, type Camera, type Intersection, type Raycaster, type Scene, type WebGLRenderer } from "three";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";

import { activePalette, marblesDrawn, unitChannels } from "../palette";
import { CHANGED_RIM_FRAGMENT, containedSpherePrimitive, ContainedSphereMaterial } from "./containedSphere";
import { MARBLE_COLOUR, MARBLE_FRAGMENT_PARS, MARBLE_SHINE, MARBLE_VERTEX, MARBLE_VERTEX_PARS, type Marble } from "./forceGraphAppearance";
import { bezierControlPoint, buildDirectorySkeleton, CURVE_SEGMENTS, evalSpatialCurve, updateDirectoryCentroids, wireTaperMultiplier, writeBundleControlPoint, type DirectorySkeleton } from "./forceGraphBundles";
import type { Placed, SpatialNode } from "./forceGraphLayout";
import { clipSpatialWireDepth, pickSpatialWire, spatialSizeScale } from "./forceGraphSizing";
import { mergeWrappers, wrapperAt, type GroupWrappers, type WrapperGeometry, type WrapperHull } from "./forceGraphWrappers";
import type { FrozenBodyMesh, FrozenBodyUnit, FrozenSpatialBody } from "./perspectiveBodies";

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
  mesh: InstancedMesh<BufferGeometry, MeshLambertMaterial | MeshBasicMaterial | LineMaterial>;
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
  /** Whether each sphere carries the history change rim (2026-11-24), in membership order; present on sphere batches. */
  changed?: Uint8Array;
  /** Whether each sphere is exempt from distant aerial-perspective depth fog (2026-11-25), in membership order. */
  fogExempt?: Uint8Array;
  /** Directional taper along each wire (`-1 | 0 | +1`), in membership order; present on link batches (2026-11-25). */
  taper?: Float32Array;
  /** Requested hierarchical edge-bundling strength `β ∈ [0, 1]` per wire, in membership order (2026-11-25). */
  bundleStrength?: Float32Array;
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
  /** Whether a sphere stays at full colour and contrast regardless of camera depth (2026-11-25). */
  fogExempt?: (node: N) => boolean;
  /**
   * Directional width taper along a wire (2026-11-25): `+1` widens `t=0` (`Offers`) to `1.45×` and narrows `t=1` (`Uses`)
   * to `0.55×`; `-1` reverses the taper so `t=1` (`Offers`) is `1.45×`; `0` draws uniform width.
   */
  linkTaper?: (link: L) => number;
  /** Hierarchical edge-bundling strength `β ∈ [0, 1]` for a wire; `0` draws straight (2026-11-25). */
  linkBundleStrength?: (link: L) => number;
  /** Directory path of a node for hierarchical edge bundling (2026-11-25). */
  nodeDirectory?: (node: N) => string;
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
}

/** Pack documented nodes and wires straight into three instance buffers; camera changes never build scene proxies. */
export function createSpatialBuffers<N extends SpatialNode, L extends SpatialDrawLink<N>>(scene: Scene, style: SpatialDrawStyle<N, L>, renderer?: WebGLRenderer) {
  // The spheres' linear-light uniforms shared by every sphere material (marbles' two roles and the history change rim),
  // converted from sRGB by Three's `Color.set` and updated from the palette in force (`recolour`).
  const sphereColours = { uMarbleOffers: { value: new Color() }, uMarbleUses: { value: new Color() }, uChanged: { value: new Color() } };
  // Aerial-perspective depth fog uniforms for free spheres (`nodes`, 2026-11-25): blends distant non-exempt spheres
  // gently toward `scene.ground` so foreground subjects stand out from background clutter.
  const fogUniforms = { uSceneGround: { value: new Color() }, uFogNear: { value: 900 }, uFogFar: { value: 2850 } };
  const paintSpheres = (): void => {
    const { role, history, scene: scenePalette } = activePalette();
    sphereColours.uMarbleOffers.value.set(role.offers);
    sphereColours.uMarbleUses.value.set(role.uses);
    sphereColours.uChanged.value.set(history.changed);
    fogUniforms.uSceneGround.value.set(scenePalette.ground);
  };
  paintSpheres();
  /**
   * A transparent instanced material whose alpha each instance carries; a lit one that `marbled` may draw its spheres as
   * marbles (2026-11-17) and draws the history change rim in `uChanged` (2026-11-24), the marble pattern standing in the
   * unit sphere the geometry's positions describe. When `fogged`, distant non-exempt spheres gently recede toward
   * `uSceneGround` for aerial-perspective depth cues (2026-11-25).
   */
  const alphaMaterial = (lit = true, marbled = false, fogged = false): MeshLambertMaterial | MeshBasicMaterial => {
    const material = lit ? new MeshLambertMaterial({ transparent: true }) : new MeshBasicMaterial({ transparent: true, depthWrite: false });
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\nattribute float spatialOpacity;\nvarying float vSpatialOpacity;${marbled ? `\nattribute float spatialChanged;\nvarying float vChanged;${MARBLE_VERTEX_PARS}\n${MARBLE_LOCAL_PARS}` : ""}${fogged ? "\nattribute float spatialFogExempt;\nvarying float vFogExempt;\nvarying float vViewDepth;" : ""}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvSpatialOpacity = spatialOpacity;${marbled ? `\nvChanged = spatialChanged;${MARBLE_VERTEX}\n#ifdef MARBLES\nvMarbleLocal = position;\n#endif` : ""}${fogged ? "\nvFogExempt = spatialFogExempt;" : ""}`);
      if (fogged) {
        shader.vertexShader = shader.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\nvViewDepth = -mvPosition.z;");
      }
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying float vSpatialOpacity;${marbled ? `\nuniform vec3 uChanged;\nvarying float vChanged;${MARBLE_FRAGMENT_PARS}\n${MARBLE_LOCAL_PARS}\n#define MARBLE_LOCAL normalize(vMarbleLocal)` : ""}${fogged ? "\nuniform vec3 uSceneGround;\nuniform float uFogNear;\nuniform float uFogFar;\nvarying float vFogExempt;\nvarying float vViewDepth;" : ""}`)
        .replace("#include <color_fragment>", `#include <color_fragment>\ndiffuseColor.a *= vSpatialOpacity;${marbled ? MARBLE_COLOUR : ""}`);
      const fogFragment = fogged
        ? "\nfloat fogFactor = (1.0 - vFogExempt) * clamp((vViewDepth - uFogNear) / max(1.0, uFogFar - uFogNear), 0.0, 1.0) * 0.36;\noutgoingLight = mix(outgoingLight, uSceneGround, fogFactor);"
        : "";
      if (marbled || fogged) {
        shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `${marbled ? `${MARBLE_SHINE}${CHANGED_RIM_FRAGMENT}` : ""}${fogFragment}\n#include <opaque_fragment>`);
        if (marbled) Object.assign(shader.uniforms, sphereColours);
        if (fogged) Object.assign(shader.uniforms, fogUniforms);
      }
    };
    material.customProgramCacheKey = () => `spatial-instance-alpha-${lit ? "lit" : "flat"}${marbled ? "-marbled-rim" : ""}${fogged ? "-fog" : ""}`;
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
      mesh.geometry.setAttribute("spatialCurveMid", new InstancedBufferAttribute(new Float32Array(3 * batch.capacity), 3).setUsage(DynamicDrawUsage));
      mesh.geometry.setAttribute("spatialCurveStrength", new InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(DynamicDrawUsage));
      mesh.geometry.setAttribute("spatialTaper", new InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(DynamicDrawUsage));
      batch.taper = new Float32Array(batch.capacity);
      batch.bundleStrength = new Float32Array(batch.capacity);
    }
    if (batch.marbles) { marbleAttributes(mesh.geometry, batch.capacity); batch.marbles = new Float64Array(MARBLE_VALUES * batch.capacity); }
    if (batch.changed) { mesh.geometry.setAttribute("spatialChanged", new InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(DynamicDrawUsage)); batch.changed = new Uint8Array(batch.capacity); }
    if (batch.fogExempt) { mesh.geometry.setAttribute("spatialFogExempt", new InstancedBufferAttribute(new Float32Array(batch.capacity), 1).setUsage(DynamicDrawUsage)); batch.fogExempt = new Uint8Array(batch.capacity); }
    batch.depths = new Float64Array(batch.capacity); batch.serials = new Float64Array(batch.capacity);
    batch.appearance = new Float64Array(5 * batch.capacity); batch.enabled = new Uint8Array(batch.capacity);
  };
  const make = <T>(kind: string, geometry: BufferGeometry, material: MeshLambertMaterial | MeshBasicMaterial | LineMaterial, renderOrder = 0, marbled = false, fogged = false): SpatialDrawBatch<T> => {
    const mesh = new InstancedMesh(geometry, material, 1);
    mesh.name = `Spatial ${kind}`; mesh.count = 0; mesh.frustumCulled = false; mesh.renderOrder = renderOrder;
    const batch: SpatialDrawBatch<T> = { mesh, entries: [], ordered: [], visible: [], unseen: [], depths: new Float64Array(),
      serials: new Float64Array(), appearance: new Float64Array(), enabled: new Uint8Array(), capacity: 0,
      ...(marbled ? { marbles: new Float64Array(), changed: new Uint8Array() } : null),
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
  // The wires are drawn first and write their depth; the spheres and arrows come after and blend over them. A sphere in
  // front of a wire covers it by its own alpha, so a faded sphere lets the wire show through instead of cutting a hole
  // in it, and a sphere behind a wire stays behind it (2026-10-30; before, the spheres were drawn first and every
  // sphere, faded or not, cut the wires behind it).
  const nodes = make<N>("nodes", new SphereGeometry(1, 12, 12), alphaMaterial(true, true, true), 10, true, true);
  const lineSource = new MeshLambertMaterial({ transparent: true, depthWrite: true });
  const lines = make<L>("links", createWireRibbonGeometry(), screenWireMaterial(lineSource), 0);
  lineSource.dispose();
  const arrows = make<L>("arrows", new ConeGeometry(.25, 1, 8).translate(0, .5, 0).rotateX(Math.PI / 2), alphaMaterial(), 10);
  // A ring around a sphere that has more behind it (the owner's choice of 2026-11-02): flat, turned to the camera, unlit
  // so that it reads the same from every side, drawn after the spheres and writing no depth, so that it cuts no wire.
  // One entry per sphere, enabled while the style gives it a colour, so that the set of rings follows the appearance.
  const rings = make<N>("rings", new RingGeometry(1.35, SPATIAL_RING_OUTER_RADIUS, 32), alphaMaterial(false), 11);
  const nodeEntries = new WeakMap<N, SpatialDrawEntry<N>>(), linkEntries = new WeakMap<L, SpatialDrawEntry<L>>(), arrowEntries = new WeakMap<L, SpatialDrawEntry<L>>();
  const ringEntries = new WeakMap<N, SpatialDrawEntry<N>>();
  const colors = new Map<string, { color: Color; alpha: number }>();
  let serial = 0, appearanceDirty = true;
  let wireScale = 1;
  let positions = new Float64Array(), clips = new Float64Array(), drawnRadii = new Float64Array(), nodeSeen = new Uint8Array();
  const billboard = new Quaternion();
  let lineEnds = new Uint32Array(), arrowEnds = new Uint32Array(), lineBounds = new Float64Array(), lineTrims = new Float64Array();
  let lineCurveMid = new Float64Array(), lineCurveStrength = new Float32Array();
  let skeleton: DirectorySkeleton = buildDirectorySkeleton([], [], 0);
  let hasNodeDirectory = false;
  const matrix = new Matrix4(), projection = new Matrix4(), rotation = new Matrix4(), segMatrix = new Matrix4();
  const clipStart = new Vector4(), clipEnd = new Vector4(), clipTrimA = new Vector4(), clipTrimB = new Vector4(), clipControl = new Vector4(), bounds: number[] = [];
  const frustum = new Frustum(), sphere = new Sphere(), point = new Vector3(), end = new Vector3(), scale = new Vector3(), quaternion = new Quaternion();
  const viewport = new Vector2(), up = new Vector3(0, 1, 0);
  const pickProxy = new Mesh(nodes.mesh.geometry, nodes.mesh.material);
  // The wrapped groups (2026-11-05): one mesh for every wrapper, drawn after the spheres and rings, writing no depth, so
  // that a wrapper veils what stands behind it and cuts no wire; its vertices are written from the seeds' live places.
  const wrapperMaterial = wrapperShader(false);
  const wrappers = new Mesh(new BufferGeometry(), wrapperMaterial);
  wrappers.name = "Spatial wrappers"; wrappers.frustumCulled = false; wrappers.renderOrder = 12; wrappers.visible = false;
  wrappers.raycast = () => {};
  wrappers.userData.spatialWrappers = { look: "off", seeds: [] as string[], popping: [] as string[], vertices: 0, triangles: 0, ranges: [] as unknown[] };
  scene.add(wrappers);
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
  if (containedFile.material) Object.assign(containedFile.material.uniforms, sphereColours);
  const unitFiles = unitMesh("Spatial shell files", containedFile.geometry, containedFile.material ?? alphaMaterial(true, true), 10);
  marbleAttributes(unitFiles.geometry, 1);
  unitFiles.geometry.setAttribute("spatialChanged", new InstancedBufferAttribute(new Float32Array(1), 1).setUsage(DynamicDrawUsage));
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
  const balloonMaterial = wrapperShader(true);
  const unitBalloons = unitMesh("Spatial shell balloons", new SphereGeometry(1, 24, 16), balloonMaterial, 11);
  /** Each balloon's own instance values beside its matrix, colour and opacity: whether it is veiled, and whether the step lights it. */
  const BALLOON_VALUES = ["spatialVeil", "spatialLit"] as const;
  for (const name of BALLOON_VALUES) unitBalloons.geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(1), 1).setUsage(DynamicDrawUsage));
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
    read(nodes, style.nodeColor, style.radius, style.sphere ?? (() => true), .75);
    // A marble's glass and veins, in linear light as the instance colour is; a plain sphere's all zero.
    const marbles = nodes.marbles!, changed = nodes.changed!, fogExempt = nodes.fogExempt!;
    for (let i = 0; i < nodes.entries.length; i++) {
      const node = nodes.entries[i].data;
      changed[i] = style.changed?.(node) ? 1 : 0;
      fogExempt[i] = style.fogExempt?.(node) ? 1 : 0;
      const marble = style.marble?.(node) ?? null, at = MARBLE_VALUES * i;
      if (!marble) { marbles.fill(0, at, at + MARBLE_VALUES); continue; }
      const glass = colorOf(marble.glass).color;
      marbles[at] = glass.r; marbles[at + 1] = glass.g; marbles[at + 2] = glass.b;
      marbles[at + 3] = marble.offers; marbles[at + 4] = marble.uses; marbles[at + 5] = marble.seed; marbles[at + 6] = 1;
    }
    read(lines, style.linkColor, link => Math.ceil(style.linkWidth(link) * 10) / 10, style.linkVisible, 1);
    const tapers = lines.taper!, bundleStrengths = lines.bundleStrength!;
    for (let i = 0; i < lines.entries.length; i++) {
      const link = lines.entries[i].data;
      tapers[i] = style.linkTaper?.(link) ?? 0;
      bundleStrengths[i] = style.linkBundleStrength?.(link) ?? 0;
    }
    read(arrows, style.linkColor, style.arrowLength, style.linkVisible, 3);
    // A ring takes its sphere's radius, read above, and its own colour and alpha; no colour, no ring.
    for (let i = 0; i < rings.entries.length; i++) {
      const ring = style.ring(rings.entries[i].data), tint = ring === null ? null : colorOf(ring), at = i * 5;
      rings.appearance[at] = tint?.color.r ?? 0; rings.appearance[at + 1] = tint?.color.g ?? 0; rings.appearance[at + 2] = tint?.color.b ?? 0;
      rings.appearance[at + 3] = tint?.alpha ?? 0; rings.appearance[at + 4] = nodes.appearance[at + 4];
      rings.enabled[i] = Number(rings.entries[i].enabled = tint !== null);
    }
  };
  const setData = (data: { nodes: N[]; links: L[] }): void => {
    const byId = new Map(data.nodes.map((node, index) => [node.id, index]));
    nodeIndex.clear();
    for (const [id, index] of byId) nodeIndex.set(id, index);
    nodes.entries.length = lines.entries.length = arrows.entries.length = rings.entries.length = 0;
    for (const node of data.nodes) { nodes.entries.push(entryFor(nodeEntries, node)); rings.entries.push(entryFor(ringEntries, node)); }
    for (const link of data.links) {
      lines.entries.push(entryFor(linkEntries, link));
      if (style.arrowLength(link) > 0) arrows.entries.push(entryFor(arrowEntries, link));
    }
    reserve(nodes); reserve(lines); reserve(arrows); reserve(rings);
    if (positions.length < nodes.capacity * 3) {
      positions = new Float64Array(nodes.capacity * 3); clips = new Float64Array(nodes.capacity * 4); drawnRadii = new Float64Array(nodes.capacity);
      nodeSeen = new Uint8Array(nodes.capacity);
    }
    if (lineEnds.length < lines.capacity * 2) {
      lineEnds = new Uint32Array(lines.capacity * 2);
      lineBounds = new Float64Array(lines.capacity * 4);
      lineTrims = new Float64Array(lines.capacity * 2);
      lineCurveMid = new Float64Array(lines.capacity * 3);
      lineCurveStrength = new Float32Array(lines.capacity);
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
    hasNodeDirectory = Boolean(style.nodeDirectory);
    skeleton = hasNodeDirectory
      ? buildDirectorySkeleton(data.nodes.map(style.nodeDirectory!), lineEnds, lines.entries.length)
      : buildDirectorySkeleton([], [], 0);
    appearanceDirty = true;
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
  const upload = <T>(batch: SpatialDrawBatch<T>, write: (array: InstancedBufferAttribute["array"], offset: number, index: number) => void): void => {
    const { mesh, ordered, appearance } = batch, opacity = mesh.geometry.getAttribute("spatialOpacity"), width = mesh.geometry.getAttribute("spatialWidth"), changedAttr = mesh.geometry.getAttribute("spatialChanged"), fogExemptAttr = mesh.geometry.getAttribute("spatialFogExempt");
    const curveMidAttr = mesh.geometry.getAttribute("spatialCurveMid"), curveStrengthAttr = mesh.geometry.getAttribute("spatialCurveStrength"), taperAttr = mesh.geometry.getAttribute("spatialTaper");
    if (!batch.entries.length) { mesh.count = 0; return; }
    const matrices = mesh.instanceMatrix.array, colors = mesh.instanceColor!.array, alphas = opacity.array, widths = width?.array, marbles = batch.marbles, changed = batch.changed, changedValues = changedAttr?.array;
    const fogExempt = batch.fogExempt, fogExemptValues = fogExemptAttr?.array;
    const curveMids = curveMidAttr?.array, curveStrengths = curveStrengthAttr?.array, tapers = batch.taper, taperValues = taperAttr?.array;
    for (let slot = 0; slot < ordered.length; slot++) {
      const index = ordered[slot], at = index * 5, c = slot * 3;
      batch.entries[index].slot = slot;
      write(matrices, slot * 16, index);
      colors[c] = appearance[at]; colors[c + 1] = appearance[at + 1]; colors[c + 2] = appearance[at + 2];
      alphas[slot] = appearance[at + 3];
      if (widths) widths[slot] = appearance[at + 4];
      if (marbles) writeMarble(mesh.geometry, slot, marbles, MARBLE_VALUES * index);
      if (changedValues && changed) changedValues[slot] = changed[index];
      if (fogExemptValues && fogExempt) fogExemptValues[slot] = fogExempt[index];
      if (curveMids && curveStrengths) {
        const m = index * 3;
        curveMids[c] = lineCurveMid[m]; curveMids[c + 1] = lineCurveMid[m + 1]; curveMids[c + 2] = lineCurveMid[m + 2];
        curveStrengths[slot] = lineCurveStrength[index];
      }
      if (taperValues && tapers) taperValues[slot] = tapers[index];
    }
    mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; opacity.needsUpdate = true;
    if (width) width.needsUpdate = true;
    if (marbles) markMarbles(mesh.geometry);
    if (changedAttr) changedAttr.needsUpdate = true;
    if (fogExemptAttr) fogExemptAttr.needsUpdate = true;
    if (curveMidAttr) curveMidAttr.needsUpdate = true;
    if (curveStrengthAttr) curveStrengthAttr.needsUpdate = true;
    if (taperAttr) taperAttr.needsUpdate = true;
  };
  const update = (camera: Camera, width: number, height: number, nodeResistance: number, wireResistance: number, target: Vector3): void => {
    refreshStyle(); viewport.set(width, height);
    const camDist = Math.max(10, camera.position.distanceTo(target));
    fogUniforms.uFogNear.value = camDist * 0.9;
    fogUniforms.uFogFar.value = camDist * 2.85;
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth);
    const pixelScale = Math.abs(camera.projectionMatrix.elements[5]) * height / 2;
    const nodeScale = sphereScale = spatialSizeScale(target, camera, height, nodeResistance);
    wireScale = spatialSizeScale(target, camera, height, wireResistance);
    nodes.visible.length = nodes.unseen.length = lines.visible.length = lines.unseen.length = arrows.visible.length = arrows.unseen.length = rings.visible.length = rings.unseen.length = 0;
    // Read each mutable layout position once. The far larger wire pass uses only contiguous numeric inputs.
    for (let i = 0; i < nodes.entries.length; i++) {
      const node = nodes.entries[i].data, p = i * 3, c = i * 4;
      const x = positions[p] = node.x ?? 0, y = positions[p + 1] = node.y ?? 0, z = positions[p + 2] = node.z ?? 0;
      drawnRadii[i] = nodes.appearance[i * 5 + 4] * (nodes.enabled[i] ? nodeScale : 1);
      clipStart.set(x, y, z, 1).applyMatrix4(projection).toArray(clips, c);
      nodes.depths[i] = clipStart.z / clipStart.w;
    }
    for (const i of nodes.ordered) {
      sphere.center.fromArray(positions, i * 3); sphere.radius = drawnRadii[i];
      const seen = frustum.intersectsSphere(sphere);
      nodeSeen[i] = Number(seen);
      (seen && nodes.enabled[i] ? nodes.visible : nodes.unseen).push(i);
    }
    let anyBundled = false;
    if (hasNodeDirectory && lines.bundleStrength) {
      for (let i = 0; i < lines.entries.length; i++) {
        if (lines.enabled[i] && lines.bundleStrength[i] > 0) { anyBundled = true; break; }
      }
    }
    if (anyBundled) updateDirectoryCentroids(skeleton, positions, nodes.entries.length);
    for (const i of lines.ordered) {
      const a = lineEnds[2 * i], b = lineEnds[2 * i + 1];
      clipStart.fromArray(clips, a * 4); clipEnd.fromArray(clips, b * 4);
      // The wire runs from the drawn surface of one sphere to the other's (2026-10-30): it neither pierces its own
      // spheres nor is cut by them, and two spheres that touch or overlap have no wire between them to draw.
      const pa = a * 3, pb = b * 3;
      const dx = positions[pb] - positions[pa], dy = positions[pb + 1] - positions[pa + 1], dz = positions[pb + 2] - positions[pa + 2];
      const length = Math.hypot(dx, dy, dz);
      const apart = length > drawnRadii[a] + drawnRadii[b];
      const from = apart ? drawnRadii[a] / length : 0, to = apart ? 1 - drawnRadii[b] / length : 0;
      lineTrims[2 * i] = from; lineTrims[2 * i + 1] = to;
      const desiredStrength = anyBundled && lines.enabled[i] && apart ? (lines.bundleStrength?.[i] ?? 0) : 0;
      let effectiveStrength = 0;
      const ax = positions[pa] + dx * from, ay = positions[pa + 1] + dy * from, az = positions[pa + 2] + dz * from;
      const bx = positions[pa] + dx * to, by = positions[pa + 1] + dy * to, bz = positions[pa + 2] + dz * to;
      if (desiredStrength > 0 && writeBundleControlPoint(skeleton, i, ax, ay, az, bx, by, bz, lineCurveMid, i * 3)) {
        effectiveStrength = desiredStrength;
      } else {
        lineCurveMid[i * 3] = 0.5 * (ax + bx);
        lineCurveMid[i * 3 + 1] = 0.5 * (ay + by);
        lineCurveMid[i * 3 + 2] = 0.5 * (az + bz);
      }
      lineCurveStrength[i] = effectiveStrength;
      const maxWidth = lines.appearance[i * 5 + 4] * wireScale * ((lines.taper?.[i] ?? 0) !== 0 ? 1.45 : 1);
      let visible: boolean;
      if (effectiveStrength > 0) {
        clipTrimA.lerpVectors(clipStart, clipEnd, from);
        clipTrimB.lerpVectors(clipStart, clipEnd, to);
        const q = bezierControlPoint(ax, ay, az, bx, by, bz, lineCurveMid[i * 3], lineCurveMid[i * 3 + 1], lineCurveMid[i * 3 + 2], effectiveStrength);
        clipControl.set(q.x, q.y, q.z, 1).applyMatrix4(projection);
        lines.depths[i] = (clipTrimA.z + 2 * clipControl.z + clipTrimB.z) / (clipTrimA.w + 2 * clipControl.w + clipTrimB.w);
        visible = Boolean(lines.enabled[i]) && apart && screenCurveInFrustum(clipTrimA, clipControl, clipTrimB, maxWidth, viewport, pixelScale, bounds);
      } else {
        lines.depths[i] = (clipStart.z + clipEnd.z) / (clipStart.w + clipEnd.w);
        visible = Boolean(lines.enabled[i]) && apart && screenWireEndpointsInFrustum(clipStart, clipEnd, maxWidth, viewport, pixelScale, bounds);
      }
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
      (arrows.enabled[i] && frustum.intersectsSphere(sphere) ? arrows.visible : arrows.unseen).push(i);
    }
    // A ring stands where its sphere stands, at the sphere's depth, turned to the camera.
    camera.getWorldQuaternion(billboard);
    for (const i of rings.ordered) { rings.depths[i] = nodes.depths[i]; (rings.enabled[i] && nodeSeen[i] ? rings.visible : rings.unseen).push(i); }
    sort(nodes); sort(lines); sort(arrows); sort(rings);
    upload(rings, (array, at, i) => {
      const r = drawnRadii[i];
      matrix.compose(point.fromArray(positions, i * 3), billboard, scale.set(r, r, r)).toArray(array, at);
    });
    upload(nodes, (array, at, i) => {
      const p = i * 3;
      array[at] = array[at + 5] = array[at + 10] = drawnRadii[i];
      array[at + 12] = positions[p]; array[at + 13] = positions[p + 1]; array[at + 14] = positions[p + 2];
    });
    upload(lines, (array, at, i) => {
      const a = lineEnds[2 * i] * 3, b = lineEnds[2 * i + 1] * 3, from = lineTrims[2 * i], span = lineTrims[2 * i + 1] - from;
      const dx = positions[b] - positions[a], dy = positions[b + 1] - positions[a + 1], dz = positions[b + 2] - positions[a + 2];
      array[at + 8] = dx * span; array[at + 9] = dy * span; array[at + 10] = dz * span;
      array[at + 12] = positions[a] + dx * from; array[at + 13] = positions[a + 1] + dy * from; array[at + 14] = positions[a + 2] + dz * from;
    });
    upload(arrows, (array, at, i) => { arrowMatrix(i).toArray(array, at); });
    const material = lines.mesh.material as LineMaterial;
    material.resolution.copy(viewport); material.uniforms.spatialWidthScale.value = wireScale;
    updateWrappers(camera);
  };
  /** Write every wrapper at its seed's place this frame, the farthest first so that nearer veils blend over farther ones. */
  const updateWrappers = (camera: Camera): void => {
    // Off, with nothing drawn, is the picture as it was before wrappers: nothing is written.
    if (wrapperLook === "off" && !wrappers.visible && !unitFiles.visible && !unitBalloons.visible) return;
    // A wrapper stands at its node's place this frame, or, for one bursting after its node left the picture, at the place given.
    const placeOf = (seed: string): Placed | undefined => {
      const index = nodeIndex.get(seed);
      if (index === undefined) return wrapperPlaceOf(seed);
      seedPlace.x = positions[3 * index]; seedPlace.y = positions[3 * index + 1]; seedPlace.z = positions[3 * index + 2];
      return seedPlace;
    };
    const eye = camera.position;
    const distance = new Map<string, number>();
    for (const seed of wrapperLook === "off" ? [] : wrapperSeeds) {
      const at = wrapperHullOf(seed) ? placeOf(seed) : undefined;
      if (at) distance.set(seed, Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z));
    }
    const ordered = [...distance.keys()].sort((a, b) => distance.get(b)! - distance.get(a)! || (a < b ? -1 : a > b ? 1 : 0));
    wrapperDrawn = mergeWrappers(ordered, wrapperHullOf, placeOf, wrapperStyle.scale);
    const geometry = wrappers.geometry, count = wrapperDrawn.groups.length;
    // A skin's opacity is its node's, at the share the step of the history leaves it, and it is lit where it carries a change.
    // Outer skins dissolve their center haze smoothly as the camera approaches (`1.8r -> 0.9r`), preserving a crisp rim (2026-11-25).
    const alphas = new Float32Array(count), lit = new Float32Array(count), dissolve = new Float32Array(count);
    const skinAlpha = (seed: string): number => wrapperStyle.alpha(seed) * skinOf(seed).alpha;
    for (const range of wrapperDrawn.ranges) {
      alphas.fill(skinAlpha(range.seed), range.vertexStart, range.vertexStart + range.vertexCount);
      if (skinOf(range.seed).lit) lit.fill(1, range.vertexStart, range.vertexStart + range.vertexCount);
      const r = range.radius, dist = distance.get(range.seed) ?? Infinity;
      const t = r > 0 ? Math.max(0, Math.min(1, (1.8 * r - dist) / (0.9 * r))) : 0;
      dissolve.fill(t * t * (3 - 2 * t), range.vertexStart, range.vertexStart + range.vertexCount);
    }
    const attribute = (name: string, array: Float32Array, size: number): void => {
      const current = geometry.getAttribute(name) as BufferAttribute | undefined;
      if (current && current.array.length === array.length) { (current.array as Float32Array).set(array); current.needsUpdate = true; }
      else geometry.setAttribute(name, new BufferAttribute(array, size).setUsage(DynamicDrawUsage));
    };
    attribute("position", wrapperDrawn.positions, 3); attribute("normal", wrapperDrawn.normals, 3); attribute("wrapperLocal", wrapperDrawn.local, 3);
    attribute("wrapperGroup", wrapperDrawn.groups, 1); attribute("wrapperAlpha", alphas, 1); attribute("wrapperLit", lit, 1); attribute("wrapperDissolve", dissolve, 1);
    const index = geometry.getIndex();
    if (index && index.array.length === wrapperDrawn.indices.length) { (index.array as Uint32Array).set(wrapperDrawn.indices); index.needsUpdate = true; }
    else geometry.setIndex(new BufferAttribute(wrapperDrawn.indices, 1).setUsage(DynamicDrawUsage));
    geometry.setDrawRange(0, wrapperDrawn.indices.length);
    const hovered = wrapperStyle.hovered === null ? undefined : wrapperDrawn.ranges.find(range => range.seed === wrapperStyle.hovered);
    wrapperMaterial.uniforms.uHover.value = hovered && !wrapperStyle.popping.has(hovered.seed) ? hovered.group : -1;
    balloonMaterial.uniforms.uLook.value = wrapperMaterial.uniforms.uLook.value = wrapperLook === "skin" ? 0 : 1;
    wrapperMaterial.uniforms.uRim.value = wrapperLook === "cloud-rim" ? 1 : 0;
    wrappers.visible = wrapperDrawn.ranges.length > 0;
    wrappers.userData.spatialWrappers = { look: wrapperLook, seeds: wrapperDrawn.ranges.map(range => range.seed).filter(seed => !wrapperStyle.popping.has(seed)).sort(),
      popping: wrapperDrawn.ranges.map(range => range.seed).filter(seed => wrapperStyle.popping.has(seed)).sort(),
      vertices: count, triangles: wrapperDrawn.indices.length / 3,
      ranges: wrapperDrawn.ranges.map(range => ({ seed: range.seed, x: range.centre.x, y: range.centre.y, z: range.centre.z, radius: range.radius, alpha: skinAlpha(range.seed), lit: skinOf(range.seed).lit })) };
    updateUnits();
  };
  /**
   * Write what each skin shows within it this frame, at its place and growth, in its opacity (2026-11-06): under the Skin
   * look alone, since the clouds veil what they hold, and never for one bursting open, whose units now stand in the picture.
   */
  /** One unit's marble values, written into its slot. */
  const marbleValues = new Float64Array(MARBLE_VALUES);
  const updateUnits = (): void => {
    type Drawn = { seed: string; id: string; kind: FrozenBodyUnit["kind"]; x: number; y: number; z: number; radius: number; color: Color; alpha: number; veil: number; lit: number; depth: number; parent?: string; level?: number; marble?: Marble };
    const files: Drawn[] = [], balloons: Drawn[] = [];
    const white = colorOf(activePalette().history.changed).color;
    const ranges = new Map(wrapperDrawn.ranges.map(range => [range.seed, range]));
    if (wrapperLook !== "off") for (const seed of wrapperSeeds) {
      // A body stands where its skin is drawn, or, before its hull is built, where its node stands.
      const range = ranges.get(seed), index = nodeIndex.get(seed);
      const centre = range?.centre ?? (index === undefined ? wrapperPlaceOf(seed) : { x: positions[3 * index], y: positions[3 * index + 1], z: positions[3 * index + 2] });
      if (!centre) continue;
      const scale = range ? wrapperStyle.scale(seed) : 1, alpha = wrapperStyle.alpha(seed);
      // A shell not drawn as a sphere whose skin is not built yet stands as one clear balloon of its body, in every look,
      // and carries the step of the history as its skin will.
      if (!range && index !== undefined && !nodes.enabled[index]) {
        const skin = skinOf(seed);
        balloons.push({ seed, id: seed, kind: "body", ...centre, radius: nodes.appearance[5 * index + 4], color: white, alpha: alpha * skin.alpha, veil: 0, lit: skin.lit ? 1 : 0,
          depth: depthOf(centre.x, centre.y, centre.z) });
      }
      const units = wrapperLook === "skin" && !wrapperStyle.popping.has(seed) ? wrapperUnitsOf(seed) : undefined;
      if (!units) continue;
      for (const unit of units) {
        const x = centre.x + unit.x * scale, y = centre.y + unit.y * scale, z = centre.z + unit.z * scale;
        // A file draws as a sphere does under the zoom's resistance, never past the room it keeps inside its bubble.
        const file = unit.kind === "file", tint = file ? colorOf(unit.color ?? activePalette().history.changed) : null;
        (file ? files : balloons).push({ seed, id: unit.id, kind: unit.kind, x, y, z,
          radius: (file ? Math.min(unit.radius * sphereScale, unit.reach) : unit.radius) * scale, color: tint?.color ?? white,
          alpha: (file ? .75 * (tint?.alpha ?? 1) : unit.alpha ?? 1) * alpha, veil: unit.veiled ? 1 : 0, lit: unit.lit ? 1 : 0,
          depth: depthOf(x, y, z), parent: unit.parent, level: unit.depth, ...(file && unit.marble ? { marble: unit.marble } : null) });
      }
    }
    const write = (mesh: InstancedMesh, drawn: Drawn[]): void => {
      // Farthest first, so that nearer units blend over farther ones.
      drawn.sort((a, b) => b.depth - a.depth || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      if (drawn.length > mesh.instanceMatrix.count) {
        const capacity = Math.max(drawn.length, 2 * mesh.instanceMatrix.count);
        mesh.dispose();
        mesh.instanceMatrix = new InstancedBufferAttribute(new Float32Array(16 * capacity), 16).setUsage(DynamicDrawUsage);
        mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(3 * capacity), 3).setUsage(DynamicDrawUsage);
        mesh.geometry.setAttribute("spatialOpacity", new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage));
        if (mesh === unitFiles) {
          marbleAttributes(mesh.geometry, capacity);
          mesh.geometry.setAttribute("spatialChanged", new InstancedBufferAttribute(new Float32Array(capacity), 1).setUsage(DynamicDrawUsage));
        }
      }
      // The balloons' own values, veiled and lit, each grown with the instances.
      const values = mesh === unitBalloons ? BALLOON_VALUES.map(name => {
        const current = mesh.geometry.getAttribute(name) as InstancedBufferAttribute;
        if (current.count >= mesh.instanceMatrix.count) return current;
        const grown = new InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count), 1).setUsage(DynamicDrawUsage);
        mesh.geometry.setAttribute(name, grown);
        return grown;
      }) : null;
      const matrices = mesh.instanceMatrix.array, colors = mesh.instanceColor!.array, opacity = mesh.geometry.getAttribute("spatialOpacity") as InstancedBufferAttribute;
      const fileChanged = mesh === unitFiles ? mesh.geometry.getAttribute("spatialChanged") as InstancedBufferAttribute : null;
      drawn.forEach((unit, slot) => {
        const at = 16 * slot;
        matrices.fill(0, at, at + 16);
        matrices[at] = matrices[at + 5] = matrices[at + 10] = unit.radius; matrices[at + 15] = 1;
        matrices[at + 12] = unit.x; matrices[at + 13] = unit.y; matrices[at + 14] = unit.z;
        colors[3 * slot] = unit.color.r; colors[3 * slot + 1] = unit.color.g; colors[3 * slot + 2] = unit.color.b;
        opacity.array[slot] = unit.alpha;
        if (values) { values[0].array[slot] = unit.veil; values[1].array[slot] = unit.lit; }
        if (mesh === unitFiles) {
          const { marble } = unit, glass = marble ? colorOf(marble.glass).color : null;
          marbleValues[0] = glass?.r ?? 0; marbleValues[1] = glass?.g ?? 0; marbleValues[2] = glass?.b ?? 0;
          marbleValues[3] = marble?.offers ?? 0; marbleValues[4] = marble?.uses ?? 0; marbleValues[5] = marble?.seed ?? 0; marbleValues[6] = marble ? 1 : 0;
          writeMarble(mesh.geometry, slot, marbleValues, 0);
          fileChanged!.array[slot] = unit.lit;
        }
      });
      if (values) for (const value of values) value.needsUpdate = true;
      if (mesh === unitFiles) { markMarbles(mesh.geometry); fileChanged!.needsUpdate = true; }
      mesh.count = drawn.length; mesh.visible = drawn.length > 0;
      unitBindings.set(mesh, drawn);
      mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; opacity.needsUpdate = true;
      mesh.userData.spatialUnits = drawn.map(({ seed, id, kind, x, y, z, radius, alpha, veil, lit, parent, level }) => ({ seed, id, kind, x, y, z, radius, alpha, veiled: veil > 0, lit: lit > 0,
        ...(level === undefined ? {} : { depth: level }), ...(parent === undefined ? {} : { parent }) }));
    };
    write(unitFiles, files); write(unitBalloons, balloons);
  };
  /** The wrapper the ray meets first in the last picture uploaded, leaving out those bursting open (2026-11-05); `pickedAt` weighs it against the spheres. */
  const pickWrapper = (raycaster: Raycaster): { seed: string; distance: number } | null =>
    wrappers.visible ? wrapperAt(wrapperDrawn, raycaster.ray.origin, raycaster.ray.direction, seed => wrapperStyle.popping.has(seed)) : null;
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
  const pickNode = (raycaster: Raycaster): N | undefined => pickNodeHit(raycaster)?.node;
  const pickLink = (raycaster: Raycaster, camera: Camera): L | undefined => {
    let picked: L | undefined, nearest = Infinity;
    raycaster.ray.at(1, point).project(camera);
    const x = point.x, y = point.y;
    for (let slot = 0; slot < lines.visible.length; slot++) {
      const i = lines.visible[slot], at = i * 4;
      if (x < lineBounds[at] || x > lineBounds[at + 1] || y < lineBounds[at + 2] || y > lineBounds[at + 3]) continue;
      lines.mesh.getMatrixAt(slot, matrix);
      const baseWidth = lines.appearance[i * 5 + 4] * wireScale;
      const strength = lineCurveStrength[i];
      const taper = lines.taper?.[i] ?? 0;
      let hit: { distance: number } | null = null;
      if (strength > 0 || taper !== 0) {
        const p0 = { x: matrix.elements[12], y: matrix.elements[13], z: matrix.elements[14] };
        const p1 = { x: p0.x + matrix.elements[8], y: p0.y + matrix.elements[9], z: p0.z + matrix.elements[10] };
        const mid = { x: lineCurveMid[i * 3], y: lineCurveMid[i * 3 + 1], z: lineCurveMid[i * 3 + 2] };
        let prev = p0;
        for (let seg = 0; seg < CURVE_SEGMENTS; seg++) {
          const next = evalSpatialCurve(p0, p1, mid, strength, (seg + 1) / CURVE_SEGMENTS);
          const segWidth = baseWidth * wireTaperMultiplier(taper, (seg + 0.5) / CURVE_SEGMENTS);
          segMatrix.set(1, 0, next.x - prev.x, prev.x, 0, 1, next.y - prev.y, prev.y, 0, 0, next.z - prev.z, prev.z, 0, 0, 0, 1);
          const segHit = pickSpatialWire(segMatrix, camera, viewport, segWidth, raycaster.ray);
          if (segHit && (!hit || segHit.distance < hit.distance)) hit = segHit;
          prev = next;
        }
      } else {
        hit = pickSpatialWire(matrix, camera, viewport, baseWidth, raycaster.ray);
      }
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
    for (const mesh of [unitFiles, unitBalloons]) {
      if (!mesh.visible) continue;
      const geometry = geometryOf(mesh.geometry), bindings = unitBindings.get(mesh) ?? [];
      for (let slot = 0; slot < mesh.count; slot++) {
        const binding = bindings[slot];
        if (!binding || !selected.has(binding.seed)) continue;
        mesh.getMatrixAt(slot, matrix); matrix.premultiply(mesh.matrixWorld); mesh.getColorAt(slot, color);
        const group = units.get(binding.seed) ?? [];
        group.push({ ...geometry, matrix: [...matrix.elements], id: binding.id, kind: binding.kind,
          ...(mesh.material instanceof ContainedSphereMaterial ? { primitive: { kind: "sphere" as const, radius: mesh.material.sphereRadius } } : {}),
          frontSide: (mesh.material as Material).side === FrontSide, color: color.getStyle(), alpha: mesh.geometry.getAttribute("spatialOpacity").getX(slot),
          veiled: (mesh.geometry.getAttribute("spatialVeil")?.getX(slot) ?? 0) > 0, ...((mesh.geometry.getAttribute("spatialLit")?.getX(slot) ?? 0) > 0 ? { lit: true } : {}),
          order: slot, depth: binding.level, parent: binding.parent });
        units.set(binding.seed, group);
      }
    }
    const result: FrozenSpatialBody[] = [];
    const look = wrapperMaterial.uniforms.uLook.value === 0 ? "skin" : wrapperMaterial.uniforms.uRim.value === 1 ? "cloud-rim" : "cloud";
    if (wrappers.visible) for (const range of wrapperDrawn.ranges) {
      if (!selected.has(range.seed)) continue;
      const start = range.vertexStart;
      const center = new Vector3(range.centre.x, range.centre.y, range.centre.z).applyMatrix4(wrappers.matrixWorld);
      result.push({ id: range.seed, kind: "skin", look, hovered: wrapperMaterial.uniforms.uHover.value === range.group, center: { x: center.x, y: center.y, z: center.z }, matrix: [...wrappers.matrixWorld.elements],
        positions: wrapperDrawn.positions.slice(3 * start, 3 * (start + range.vertexCount)),
        indices: Uint32Array.from(wrapperDrawn.indices.slice(range.indexStart, range.indexStart + range.indexCount), index => index - start),
        alpha: wrappers.geometry.getAttribute("wrapperAlpha").getX(start), ...(wrappers.geometry.getAttribute("wrapperLit").getX(start) > 0 ? { lit: true } : {}),
        order: range.group, units: units.get(range.seed) ?? [] });
      units.delete(range.seed);
    }
    // A pending hull is drawn as its uploaded body balloon; preserve that exact fallback.
    for (const [id, group] of units) {
      const body = group.find(unit => unit.kind === "body");
      if (!body) continue;
      result.push({ ...body, id, kind: "balloon", look, hovered: false, order: body.order, center: { x: body.matrix[12], y: body.matrix[13], z: body.matrix[14] },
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
  };
  const styleWrappers = (style: SpatialWrapperStyle): void => { wrapperStyle = style; };
  return { nodes, lines, arrows, rings, wrappers, captureBodies, setData, update, pickNode, pickNodeHit, pickLink, pickWrapper, setWrappers, styleWrappers, invalidateAppearance: (): void => { appearanceDirty = true; },
    /** The skins' colours again from the palette in force, and every accessor read again. */
    recolour: (): void => {
      paintSpheres(); compileMarbles();
      const colours = sceneColours();
      for (const material of [wrapperMaterial, balloonMaterial]) for (const [name, uniform] of Object.entries(colours)) (material.uniforms[name].value as Vector3).copy(uniform.value);
      appearanceDirty = true;
    },
    dispose(): void {
    for (const batch of [nodes, lines, arrows, rings]) { batch.mesh.removeFromParent(); batch.mesh.dispose(); batch.mesh.geometry.dispose(); batch.mesh.material.dispose(); }
    wrappers.removeFromParent(); wrappers.geometry.dispose(); wrapperMaterial.dispose();
    for (const mesh of [unitFiles, unitBalloons]) { mesh.removeFromParent(); mesh.dispose(); mesh.geometry.dispose(); (mesh.material as Material).dispose(); }
  } };
}

/** Draw when the camera or the caller's picture revision changes, leaving stationary scenes out of the frame loop. */
export function drawSpatialGraphOnChange(camera: Camera, renderer: WebGLRenderer, composer: { render(delta?: number): void }, picture: () => readonly number[],
  onFrame: () => void = () => {}): void {
  const render = composer.render.bind(composer);
  const clear = new Color();
  let previousCamera: number[] = [];
  renderer.domElement.addEventListener("webglcontextrestored", () => { previousCamera = []; });
  // Setting a canvas size clears its drawing buffer even when rounded pixel dimensions stay the same.
  const setSize = renderer.setSize.bind(renderer);
  renderer.setSize = (...args): void => { previousCamera = []; setSize(...args); };
  // Guard the whole pass: RenderPass clears before invoking renderer.render, even if that inner draw is skipped.
  composer.render = (delta): void => {
    camera.updateMatrixWorld();
    renderer.getClearColor(clear);
    // WebGL uploads these matrices as Float32. Damping continues in doubles long after the uploaded picture is
    // identical; compare at the actual upload precision, against the last drawn frame so small moves accumulate.
    // Keep revision counters at full precision; only uploaded camera values are rounded.
    const view = [...picture(), ...[...camera.matrixWorld.elements, ...camera.matrixWorldInverse.elements, ...camera.projectionMatrix.elements,
      renderer.domElement.width, renderer.domElement.height, clear.r, clear.g, clear.b, renderer.getClearAlpha()].map(Math.fround)];
    const changed = view.length !== previousCamera.length || view.some((value, i) => value !== previousCamera[i]);
    if (changed) {
      previousCamera = view;
      render(delta);
    }
    // The frame is on screen, drawn now or unchanged since: what the picture holds at this moment (2026-10-28).
    onFrame();
  };
}


/** Precomputed quadratic Bernstein weights along `CURVE_SEGMENTS` polyline stations for frustum culling. */
const CURVE_WEIGHTS: ReadonlyArray<readonly [number, number, number]> = Array.from({ length: CURVE_SEGMENTS + 1 }, (_, k) => {
  const t = k / CURVE_SEGMENTS, u = 1 - t;
  return [u * u, 2 * u * t, t * t] as const;
});

const curveSegStart = new Vector4(), curveSegEnd = new Vector4(), curveSegBounds: number[] = [0, 0, 0, 0];

/**
 * Test a quadratic Bézier curve (given clip-space endpoints and control point `Q`) against the frustum across its
 * `CURVE_SEGMENTS` polyline chords, returning the union screen-space NDC bounding box of all visible chords.
 */
function screenCurveInFrustum(clipP0: Vector4, clipQ: Vector4, clipP1: Vector4, width: number, viewport: Vector2, pixelScale: number, bounds?: number[]): boolean {
  let anyVisible = false;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let seg = 0; seg < CURVE_SEGMENTS; seg++) {
    const [a0, a1, a2] = CURVE_WEIGHTS[seg];
    const [b0, b1, b2] = CURVE_WEIGHTS[seg + 1];
    curveSegStart.set(
      a0 * clipP0.x + a1 * clipQ.x + a2 * clipP1.x,
      a0 * clipP0.y + a1 * clipQ.y + a2 * clipP1.y,
      a0 * clipP0.z + a1 * clipQ.z + a2 * clipP1.z,
      a0 * clipP0.w + a1 * clipQ.w + a2 * clipP1.w
    );
    curveSegEnd.set(
      b0 * clipP0.x + b1 * clipQ.x + b2 * clipP1.x,
      b0 * clipP0.y + b1 * clipQ.y + b2 * clipP1.y,
      b0 * clipP0.z + b1 * clipQ.z + b2 * clipP1.z,
      b0 * clipP0.w + b1 * clipQ.w + b2 * clipP1.w
    );
    if (!screenWireEndpointsInFrustum(curveSegStart, curveSegEnd, width, viewport, pixelScale, curveSegBounds)) continue;
    anyVisible = true;
    if (curveSegBounds[0] < minX) minX = curveSegBounds[0];
    if (curveSegBounds[1] > maxX) maxX = curveSegBounds[1];
    if (curveSegBounds[2] < minY) minY = curveSegBounds[2];
    if (curveSegBounds[3] > maxY) maxY = curveSegBounds[3];
  }
  if (anyVisible && bounds) {
    bounds[0] = minX; bounds[1] = maxX; bounds[2] = minY; bounds[3] = maxY;
  }
  return anyVisible;
}

/**
 * Bake a single-instance screen-space wire ribbon geometry with `segments` body quads and two round end-caps.
 * Every interior station shares identical tangent normals between adjacent quads (zero cracks, zero alpha overdraw).
 */
function createWireRibbonGeometry(segments = CURVE_SEGMENTS): BufferGeometry {
  const quadCount = segments + 2;
  const positions = new Float32Array(quadCount * 4 * 3);
  const uvs = new Float32Array(quadCount * 4 * 2);
  const wireSegment = new Float32Array(quadCount * 4 * 2);
  const indices = new Uint16Array(quadCount * 6);
  let v = 0, idx = 0;
  const pushQuad = (highY: number, lowY: number, uvHigh: number, uvLow: number, tA: number, tB: number): void => {
    const base = v;
    const verts: ReadonlyArray<readonly [number, number, number]> = [
      [-1, highY, uvHigh], [1, highY, uvHigh], [-1, lowY, uvLow], [1, lowY, uvLow]
    ];
    for (const [x, y, uvY] of verts) {
      positions[v * 3] = x; positions[v * 3 + 1] = y; positions[v * 3 + 2] = 0;
      uvs[v * 2] = x; uvs[v * 2 + 1] = uvY;
      wireSegment[v * 2] = tA; wireSegment[v * 2 + 1] = tB;
      v++;
    }
    indices[idx++] = base; indices[idx++] = base + 2; indices[idx++] = base + 1;
    indices[idx++] = base + 2; indices[idx++] = base + 3; indices[idx++] = base + 1;
  };
  // Start round cap at t = 0.
  pushQuad(0, -1, -1, -2, 0, 1 / segments);
  // Continuous non-overlapping ribbon quads along t ∈ [0, 1].
  for (let s = 0; s < segments; s++) pushQuad(1, 0, 0, 0, s / segments, (s + 1) / segments);
  // End round cap at t = 1.
  pushQuad(2, 1, 2, 1, (segments - 1) / segments, 1);
  const geometry = new BufferGeometry();
  geometry.setIndex(new BufferAttribute(indices, 1));
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("wireSegment", new Float32BufferAttribute(wireSegment, 2));
  return geometry;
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
 * there: the sphere's node whenever the ray meets a sphere, nearer or farther than any skin, and the wrapper's seed only
 * where it meets no sphere (the root's ruling of 2026-11-23, "what is seen is what is pressed"). A sphere is drawn as
 * itself and seen through a translucent skin, so a sphere a person sees under the pointer can always be pressed; the
 * files a shell holds are drawn as its cells, never as spheres, so a shell keeps the rest of its face. Until 2026-11-23 a
 * skin met first took the point, and a file seen through a directory's shell could not be pressed there
 * (AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-23/Probes/picking/README.md).
 */
export function pickedAt<N>(sphere: { node: N; distance: number } | undefined, wrapper: { seed: string; distance: number } | null,
  nodeOf: (seed: string) => N | undefined): N | undefined {
  if (sphere) return sphere.node;
  return wrapper ? nodeOf(wrapper.seed) : undefined;
}

/** The palette's skin, its highlight, the cloud, a lit body's white and the hover's rim, as the wrappers' shader reads them. */
function sceneColours(): Record<"uSkin" | "uSkinShine" | "uCloud" | "uChanged" | "uHoverRim", { value: Vector3 }> {
  const { scene, history } = activePalette(), of = (colour: string): { value: Vector3 } => ({ value: new Vector3(...unitChannels(colour)) });
  return { uSkin: of(scene.skin), uSkinShine: of(scene.skinShine), uCloud: of(scene.cloud), uChanged: of(history.changed), uHoverRim: of(scene.hoverRim) };
}

/**
 * The wrappers' one material (2026-11-05), its look chosen by uniforms. The skin is a translucent, lit surface, faint
 * face-on and denser toward its edges with a soft highlight, so that it reads as a balloon to pop; the cloud is the
 * November 4 probe's mist, a fixed pattern carried with each group and fading at its silhouette, which veils what is
 * behind it; with the rim, the cloud under the pointer or keyboard focus gains a smooth bright edge. Nothing moves: the
 * pattern has no time in it, so a still picture draws once. Double-sided, so a wrapper reads from inside as from outside.
 * Instanced (2026-11-06), it draws the balloons a shell shows within its skin, each a sphere scaled to its body, in the
 * same look, with no rim.
 */
function wrapperShader(instanced: boolean): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide,
    uniforms: { uLook: { value: 0 }, uRim: { value: 0 }, uHover: { value: -1 }, ...sceneColours() },
    vertexShader: instanced ? `
      attribute float spatialOpacity;
      attribute float spatialVeil;
      attribute float spatialLit;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocal;
      varying float vAlpha;
      varying float vHover;
      varying float vInner;
      varying float vVeil;
      varying float vLit;
      varying float vDissolve;
      void main() {
        vec4 view = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vView = normalize(-view.xyz);
        vLocal = position;
        vAlpha = spatialOpacity;
        vHover = 0.0;
        vInner = 1.0;
        vVeil = spatialVeil;
        vLit = spatialLit;
        vDissolve = 0.0;
        gl_Position = projectionMatrix * view;
      }` : `
      attribute float wrapperAlpha;
      attribute float wrapperGroup;
      attribute float wrapperLit;
      attribute float wrapperDissolve;
      attribute vec3 wrapperLocal;
      uniform float uHover;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocal;
      varying float vAlpha;
      varying float vHover;
      varying float vInner;
      varying float vVeil;
      varying float vLit;
      varying float vDissolve;
      void main() {
        vec4 view = modelViewMatrix * vec4(position, 1.0);
        vInner = 0.0;
        vVeil = 0.0;
        vLit = wrapperLit;
        vDissolve = wrapperDissolve;
        vNormal = normalize(normalMatrix * normal);
        vView = normalize(-view.xyz);
        vLocal = wrapperLocal;
        vAlpha = wrapperAlpha;
        vHover = abs(wrapperGroup - uHover) < 0.5 ? 1.0 : 0.0;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: `
      uniform float uLook;
      uniform float uRim;
      uniform vec3 uSkin;
      uniform vec3 uSkinShine;
      uniform vec3 uCloud;
      uniform vec3 uChanged;
      uniform vec3 uHoverRim;
      varying vec3 vNormal;
      varying vec3 vView;
      varying vec3 vLocal;
      varying float vAlpha;
      varying float vHover;
      varying float vInner;
      varying float vVeil;
      varying float vLit;
      varying float vDissolve;
      void main() {
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) n = -n;
        vec3 v = normalize(vView);
        float facing = abs(dot(n, v));
        vec3 color;
        float alpha;
        if (uLook < 0.5) {
          vec3 light = normalize(vec3(-0.45, 0.75, 0.5));
          float diffuse = 0.55 + 0.45 * max(dot(n, light), 0.0);
          float shine = pow(max(dot(reflect(-light, n), v), 0.0), 40.0);
          color = uSkin * diffuse + uSkinShine * shine;
          // Inner bubbles stay crisp rims, veiled balls stay honestly milky; outer skins stay clear-centred Fresnel pods
          // whose back faces attenuate haze and whose centre dissolves cleanly as the camera enters (1.8r -> 0.9r, 2026-11-25).
          if (vInner > 0.5) {
            alpha = mix(0.015 + 0.3 * pow(1.0 - facing, 3.0), 0.42 + 0.2 * pow(1.0 - facing, 2.0), vVeil);
          } else {
            float outerFace = 0.018 * (1.0 - vDissolve) + 0.16 * shine * (1.0 - 0.7 * vDissolve);
            float outerRim = 0.24 * pow(1.0 - facing, 2.5);
            alpha = gl_FrontFacing ? (outerFace + outerRim) : (0.22 * outerFace + 0.35 * outerRim);
          }
        } else {
          // The probe's mist over a group drawn 1.8 units across: the same two or so swells span every wrapper.
          vec3 p = vLocal * 0.9;
          float noise = sin(p.x * 7.0) * sin(p.y * 6.0) * sin(p.z * 5.0);
          color = uCloud;
          alpha = (0.62 + 0.38 * noise) * smoothstep(0.0, 0.45, facing) * 0.27;
        }
        // A bubble or skin the step of the history lights (2026-11-11) is white, as a changed sphere is, with a bright
        // edge a few pixels wide on screen whatever its size, so that a small open bubble, a rim alone, and a veiled one,
        // already milky, both read as lit while a large one stays calm (an edge that was a share of the radius made a
        // body of a thousand files a glaring halo, the root's review); face-on it stays as faint as it was, and the dots
        // an open one holds read through it. The edge's width is read from the facing's change across a pixel.
        float edge = 1.0 - smoothstep(0.0, 2.5 * fwidth(facing), facing);
        if (vLit > 0.0) {
          color = mix(color, uChanged, vLit);
          alpha += 0.7 * vLit * edge;
        }
        float rim = uRim * vHover * pow(1.0 - facing, 3.0);
        color = mix(color, uHoverRim, rim);
        gl_FragColor = vec4(color, (alpha + 0.6 * rim) * vAlpha);
      }`
  });
}

/**
 * Near-plane-safe, round-capped multi-segment screen-space ribbon shader with per-instance quadratic Bézier bundling
 * (`spatialCurveMid`, `spatialCurveStrength`), directional width taper (`spatialTaper`), colours and alpha (2026-11-25).
 */
function screenWireMaterial(source: MeshLambertMaterial): LineMaterial {
  const material = new LineMaterial();
  material.uniforms.spatialWidthScale = { value: 1 };
  // Copy the base material's blending/depth/clipping rules without replacing the line shader or its uniforms.
  Material.prototype.copy.call(material, source);
  material.vertexColors = false; // RGB comes from the instance attribute, not the line addon's endpoint colours.
  material.vertexShader = `
    #include <common>
    #include <color_pars_vertex>
    #include <fog_pars_vertex>
    #include <logdepthbuf_pars_vertex>
    #include <clipping_planes_pars_vertex>

    attribute float spatialWidth;
    attribute float spatialOpacity;
    attribute vec3 spatialCurveMid;
    attribute float spatialCurveStrength;
    attribute float spatialTaper;
    attribute vec2 wireSegment;

    uniform float spatialWidthScale;
    uniform vec2 resolution;

    varying vec2 vUv;
    varying float vSpatialOpacity;
    varying vec3 vSpatialColor;

    vec3 evalBezier(vec3 a, vec3 ctrl, vec3 b, float t) {
      float u = 1.0 - t;
      return u * u * a + 2.0 * u * t * ctrl + t * t * b;
    }

    vec2 clipDepthInterval(vec4 clipA, vec4 clipB) {
      float low = 0.0, high = 1.0;
      for (int plane = 0; plane < 2; plane++) {
        float planeSign = plane == 0 ? -1.0 : 1.0;
        float a = clipA.w + planeSign * clipA.z;
        float b = clipB.w + planeSign * clipB.z;
        if (a < 0.0 && b < 0.0) return vec2(2.0, -1.0);
        if (a < 0.0) low = max(low, a / (a - b));
        else if (b < 0.0) high = min(high, a / (a - b));
      }
      return vec2(low, high);
    }

    void main() {
      vSpatialOpacity = spatialOpacity;
      vSpatialColor = instanceColor;
      vUv = uv;

      float aspect = resolution.x / resolution.y;
      vec4 p0 = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      vec4 p1 = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 1.0, 1.0);
      float isEnd = position.y >= 0.5 ? 1.0 : 0.0;
      float curved = spatialCurveStrength > 0.0001 && length(p1.xyz - p0.xyz) > 0.0001 ? spatialCurveStrength : 0.0;

      vec4 clip;
      vec4 mvPosition;
      vec2 dir;
      float tOrig;

      if (curved <= 0.0) {
        vec4 clipStart = projectionMatrix * p0;
        vec4 clipEnd = projectionMatrix * p1;
        vec2 interval = clipDepthInterval(clipStart, clipEnd);
        if (interval.x > interval.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec4 start = mix(p0, p1, interval.x);
        vec4 end = mix(p0, p1, interval.y);
        clipStart = projectionMatrix * start;
        clipEnd = projectionMatrix * end;
        if (clipStart.w <= 0.0 || clipEnd.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        vec3 ndcStart = clipStart.xyz / clipStart.w;
        vec3 ndcEnd = clipEnd.xyz / clipEnd.w;
        // An end-on segment keeps the nearer endpoint's round cap regardless of directed edge storage.
        if (length((ndcEnd.xy - ndcStart.xy) * vec2(aspect, 1.0)) <= 0.000001) {
          if (start.z >= end.z) { end = start; clipEnd = clipStart; ndcEnd = ndcStart; }
          else { start = end; clipStart = clipEnd; ndcStart = ndcEnd; }
        }
        float t = mix(wireSegment.x, wireSegment.y, isEnd);
        mvPosition = mix(start, end, t);
        clip = mix(clipStart, clipEnd, t);
        tOrig = mix(interval.x, interval.y, t);
        dir = ndcEnd.xy - ndcStart.xy;
      } else {
        vec4 midView4 = modelViewMatrix * vec4(spatialCurveMid, 1.0);
        vec3 chordMid = 0.5 * (p0.xyz + p1.xyz);
        vec3 ctrlView = chordMid + 2.0 * curved * (midView4.xyz - chordMid);
        vec4 aView = vec4(evalBezier(p0.xyz, ctrlView, p1.xyz, wireSegment.x), 1.0);
        vec4 bView = vec4(evalBezier(p0.xyz, ctrlView, p1.xyz, wireSegment.y), 1.0);
        vec4 clipA = projectionMatrix * aView;
        vec4 clipB = projectionMatrix * bView;
        vec2 interval = clipDepthInterval(clipA, clipB);
        if (interval.x > interval.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (interval.x > 0.0 || interval.y < 1.0) {
          vec4 cA = mix(aView, bView, interval.x);
          vec4 cB = mix(aView, bView, interval.y);
          clipA = projectionMatrix * cA;
          clipB = projectionMatrix * cB;
          if (clipA.w <= 0.0 || clipB.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          mvPosition = isEnd > 0.5 ? cB : cA;
          clip = isEnd > 0.5 ? clipB : clipA;
          tOrig = mix(wireSegment.x, wireSegment.y, isEnd > 0.5 ? interval.y : interval.x);
          dir = (clipB.xy / clipB.w) - (clipA.xy / clipA.w);
        } else {
          if (clipA.w <= 0.0 || clipB.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float t = isEnd > 0.5 ? wireSegment.y : wireSegment.x;
          mvPosition = isEnd > 0.5 ? bView : aView;
          clip = isEnd > 0.5 ? clipB : clipA;
          tOrig = t;
          vec3 dView = 2.0 * (1.0 - t) * (ctrlView - p0.xyz) + 2.0 * t * (p1.xyz - ctrlView);
          vec4 dClip = projectionMatrix * vec4(dView, 0.0);
          dir = dClip.xy * clip.w - clip.xy * dClip.w;
          if (length(dir * vec2(aspect, 1.0)) <= 0.000001) {
            dir = (clipB.xy / clipB.w) - (clipA.xy / clipA.w);
          }
        }
      }

      dir.x *= aspect;
      dir = length(dir) > 0.000001 ? normalize(dir) : vec2(1.0, 0.0);
      vec2 offset = vec2(dir.y, -dir.x);
      dir.x /= aspect;
      offset.x /= aspect;

      if (position.x < 0.0) offset *= -1.0;
      if (position.y < 0.0) offset += -dir;
      else if (position.y > 1.0) offset += dir;

      float taperScale = 1.0 + spatialTaper * (0.60 - 1.20 * tOrig);
      float pixelScale = abs(projectionMatrix[1][1]) * resolution.y / (2.0 * max(0.000001, abs(clip.w)));
      offset *= spatialWidth * taperScale * spatialWidthScale * pixelScale;
      offset /= resolution.y;
      offset *= clip.w;
      clip.xy += offset;

      gl_Position = clip;

      #include <logdepthbuf_vertex>
      #include <clipping_planes_vertex>
      #include <fog_vertex>
    }
  `;
  material.fragmentShader = material.fragmentShader
    .replace("#include <color_fragment>", "")
    .replace("uniform float opacity;", "uniform float opacity;\nvarying float vSpatialOpacity;\nvarying vec3 vSpatialColor;")
    // A wire keeps its one colour whole: the colour that ran along a reference wire from the file that uses to the
    // file that offers (2026-10-30) was withdrawn on 2026-10-31 at the owner's eye, since in a web of thousands no
    // wire's two ends could be told apart. A faded wire writes no depth of its own, so that it never cuts a hole in
    // a bright wire behind it.
    .replace("gl_FragColor = vec4( diffuseColor.rgb, alpha );", `
      gl_FragDepthEXT = alpha * vSpatialOpacity < 0.1 ? 1.0 : gl_FragCoord.z;
      gl_FragColor = vec4( diffuseColor.rgb * vSpatialColor, alpha * vSpatialOpacity );`);
  return material;
}
