/**
 * Pure 3D camera geometry for resting view angles, sphere-group framing, corner
 * panel insets, screen-space anchoring, and point-preserving wheel zoom.
 *
 * Preserves the viewer's orbit bearing across reframing and ensures wheel zoom
 * limits never snap backward when another camera gesture has already moved past
 * the bound.
 */

import { Vector3, type Camera, type PerspectiveCamera } from "three";

import { SPATIAL_REST_AZIMUTH } from "./forceGraphLayoutVariants";
import { REST_ELEVATION } from "./worldMap/projection";

/** A position in the Force Graph's world coordinate system. */
export interface CameraPoint { x: number; y: number; z: number }

/** Highest camera tilt allowed in 3D Local Map (`~TOP_DOWN` straight down from `+Y`). */
export const SPATIAL_MIN_POLAR_ANGLE = 0.01;
/** Lowest camera tilt allowed in 3D Local Map: 125° polar from `+Y` (35° upward look from underneath, strictly `< 180°` so `+Y` stays upright). */
export const SPATIAL_MAX_POLAR_ANGLE = (125 * Math.PI) / 180;
/** Resting elevation above the floor: matches World Map's `REST_ELEVATION` (30° above floor, 60° polar from `+Y`). */
export const SPATIAL_REST_ELEVATION = REST_ELEVATION;
/** Resting azimuth (35° off `+Z`) so fresh 3D scenes open into a crisp World-Map-matched two-wall + floor architectural corner. */
export { SPATIAL_REST_AZIMUTH };

/** Initial upright camera position matching the World Map's resting elevation and corner-showing azimuth. */
export function spatialRestCameraPosition(distance = 1000, target: CameraPoint = { x: 0, y: 0, z: 0 }): CameraPoint {
  const cosElev = Math.cos(SPATIAL_REST_ELEVATION);
  return {
    x: target.x + distance * cosElev * Math.sin(SPATIAL_REST_AZIMUTH),
    y: target.y + distance * Math.sin(SPATIAL_REST_ELEVATION),
    z: target.z + distance * cosElev * Math.cos(SPATIAL_REST_AZIMUTH)
  };
}

/** A visible body whose full extent must fit when a file or scope receives focus. */
export interface CameraSphere {
  center: CameraPoint;
  radius: number;
}

