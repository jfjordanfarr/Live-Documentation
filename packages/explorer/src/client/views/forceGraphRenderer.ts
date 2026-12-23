/**
 * Owns the 3D Local Map's Three.js scene, WebGL renderer, orbit controls,
 * architectural chamber, pointer drag handling, and wire hover tooltips.
 *
 * Keeps a bounded set of GPU batches regardless of graph size and queues data
 * updates until the next real draw so picking always matches what is on screen;
 * simulation motion and attention rules remain with `forceGraphView.ts`.
 */

import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  HalfFloatType,
  HemisphereLight,
  LinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  MOUSE,
  OrthographicCamera,
  PerspectiveCamera,
  Plane,
  Raycaster,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { activePalette, PALETTES } from "../palette";
import type { SpatialLayout } from "../types";
import type { Marble } from "./forceGraphAppearance";
import type { SphereBacking } from "./forceGraphBackingMarks";
import { createSpatialBuffers, drawSpatialGraphOnChange, pickedAt, type FocusedWireEndpoint, type DrawnUnitFileInfo, type SpatialDrawLink, type SpatialDrawStyle, type SpatialPeekWire, type SpatialWrapperStyle, type SpatialWrapperUnit } from "./forceGraphBatches";
import { OrbitStepper, SPATIAL_MAX_POLAR_ANGLE, SPATIAL_MIN_POLAR_ANGLE, spatialRestCameraPosition, type CameraPoint } from "./forceGraphCamera";
import { CHAMBER_WALLS_LAYER, createSpatialChamber, type ChamberAperture, type ChamberPickedAperture, type ChamberShape, type ChamberStyle, type SpatialChamber, type SpatialChamberState } from "./forceGraphChamber";
import type { Leaning } from "./forceGraphClouds";
import type { Placed, SpatialNode } from "./forceGraphLayout";
import { OPTICAL_DEFOCUS_TREATMENTS, spatialLightRig, worldSkyFromDataset, type ClusterBounceLight, type OpticalDefocusTreatment, type WorldSky } from "./forceGraphLighting";
import { createSpatialMembranes, type MembraneGroup, type MembraneSceneInput, type SpatialMembranes, type SpatialMembranesState } from "./forceGraphMembranes";
import { DrawDelay, drawScale, FULL_SIZE, nextDrawScale, type WhileMoving } from "./forceGraphResolution";
export type { FocusedWireEndpoint } from "./forceGraphBatches";
import type { GroupWrappers, WrapperHull } from "./forceGraphWrappers";
import { projectSpatialBodies, type SceneBody } from "./perspectiveBodies";
import { LOCAL_FIELD_OF_VIEW } from "./perspectiveGeometry";
import type { SceneRoom } from "./perspectiveTransition";

/** Mouse/touch motion within this CSS-pixel distance is still a click, shared with the view's press/hold handling. */
export const SPATIAL_DRAG_SLOP = 6;

/**
 * Continue the press ray through the actual uploaded triangles. The batch skips bursting
 * skins. A concave shell can have several entry and exit faces but gets just one place,
 * at its first intersection. A sphere or a different kind of wrapper keeps its direct press.
 */
export function directoryShellsAt(
  raycaster: Raycaster,
  buffers: Pick<ReturnType<typeof createSpatialBuffers>, "pickNodeHit" | "pickWrapper">,
  accepts: (seed: string) => boolean,
  isQuiet?: (node: unknown) => boolean
): string[] {
  const freeHit = buffers.pickNodeHit(raycaster);
  if (freeHit && !isQuiet?.(freeHit.node)) return [];
  let hit = buffers.pickWrapper(raycaster);
  if (!hit || !accepts(hit.seed)) return [];
  const shells = new Set<string>();
  const probe = new Raycaster();
  probe.ray.copy(raycaster.ray);
  while (hit) {
    if (accepts(hit.seed)) shells.add(hit.seed);
    // Step just past this face so rounding cannot return it again at zero distance.
    probe.ray.recast(hit.distance + 1e-7);
    hit = buffers.pickWrapper(probe);
  }
  return [...shells];
}

/**
 * The mesh, tunnel capture and resting wire policy must all refer to the same picture.
 * Drop all three immediately on a membership or layout change. Only position updates
 * within the same picture may keep the last surface during the 120 ms throttle.
 */
export class MembraneDraw {
  private drawn: string | null = null;
  private nextBuildAt = -Infinity;
  private pending = false;
  private deferred = false;
  private membership = "off";

  constructor(private readonly mesh: SpatialMembranes, private readonly wiresChanged: () => void) {}

  /** Identity used to refresh the visible wire count, even for replacements of the same size. */
  membershipSig(): string { return this.membership; }

  /** Wake a still canvas once a queued change can be drawn. */
  due(now: number): boolean { return this.pending && now >= this.nextBuildAt; }

  /** The old mesh no longer describes the files about to be drawn. */
  clear(mode: SpatialLayout): void {
    this.pending = false;
    if (this.drawn === null && this.mesh.getState().mode === mode) return;
    this.drawn = null;
    this.install({ enabled: false, mode, groups: [] });
  }

  /** Hide on entry and draw the latest layout once on release, even if its signature repeats. */
  setDeferred(deferred: boolean, mode: SpatialLayout): boolean {
    if (deferred === this.deferred) return false;
    this.deferred = deferred;
    if (deferred) this.clear(mode);
    this.nextBuildAt = -Infinity;
    return true;
  }

  /** Collect the scene only when actually building it. A deferred signature is never marked as drawn. */
  sync(now: number, signature: string, collect: () => MembraneSceneInput): void {
    if (this.deferred) return;
    this.pending = signature !== this.drawn;
    if (!this.due(now)) return;
    this.install(collect());
    this.drawn = signature;
    this.nextBuildAt = now + 120;
    this.pending = false;
  }

  private install(scene: MembraneSceneInput): void {
    this.mesh.syncGeometry(scene);
    const membership = this.mesh.getState().visible
      ? JSON.stringify([scene.mode, scene.groups.map(group => [group.id, group.hubId, group.alphaMemberIds])])
      : "off";
    if (membership === this.membership) return;
    this.membership = membership;
    this.wiresChanged();
  }
}

/** The view owns motion and attention; this layer owns only their picture, camera and direct instance picking. */
export interface SpatialRendererOptions<N, L> {
  style: SpatialDrawStyle<N, L>;
  resistance(): { nodes: number; wires: number };
  linkLabel(link: L): string;
  onDrag(node: N): void;
  onDragEnd(node: N): void;
  /** Whether a press may grab a sphere to drag it; while the 3D map builds it may not, and the press pans the camera. */
  grabs?(node?: N): boolean;
  /** Whether a node (overview isolate or tiny peripheral wrapper) yields to directly hit non-quiet wrappers and peeking interiors. */
  isQuietNode?(node: N): boolean;
  /** The While Moving choice and the drawing's own milliseconds a frame (`forceGraphResolution.ts`); full size without it. */
  drawScale?(): { choice: WhileMoving; drawingMs: number };
}

/** Calibrated Dual-Kawase downsample offset (~28% calmer than 1.0 so unfocused doorways and bounce glints remain legible). */
export const DUAL_KAWASE_DOWN_OFFSET = 0.72;

/** Calibrated Dual-Kawase upsample offset (~29% calmer than 0.85 for a gentler, cinematic background depth-of-field veil). */
export const DUAL_KAWASE_UP_OFFSET = 0.60;

