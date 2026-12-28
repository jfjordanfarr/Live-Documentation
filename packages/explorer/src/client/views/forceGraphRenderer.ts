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
  Color,
  DirectionalLight,
  HemisphereLight,
  Matrix4,
  MOUSE,
  PerspectiveCamera,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

import { activePalette } from "../palette";
import type { SpatialLayout } from "../types";
import type { Marble } from "./forceGraphAppearance";
import type { SphereBacking } from "./forceGraphBackingMarks";
import { createSpatialBuffers, drawSpatialGraphOnChange, pickedAt, type FocusedWireEndpoint, type DrawnUnitFileInfo, type SpatialDrawLink, type SpatialDrawStyle, type SpatialPeekWire, type SpatialWrapperStyle, type SpatialWrapperUnit } from "./forceGraphBatches";
import { OrbitStepper, SPATIAL_MAX_POLAR_ANGLE, SPATIAL_MIN_POLAR_ANGLE, spatialRestCameraPosition, type CameraPoint } from "./forceGraphCamera";
import { CHAMBER_WALLS_LAYER, createSpatialChamber, type ChamberAperture, type ChamberPickedAperture, type ChamberStyle, type SpatialChamber, type SpatialChamberState } from "./forceGraphChamber";
import type { Leaning } from "./forceGraphClouds";
import type { Placed, SpatialNode } from "./forceGraphLayout";
import { blendHex, spatialLightRig, uploadRoomLight, uploadWindows, worldSkyFromDataset, type WorldSky } from "./forceGraphLighting";
import { createSpatialMembranes, type MembraneGroup, type MembraneSceneInput, type SpatialMembranes, type SpatialMembranesState } from "./forceGraphMembranes";
import { DrawDelay, drawScale, FULL_SIZE, nextDrawScale, type WhileMoving } from "./forceGraphResolution";
export type { FocusedWireEndpoint } from "./forceGraphBatches";
import type { GroupWrappers, WrapperHull } from "./forceGraphWrappers";
import type { FloorSeen } from "./passage";
import { projectSpatialBodies, type SceneBody } from "./perspectiveBodies";
import { LOCAL_FIELD_OF_VIEW } from "./perspectiveGeometry";
import type { SceneRoom } from "./perspectiveTransition";
import { easeRoomLight, lightRoom, type ChamberShape, type RoomLight } from "./roomLight";

/** How much of the light that comes in at a window has come up from the ground outside. */
const GROUND_IN_LIGHT = 0.6;