/** Frame a group about its own center or an explicit subject, preserving the camera bearing and allowing for sphere radii and viewport padding. */
export function frameCameraSpheres(
  camera: PerspectiveCamera,
  spheres: readonly CameraSphere[],
  viewport: { width: number; height: number; insets?: { left: number; right: number; top: number; bottom: number } },
  padding = 70,
  subject?: CameraPoint
): { camera: CameraPoint; target: CameraPoint } | null {
  if (!spheres.length) return null;
  const insets = viewport.insets ?? { left: 0, right: 0, top: 0, bottom: 0 };
  const usableWidth = viewport.width - insets.left - insets.right;
  const usableHeight = viewport.height - insets.top - insets.bottom;
  if (usableWidth <= 0 || usableHeight <= 0) return null;
  const margin = Math.min(padding, (usableWidth - 1) / 2, (usableHeight - 1) / 2);
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const { center, radius } of spheres) {
    minX = Math.min(minX, center.x - radius); maxX = Math.max(maxX, center.x + radius);
    minY = Math.min(minY, center.y - radius); maxY = Math.max(maxY, center.y + radius);
    minZ = Math.min(minZ, center.z - radius); maxZ = Math.max(maxZ, center.z + radius);
  }
  const target = subject ? new Vector3(subject.x, subject.y, subject.z) : new Vector3((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const back = new Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
  const tangent = Math.tan(camera.getEffectiveFOV() * Math.PI / 360);
  const left = -1 + 2 * (insets.left + margin) / viewport.width;
  const rightEdge = 1 - 2 * (insets.right + margin) / viewport.width;
  const bottom = -1 + 2 * (insets.bottom + margin) / viewport.height;
  const top = 1 - 2 * (insets.top + margin) / viewport.height;
  const centerX = (left + rightEdge) / 2, centerY = (bottom + top) / 2;
  const horizontal = tangent * camera.aspect;
  let distance = 140;
  for (const { center, radius } of spheres) {
    const x = center.x - target.x, y = center.y - target.y, z = center.z - target.z;
    const depth = x * back.x + y * back.y + z * back.z;
    distance = Math.max(
      distance,
      ((x * right.x + y * right.y + z * right.z + radius) / horizontal + rightEdge * depth + Math.abs(rightEdge) * radius) / (rightEdge - centerX),
      ((-x * right.x - y * right.y - z * right.z + radius) / horizontal - left * depth + Math.abs(left) * radius) / (centerX - left),
      ((x * up.x + y * up.y + z * up.z + radius) / tangent + top * depth + Math.abs(top) * radius) / (top - centerY),
      ((-x * up.x - y * up.y - z * up.z + radius) / tangent - bottom * depth + Math.abs(bottom) * radius) / (centerY - bottom),
      depth + radius + camera.near
    );
  }
  // Translate camera and target together: the bearing and canvas stay unchanged, while the subject is centered in
  // the uncovered rectangle. The asymmetric frustum bounds above account for every sphere's depth and radius.
  target.addScaledVector(right, -centerX * distance * horizontal).addScaledVector(up, -centerY * distance * tangent);
  return { camera: target.clone().addScaledVector(back, distance), target };
}

/**
 * What a panel standing in the picture's top left corner takes from the camera's room (2026-11-11): the room beside it,
 * as the view has always framed the picture, while that leaves the picture `least` pixels of width; where it does not,
 * the room above the panel's lower edge, so that the picture is framed below the panel and never under it. The history's
 * step panel was as tall as the picture, and where nothing was left beside it the panel was hidden or the picture drawn
 * under it; a few lines high since this date, it can stand above the picture instead. The room beside is kept wherever
 * it serves because it is the taller one: a picture as tall as it is wide is drawn larger there than below (measured on
 * this repository's root Structure picture, which a rule by the larger area had drawn a fifth smaller). `room` is the
 * picture's room before the panel, `panel` the panel's right and bottom edges within it.
 */
export function cornerPanelInsets(room: { width: number; height: number }, panel: { right: number; bottom: number }, least = 320): { left: number; top: number } {
  const right = Math.max(0, Math.min(room.width, panel.right)), bottom = Math.max(0, Math.min(room.height, panel.bottom));
  return room.width - right >= least ? { left: right, top: 0 } : { left: 0, top: bottom };
}

/** Move toward a file without changing the direction from which the person is looking. */
export function focusedCameraPosition(
  camera: CameraPoint,
  lookingAt: CameraPoint,
  node: CameraPoint,
  distance = 140
): CameraPoint {
  const dx = camera.x - lookingAt.x;
  const dy = camera.y - lookingAt.y;
  const dz = camera.z - lookingAt.z;
  const length = Math.hypot(dx, dy, dz);
  if (length < 0.0001) return { x: node.x, y: node.y, z: node.z + distance };
  return {
    x: node.x + dx / length * distance,
    y: node.y + dy / length * distance,
    z: node.z + dz / length * distance
  };
}

/** Optional bounds for {@link wheelZoomCamera}. */
export interface WheelZoomOptions {
  /** Minimum distance from camera to zoom anchor (default `65`). */
  minDistance?: number;
  /** Maximum distance from camera to zoom anchor (default `20000`). */
  maxDistance?: number;
  /** Minimum preserved distance between camera and orbit target to prevent near-plane inversion (default `1`). */
  minTargetDistance?: number;
}

/** Zoom around the inspected or cursor-targeted world point, keeping its screen position and never inverting or reversing at limits. */
export function wheelZoomCamera(
  camera: CameraPoint,
  target: CameraPoint,
  point: CameraPoint,
  delta: number,
  options?: WheelZoomOptions
): { camera: CameraPoint; target: CameraPoint } {
  const distance = Math.hypot(camera.x - point.x, camera.y - point.y, camera.z - point.z);
  if (!(distance > 0) || !Number.isFinite(distance)) return { camera: { ...camera }, target: { ...target } };
  const minDist = options?.minDistance ?? 65;
  const maxDist = options?.maxDistance ?? 20000;
  // A pan or another camera operation may already have crossed a wheel limit.
  // In that case an outward gesture may return toward the range, but an inward
  // gesture must not jump away from the point (and conversely at the far limit).
  const next = Math.max(Math.min(minDist, distance), Math.min(Math.max(maxDist, distance), distance * Math.exp(delta * .0015)));
  let ratio = next / distance;
  // Never collapse camera onto or past its orbit target (prevents near-plane clipping and camera inversion).
  const targetDistance = Math.hypot(camera.x - target.x, camera.y - target.y, camera.z - target.z);
  const minTargetDist = options?.minTargetDistance ?? 1;
  if (targetDistance > 0 && ratio < 1) {
    const safeTargetDist = Math.min(minTargetDist, targetDistance);
    const minRatio = safeTargetDist / targetDistance;
    if (ratio < minRatio) ratio = minRatio;
  }
  const scaled = (position: CameraPoint): CameraPoint => ({
    x: point.x + (position.x - point.x) * ratio,
    y: point.y + (position.y - point.y) * ratio,
    z: point.z + (position.z - point.z) * ratio
  });
  return { camera: scaled(camera), target: scaled(target) };
}

/**
 * Intersect the perspective camera ray through normalized device coordinates `(ndc.x, ndc.y)` with the
 * camera-facing depth plane through `depthAnchor ?? target`, guaranteed strictly in front of `camera.near`.
 */
export function cursorZoomPoint(
  camera: PerspectiveCamera,
  target: CameraPoint,
  ndc: { x: number; y: number },
  depthAnchor?: CameraPoint
): CameraPoint {
  if (!Number.isFinite(ndc.x) || !Number.isFinite(ndc.y)) return { ...target };
  const clampedX = Math.max(-1, Math.min(1, ndc.x));
  const clampedY = Math.max(-1, Math.min(1, ndc.y));
  const forward = camera.getWorldDirection(new Vector3());
  const camPos = camera.position;
  const minPlaneDepth = Math.max(camera.near * 4, 1);
  const targetDepth = (target.x - camPos.x) * forward.x + (target.y - camPos.y) * forward.y + (target.z - camPos.z) * forward.z;
  const ref = depthAnchor ?? target;
  let planeDepth = (ref.x - camPos.x) * forward.x + (ref.y - camPos.y) * forward.y + (ref.z - camPos.z) * forward.z;
  if (!(planeDepth > minPlaneDepth)) {
    planeDepth = Math.max(minPlaneDepth, targetDepth);
  }
  if (!(planeDepth > minPlaneDepth)) return { ...target };

  const rayTarget = new Vector3(clampedX, clampedY, 0.5).unproject(camera);
  const rayDir = rayTarget.sub(camPos);
  const rayLen = rayDir.length();
  if (!(rayLen > 1e-8)) return { ...target };
  rayDir.divideScalar(rayLen);
  const denom = rayDir.dot(forward);
  if (!(denom > 1e-4)) return { ...target };
  const t = planeDepth / denom;
  return {
    x: camPos.x + rayDir.x * t,
    y: camPos.y + rayDir.y * t,
    z: camPos.z + rayDir.z * t
  };
}

/**
 * Cursor-directed 3D wheel zoom: casts the pointer ray onto the hovered object's depth plane (or the orbit
 * target's depth plane over empty canvas) and glides both `camera` and `target` homothetically toward that
 * world point so off-center clusters stay pinned under the pointer while zooming in, never inverting or
 * crossing the camera's near plane.
 */
export function cursorWheelZoomCamera(
  camera: PerspectiveCamera,
  target: CameraPoint,
  ndc: { x: number; y: number },
  delta: number,
  options?: { depthAnchor?: CameraPoint; minDistance?: number; maxDistance?: number }
): { camera: CameraPoint; target: CameraPoint; anchor: CameraPoint } {
  const anchor = cursorZoomPoint(camera, target, ndc, options?.depthAnchor);
  const minTargetDistance = Math.max(12, camera.near * 10);
  const next = wheelZoomCamera(camera.position, target, anchor, delta, {
    minDistance: options?.minDistance ?? 28,
    maxDistance: options?.maxDistance ?? 20000,
    minTargetDistance
  });
  return { ...next, anchor };
}

/** Translate a camera and its target together to place a world point at a normalized screen anchor. */
export function screenAnchorTranslation(camera: Camera, point: CameraPoint, anchor: { x: number; y: number }): Vector3 {
  const original = new Vector3(point.x, point.y, point.z);
  const projected = original.clone().project(camera);
  const wanted = new Vector3(anchor.x * 2 - 1, 1 - anchor.y * 2, projected.z).unproject(camera);
  return original.sub(wanted);
}

/**
 * Framerate-independent exponential damping factor `1 - exp(-dt / tau)` for smooth 3D
 * subject tracking as the force-directed layout evolves. Returns `1` under reduced motion
 * or non-positive `tauMs`, and `0` for non-positive `dtMs`.
 */
export function dampedFollowAlpha(dtMs: number, tauMs = 140, reducedMotion = false): number {
  if (reducedMotion || tauMs <= 0) return 1;
  if (!(dtMs > 0)) return 0;
  return 1 - Math.exp(-Math.min(dtMs, 250) / tauMs);
}

/** Arithmetic centroid of one or more 3D points (e.g. a focused node or multi-pin / path cluster); null when empty. */
export function subjectCentroid(points: readonly CameraPoint[]): CameraPoint | null {
  if (!points.length) return null;
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < points.length; i++) {
    x += points[i].x;
    y += points[i].y;
    z += points[i].z;
  }
  const n = points.length;
  return { x: x / n, y: y / n, z: z / n };
}