/** Live telemetry snapshot exposed by `SpatialRenderer.visualStudyState()` and `window.__spatialVisualStudy.getState()`. */
export interface SpatialVisualStudyState {
  treatment: OpticalDefocusTreatment;
  neighborBounce: boolean;
  lastRenderMs: number;
  dofActive: boolean;
  fboPasses: number;
  estimatedVramBytes: number;
  doorLightCount: number;
  windowCount: number;
  openingCount: number;
  openingLight: number;
  chamberDrawCalls: number;
  sky: WorldSky;
  palette: string;
}

/** Lazy half-res Dual-Kawase Focus/Context Split FBO rig, allocated only while `"dof"` actively blurs context. */
interface DualKawaseDofRig {
  contextRT: WebGLRenderTarget;
  downRT: WebGLRenderTarget;
  upRT: WebGLRenderTarget;
  quadScene: Scene;
  quadCamera: OrthographicCamera;
  quadGeometry: BufferGeometry;
  quadMesh: Mesh;
  downMat: ShaderMaterial;
  upMat: ShaderMaterial;
  blitMat: ShaderMaterial;
  bufWidth: number;
  bufHeight: number;
  bytesPerPixel: number;
}

const FULLSCREEN_TRIANGLE_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const DUAL_KAWASE_DOWN_FRAGMENT = `
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  uniform float uOffset;
  varying vec2 vUv;
  void main() {
    vec2 halfpixel = uTexel * (0.5 * uOffset);
    vec4 sum = texture2D(uSource, vUv) * 4.0;
    sum += texture2D(uSource, vUv - halfpixel);
    sum += texture2D(uSource, vUv + halfpixel);
    sum += texture2D(uSource, vUv + vec2(halfpixel.x, -halfpixel.y));
    sum += texture2D(uSource, vUv - vec2(halfpixel.x, -halfpixel.y));
    gl_FragColor = sum * 0.125;
  }`;

const DUAL_KAWASE_UP_FRAGMENT = `
  uniform sampler2D uSource;
  uniform vec2 uTexel;
  uniform float uOffset;
  varying vec2 vUv;
  void main() {
    vec2 halfpixel = uTexel * (0.5 * uOffset);
    vec4 sum = texture2D(uSource, vUv + vec2(-halfpixel.x * 2.0, 0.0));
    sum += texture2D(uSource, vUv + vec2(-halfpixel.x, halfpixel.y)) * 2.0;
    sum += texture2D(uSource, vUv + vec2(0.0, halfpixel.y * 2.0));
    sum += texture2D(uSource, vUv + vec2(halfpixel.x, halfpixel.y)) * 2.0;
    sum += texture2D(uSource, vUv + vec2(halfpixel.x * 2.0, 0.0));
    sum += texture2D(uSource, vUv + vec2(halfpixel.x, -halfpixel.y)) * 2.0;
    sum += texture2D(uSource, vUv + vec2(0.0, -halfpixel.y * 2.0));
    sum += texture2D(uSource, vUv + vec2(-halfpixel.x, -halfpixel.y)) * 2.0;
    gl_FragColor = sum / 12.0;
  }`;

const DUAL_KAWASE_BLIT_FRAGMENT = `
  uniform sampler2D uSource;
  varying vec2 vUv;
  void main() {
    gl_FragColor = texture2D(uSource, vUv);
    #include <colorspace_fragment>
  }`;

function createDualKawaseDofRig(gpu: WebGLRenderer, bufWidth: number, bufHeight: number): DualKawaseDofRig {
  const useHalfFloat = gpu.capabilities.isWebGL2
    && (gpu.extensions.has("EXT_color_buffer_float") || gpu.extensions.has("EXT_color_buffer_half_float"));
  const texType = useHalfFloat ? HalfFloatType : UnsignedByteType;
  const bytesPerPixel = useHalfFloat ? 8 : 4;
  const halfW = Math.max(1, Math.round(bufWidth * 0.5));
  const halfH = Math.max(1, Math.round(bufHeight * 0.5));
  const quarterW = Math.max(1, Math.round(halfW * 0.5));
  const quarterH = Math.max(1, Math.round(halfH * 0.5));

  const contextRT = new WebGLRenderTarget(halfW, halfH, {
    format: RGBAFormat,
    type: texType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: true,
    stencilBuffer: false
  });
  const downRT = new WebGLRenderTarget(quarterW, quarterH, {
    format: RGBAFormat,
    type: texType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
    stencilBuffer: false
  });
  const upRT = new WebGLRenderTarget(halfW, halfH, {
    format: RGBAFormat,
    type: texType,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
    stencilBuffer: false
  });

  const quadGeometry = new BufferGeometry();
  quadGeometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const downMat = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uSource: { value: contextRT.texture }, uTexel: { value: new Vector2(1 / halfW, 1 / halfH) }, uOffset: { value: DUAL_KAWASE_DOWN_OFFSET } },
    vertexShader: FULLSCREEN_TRIANGLE_VERTEX,
    fragmentShader: DUAL_KAWASE_DOWN_FRAGMENT
  });
  const upMat = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uSource: { value: downRT.texture }, uTexel: { value: new Vector2(1 / quarterW, 1 / quarterH) }, uOffset: { value: DUAL_KAWASE_UP_OFFSET } },
    vertexShader: FULLSCREEN_TRIANGLE_VERTEX,
    fragmentShader: DUAL_KAWASE_UP_FRAGMENT
  });
  const blitMat = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { uSource: { value: upRT.texture } },
    vertexShader: FULLSCREEN_TRIANGLE_VERTEX,
    fragmentShader: DUAL_KAWASE_BLIT_FRAGMENT
  });
  const quadScene = new Scene();
  const quadCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quadMesh = new Mesh(quadGeometry, blitMat);
  quadMesh.frustumCulled = false;
  quadScene.add(quadMesh);

  return {
    contextRT,
    downRT,
    upRT,
    quadScene,
    quadCamera,
    quadGeometry,
    quadMesh,
    downMat,
    upMat,
    blitMat,
    bufWidth,
    bufHeight,
    bytesPerPixel
  };
}

function disposeDualKawaseDofRig(rig: DualKawaseDofRig): void {
  rig.contextRT.dispose();
  rig.downRT.dispose();
  rig.upRT.dispose();
  rig.quadGeometry.dispose();
  rig.downMat.dispose();
  rig.upMat.dispose();
  rig.blitMat.dispose();
}

