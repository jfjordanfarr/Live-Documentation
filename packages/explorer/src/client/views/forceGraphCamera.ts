/**
 * Pure 3D camera geometry for resting view angles, sphere-group framing, corner
 * panel insets, screen-space anchoring, and point-preserving wheel zoom.
 *
 * Preserves the viewer's orbit bearing across reframing and ensures wheel zoom
 * limits never snap backward when another camera gesture has already moved past
 * the bound.
 */

import { PerspectiveCamera, Vector3, type Camera } from "three";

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
/** Resting azimuth, the World Map's own, so that a room is first seen as its building was. */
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

/** The middle of these spheres as the camera sees them, and not as the axes of their space have it: a floor seen slantwise reaches farther down than its corners' mean. */
export function middleSeen(camera: Camera, spheres: readonly CameraSphere[]): CameraPoint {
  const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => new Vector3(x, y, z).applyQuaternion(camera.quaternion)), middle = new Vector3();
  for (const axis of axes) {
    const along = spheres.map(({ center, radius }) => ({ at: center.x * axis.x + center.y * axis.y + center.z * axis.z, radius }));
    middle.addScaledVector(axis, (Math.min(...along.map(({ at, radius }) => at - radius)) + Math.max(...along.map(({ at, radius }) => at + radius))) / 2);
  }
  return { x: middle.x, y: middle.y, z: middle.z };
}

/** From where the near things are framed toward where the whole is, no farther than `most` times as far away. */
export function towardWhole(near: { camera: CameraPoint; target: CameraPoint }, whole: { camera: CameraPoint; target: CameraPoint }, most: number): { camera: CameraPoint; target: CameraPoint } {
  const far = ({ camera: c, target: t }: typeof near): number => Math.hypot(c.x - t.x, c.y - t.y, c.z - t.z), [from, to] = [far(near), far(whole)];
  const share = to <= most * from ? 1 : (most - 1) * from / (to - from), mix = (a: CameraPoint, b: CameraPoint): CameraPoint => ({ x: a.x + (b.x - a.x) * share, y: a.y + (b.y - a.y) * share, z: a.z + (b.z - a.z) * share });
  return { camera: mix(near.camera, whole.camera), target: mix(near.target, whole.target) };
}

/**
 * How many times as far the camera must stand from a point, that point staying where it is on the screen, for all these
 * spheres to come into view: 1 where they are in view already, and never more than `most`. With `least` below 1 it is
 * as near as the camera can stand with all of them in view, and no nearer than that.
 */
export function stepBackFactor(camera: PerspectiveCamera, about: CameraPoint, spheres: readonly CameraSphere[],
  viewport: { width: number; height: number; insets: { left: number; right: number; top: number; bottom: number } }, most = 4, least = 1): number {
  const axis = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyQuaternion(camera.quaternion);
  const right = axis(1, 0, 0), up = axis(0, 1, 0), ahead = axis(0, 0, -1), eye = camera.position;
  const along = (point: CameraPoint, from: CameraPoint, way: Vector3): number => (point.x - from.x) * way.x + (point.y - from.y) * way.y + (point.z - from.z) * way.z;
  const tangent = Math.tan(camera.getEffectiveFOV() * Math.PI / 360), across = tangent * camera.aspect, { width, height, insets } = viewport;
  const [x, y, depth] = [along(about, eye, right), along(about, eye, up), along(about, eye, ahead)];
  const [left, rightmost, bottom, top] = [-1 + 2 * insets.left / width, 1 - 2 * insets.right / width, -1 + 2 * insets.bottom / height, 1 - 2 * insets.top / height];
  const parts = spheres.map(({ center, radius }) => ({ x: along(center, about, right), y: along(center, about, up), depth: along(center, about, ahead), radius }));
  const holds = (back: number): boolean => parts.every(part => {
    const far = depth * back + part.depth;
    if (far <= camera.near + part.radius) return false;
    const [sx, sy, rx, ry] = [(x * back + part.x) / (far * across), (y * back + part.y) / (far * tangent), part.radius / (far * across), part.radius / (far * tangent)];
    return sx - rx >= left && sx + rx <= rightmost && sy - ry >= bottom && sy + ry <= top;
  });
  if (holds(least)) return least;
  if (!holds(most)) return most;
  let [near, far] = least < 1 && holds(1) ? [least, 1] : [1, most];
  for (let i = 0; i < 20; i++) { const middle = (near + far) / 2; if (holds(middle)) far = middle; else near = middle; }
  return far;
}