/** How high the buildings of the World Map stand for their width. */
const HIGH_FOR_WIDE: Readonly<Record<ChamberShape, number>> = { cube: 1, drum: 0.7, tile: 8 / 84 };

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
  private revision = 0;
  private readonly paint: { render(): void };
  private readonly resetDrawDelay: () => void;
  private appearance = 0;
  private readonly ambient = new AmbientLight(undefined, 0.58 * Math.PI);
  private readonly hemisphere = new HemisphereLight(undefined, undefined, 0.4 * Math.PI);
  private readonly directional = new DirectionalLight(undefined, 0.78 * Math.PI);
  private sky: WorldSky = "sun";
  /** The colour drawn where the room is not. */
  private around = "";
  /** Whether what lies round the room is drawn behind this canvas, so that nothing is drawn there. */
  private surrounded = false;
  /** The ground outside the windows, whose colour the light that comes in brings along. */
  private groundOutside: string | null = null;
  /** On the way in or out: what is seen of the room, given what the camera itself sees. */
  private glance: ((own: FloorSeen) => FloorSeen) | null = null;
  /** How far the room is drawn at the height of its building, whose walls it takes when that closes: 0 at its own height, 1 at the building's. */
  private settled = 0;
  private flat = false;
  private readonly skyObserver: MutationObserver | null = null;
  private pendingData = false;
  private viewWidth = 1;
  private viewHeight = 1;
  private drag: { node: N; pointerId: number; x: number; y: number; plane: Plane; offset: Vector3; fixed: [number | null | undefined, number | null | undefined, number | null | undefined]; moved: boolean } | null = null;
  private middleDollyPointerId: number | null = null;
  private readonly lifetime = new AbortController();
  private room: { key: string; at: number; ms: number; seen?: string; due?: boolean; shown?: RoomLight; aim?: RoomLight; eased?: number } = { key: "", at: -Infinity, ms: 0 };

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
    this.chamber = createSpatialChamber(this.world, undefined, undefined, this.buffers.lightingUniforms);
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
      getState: (): SpatialChamberState & { lightMs: number } => ({ ...this.chamber.getState(), lightMs: this.room.ms }),
      getApertures: (): readonly ChamberAperture[] => this.chamber.getApertures()
    };
    this.world.userData.spatialMembranes = {
      getState: (): SpatialMembranesState => this.membranes.getState()
    };
    // WebGL queues work. Time to the next frame includes the wait that the call itself does not show.
    const delay = new DrawDelay();
    this.resetDrawDelay = () => {
      delay.reset();
      container.removeAttribute("data-slow-drawing");
    };
    const { signal } = this.lifetime;
    document.addEventListener("visibilitychange", this.resetDrawDelay, { signal });
    this.paint = { render: (): void => {
      const renderStart = typeof performance !== "undefined" ? performance.now() : 0;
      this.upload();
      this.drawSettled();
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
      if (!this.chamber.isBoundsSettled() || this.roomChanging()) this.chamberEaseTick++;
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
  /** Active architectural chamber visual style (`"terrarium"` or `"off"`). */
  chamberStyle(): ChamberStyle { return this.chamber.style(); }
  /** Switch the architectural chamber visual style live without rebuilding graph buffers. */
  setChamberStyle(style: string): this {
    if (!this.chamber.setStyle(style)) return this;
    this.paintGround();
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
    if (sig === this.lastChamberSig && !this.chamberSyncPending) {
      if (!this.chamber.isBoundsSettled()) this.chamber.stepBounds(now, undefined, reducedMotion);
      else if (!this.roomChanging()) return;
      this.lightRoom(now, reducedMotion);
      return;
    }
    if (sig !== this.lastChamberSig) {
      this.lastChamberSig = sig;
      if (now - this.lastChamberSyncAt < 90) {
        this.chamberSyncPending = true;
        const scene = this.buffers.collectChamberScene();
        this.chamber.stepBounds(now, scene.bodies, reducedMotion);
        this.lightRoom(now, reducedMotion);
        return;
      }
    }
    this.chamberSyncPending = false;
    this.lastChamberSyncAt = now;
    this.chamber.sync(this.buffers.collectChamberScene(), { nowMs: now, reducedMotion });
    this.lightRoom(now, reducedMotion);
  }

  /** Whether the room's light still has some way to go: files moved since it was worked out, or it is swelling. */
  private roomChanging(): boolean { return Boolean(this.room.aim) || Boolean(this.room.due); }

  /**
   * The room's light, from where its walls, its windows and its files now stand: worked out while they move at most every
   * 280 ms, and less often where it is slow, so that it takes a fortieth of the time at most; at once when they have come
   * to rest; and shown with a swell. At rest it costs one comparison.
   */
  private lightRoom(now: number, reducedMotion: boolean): void {
    const { bounds } = this.chamber.getState(), windows = this.chamber.getApertures(), { lightingUniforms } = this.buffers;
    uploadWindows(lightingUniforms, windows);
    if (!bounds || lightingUniforms.uGroundLight.value > 0.5) {
      uploadRoomLight(lightingUniforms, null);
      this.room = { key: "", at: -Infinity, ms: 0 };
      return;
    }
    const bodies = this.buffers.collectLit();
    const key = JSON.stringify([bounds, windows.map(window => [window.anchor, window.target, window.count]), this.sky, this.groundOutside, bodies.length,
      bodies.reduce((sum, body) => sum + body.x * 1.13 + body.y * 2.37 + body.z * 3.71 + body.r * 97 + body.g * 53, 0)],
      (_, value: unknown) => typeof value === "number" ? Math.round(value) : value);
    const { room } = this;
    const still = key === room.seen;
    room.seen = key;
    room.due = key !== room.key;
    if (room.due && (still || now - room.at >= Math.max(280, 40 * room.ms))) {
      const begun = performance.now();
      const rig = spatialLightRig(activePalette(), this.sky), sky = new Color(this.groundOutside ? blendHex(rig.outsideColor, this.groundOutside, GROUND_IN_LIGHT) : rig.outsideColor);
      room.key = key; room.at = now; room.due = false;
      room.aim = lightRoom(bounds, windows, bodies, [sky.r, sky.g, sky.b], rig.outsideStrength);
      room.ms = performance.now() - begun;
      if (!room.shown || reducedMotion) { room.shown = room.aim; room.aim = undefined; uploadRoomLight(lightingUniforms, room.shown); }
      room.eased = now;
    }
    if (!room.shown || !room.aim) return;
    const share = 1 - Math.exp(-Math.min(250, now - (room.eased ?? now)) / 90);
    room.eased = now;
    if (easeRoomLight(room.shown, room.aim, share)) { room.shown = room.aim; room.aim = undefined; }
    uploadRoomLight(lightingUniforms, { ...room.shown, min: (room.aim ?? room.shown).min, size: (room.aim ?? room.shown).size });
  }

  /** Tell the lighting and chamber pipelines whether explicit hover or path attention is isolating part of the map. */
  setAttentionIsolated(isolated: boolean): this {
    if (this.buffers.setAttentionIsolated(isolated)) {
      this.lastChamberSyncAt = -Infinity;
      this.appearance++;
    }
    return this;
  }
  /** Re-read visual accessors on the next draw without advancing layout. */
  invalidateAppearance(): void { this.buffers.invalidateAppearance(); this.appearance++; }
  /** Draws the scene again in the palette in force: its ground, its lights, the skins' colours and every accessor, nothing moved. */
  repaint(): void { this.paintGround(); this.buffers.recolour(); this.invalidateAppearance(); }
  /** The palette's ground and three-part light rig (ambient, hemisphere sky/ground bounce, and overhead directional key). */
  private paintGround(): void {
    const palette = activePalette();
    const rig = spatialLightRig(palette, this.sky);
    this.around = this.chamber.style() === "off" ? rig.clearColor : rig.aroundRoom;
    this.gpu.setClearColor(this.around, this.surrounded ? 0 : 1);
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
  captureRoom(frame: DOMRect, byHand = false): SceneRoom | undefined {
    if (this.gpu.getContext().isContextLost() || !byHand && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const draw = (camera: PerspectiveCamera): HTMLCanvasElement => {
      const source = this.gpu.domElement, picture = document.createElement("canvas");
      picture.width = source.width;
      picture.height = source.height;
      this.gpu.render(this.world, camera);
      picture.getContext("2d")!.drawImage(source, 0, 0);
      return picture;
    };
    const walls = this.eye.clone();
    walls.layers.set(CHAMBER_WALLS_LAYER);
    return {
      frame, around: this.around, walls: draw(walls), scene: draw(this.eye), sky: this.sky,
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

  /** Whether what lies round the room is drawn behind the canvas. */
  setSurrounded(surrounded: boolean): void {
    if (surrounded === this.surrounded) return;
    this.surrounded = surrounded;
    this.gpu.setClearColor(this.around, surrounded ? 0 : 1);
    this.appearance++;
  }
  /** The colour of the ground outside the windows. */
  setGroundOutside(colour: string | null): void {
    if (colour === this.groundOutside) return;
    this.groundOutside = colour;
    // The light is worked out again, and swells into the new colour.
    this.room.key = "";
    this.room.due = true;
    this.appearance++;
  }
  /** See the room otherwise than the camera does, for as long as this is given; the camera goes its own way meanwhile. */
  setGlance(glance: ((own: FloorSeen) => FloorSeen) | null): void { this.glance = glance; }

  /** How far the room is drawn as high as its building, 0 to 1, or as `flat` as the ground of them all. */
  setSettled(settled: number, flat = false): void {
    if (settled === this.settled && flat === this.flat) return;
    this.settled = settled;
    this.flat = flat;
    this.appearance++;
  }
  /** Draws the scene, squeezed toward its floor as far as the room is settled; its lights and the spheres' roundness stay as they are. */
  private drawSettled(): void {
    const { bounds, shape } = this.chamber.getState(), { eye } = this;
    if (!bounds || !this.settled) { this.gpu.render(this.world, eye); return; }
    const high = (this.flat ? 0.02 : HIGH_FOR_WIDE[shape]) * 2 * Math.max(bounds.halfW, bounds.halfD) / bounds.height, scale = 1 + (high - 1) * this.settled;
    eye.updateMatrixWorld();
    eye.matrixWorldInverse.multiply(new Matrix4().set(1, 0, 0, 0, 0, scale, 0, bounds.floorY * (1 - scale), 0, 0, 1, 0, 0, 0, 0, 1));
    eye.matrixWorldAutoUpdate = false;
    this.gpu.render(this.world, eye);
    eye.matrixWorldAutoUpdate = true;
    eye.updateMatrixWorld();
  }

  /** The room's floor as the camera sees it, in the page's pixels; nothing without a room. */
  floor(): FloorSeen | null {
    const { bounds } = this.chamber.getState();
    if (!bounds) return null;
    this.eye.updateMatrixWorld();
    const rect = this.gpu.domElement.getBoundingClientRect(), way = this.eye.getWorldDirection(new Vector3());
    const middle = new Vector3(bounds.cx, bounds.floorY, bounds.cz), depth = middle.clone().sub(this.eye.position).dot(way);
    if (!(depth > this.eye.near)) return null;
    middle.project(this.eye);
    return {
      camera: { theta: Math.atan2(-way.x, -way.z) - Math.PI / 4, phi: Math.asin(Math.max(-1, Math.min(1, -way.y))) },
      size: 2 * Math.max(bounds.halfW, bounds.halfD) * this.perUnit(depth),
      at: [rect.left + (middle.x + 1) * this.viewWidth / 2, rect.top + (1 - middle.y) * this.viewHeight / 2]
    };
  }
  /** The longer side of the room's floor in the scene's own units, or 0 without a room. */
  floorSide(): number {
    const { bounds } = this.chamber.getState();
    return bounds ? 2 * Math.max(bounds.halfW, bounds.halfD) : 0;
  }
  /** The corners of the room's floor, none without a room. */
  floorCorners(): CameraPoint[] {
    const { bounds } = this.chamber.getState();
    return bounds ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => ({ x: bounds.cx + x * bounds.halfW, y: bounds.floorY, z: bounds.cz + z * bounds.halfD })) : [];
  }
  /** Screen pixels to a unit of the scene at this depth. */
  private perUnit(depth: number): number { return this.viewHeight / (2 * depth * Math.tan(this.eye.fov * Math.PI / 360)); }

  /** The camera that sees the room's floor so. */
  private seeing({ camera: { theta, phi }, size, at }: FloorSeen): { position: Vector3; target: Vector3 } | null {
    const { bounds } = this.chamber.getState();
    if (!bounds) return null;
    const turn = theta + Math.PI / 4, up = Math.min(phi, Math.PI / 2 - SPATIAL_MIN_POLAR_ANGLE), rect = this.gpu.domElement.getBoundingClientRect();
    const back = new Vector3(Math.cos(up) * Math.sin(turn), Math.sin(up), Math.cos(up) * Math.cos(turn));
    const right = new Vector3(Math.cos(turn), 0, -Math.sin(turn)), above = new Vector3().crossVectors(back, right), scale = size / (2 * Math.max(bounds.halfW, bounds.halfD));
    const target = new Vector3(bounds.cx, bounds.floorY, bounds.cz)
      .addScaledVector(right, (rect.left + this.viewWidth / 2 - at[0]) / scale).addScaledVector(above, (at[1] - rect.top - this.viewHeight / 2) / scale);
    return { position: target.clone().addScaledVector(back, this.viewHeight / (2 * scale * Math.tan(this.eye.fov * Math.PI / 360))), target };
  }
  /** Stand the camera so that it sees the room's floor so. */
  standAt(seen: FloorSeen): void {
    const place = this.seeing(seen);
    if (place) this.cameraPosition(place.position, place.target);
  }

  /** Has the graphics driver make what the picture is drawn with, beside the page's own work rather than in the midst of a first drawing. */
  async warm(): Promise<void> {
    this.upload();
    await this.gpu.compileAsync(this.world, this.eye);
    // Three asks each program for its parts when it first draws with it, and the answer waits for all that was drawn
    // before: some half a second for a first picture. Asked before anything is drawn, nothing waits.
    for (const program of [...this.gpu.info.programs ?? []] as unknown as { getUniforms(): unknown; getAttributes(): unknown }[]) {
      if (this.gpu.getContext().isContextLost()) return;
      program.getUniforms();
      program.getAttributes();
      await new Promise(resolve => setTimeout(resolve));
    }
  }
  /** Resolves once what has been drawn stands, so that a copy taken of it waits for nothing. */
  async drawn(): Promise<void> {
    const gl = this.gpu.getContext() as WebGL2RenderingContext, done = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    while (done && !gl.isContextLost() && gl.getSyncParameter(done, gl.SYNC_STATUS) !== gl.SIGNALED) await new Promise(resolve => setTimeout(resolve, 16));
    gl.deleteSync(done);
  }
  /** Brings the scene to the picture that is asked for, for the next drawing. */
  private upload(): void {
    const resistance = this.options.resistance();
    if (this.pendingData) { this.buffers.setData(this.data); this.pendingData = false; }
    this.buffers.update(this.eye, this.viewWidth, this.viewHeight, resistance.nodes, resistance.wires, this.orbit.target);
    this.syncChamber();
    this.syncMembranes();
  }

  /** Draw only a changed uploaded picture; scene traversal stays constant in the number of graph elements. Returns the floor as drawn. */
  draw(revision: number): FloorSeen | null {
    this.revision = revision;
    const own = this.floor(), seen = own && this.glance?.(own), place = seen && this.seeing(seen);
    if (!place) { this.paint.render(); return own; }
    const { position, quaternion } = this.eye.clone();
    this.eye.position.copy(place.position);
    this.eye.lookAt(place.target);
    this.eye.updateMatrixWorld();
    this.paint.render();
    this.eye.position.copy(position);
    this.eye.quaternion.copy(quaternion);
    this.eye.updateMatrixWorld();
    return seen;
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
    this.orbit.dispose();
    this.chamber.dispose();
    this.membranes.dispose();
    this.buffers.dispose();
    this.gpu.dispose();
  }
}