/** A direct Three renderer with a bounded number of scene objects, irrespective of graph size. */
export class SpatialRenderer<N extends SpatialNode, L extends SpatialDrawLink<N>> {
  private readonly world = new Scene();
  private readonly eye = new PerspectiveCamera(LOCAL_FIELD_OF_VIEW, 1, .1, 125000);
  private readonly gpu = new WebGLRenderer({ antialias: true, alpha: true });
  private readonly orbit: OrbitControls;
  private readonly orbitStepper: OrbitStepper;
  private readonly buffers: ReturnType<typeof createSpatialBuffers<N, L>>;
  private readonly chamber: SpatialChamber;
  private readonly membranes: SpatialMembranes;
  private readonly membraneDraw: MembraneDraw;
  private chamberInteractive = false;
  private lastChamberSig = "";
  private lastChamberSyncAt = -Infinity;
  private chamberSyncPending = false;
  private chamberEaseTick = 0;
  private membraneMode: SpatialLayout = "structure";
  private membraneEnabled = true;
  private membraneGeomContextKey = "";
  private membraneAlphaContextKey = "";
  private membraneLoneNames: ReadonlySet<string> = new Set();
  private membraneAskedHubs: ReadonlySet<string> = new Set();
  private membraneDirectDeletedDirs: ReadonlySet<string> = new Set();
  private data: { nodes: N[]; links: L[] } = { nodes: [], links: [] };
  private readonly byId = new Map<string, N>();
  private readonly wrapper: HTMLDivElement;
  private readonly tooltip: HTMLDivElement;
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly point = new Vector3();
  private readonly drawBufSize = new Vector2();
  private dofRig: DualKawaseDofRig | null = null;
  private lastRenderMs = 0;
  private lastDofActive = false;
  private lastFboPasses = 0;
  private revision = 0;
  private readonly paint: { render(): void };
  private readonly resetDrawDelay: () => void;
  private appearance = 0;
  private readonly ambient = new AmbientLight(undefined, 0.58 * Math.PI);
  private readonly hemisphere = new HemisphereLight(undefined, undefined, 0.4 * Math.PI);
  private readonly directional = new DirectionalLight(undefined, 0.78 * Math.PI);
  private sky: WorldSky = "sun";
  private readonly skyObserver: MutationObserver | null = null;
  private pendingData = false;
  private viewWidth = 1;
  private viewHeight = 1;
  private drag: { node: N; pointerId: number; x: number; y: number; plane: Plane; offset: Vector3; fixed: [number | null | undefined, number | null | undefined, number | null | undefined]; moved: boolean } | null = null;
  private middleDollyPointerId: number | null = null;
  private readonly lifetime = new AbortController();