/**
 * Apply exponentially damped drift of a moving subject/centroid to BOTH `camera` and `target`
 * together, preserving the user's exact orbit bearing (azimuth, polar) and zoom distance while
 * smoothly tracking an evolving force-directed graph.
 */
export function applyOrbitPreservingDrift(
  camera: CameraPoint,
  target: CameraPoint,
  prevAnchor: CameraPoint,
  nextAnchor: CameraPoint,
  alpha: number
): { camera: CameraPoint; target: CameraPoint; anchor: CameraPoint; moved: boolean } {
  const clamped = Math.max(0, Math.min(1, alpha));
  const dx = (nextAnchor.x - prevAnchor.x) * clamped;
  const dy = (nextAnchor.y - prevAnchor.y) * clamped;
  const dz = (nextAnchor.z - prevAnchor.z) * clamped;
  const moved = Math.hypot(dx, dy, dz) > 1e-4;
  return {
    camera: { x: camera.x + dx, y: camera.y + dy, z: camera.z + dz },
    target: { x: target.x + dx, y: target.y + dy, z: target.z + dz },
    anchor: { x: prevAnchor.x + dx, y: prevAnchor.y + dy, z: prevAnchor.z + dz },
    moved
  };
}

/**
 * Orbit a camera around `target` by `(deltaAzimuth, deltaPolar)` radians while keeping
 * zoom distance constant and clamping polar tilt inside `[SPATIAL_MIN_POLAR_ANGLE, SPATIAL_MAX_POLAR_ANGLE]`.
 */