/** By how much the least a picture must slide, to the right or up, for none of these to lie under a panel in the lower left corner. */
export function slideFromUnder(panel: { left: number; right: number; top: number; bottom: number }, things: readonly { x: number; y: number; radius: number }[]): { x: number; y: number } {
  const under = things.filter(({ x, y, radius }) => x + radius > panel.left && x - radius < panel.right && y + radius > panel.top && y - radius < panel.bottom);
  if (!under.length) return { x: 0, y: 0 };
  const right = Math.max(...under.map(({ x, radius }) => panel.right - x + radius)), up = Math.max(...under.map(({ y, radius }) => y + radius - panel.top));
  return right <= up ? { x: right, y: 0 } : { x: 0, y: -up };
}

/** Maximum visible straight edges evaluated by {@link clearLandingSightlines} so dense scenes stay untouched. */
export const SIGHTLINE_MAX_EDGES = 250;
/** Maximum visible bodies evaluated by {@link clearLandingSightlines} so dense scenes stay untouched. */
export const SIGHTLINE_MAX_BODIES = 200;

/** A visible 3D body whose projected disk should not be falsely crossed by an unrelated straight edge at landing. */
export interface SightlineBody {
  id: string;
  center: CameraPoint;
  radius: number;
}

/** A visible straight 3D edge connecting two body IDs. */
export interface SightlineEdge {
  source: string;
  target: string;
}

/** Result of evaluating a landing camera bearing for false wire-to-sphere T-junctions. */
export interface SightlineClearanceResult {
  camera: CameraPoint;
  target: CameraPoint;
  /** Applied azimuth delta in degrees (`0` when the default landing angle is already clear). */
  deltaAzimuthDeg: number;
  /** Applied elevation delta in degrees (`0` when the default landing angle is already clear). */
  deltaElevationDeg: number;
  /** Remaining pairs where a straight edge passes within `screenRadius + padPx` of a non-endpoint body. */
  collisions: number;
  /** Minimum projected `(distanceToSegment - screenRadius)` in pixels (`Infinity` when no non-endpoint pair exists). */
  minClearancePx: number;
}

const DEG_TO_RAD = Math.PI / 180;
const SIGHTLINE_MIN_POLAR = SPATIAL_MIN_POLAR_ANGLE + 8 * DEG_TO_RAD;
const SIGHTLINE_MAX_POLAR = Math.PI / 2 - 10 * DEG_TO_RAD;
const SIGHTLINE_STEP_DEGREES = [-16, -12, -8, -4, 0, 4, 8, 12, 16] as const;

const SIGHTLINE_NUDGES: ReadonlyArray<readonly [number, number]> = (() => {
  const pairs: Array<readonly [number, number]> = [];
  for (const dAz of SIGHTLINE_STEP_DEGREES) {
    for (const dEl of SIGHTLINE_STEP_DEGREES) pairs.push([dAz, dEl]);
  }
  pairs.sort((a, b) => {
    const mag = (a[0] * a[0] + a[1] * a[1]) - (b[0] * b[0] + b[1] * b[1]);
    if (mag !== 0) return mag;
    if (a[1] !== b[1]) return b[1] - a[1];
    const absAz = Math.abs(a[0]) - Math.abs(b[0]);
    if (absAz !== 0) return absAz;
    return a[0] - b[0];
  });
  return pairs;
})();

function pointToSegmentDistance2D(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-8) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/**
 * Evaluate the initial Flow landing camera for false projected T-junctions where a straight edge passes within
 * `screenRadius + padPx` of a non-endpoint visible body (sphere or wrapped community shell).
 *
 * Returns the original `(baseCamera, baseTarget)` unchanged whenever `(0°, 0°)` is already clear or when the scene
 * exceeds the compact `(SIGHTLINE_MAX_EDGES, SIGHTLINE_MAX_BODIES)` budget. Otherwise picks the smallest-angle
 * `(Δazimuth, Δelevation)` nudge in `±{4,8,12,16}°` (staying cleanly above the floor) achieving `0` collisions, or
 * the minimum collision count / maximum clearance if none reaches `0`.
 */