  constructor(container: HTMLElement, private readonly options: SpatialRendererOptions<N, L>) {
    this.wrapper = document.createElement("div"); this.wrapper.className = "scene-container";
    this.wrapper.style.position = "relative";
    container.replaceChildren(this.wrapper);
    this.gpu.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.wrapper.append(this.gpu.domElement);
    const rest = spatialRestCameraPosition(1000);
    this.eye.position.set(rest.x, rest.y, rest.z);
    this.eye.lookAt(0, 0, 0);
    this.world.add(this.ambient, this.hemisphere, this.directional);
    this.buffers = createSpatialBuffers(this.world, options.style, this.gpu, () => { this.appearance++; });
    this.chamber = createSpatialChamber(this.world);
    this.membranes = createSpatialMembranes(this.world, this.buffers.lightingUniforms);
    this.membraneDraw = new MembraneDraw(this.membranes, () => this.invalidateAppearance());
    this.sky = typeof document !== "undefined" ? worldSkyFromDataset(document.documentElement.dataset.worldSky) : "sun";
    this.paintGround();
    if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
      this.skyObserver = new MutationObserver(() => {
        this.setWorldSky(worldSkyFromDataset(document.documentElement.dataset.worldSky));
      });
      this.skyObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-world-sky"] });
    }
    // What a press at a point of the page would take, by the picker a press uses, for whoever observes the scene as the
    // browser cases do; it changes nothing (2026-11-20, so that a case need not compute the pick a second time).
    this.world.userData.spatialPick = (clientX: number, clientY: number): string | null => this.nodeAt(clientX, clientY)?.id ?? null;
    this.world.userData.spatialWirePick = (clientX: number, clientY: number): boolean => Boolean(this.wireAt(clientX, clientY));
    this.world.userData.spatialChamber = {
      setStyle: (style: string): void => { this.setChamberStyle(style); },
      setShape: (shape: ChamberShape): void => { this.setChamberShape(shape); },
      getState: (): SpatialChamberState => this.chamber.getState(),
      getApertures: (): readonly ChamberAperture[] => this.chamber.getApertures()
    };
    this.world.userData.spatialMembranes = {
      getState: (): SpatialMembranesState => this.membranes.getState()
    };
    this.world.userData.spatialVisualStudy = {
      modes: OPTICAL_DEFOCUS_TREATMENTS,
      getState: (): SpatialVisualStudyState => this.visualStudyState(),
      setTreatment: (mode: OpticalDefocusTreatment): SpatialVisualStudyState => {
        this.setDefocusTreatment(mode);
        return this.visualStudyState();
      },
      setNeighborBounce: (enabled: boolean): SpatialVisualStudyState => {
        this.setNeighborBounce(enabled);
        return this.visualStudyState();
      }
    };
    // WebGL queues work. Time to the next frame includes the wait that lastRenderMs misses.
    const delay = new DrawDelay();
    this.resetDrawDelay = () => {
      delay.reset();
      container.removeAttribute("data-slow-drawing");
    };
    const { signal } = this.lifetime;
    document.addEventListener("visibilitychange", this.resetDrawDelay, { signal });
    this.paint = { render: (): void => {
      const renderStart = typeof performance !== "undefined" ? performance.now() : 0;
      const resistance = this.options.resistance();
      if (this.pendingData) { this.buffers.setData(this.data); this.pendingData = false; }
      this.buffers.update(this.eye, this.viewWidth, this.viewHeight, resistance.nodes, resistance.wires, this.orbit.target);
      this.syncChamber();
      this.syncMembranes();
      const treatment = this.buffers.defocusTreatment();
      if ((treatment === "dof" || treatment === "dof-pure") && this.buffers.hasDefocusedContext()) {
        this.renderDualKawaseDof();
      } else {
        this.buffers.lightingUniforms.uFocusPass.value = 0;
        this.chamber.setFocusPass(0);
        this.gpu.render(this.world, this.eye);
        this.lastDofActive = false;
        this.lastFboPasses = 0;
      }
      this.lastRenderMs = typeof performance !== "undefined" ? Math.max(0, performance.now() - renderStart) : 0;
      if (!document.hidden) delay.submitted(renderStart);
    } };
    // The buffer's share of the canvas each way, while moving and slow (the While Moving trial): set before each frame's
    // comparison, so that a change of size is drawn in the same frame; the canvas keeps its size on the page.
    const fullRatio = this.gpu.getPixelRatio();
    let scaleState = FULL_SIZE;
    const beforeDraw = (moving: boolean): void => {
      const now = performance.now();
      const wasSlow = delay.slow;
      delay.nextFrame(now);
      if (delay.slow !== wasSlow) container.toggleAttribute("data-slow-drawing", delay.slow);
      const asked = this.options.drawScale?.();
      if (!asked) return;
      scaleState = nextDrawScale(scaleState, { ...asked, moving, now });
      const ratio = fullRatio * drawScale(scaleState, asked.choice);
      if (this.gpu.getPixelRatio() !== ratio) this.gpu.setPixelRatio(ratio);
    };
    drawSpatialGraphOnChange(this.eye, this.gpu, this.paint, () => {
      const resistance = this.options.resistance();
      const now = typeof performance === "undefined" ? Infinity : performance.now();
      const pendingChamber = this.chamberSyncPending && now - this.lastChamberSyncAt >= 90 ? 1 : 0;
      if (!this.chamber.isBoundsSettled()) this.chamberEaseTick++;
      const pendingMembrane = this.membraneDraw.due(now) ? 1 : 0;
      return [this.revision, this.appearance, pendingChamber, this.chamberEaseTick, pendingMembrane, resistance.nodes, resistance.wires, ...this.orbit.target.toArray().map(Math.fround)];
    }, undefined, beforeDraw);
    this.orbit = new OrbitControls(this.eye, this.gpu.domElement);
    // OrbitControls.connect() writes inline `cursor: auto`, which would override CSS `cursor: pointer` on pressable
    // spheres and `cursor: progress` while building (`styles/graph.css`).
    this.gpu.domElement.style.cursor = "";
    this.orbit.minPolarAngle = SPATIAL_MIN_POLAR_ANGLE;
    this.orbit.maxPolarAngle = SPATIAL_MAX_POLAR_ANGLE;
    this.orbit.screenSpacePanning = true;
    this.orbit.mouseButtons = { LEFT: MOUSE.PAN, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.ROTATE };
    // Wheel zoom is intercepted in capture phase by `forceGraphView.ts` (`wheelZoomCamera`), so keeping
    // `enableZoom = true` preserves middle-button mouse dolly and two-finger touch pinch without double-zooming wheel.
    this.orbit.enableZoom = true;
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.12;
    this.orbit.rotateSpeed = 0.6;
    this.orbit.minDistance = .1;
    this.orbit.maxDistance = 50000;
    this.orbit.update();
    this.orbitStepper = new OrbitStepper(this.orbit);
    this.orbit.addEventListener("start", () => { this.orbitStepper.onStart(); });
    this.orbit.addEventListener("end", () => { this.orbitStepper.onEnd(); });
    this.tooltip = document.createElement("div"); this.tooltip.className = "spatial-wire-tooltip"; this.tooltip.hidden = true;
    this.tooltip.setAttribute("role", "tooltip"); this.wrapper.append(this.tooltip);
    this.width(container.clientWidth); this.height(container.clientHeight);
    this.gpu.domElement.addEventListener("pointerdown", event => {
      if (this.drag) { this.endDrag(); return; }
      if (event.pointerType !== "touch" && event.button === 1) {
        // OrbitControls scales mouse dolly by wheel-sized deltas (`0.95^(zoomSpeed * delta * 0.01)`), so lift mouse
        // middle-drag speed while held without altering touch pinch (`zoomSpeed = 1`).
        this.middleDollyPointerId = event.pointerId;
        this.orbit.zoomSpeed = 14;
        return;
      }
      // Secondary button or modifier drags always belong to the camera, never node grabbing.
      if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.metaKey) return;
      const node = this.nodeAt(event.clientX, event.clientY);
      if (!node || this.options.grabs?.(node) === false) return;
      const plane = new Plane().setFromNormalAndCoplanarPoint(this.eye.getWorldDirection(new Vector3()), new Vector3(node.x, node.y, node.z));
      this.setRay(event.clientX, event.clientY);
      if (!this.raycaster.ray.intersectPlane(plane, this.point)) return;
      this.drag = { node, pointerId: event.pointerId, x: event.clientX, y: event.clientY, plane, offset: this.point.clone().sub(new Vector3(node.x, node.y, node.z)),
        fixed: [node.fx, node.fy, node.fz], moved: false };
      node.fx = node.x; node.fy = node.y; node.fz = node.z;
      this.orbit.enabled = false;
      this.gpu.domElement.setPointerCapture(event.pointerId);
      event.stopImmediatePropagation();
    }, { capture: true, signal });
    this.gpu.domElement.addEventListener("pointermove", event => {
      const drag = this.drag;
      if (!drag || event.pointerId !== drag.pointerId) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= SPATIAL_DRAG_SLOP) return;
      this.setRay(event.clientX, event.clientY);
      if (!this.raycaster.ray.intersectPlane(drag.plane, this.point)) return;
      this.point.sub(drag.offset);
      drag.node.fx = drag.node.x = this.point.x; drag.node.fy = drag.node.y = this.point.y; drag.node.fz = drag.node.z = this.point.z;
      drag.moved = true; this.options.onDrag(drag.node);
    }, { signal });
    const end = (event: PointerEvent): void => {
      if (this.middleDollyPointerId === event.pointerId) this.endMiddleDolly();
      if (this.drag?.pointerId === event.pointerId) this.endDrag();
    };
    const onBlur = (): void => { this.orbitStepper.cancelDrag(); this.endMiddleDolly(); this.endDrag(); };
    this.gpu.domElement.addEventListener("pointerup", end, { signal });
    this.gpu.domElement.addEventListener("pointercancel", end, { signal });
    this.gpu.domElement.addEventListener("lostpointercapture", end, { signal });
    window.addEventListener("pointerup", end, { signal });
    window.addEventListener("pointercancel", end, { signal });
    window.addEventListener("blur", onBlur, { signal });
  }

  private endMiddleDolly(): void {
    if (this.middleDollyPointerId === null) return;
    this.middleDollyPointerId = null;
    this.orbit.zoomSpeed = 1;
  }

  private endDrag(): void {
    const drag = this.drag;
    if (!drag) return;
    this.drag = null;
    [drag.node.fx, drag.node.fy, drag.node.fz] = drag.fixed;
    if (this.gpu.domElement.hasPointerCapture(drag.pointerId)) this.gpu.domElement.releasePointerCapture(drag.pointerId);
    this.orbit.enabled = true;
    if (drag.moved) this.options.onDragEnd(drag.node);
  }

  /** The camera shared by drawing, projection and framing. */
  camera(): PerspectiveCamera { return this.eye; }
  /** The upright World-Map-matched orbit and pan controls. */
  controls(): OrbitControls { return this.orbit; }
  /** The GPU renderer used for drawing and exporting the picture. */
  renderer(): WebGLRenderer { return this.gpu; }
  /** The requested graph; its membership is uploaded at the next draw. */
  graphData(): { nodes: N[]; links: L[] } { return this.data; }
  /** Whether a file or directory participates in the requested picture. */
  hasNode(id: string): boolean { return this.byId.has(id); }

  /** Hidden views release captured nodes and suspend camera input until the view is shown again. */
  setActive(active: boolean): void {
    if (!active) {
      this.resetDrawDelay();
      this.orbitStepper.cancelDrag(); this.endMiddleDolly(); this.endDrag(); this.hideWire();
      this.setHoveredAperture(-1); this.setHoveredUnit(null); this.setPeekWires([]); this.setFocusedEndpoints([]);
    }
    this.orbit.enabled = active && !this.drag;
  }

  /** Carry membership into the next draw, keeping the last uploaded picture valid for picking until then. */
  setData(data: { nodes: N[]; links: L[] }): void {
    if (this.drag && !data.nodes.includes(this.drag.node)) this.endDrag();
    this.membraneDraw.clear(this.membraneMode);
    this.data = data; this.byId.clear();
    for (const node of data.nodes) this.byId.set(node.id, node);
    this.pendingData = true; this.appearance++;
  }

  /** Active World Map sky (`"sun"` or `"moon"`) driving overhead directional tint and doorway catchlight. */
  worldSky(): WorldSky { return this.sky; }
  /** Switch the World Map sky (`"sun"` or `"moon"`), repainting the 3D light rig and doorway shader uniforms. */
  setWorldSky(sky: WorldSky): this {
    if (sky === this.sky) return this;
    this.sky = sky;
    this.paintGround();
    this.appearance++;
    return this;
  }
  /**
   * Override the dark-palette cluster-emitted bounce lights (e.g. from explicit Leiden communities),
   * or pass `null` to return to automatic settled-position cluster light extraction.
   */
  setClusterLights(lights: readonly ClusterBounceLight[] | null): this {
    this.buffers.setClusterLights(lights);
    this.appearance++;
    return this;
  }
  /** Active architectural chamber visual style (`"terrarium"` or `"off"`). */
  chamberStyle(): ChamberStyle { return this.chamber.style(); }
  /** Switch the architectural chamber visual style live without rebuilding graph buffers. */
  setChamberStyle(style: string): this {
    if (!this.chamber.setStyle(style)) return this;
    this.lastChamberSyncAt = -Infinity;
    this.appearance++;
    return this;
  }
  /** Enable or disable interactive wall-door picking and architectural frame hints (true when a World Map board exists). */
  setChamberInteractive(interactive: boolean): this {
    const next = Boolean(interactive);
    if (next === this.chamberInteractive) return this;
    this.chamberInteractive = next;
    this.chamber.setInteractive(next);
    this.appearance++;
    return this;
  }
  /** Highlight one wall doorway aperture and its light shaft on hover (`-1` clears hover); returns true when changed. */
  setHoveredAperture(index: number): boolean {
    if (!this.chamber.setHoveredAperture(index)) return false;
    this.appearance++;
    return true;
  }
  /** Current wall-anchored doorway apertures for screen projection, tooltips, and keyboard exit controls. */
  chamberApertures(): readonly ChamberAperture[] {
    return this.chamber.getApertures();
  }
  /** Active World Map room shape primitive (`"cube"`, `"tile"`, or `"drum"`). */
  chamberShape(): ChamberShape { return this.chamber.shape(); }
  /** Switch the World Map room shape primitive live, updating SQL doorway eligibility inside `"drum"` rooms. */
  setChamberShape(shape: ChamberShape): this {
    if (!this.chamber.setShape(shape)) return this;
    this.buffers.setRoomShape(shape);
    this.lastChamberSig = "";
    this.lastChamberSyncAt = -Infinity;
    this.appearance++;
    return this;
  }
  /** Reset displayed chamber bounds and cached doorways cleanly across a full scan change. */
  resetChamber(): void {
    this.chamber.reset();
    this.lastChamberSig = "";
    this.lastChamberSyncAt = -Infinity;
    this.chamberSyncPending = false;
    this.appearance++;
  }
  /** Update mode-symmetric electron-density membrane context without forcing geometry rebuilds on pure hover/History changes. */
  setMembraneContext(context: {
    layout: SpatialLayout;
    enabled: boolean;
    loneNames: ReadonlySet<string>;
    askedHubIds: ReadonlySet<string>;
    directDeletedDirs: ReadonlySet<string>;
    doubleRuleDirs?: ReadonlySet<string>;
  }): this {
    this.membraneMode = context.layout;
    this.membraneEnabled = context.enabled;
    this.membraneLoneNames = context.loneNames;
    this.membraneAskedHubs = context.askedHubIds;
    this.membraneDirectDeletedDirs = context.directDeletedDirs;
    if (this.membranes.setDoubleRuleDirs(context.doubleRuleDirs)) {
      this.appearance++;
    }
    const nextGeomKey = JSON.stringify([context.layout, context.enabled, [...context.loneNames].sort()]);
    const nextAlphaKey = `${[...context.askedHubIds].sort().join(",")}|${[...context.directDeletedDirs].sort().join(",")}`;
    if (nextGeomKey !== this.membraneGeomContextKey) {
      this.membraneGeomContextKey = nextGeomKey;
      this.membraneDraw.clear(context.layout);
      this.appearance++;
    }
    if (nextAlphaKey !== this.membraneAlphaContextKey) {
      this.membraneAlphaContextKey = nextAlphaKey;
      this.appearance++;
    }
    return this;
  }
  /** Rendered membrane group index for `nodeId` (`-1` when absent or membranes hidden). */
  membraneGroupOf(nodeId: string): number { return this.membranes.groupIndexOf(nodeId); }
  /** Active Flow membrane clusters currently visible on screen (used for Flow cluster landmarks). */
  flowMembraneGroups(): readonly MembraneGroup[] { return this.membranes.captureTunnels(); }
  /** Signature of the currently built membrane membership, updated whenever rendered membrane groups change. */
  membraneMembershipSig(): string { return this.membraneDraw.membershipSig(); }
  /** Defer large-graph membrane rebuilds until reveal & physics settle, flushing once cleanly at rest. */
  setMembraneDeferred(deferred: boolean): void {
    if (this.membraneDraw.setDeferred(deferred, this.membraneMode)) this.appearance++;
  }
  /** Sync electron-density membrane geometry ONLY when settled positions or membership change; alphas update in 0 ms. */
  private syncMembranes(): void {
    if (!this.membraneEnabled) return;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    this.membraneDraw.sync(now, this.buffers.membraneGeometrySignature(this.membraneMode),
      () => this.buffers.collectMembraneScene(this.membraneMode, true, this.membraneLoneNames));
    this.membranes.syncAlphas(
      id => this.buffers.nodeAlphaOf(id),
      (hubId, dir) => this.membraneAskedHubs.has(hubId) || this.membraneDirectDeletedDirs.has(dir),
      this.eye
    );
  }
  private prefersReducedMotion(): boolean {
    return typeof window !== "undefined"
      && typeof window.matchMedia === "function"
      && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  /** Sync chamber bounds, shadows, and doorway shafts: full clustering on the 90 ms cadence, cheap per-frame bounds easing while unsettled (zero idle orbit cost). */
  private syncChamber(): void {
    const sig = this.buffers.chamberSignature();
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    const reducedMotion = this.prefersReducedMotion();
    const updateWindowAnchors = (): void => {
      const apertures = this.chamber.getApertures();
      this.buffers.setWindowAnchors(apertures.map(a => ({ x: a.anchor[0], y: a.anchor[1], z: a.anchor[2] })));
    };
    if (sig === this.lastChamberSig && !this.chamberSyncPending) {
      if (this.chamber.isBoundsSettled()) return;
      if (this.chamber.stepBounds(now, undefined, reducedMotion)) updateWindowAnchors();
      return;
    }
    if (sig !== this.lastChamberSig) {
      this.lastChamberSig = sig;
      if (now - this.lastChamberSyncAt < 90) {
        this.chamberSyncPending = true;
        const scene = this.buffers.collectChamberScene();
        if (this.chamber.stepBounds(now, scene.bodies, reducedMotion)) updateWindowAnchors();
        return;
      }
    }
    this.chamberSyncPending = false;
    this.lastChamberSyncAt = now;
    this.chamber.sync(this.buffers.collectChamberScene(), { nowMs: now, reducedMotion });
    updateWindowAnchors();
  }

  /** Lazy half-res Dual-Kawase Focus/Context Split (`0.5× → 0.25× → 0.5×`), keeping focused foreground native MSAA. */
  private renderDualKawaseDof(): void {
    this.gpu.getDrawingBufferSize(this.drawBufSize);
    const bufW = Math.max(1, Math.round(this.drawBufSize.x));
    const bufH = Math.max(1, Math.round(this.drawBufSize.y));
    if (!this.dofRig) {
      this.dofRig = createDualKawaseDofRig(this.gpu, bufW, bufH);
    } else if (this.dofRig.bufWidth !== bufW || this.dofRig.bufHeight !== bufH) {
      const halfW = Math.max(1, Math.round(bufW * 0.5));
      const halfH = Math.max(1, Math.round(bufH * 0.5));
      const quarterW = Math.max(1, Math.round(halfW * 0.5));
      const quarterH = Math.max(1, Math.round(halfH * 0.5));
      this.dofRig.contextRT.setSize(halfW, halfH);
      this.dofRig.downRT.setSize(quarterW, quarterH);
      this.dofRig.upRT.setSize(halfW, halfH);
      this.dofRig.bufWidth = bufW;
      this.dofRig.bufHeight = bufH;
    }
    const rig = this.dofRig;
    const prevTarget = this.gpu.getRenderTarget();
    const prevAutoClear = this.gpu.autoClear;
    const prevColorSpace = this.gpu.outputColorSpace;
    try {
      // Pass 1: out-of-focus context into half-res linear FBO.
      this.gpu.outputColorSpace = LinearSRGBColorSpace;
      this.gpu.setRenderTarget(rig.contextRT);
      this.gpu.autoClear = true;
      this.buffers.lightingUniforms.uFocusPass.value = 1;
      this.chamber.setFocusPass(1);
      this.gpu.render(this.world, this.eye);

      // Pass 2: Dual-Kawase downsample (0.5× -> 0.25×).
      rig.downMat.uniforms.uSource.value = rig.contextRT.texture;
      (rig.downMat.uniforms.uTexel.value as Vector2).set(1 / rig.contextRT.width, 1 / rig.contextRT.height);
      rig.quadMesh.material = rig.downMat;
      this.gpu.setRenderTarget(rig.downRT);
      this.gpu.render(rig.quadScene, rig.quadCamera);

      // Pass 3: Dual-Kawase upsample (0.25× -> 0.5×).
      rig.upMat.uniforms.uSource.value = rig.downRT.texture;
      (rig.upMat.uniforms.uTexel.value as Vector2).set(1 / rig.downRT.width, 1 / rig.downRT.height);
      rig.quadMesh.material = rig.upMat;
      this.gpu.setRenderTarget(rig.upRT);
      this.gpu.render(rig.quadScene, rig.quadCamera);

      // Composite blurred linear context to native MSAA canvas (converting to sRGB once), then draw crisp foreground over it.
      this.gpu.outputColorSpace = prevColorSpace;
      this.gpu.setRenderTarget(prevTarget);
      this.gpu.autoClear = true;
      this.gpu.clear(true, true, true);
      rig.blitMat.uniforms.uSource.value = rig.upRT.texture;
      rig.quadMesh.material = rig.blitMat;
      this.gpu.autoClear = false;
      this.gpu.render(rig.quadScene, rig.quadCamera);

      this.buffers.lightingUniforms.uFocusPass.value = 2;
      this.chamber.setFocusPass(2);
      this.gpu.render(this.world, this.eye);

      this.lastDofActive = true;
      this.lastFboPasses = 3;
    } finally {
      this.buffers.lightingUniforms.uFocusPass.value = 0;
      this.chamber.setFocusPass(0);
      this.gpu.autoClear = prevAutoClear;
      this.gpu.outputColorSpace = prevColorSpace;
      this.gpu.setRenderTarget(prevTarget);
    }
  }

  /** Active optical defocus treatment (`"clear"`, `"frost"`, `"dof"`, `"dof-pure"`, or `"original"`). */
  defocusTreatment(): OpticalDefocusTreatment { return this.buffers.defocusTreatment(); }
  /** Switch the optical defocus treatment live with zero re-layout. */
  setDefocusTreatment(mode: OpticalDefocusTreatment): this {
    if (!OPTICAL_DEFOCUS_TREATMENTS.includes(mode)) return this;
    const changed = this.buffers.setDefocusTreatment(mode);
    this.chamber.setOriginalMode(mode === "original");
    this.chamber.setPureOpticalMode(mode === "dof-pure");
    if (mode !== "dof" && mode !== "dof-pure" && this.dofRig) {
      disposeDualKawaseDofRig(this.dofRig);
      this.dofRig = null;
      this.lastDofActive = false;
      this.lastFboPasses = 0;
    }
    if (changed) this.appearance++;
    return this;
  }
  /** Whether local fluorescent doorway neighbor bounce is enabled. */
  neighborBounce(): boolean { return this.buffers.neighborBounce(); }
  /** Toggle local fluorescent doorway neighbor bounce live with zero re-layout. */
  setNeighborBounce(enabled: boolean): this {
    if (this.buffers.setNeighborBounce(enabled)) this.appearance++;
    return this;
  }
  /** Tell the lighting and chamber pipelines whether explicit hover or path attention is isolating part of the map. */
  setAttentionIsolated(isolated: boolean): this {
    if (this.buffers.setAttentionIsolated(isolated)) {
      this.lastChamberSyncAt = -Infinity;
      this.appearance++;
    }
    return this;
  }
  /** Live performance, VRAM, lighting, and chamber telemetry for visual studio comparisons. */
  visualStudyState(): SpatialVisualStudyState {
    const chamberState = this.chamber.getState();
    let estimatedVramBytes = 0;
    if (this.dofRig) {
      const { contextRT, downRT, upRT, bytesPerPixel } = this.dofRig;
      estimatedVramBytes =
        contextRT.width * contextRT.height * (bytesPerPixel + 4) +
        downRT.width * downRT.height * bytesPerPixel +
        upRT.width * upRT.height * bytesPerPixel;
    }
    return {
      treatment: this.buffers.defocusTreatment(),
      neighborBounce: this.buffers.neighborBounce(),
      lastRenderMs: Number(this.lastRenderMs.toFixed(2)),
      dofActive: this.lastDofActive,
      fboPasses: this.lastFboPasses,
      estimatedVramBytes,
      doorLightCount: this.buffers.doorLightCount(),
      windowCount: this.buffers.windowCount(),
      openingCount: chamberState.openingCount,
      openingLight: chamberState.openingLight,
      chamberDrawCalls: chamberState.drawCalls,
      sky: this.sky,
      palette: Object.entries(PALETTES).find(([, p]) => p === activePalette())?.[0] ?? "custom"
    };
  }
  /** Re-read visual accessors on the next draw without advancing layout. */
  invalidateAppearance(): void { this.buffers.invalidateAppearance(); this.appearance++; }
  /** Draws the scene again in the palette in force: its ground, its lights, the skins' colours and every accessor, nothing moved. */
  repaint(): void { this.paintGround(); this.buffers.recolour(); this.invalidateAppearance(); }
  /** The palette's ground and three-part light rig (ambient, hemisphere sky/ground bounce, and overhead directional key). */
  private paintGround(): void {
    const palette = activePalette();
    const rig = spatialLightRig(palette, this.sky);
    this.gpu.setClearColor(rig.clearColor, 1);
    this.ambient.color.set(rig.ambientColor);
    this.ambient.intensity = rig.ambientIntensity;
    this.hemisphere.color.set(rig.hemisphereSkyColor);
    this.hemisphere.groundColor.set(rig.hemisphereGroundColor);
    this.hemisphere.intensity = rig.hemisphereIntensity;
    this.directional.color.set(rig.directionalColor);
    this.directional.intensity = rig.directionalIntensity;
    this.directional.position.set(rig.directionalPosition[0], rig.directionalPosition[1], rig.directionalPosition[2]);
    this.buffers.setWorldSky(this.sky);
    this.chamber.setPalette(palette, this.sky);
    this.membranes.setPalette(palette, this.sky);
  }
  /** Read or replace the node colour accessor without changing layout. */
  nodeColor(): (node: N) => string;
  /** Read or replace the node colour accessor without changing layout. */
  nodeColor(read: (node: N) => string): this;
  /** Read or replace the node colour accessor without changing layout. */
  nodeColor(read?: (node: N) => string): this | ((node: N) => string) {
    if (!read) return this.options.style.nodeColor;
    this.options.style.nodeColor = read; this.invalidateAppearance(); return this;
  }
  /** Replace wire colours and alpha for the next draw. */
  linkColor(read: (link: L) => string): this { this.options.style.linkColor = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for which documented wires are drawn. */
  linkVisibility(read: (link: L) => boolean): this { this.options.style.linkVisible = read; this.invalidateAppearance(); return this; }
  /** Replace the base wire-width accessor; zoom compensation remains separate. */
  linkWidth(read: (link: L) => number): this { this.options.style.linkWidth = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for whether a wire stays exempt from distant aerial-perspective depth fog (2026-11-25). */
  linkFogExempt(read: (link: L) => boolean): this { this.options.style.linkFogExempt = read; this.invalidateAppearance(); return this; }
  /** Replace physical node radii used for drawing; layout is owned by the view. */
  nodeRadius(read: (node: N) => number): this { this.options.style.radius = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for the ring around a sphere that has more behind it: its colour, or null for none (2026-11-02). */
  nodeRing(read: (node: N) => string | null): this { this.options.style.ring = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for the marble a sphere is drawn as, or null for a plain sphere (2026-11-17). */
  nodeMarble(read: (node: N) => Marble | null): this { this.options.style.marble = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for whether a sphere wears the history change rim (2026-11-24). */
  nodeChanged(read: (node: N) => boolean): this { this.options.style.changed = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for whether a sphere draws as a hollow outline (unsupported files, 2026-12-05). */
  nodeHollow(read: (node: N) => boolean): this { this.options.style.hollow = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for whether a sphere wears World Map sky doorway illumination (2026-12-07). */
  nodeDoorway(read: (node: N) => boolean): this { this.options.style.doorway = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for how many distinct exterior openings a doorway sphere carries. */
  nodeDoorwayOpenings(read: (node: N) => number): this { this.options.style.doorwayOpenings = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for the marks of its backing a sphere wears, its rim and its rings (the trial of 2026-11-27). */
  nodeBacking(read: (node: N) => SphereBacking): this { this.options.style.backing = read; this.invalidateAppearance(); return this; }
  /** Replace how many files use a file, which its cloud shows. */
  leaning(read: (id: string) => Leaning | undefined): this { this.options.style.leaning = read; this.invalidateAppearance(); return this; }
  /** Replace the rule for whether a sphere stays exempt from distant aerial-perspective depth fog (2026-11-25). */
  nodeFogExempt(read: (node: N) => boolean): this { this.options.style.fogExempt = read; this.invalidateAppearance(); return this; }
  /**
   * Wrap these nodes in their hulls, drawn in the look given, none when off (2026-11-05): a wrapped group's seed or a
   * directory shell, each at its node's place, or at the place given for one bursting after its node left the picture;
   * a directory shell shows within its skin the units `unitsOf` gives (2026-11-06).
   */
  wrappers(seeds: readonly string[], hullOf: (seed: string) => WrapperHull | undefined, look: GroupWrappers, placeOf?: (seed: string) => Placed | undefined,
    unitsOf?: (seed: string) => readonly SpatialWrapperUnit[] | undefined): this {
    this.buffers.setWrappers(seeds, hullOf, look, placeOf, unitsOf); this.appearance++; return this;
  }
  /** Each wrapper's opacity and growth, the one hovered and those bursting open, for the next draw. */
  wrapperStyle(style: SpatialWrapperStyle): this { this.buffers.styleWrappers(style); this.appearance++; return this; }
  /** Set the independent frostedness of veiled membranes (`0` = clear glass, `1` = heavy frost, 2026-12-06). */
  veilFrost(frost: number): this { this.buffers.setVeilFrost(frost); this.appearance++; return this; }

  /** Only links in the last submitted visible prefix, including the renderer's actual visibility and alpha. */
  captureLinks(): L[] {
    const { mesh, entries } = this.buffers.lines;
    const alpha = mesh.geometry.getAttribute("spatialOpacity");
    return entries.filter(entry => entry.enabled && entry.slot < mesh.count && alpha.getX(entry.slot) > 0).map(entry => entry.data);
  }

  /** Freeze selected submitted skins in CSS pixels without re-running layout or reading diagnostic metadata. */
  captureBodies(selected: ReadonlySet<string>): Map<string, SceneBody> {
    return projectSpatialBodies(this.buffers.captureBodies(selected), this.eye, this.viewWidth, this.viewHeight);
  }

  /**
   * Two pictures at the frozen camera. The floor and openings can appear behind moving files. Their
   * settled shadows, shafts and the native sphere lighting belong to the moment the files arrive.
   * Draw directly, without advancing the orbit, layout or size policy, then leave the normal frame up.
   */
  captureRoom(frame: DOMRect): SceneRoom | undefined {
    if (this.gpu.getContext().isContextLost() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const draw = (camera: PerspectiveCamera): HTMLCanvasElement => {
      const source = this.gpu.domElement, picture = document.createElement("canvas");
      picture.width = source.width;
      picture.height = source.height;
      this.buffers.lightingUniforms.uFocusPass.value = 0;
      this.chamber.setFocusPass(0);
      this.gpu.render(this.world, camera);
      picture.getContext("2d")!.drawImage(source, 0, 0);
      return picture;
    };
    const walls = this.eye.clone();
    walls.layers.set(CHAMBER_WALLS_LAYER);
    return {
      frame, walls: draw(walls), scene: draw(this.eye), sky: this.sky,
      tunnels: this.membranes.captureTunnels(),
      key: this.directional.position.clone().transformDirection(this.eye.matrixWorldInverse),
      doors: new Map(this.buffers.collectChamberScene().doorways.flatMap(d => d.fileId ? [[d.fileId, d.opacity]] : []))
    };
  }

  /** Read or set the canvas width in CSS pixels. */
  width(): number;
  /** Read or set the canvas width in CSS pixels. */
  width(value: number): this;
  /** Read or set the canvas width in CSS pixels. */
  width(value?: number): number | this { if (value === undefined) return this.viewWidth; this.viewWidth = Math.max(1, value); this.resize(); return this; }
  /** Read or set the canvas height in CSS pixels. */
  height(): number;
  /** Read or set the canvas height in CSS pixels. */
  height(value: number): this;
  /** Read or set the canvas height in CSS pixels. */
  height(value?: number): number | this { if (value === undefined) return this.viewHeight; this.viewHeight = Math.max(1, value); this.resize(); return this; }
  private resize(): void {
    this.gpu.setSize(this.viewWidth, this.viewHeight);
    this.wrapper.style.width = `${this.viewWidth}px`; this.wrapper.style.height = `${this.viewHeight}px`;
    this.eye.aspect = this.viewWidth / this.viewHeight; this.eye.updateProjectionMatrix();
  }

  /** Read the camera position, or place the camera and its target together. */
  cameraPosition(): CameraPoint;
  /** Read the camera position, or place the camera and its target together. */
  cameraPosition(position: CameraPoint, target: CameraPoint): this;
  /** Read the camera position, or place the camera and its target together. */
  cameraPosition(position?: CameraPoint, target?: CameraPoint): CameraPoint | this {
    if (!position || !target) return { x: this.eye.position.x, y: this.eye.position.y, z: this.eye.position.z };
    // Clear residual OrbitControls damping inertia (sphericalDelta / panOffset / scale) before placing
    // the camera programmatically so prior orbit momentum never fights wheel zoom or focus motions.
    this.orbitStepper.flushDamping();
    this.eye.position.set(position.x, position.y, position.z); this.orbit.target.set(target.x, target.y, target.z);
    this.eye.lookAt(this.orbit.target); this.eye.updateMatrixWorld();
    this.orbitStepper.sync();
    return this;
  }
  /** Project graph coordinates into canvas-relative CSS pixels. */
  graph2ScreenCoords(x: number, y: number, z: number): { x: number; y: number } {
    this.point.set(x, y, z).project(this.eye);
    return { x: (this.point.x + 1) * this.viewWidth / 2, y: (1 - this.point.y) * this.viewHeight / 2 };
  }
  /** Advance pending pointer navigation and its damping, skipping idle spherical round-trips once settled. */
  updateControls(): void { this.orbitStepper.step(); }

  /** Draw only a changed uploaded picture; scene traversal stays constant in the number of graph elements. */
  draw(revision: number): void {
    this.revision = revision;
    this.paint.render();
  }

  private setRay(clientX: number, clientY: number): void {
    const rect = this.gpu.domElement.getBoundingClientRect();
    this.pointer.set((clientX - rect.left) / rect.width * 2 - 1, 1 - (clientY - rect.top) / rect.height * 2);
    this.eye.updateMatrixWorld(); this.raycaster.setFromCamera(this.pointer, this.eye);
  }
  /**
   * The one picker of the 3D map, which a press, a hover, a rest, a touch, a drag's grab and the observers' `spatialPick`
   * all ask: in the latest uploaded picture, the nearest tessellated sphere the ray meets, wherever a skin stands before
   * it, and the node of the nearest wrapper only where the ray meets no sphere (`pickedAt`, 2026-11-23). A wrapper acts as
   * its seed does, and a directory shell, drawn as its wrapper alone, is picked by it. A sphere is seen through the
   * translucent skin before it, so what is seen under the pointer is what is pressed.
   */
  nodeAt(clientX: number, clientY: number): N | undefined {
    this.setRay(clientX, clientY);
    const isQuiet = this.options.isQuietNode ? (node: N): boolean => this.options.isQuietNode!(node) : undefined;
    const isQuietSeed = isQuiet ? (seed: string): boolean => { const node = this.byId.get(seed); return Boolean(node && isQuiet(node)); } : undefined;
    let wrapper = this.buffers.pickWrapper(this.raycaster);
    if (wrapper && isQuietSeed?.(wrapper.seed)) {
      wrapper = this.buffers.pickWrapper(this.raycaster, isQuietSeed) ?? wrapper;
    }
    return pickedAt(
      this.buffers.pickNodeHit(this.raycaster),
      wrapper,
      seed => this.byId.get(seed),
      isQuiet
    );
  }
  /** Pick the nearest drawn interior file sphere inside a peeking shell, yielding to closer non-quiet free spheres or occluding shells. */
  unitFileAt(clientX: number, clientY: number, peekingSeeds: ReadonlySet<string>): { seed: string; id: string; distance: number } | undefined {
    if (peekingSeeds.size === 0) return undefined;
    this.setRay(clientX, clientY);
    const unitHit = this.buffers.pickUnitFile(this.raycaster, peekingSeeds);
    if (!unitHit) return undefined;
    const isQuiet = this.options.isQuietNode ? (node: N): boolean => this.options.isQuietNode!(node) : undefined;
    const freeHit = this.buffers.pickNodeHit(this.raycaster);
    if (freeHit && freeHit.distance < unitHit.distance && !isQuiet?.(freeHit.node)) return undefined;
    const frontWrapper = this.buffers.pickWrapper(
      this.raycaster,
      isQuiet ? seed => { const node = this.byId.get(seed); return Boolean(node && isQuiet(node)); } : undefined
    );
    if (frontWrapper && frontWrapper.seed !== unitHit.seed && frontWrapper.distance < unitHit.distance) return undefined;
    return unitHit;
  }
  /** Highlight one interior file sphere inside a peeking shell on hover (`null` clears highlight). */
  setHoveredUnit(id: string | null): boolean {
    if (!this.buffers.setHoveredUnit(id)) return false;
    this.appearance++;
    return true;
  }
  /** Keep one clicked interior file sphere highlighted in place inside its closed peeking shell (`null` clears). */
  setSelectedUnit(id: string | null): boolean {
    if (!this.buffers.setSelectedUnit(id)) return false;
    this.appearance++;
    return true;
  }
  /** Live world-space positions of drawn interior files belonging to shells currently in In-Place Interior Peek. */
  peekingUnitFiles(peekingSeeds: ReadonlySet<string>): DrawnUnitFileInfo[] {
    return this.buffers.getUnitFilePositions(peekingSeeds);
  }
  /** All currently drawn interior file spheres across unveiled closed shells (for cross-shell peek wires). */
  allDrawnUnitFiles(): readonly DrawnUnitFileInfo[] {
    return this.buffers.getAllDrawnUnitFiles();
  }
  /** Show directional ports for the focused wires only. */
  setFocusedEndpoints(endpoints: readonly FocusedWireEndpoint[]): void {
    this.buffers.setFocusedEndpoints(endpoints);
  }
  /** Upload pooled live wires for an active interior peek file. */
  setPeekWires(wires: readonly SpatialPeekWire[]): void {
    this.buffers.setPeekWires(wires);
    this.appearance++;
  }
  /** Only a primary press on a directory skin asks for the folders behind it. */
  directoryShellsAt(clientX: number, clientY: number, accepts: (seed: string) => boolean): string[] {
    this.setRay(clientX, clientY);
    return directoryShellsAt(
      this.raycaster,
      this.buffers,
      accepts,
      this.options.isQuietNode ? node => this.options.isQuietNode!(node as N) : undefined
    );
  }
  /**
   * The visible wall doorway aperture under the pointer, or `null` when a sphere/wrapper stands in front of it,
   * the chamber is non-interactive/off, or the ray misses every inward-facing wall door.
   */
  apertureAt(clientX: number, clientY: number): ChamberPickedAperture | null {
    if (this.nodeAt(clientX, clientY)) return null;
    this.setRay(clientX, clientY);
    return this.chamber.pickAperture(this.raycaster, this.eye);
  }
  /** The documented relationship under the pointer, picked by its projected stroke, without showing it. */
  wireAt(clientX: number, clientY: number): L | undefined {
    this.setRay(clientX, clientY);
    return this.buffers.pickLink(this.raycaster, this.eye) ?? undefined;
  }
  /** Show the documented relationship under the pointer using its projected stroke. */
  showWireAt(clientX: number, clientY: number): void {
    const link = this.wireAt(clientX, clientY);
    this.tooltip.hidden = !link;
    if (link) {
      const label = this.options.linkLabel(link);
      if (this.tooltip.textContent !== label) this.tooltip.textContent = label;
      const rect = this.gpu.domElement.getBoundingClientRect();
      this.tooltip.style.left = `${Math.max(8, Math.min(this.viewWidth - this.tooltip.offsetWidth - 8, clientX - rect.left + 12))}px`;
      this.tooltip.style.top = `${Math.max(8, Math.min(this.viewHeight - this.tooltip.offsetHeight - 8, clientY - rect.top + 12))}px`;
    }
  }
  /** Close the wire tooltip. */
  hideWire(): void { this.tooltip.hidden = true; }
  /** Disconnect observers and release GPU buffers owned by this renderer. */
  dispose(): void {
    if (this.lifetime.signal.aborted) return;
    this.lifetime.abort();
    this.resetDrawDelay();
    this.skyObserver?.disconnect();
    if (this.dofRig) {
      disposeDualKawaseDofRig(this.dofRig);
      this.dofRig = null;
    }
    this.orbit.dispose();
    this.chamber.dispose();
    this.membranes.dispose();
    this.buffers.dispose();
    this.gpu.dispose();
  }
}