export function orbitCameraBy(
  camera: CameraPoint,
  target: CameraPoint,
  deltaAzimuth: number,
  deltaPolar: number
): CameraPoint {
  const ox = camera.x - target.x;
  const oy = camera.y - target.y;
  const oz = camera.z - target.z;
  const radius = Math.hypot(ox, oy, oz);
  if (radius < 1e-4) return { ...camera };
  const polar = Math.acos(Math.max(-1, Math.min(1, oy / radius)));
  const azimuth = Math.atan2(ox, oz);
  const nextPolar = Math.max(SPATIAL_MIN_POLAR_ANGLE, Math.min(SPATIAL_MAX_POLAR_ANGLE, polar + deltaPolar));
  const nextAzimuth = azimuth + deltaAzimuth;
  const sinPolar = Math.sin(nextPolar);
  return {
    x: target.x + radius * sinPolar * Math.sin(nextAzimuth),
    y: target.y + radius * Math.cos(nextPolar),
    z: target.z + radius * sinPolar * Math.cos(nextAzimuth)
  };
}

/**
 * Translate a 3D perspective camera and its target together in screen space by `(dxPx, dyPx)` pixels,
 * matching `OrbitControls.screenSpacePanning = true` for keyboard and Gamepad pan input.
 */
export function panCameraBy(
  camera: PerspectiveCamera,
  target: CameraPoint,
  dxPx: number,
  dyPx: number,
  viewportHeight: number
): { camera: CameraPoint; target: CameraPoint } {
  if (!(viewportHeight > 0) || (!dxPx && !dyPx)) {
    return {
      camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z },
      target: { ...target }
    };
  }
  const distance = Math.hypot(camera.position.x - target.x, camera.position.y - target.y, camera.position.z - target.z);
  const worldPerPx = (2 * distance * Math.tan((camera.getEffectiveFOV() * Math.PI) / 360)) / viewportHeight;
  const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
  const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
  const shift = right.multiplyScalar(-dxPx * worldPerPx).addScaledVector(up, dyPx * worldPerPx);
  return {
    camera: { x: camera.position.x + shift.x, y: camera.position.y + shift.y, z: camera.position.z + shift.z },
    target: { x: target.x + shift.x, y: target.y + shift.y, z: target.z + shift.z }
  };
}