export function clearLandingSightlines(
  camera: PerspectiveCamera,
  baseCamera: CameraPoint,
  baseTarget: CameraPoint,
  viewport: { width: number; height: number },
  bodies: readonly SightlineBody[],
  edges: readonly SightlineEdge[],
  padPx = 4
): SightlineClearanceResult {
  const unchanged = (collisions: number, minClearancePx: number): SightlineClearanceResult => ({
    camera: { ...baseCamera },
    target: { ...baseTarget },
    deltaAzimuthDeg: 0,
    deltaElevationDeg: 0,
    collisions,
    minClearancePx
  });
  if (
    !edges.length
    || !bodies.length
    || edges.length > SIGHTLINE_MAX_EDGES
    || bodies.length > SIGHTLINE_MAX_BODIES
    || !(viewport.width > 0)
    || !(viewport.height > 0)
  ) {
    return unchanged(0, Infinity);
  }
  const ox = baseCamera.x - baseTarget.x;
  const oy = baseCamera.y - baseTarget.y;
  const oz = baseCamera.z - baseTarget.z;
  const baseRadius = Math.hypot(ox, oy, oz);
  if (!(baseRadius > 1e-4) || !Number.isFinite(baseRadius)) return unchanged(0, Infinity);
  const basePolar = Math.acos(Math.max(-1, Math.min(1, oy / baseRadius)));

  const idToIndex = new Map<string, number>();
  for (let i = 0; i < bodies.length; i += 1) idToIndex.set(bodies[i].id, i);
  const resolvedEdges: Array<readonly [number, number]> = [];
  for (const edge of edges) {
    const si = idToIndex.get(edge.source);
    const ti = idToIndex.get(edge.target);
    if (si !== undefined && ti !== undefined && si !== ti) resolvedEdges.push([si, ti]);
  }
  if (!resolvedEdges.length) return unchanged(0, Infinity);

  const scratch = new PerspectiveCamera(camera.fov, camera.aspect, camera.near, camera.far);
  scratch.zoom = camera.zoom;
  scratch.updateProjectionMatrix();
  const focalPx = (viewport.height / 2) / Math.tan((scratch.getEffectiveFOV() * Math.PI) / 360);
  const tmp = new Vector3();
  const halfW = viewport.width / 2;
  const halfH = viewport.height / 2;
  const projX = new Float64Array(bodies.length);
  const projY = new Float64Array(bodies.length);
  const projR = new Float64Array(bodies.length);
  const projOk = new Uint8Array(bodies.length);

  let best: SightlineClearanceResult | null = null;
  for (const [dAz, dEl] of SIGHTLINE_NUDGES) {
    if (dAz !== 0 || dEl !== 0) {
      const nextPolar = basePolar - dEl * DEG_TO_RAD;
      if (nextPolar < SIGHTLINE_MIN_POLAR || nextPolar > SIGHTLINE_MAX_POLAR) continue;
    }
    const pos = dAz === 0 && dEl === 0
      ? baseCamera
      : orbitCameraBy(baseCamera, baseTarget, dAz * DEG_TO_RAD, -dEl * DEG_TO_RAD);
    scratch.position.set(pos.x, pos.y, pos.z);
    scratch.lookAt(baseTarget.x, baseTarget.y, baseTarget.z);
    scratch.updateMatrixWorld();

    for (let i = 0; i < bodies.length; i += 1) {
      const body = bodies[i];
      tmp.set(body.center.x, body.center.y, body.center.z);
      const distSq = tmp.distanceToSquared(scratch.position);
      const rSq = body.radius * body.radius;
      if (distSq <= rSq + 1e-4) {
        projOk[i] = 0;
        continue;
      }
      tmp.project(scratch);
      if (tmp.z < -1 || tmp.z > 1) {
        projOk[i] = 0;
        continue;
      }
      projX[i] = (tmp.x + 1) * halfW;
      projY[i] = (1 - tmp.y) * halfH;
      projR[i] = body.radius > 0 ? (body.radius * focalPx) / Math.sqrt(distSq - rSq) : 0;
      projOk[i] = 1;
    }

    let collisions = 0;
    let minClearancePx = Infinity;
    for (let e = 0; e < resolvedEdges.length; e += 1) {
      const [si, ti] = resolvedEdges[e];
      if (!projOk[si] || !projOk[ti]) continue;
      const x1 = projX[si], y1 = projY[si], x2 = projX[ti], y2 = projY[ti];
      for (let i = 0; i < bodies.length; i += 1) {
        if (i === si || i === ti || !projOk[i]) continue;
        const clearance = pointToSegmentDistance2D(projX[i], projY[i], x1, y1, x2, y2) - projR[i];
        if (clearance < padPx) collisions += 1;
        if (clearance < minClearancePx) minClearancePx = clearance;
      }
    }

    if (collisions === 0) {
      return {
        camera: { ...pos },
        target: { ...baseTarget },
        deltaAzimuthDeg: dAz,
        deltaElevationDeg: dEl,
        collisions: 0,
        minClearancePx
      };
    }
    if (
      !best
      || collisions < best.collisions
      || (collisions === best.collisions && minClearancePx > best.minClearancePx)
    ) {
      best = {
        camera: { ...pos },
        target: { ...baseTarget },
        deltaAzimuthDeg: dAz,
        deltaElevationDeg: dEl,
        collisions,
        minClearancePx
      };
    }
  }
  return best ?? unchanged(0, Infinity);
}

export { cornerPanelInsets } from "./corner-insets";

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