/**
 * Consecutive sub-threshold `OrbitControls.update()` frames after gesture release before
 * flushing microscopic residual damping inertia and parking idle spherical round-trips.
 * At `dampingFactor = 0.12`, 12 quiet frames absorb `1 - 0.88^12 ≈ 78%` of any remaining
 * tail while keeping total unapplied motion below `3e-4` world units / radians.
 */
const ORBIT_SETTLE_FRAMES = 12;

/** Minimal `OrbitControls` surface needed to advance damping without idle spherical round-trip jitter. */
export interface OrbitControlLike {
  readonly object: { readonly position: Vector3 };
  readonly target: Vector3;
  enableDamping: boolean;
  autoRotate: boolean;
  update(): boolean;
}

/**
 * Advances `OrbitControls` while dragging, damping, auto-rotating, or after an external
 * camera/target move, and skips redundant `update()` calls once the camera is at rest.
 *
 * Three.js `OrbitControls.update()` unconditionally round-trips `position - target` through
 * spherical coordinates (`atan2`/`acos` then `sin`/`cos`), which can trap an idle camera in a
 * period-2 IEEE-754 limit cycle (`±1 ULP`, flipping near-zero `matrixWorld` entries even at
 * Float32 upload precision and keeping draw-on-change rendering forever).
 */
export class OrbitStepper {
  private dragging = false;
  private damping = false;
  private quietFrames = 0;
  private readonly lastPosition = new Vector3(NaN, NaN, NaN);
  private readonly lastTarget = new Vector3(NaN, NaN, NaN);

  constructor(private readonly orbit: OrbitControlLike) {
    this.sync();
  }

  /** Record that the user started an orbit, pan, dolly, or wheel gesture. */
  onStart(): void {
    this.dragging = true;
    this.damping = true;
    this.quietFrames = 0;
  }

  /** Record that the user released the gesture; damping continues until motion settles. */
  onEnd(): void {
    this.dragging = false;
    this.damping = true;
    this.quietFrames = 0;
  }

  /** Stop active drag tracking (e.g. on blur or deactivation) while letting residual damping settle when active again. */
  cancelDrag(): void {
    this.dragging = false;
  }

  /** Snapshot the current camera and target after programmatic placement, clearing pending damping state. */
  sync(): void {
    this.damping = false;
    this.quietFrames = 0;
    this.lastPosition.copy(this.orbit.object.position);
    this.lastTarget.copy(this.orbit.target);
  }

  /** Flush any residual damping inertia without changing `enableDamping`. */
  flushDamping(): void {
    if (this.orbit.enableDamping) {
      this.orbit.enableDamping = false;
      this.orbit.update();
      this.orbit.enableDamping = true;
    }
    this.damping = false;
    this.quietFrames = 0;
  }

  /** Advance controls for one frame; returns true when `orbit.update()` ran. */
  step(): boolean {
    const moved = !this.lastPosition.equals(this.orbit.object.position) || !this.lastTarget.equals(this.orbit.target);
    if (!this.dragging && !this.damping && !this.orbit.autoRotate && !moved) return false;
    const changed = this.orbit.update();
    if (this.dragging) {
      this.quietFrames = 0;
    } else if (this.damping) {
      if (changed) {
        this.quietFrames = 0;
      } else if (++this.quietFrames >= ORBIT_SETTLE_FRAMES) {
        this.flushDamping();
      }
    }
    this.lastPosition.copy(this.orbit.object.position);
    this.lastTarget.copy(this.orbit.target);
    return true;
  }
}

/** The projected name and sphere used to compare first views without moving the active camera. */
export interface ArrivalLandmark extends CameraSphere {
  id: string;
  priority: number;
  labelWidthPx: number;
  labelHeightPx: number;
}

interface ArrivalYaw {
  azimuth: number;
  deltaDeg: number;
  camera: CameraPoint;
  target: CameraPoint;
  score: readonly [number, number, number, number, number];
}

function discIntersection(r: number, s: number, d: number): number {
  if (d >= r + s) return 0;
  if (d <= Math.abs(r - s)) return Math.PI * Math.min(r,s)**2;
  const segment = (radius: number, other: number): number => {
    const cosine = (d*d + radius*radius - other*other) / (2*d*radius);
    const angle = Math.acos(Math.max(-1, Math.min(1, cosine)));
    return radius*radius * (angle - Math.sin(angle) * Math.cos(angle));
  };
  return segment(r,s) + segment(s,r);
}

/**
 * Evaluate five upright bearings once on cold entry. Fit all supplied bodies, but score at most
 * 24 priority landmarks. A name is modelled directly below its disc before collision placement.
 */
export function chooseColdArrivalYaw(
  landmarks: readonly ArrivalLandmark[],
  camera: PerspectiveCamera,
  viewport: Parameters<typeof frameCameraSpheres>[2],
  padding = 70,
  baseAzimuth = SPATIAL_REST_AZIMUTH,
  elevation = SPATIAL_REST_ELEVATION,
  spheres: readonly CameraSphere[] = landmarks
): ArrivalYaw | null {
  if (!landmarks.length) return null;
  const selected = [...landmarks].sort((a,b) => b.priority - a.priority || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0,24);
  const eye = camera.clone();
  const { width, height } = viewport;
  const { left, right, top, bottom } = viewport.insets ?? { left: 0, right: 0, top: 0, bottom: 0 };
  const focal = height / (2 * Math.tan(eye.getEffectiveFOV() * Math.PI / 360));
  let best: ArrivalYaw | null = null;
  for (const [order, deltaDeg] of [0,15,-15,30,-30].entries()) {
    const azimuth = baseAzimuth + deltaDeg * Math.PI / 180;
    eye.position.set(Math.cos(elevation) * Math.sin(azimuth), Math.sin(elevation), Math.cos(elevation) * Math.cos(azimuth));
    eye.lookAt(0,0,0);
    const pose = frameCameraSpheres(eye, spheres, viewport, padding);
    if (!pose) return null;
    eye.position.copy(pose.camera);
    eye.updateMatrixWorld();
    let clipped = 0, hidden = 0, area = 0;
    const discs = selected.map(l => {
      const p = new Vector3().copy(l.center).applyMatrix4(eye.matrixWorldInverse);
      const depth = -p.z;
      p.applyMatrix4(eye.projectionMatrix);
      const x = (1 + p.x) * width / 2, y = (1 - p.y) * height / 2;
      const radius = focal * l.radius / depth;
      const labelY = y + radius + 4;
      if (x - l.labelWidthPx / 2 < left || x + l.labelWidthPx / 2 > width - right
        || labelY < top || labelY + l.labelHeightPx > height - bottom) clipped++;
      return { x, y, depth, radius };
    }).sort((a,b) => a.depth - b.depth);
    discs.forEach((d,i) => {
      let occluded = false;
      for (let j = 0; j < i; j++) {
        const near = discs[j];
        const distance = Math.hypot(d.x - near.x, d.y - near.y);
        if (near.depth < d.depth && distance < near.radius) occluded = true;
        area += discIntersection(d.radius, near.radius, distance);
      }
      if (occluded) hidden++;
    });
    const score: ArrivalYaw["score"] = [clipped, hidden, area, Math.abs(deltaDeg), order];
    const previous = best?.score;
    const index = previous ? score.findIndex((value,i) => previous[i] !== value) : -1;
    if (!previous || (index >= 0 && score[index] < previous[index])) best = { ...pose, azimuth, deltaDeg, score };
  }
  return best;
}
