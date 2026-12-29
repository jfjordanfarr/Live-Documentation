import { PerspectiveCamera, Vector3 } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { describe, expect, it } from "vitest";

import {
  applyOrbitPreservingDrift,
  clearLandingSightlines,
  cornerPanelInsets,
  cursorWheelZoomCamera,
  cursorZoomPoint,
  dampedFollowAlpha,
  focusedCameraPosition,
  frameCameraSpheres,
  middleSeen,
  orbitCameraBy,
  OrbitStepper,
  panCameraBy,
  screenAnchorTranslation,
  SIGHTLINE_MAX_BODIES,
  SIGHTLINE_MAX_EDGES,
  SPATIAL_MAX_POLAR_ANGLE,
  SPATIAL_MIN_POLAR_ANGLE,
  SPATIAL_REST_AZIMUTH,
  SPATIAL_REST_ELEVATION,
  spatialRestCameraPosition,
  slideFromUnder,
  stepBackFactor,
  subjectCentroid,
  towardWhole,
  wheelZoomCamera
} from "./forceGraphCamera";
import { REST_ELEVATION } from "./worldMap/projection";

describe("Force Graph focus camera", () => {
  it.each([
    { left: 0, right: 400, top: 0, bottom: 90 },
    { left: 400, right: 0, top: 0, bottom: 90 },
    { left: 200, right: 100, top: 0, bottom: 140 },
    { left: 0, right: 0, top: 130, bottom: 100 },
    { left: 0, right: 300, top: 127, bottom: 95 }
  ])("fits complete bodies into the uncovered rectangle %j without changing bearing", insets => {
    const camera = new PerspectiveCamera(60, 800 / 600, .1, 100000);
    camera.position.set(70, 90, 200); camera.lookAt(30, 20, 10); camera.updateMatrixWorld();
    const bearing = camera.getWorldDirection(new Vector3());
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const back = new Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
    const spheres = [{ center: { x: 900, y: -800, z: 450 }, radius: 40 }, { center: { x: 300, y: 500, z: -1200 }, radius: 80 }];
    const framed = frameCameraSpheres(camera, spheres, { width: 800, height: 600, insets }, 40)!;
    camera.position.copy(framed.camera); camera.lookAt(framed.target.x, framed.target.y, framed.target.z); camera.updateMatrixWorld();
    expect(camera.getWorldDirection(new Vector3()).distanceTo(bearing)).toBeLessThan(1e-12);
    for (const sphere of spheres) for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const point = new Vector3(sphere.center.x, sphere.center.y, sphere.center.z)
        .addScaledVector(right, x * sphere.radius).addScaledVector(up, y * sphere.radius).addScaledVector(back, z * sphere.radius).project(camera);
      const px = (point.x + 1) * 400, py = (1 - point.y) * 300;
      expect(px).toBeGreaterThanOrEqual(insets.left + 40 - 1e-8);
      expect(px).toBeLessThanOrEqual(800 - insets.right - 40 + 1e-8);
      expect(py).toBeGreaterThanOrEqual(insets.top + 40 - 1e-8);
      expect(py).toBeLessThanOrEqual(600 - insets.bottom - 40 + 1e-8);
    }
  });

  it("keeps the requested subject centered while fitting asymmetric neighbours and a large sphere", () => {
    const camera = new PerspectiveCamera(60, 1.6, .1, 100000);
    camera.position.set(30, 80, 300);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const subject = { x: 400, y: -100, z: 200 };
    const spheres = [{ center: subject, radius: 400 }, { center: { x: 1900, y: 200, z: -800 }, radius: 20 }];
    const framing = frameCameraSpheres(camera, spheres, { width: 1280, height: 800 }, 100, subject)!;
    expect(framing.target).toMatchObject(subject);
    camera.position.copy(framing.camera);
    camera.lookAt(subject.x, subject.y, subject.z);
    camera.updateMatrixWorld();
    const point = new Vector3(subject.x, subject.y, subject.z).project(camera);
    expect(point.x).toBeCloseTo(0, 10);
    expect(point.y).toBeCloseTo(0, 10);
    for (const sphere of spheres) {
      const center = new Vector3(sphere.center.x, sphere.center.y, sphere.center.z).project(camera);
      expect(Math.abs(center.x)).toBeLessThan(1 - 200 / 1280);
      expect(Math.abs(center.y)).toBeLessThan(1 - 200 / 800);
      expect(center.z).toBeGreaterThan(-1);
      expect(center.z).toBeLessThan(1);
    }
  });
  it("frames members far from the origin, with a tilted camera and clearance for their complete bodies", () => {
    const camera = new PerspectiveCamera(60, 1.6, .1, 100000);
    camera.position.set(70, 90, 200);
    camera.lookAt(new Vector3(30, 20, 10));
    camera.updateMatrixWorld();
    const bearing = camera.getWorldDirection(new Vector3());
    const right = new Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    const back = new Vector3(0, 0, 1).applyQuaternion(camera.quaternion);
    const spheres = [
      { center: { x: 900, y: -800, z: 450 }, radius: 40 },
      { center: { x: 1040, y: -730, z: 620 }, radius: 5 }
    ];
    const framed = frameCameraSpheres(camera, spheres, { width: 1600, height: 1000 })!;
    expect(framed.target.x).toBeGreaterThan(900);
    expect(framed.target.y).toBeLessThan(-700);
    camera.position.copy(framed.camera);
    camera.lookAt(framed.target.x, framed.target.y, framed.target.z);
    camera.updateMatrixWorld();
    expect(camera.getWorldDirection(new Vector3()).distanceTo(bearing)).toBeLessThan(1e-12);
    for (const sphere of spheres) {
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
        const point = new Vector3(sphere.center.x, sphere.center.y, sphere.center.z)
          .addScaledVector(right, x * sphere.radius)
          .addScaledVector(up, y * sphere.radius)
          .addScaledVector(back, z * sphere.radius)
          .project(camera);
        expect(Math.abs(point.x)).toBeLessThanOrEqual(1 - 140 / 1600 + 1e-12);
        expect(Math.abs(point.y)).toBeLessThanOrEqual(1 - 140 / 1000 + 1e-12);
        expect(point.z).toBeGreaterThan(-1);
        expect(point.z).toBeLessThan(1);
      }
    }
    expect(frameCameraSpheres(camera, [], { width: 1600, height: 1000 })).toBeNull();
  });
  it("preserves the viewing direction relative to a panned target", () => {
    const camera = { x: 80, y: -10, z: 130 };
    const target = { x: 50, y: -50, z: 130 };
    const node = { x: -200, y: 75, z: -60 };
    const result = focusedCameraPosition(camera, target, node, 100);
    expect(result).toEqual({ x: -140, y: 155, z: -60 });
    expect(Math.hypot(result.x - node.x, result.y - node.y, result.z - node.z)).toBeCloseTo(100);
  });

  it("focuses the origin and a node on the opposite side without dividing by node distance", () => {
    const camera = { x: 0, y: 0, z: -600 };
    const target = { x: 0, y: 0, z: 0 };
    expect(focusedCameraPosition(camera, target, target)).toEqual({ x: 0, y: 0, z: -140 });
    expect(focusedCameraPosition(camera, target, { x: 30, y: -20, z: 500 })).toEqual({ x: 30, y: -20, z: 360 });
  });

  it("has a finite fallback when the camera coincides with its target", () => {
    const point = { x: 10, y: 20, z: 30 };
    expect(focusedCameraPosition(point, point, { x: -1, y: -2, z: -3 })).toEqual({ x: -1, y: -2, z: 137 });
  });
});

describe("a panel in the picture's top left corner", () => {
  it("frames the picture beside the panel while 320 px of width remain there, and below it where they do not", () => {
    // The compact step panel at 1440 by 960, 408 px across and 127 down: beside it, as the tall panel always was.
    expect(cornerPanelInsets({ width: 1179, height: 815 }, { right: 408, bottom: 127 })).toEqual({ left: 408, top: 0 });
    // Exactly 320 px remain beside it: still beside; one pixel fewer: below.
    expect(cornerPanelInsets({ width: 728, height: 815 }, { right: 408, bottom: 127 })).toEqual({ left: 408, top: 0 });
    expect(cornerPanelInsets({ width: 727, height: 815 }, { right: 408, bottom: 127 })).toEqual({ left: 0, top: 127 });
    // The column a docked reader leaves at 1000 px, 379 px wide with the panel 363 across: below.
    expect(cornerPanelInsets({ width: 379, height: 700 }, { right: 363, bottom: 109 })).toEqual({ left: 0, top: 109 });
  });

  it("takes nothing for a panel outside the room, never more than the room, and honours another least width", () => {
    expect(cornerPanelInsets({ width: 800, height: 600 }, { right: -20, bottom: -5 })).toEqual({ left: 0, top: 0 });
    expect(cornerPanelInsets({ width: 300, height: 600 }, { right: 900, bottom: 700 })).toEqual({ left: 0, top: 600 });
    expect(cornerPanelInsets({ width: 800, height: 600 }, { right: 400, bottom: 90 }, 500)).toEqual({ left: 0, top: 90 });
  });
});

describe("wheel zoom", () => {
  it("approaches and recedes from an off-axis inspected point without moving its projection", () => {
    const camera = new PerspectiveCamera(60, 1.6, .1, 100000);
    camera.position.set(40, 20, 180);
    const target = new Vector3(0, -10, 0), point = new Vector3(15, 5, -20);
    camera.lookAt(target); camera.updateMatrixWorld();
    const before = point.clone().project(camera);
    for (const delta of [-120, 120]) {
      const oldDistance = camera.position.distanceTo(point);
      const next = wheelZoomCamera(camera.position, target, point, delta);
      camera.position.copy(next.camera); target.copy(next.target);
      camera.lookAt(target); camera.updateMatrixWorld();
      const screen = point.clone().project(camera);
      expect(screen.x).toBeCloseTo(before.x, 10);
      expect(screen.y).toBeCloseTo(before.y, 10);
      expect(Math.sign(camera.position.distanceTo(point) - oldDistance)).toBe(Math.sign(delta));
    }
  });

  it("does not reverse a wheel gesture when another camera operation crossed a limit", () => {
    const origin = { x: 0, y: 0, z: 0 };
    expect(wheelZoomCamera({ x: 0, y: 0, z: 30 }, origin, origin, -120).camera.z).toBe(30);
    expect(wheelZoomCamera({ x: 0, y: 0, z: 30 }, origin, origin, 120).camera.z).toBeGreaterThan(30);
    expect(wheelZoomCamera({ x: 0, y: 0, z: 30000 }, origin, origin, 120).camera.z).toBe(30000);
    expect(wheelZoomCamera({ x: 0, y: 0, z: 30000 }, origin, origin, -120).camera.z).toBeLessThan(30000);
    expect(wheelZoomCamera(origin, origin, origin, -120)).toEqual({ camera: origin, target: origin });
  });

  it("keeps the orbit target strictly anchored along the camera-to-target ray when zooming after panning away from a focused node", () => {
    const pannedTarget = { x: 240, y: -35, z: 120 };
    let camera = { x: 420, y: 85, z: 380 };
    const initialDir = new Vector3(camera.x - pannedTarget.x, camera.y - pannedTarget.y, camera.z - pannedTarget.z).normalize();
    for (const delta of [240, 240, 240, -180, -180, 120]) {
      const beforeDist = Math.hypot(camera.x - pannedTarget.x, camera.y - pannedTarget.y, camera.z - pannedTarget.z);
      const next = wheelZoomCamera(camera, pannedTarget, pannedTarget, delta);
      expect(next.target).toEqual(pannedTarget);
      const afterDir = new Vector3(next.camera.x - pannedTarget.x, next.camera.y - pannedTarget.y, next.camera.z - pannedTarget.z).normalize();
      expect(afterDir.distanceTo(initialDir)).toBeLessThan(1e-12);
      const afterDist = Math.hypot(next.camera.x - pannedTarget.x, next.camera.y - pannedTarget.y, next.camera.z - pannedTarget.z);
      expect(Math.sign(afterDist - beforeDist)).toBe(Math.sign(delta));
      camera = next.camera;
    }
  });
});


describe("perspective screen anchors", () => {
  it.each([{ x: 0.15, y: 0.25 }, { x: 0.8, y: 0.7 }, { x: 0.5, y: 0.5 }])("keeps an off-axis subject at %j without changing the viewing direction", anchor => {
    const camera = new PerspectiveCamera(60, 1.6, 0.1, 10000);
    const target = new Vector3(15, -25, 8);
    const subject = new Vector3(-8, 13, -50);
    camera.position.set(80, 60, 180);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const bearing = camera.getWorldDirection(new Vector3());
    const offset = screenAnchorTranslation(camera, subject, anchor);
    camera.position.add(offset);
    target.add(offset);
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const projected = subject.clone().project(camera);
    expect((projected.x + 1) / 2).toBeCloseTo(anchor.x, 10);
    expect((1 - projected.y) / 2).toBeCloseTo(anchor.y, 10);
    expect(camera.getWorldDirection(new Vector3()).distanceTo(bearing)).toBeLessThan(1e-12);
  });
});

describe("World-Map-matched upright 3D camera limits and resting pose (2026-12-07)", () => {
  it("allows 35 deg upward look from underneath while preventing inversion and rests at 30 deg above floor showing a two-wall corner", () => {
    expect(SPATIAL_MIN_POLAR_ANGLE).toBeCloseTo(0.01, 6);
    expect(SPATIAL_MAX_POLAR_ANGLE).toBeCloseTo((125 * Math.PI) / 180, 10);
    expect(SPATIAL_MAX_POLAR_ANGLE).toBeGreaterThan(Math.PI / 2);
    expect(SPATIAL_MAX_POLAR_ANGLE).toBeLessThan(Math.PI);
    expect(SPATIAL_REST_ELEVATION).toBe(REST_ELEVATION);
    expect(SPATIAL_REST_AZIMUTH).toBeCloseTo(Math.PI / 4, 10);

    const rest = spatialRestCameraPosition(1000);
    const dist = Math.hypot(rest.x, rest.y, rest.z);
    expect(dist).toBeCloseTo(1000, 6);
    const elevation = Math.asin(rest.y / dist);
    const polar = Math.acos(rest.y / dist);
    const azimuth = Math.atan2(rest.x, rest.z);
    expect(elevation).toBeCloseTo(REST_ELEVATION, 10);
    expect(polar).toBeGreaterThan(SPATIAL_MIN_POLAR_ANGLE);
    expect(polar).toBeLessThan(SPATIAL_MAX_POLAR_ANGLE);
    expect(azimuth).toBeCloseTo(SPATIAL_REST_AZIMUTH, 10);
    // Corner on, as the World Map shows its buildings.
    expect(rest.x).toBeCloseTo(rest.z, 6);
    expect(rest.y).toBeCloseTo(500, 6);

    const offset = spatialRestCameraPosition(500, { x: 100, y: -40, z: 200 });
    expect(Math.hypot(offset.x - 100, offset.y + 40, offset.z - 200)).toBeCloseTo(500, 6);
    expect(offset.y).toBeCloseTo(-40 + 250, 6);
  });
});

describe("OrbitStepper idle spherical round-trip guard", () => {
  it("parks an idle camera after an external move even on a period-2 OrbitControls spherical limit cycle", () => {
    const camera = new PerspectiveCamera(50, 1.6, 0.1, 125000);
    const orbit = new OrbitControls(camera);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.12;
    orbit.minPolarAngle = SPATIAL_MIN_POLAR_ANGLE;
    orbit.maxPolarAngle = SPATIAL_MAX_POLAR_ANGLE;
    // Witness pose where raw repeated `OrbitControls.update()` oscillates `camera.matrixWorld.elements`
    // (including `Math.fround(matrixWorld.elements[1])` by ±5.55e-17) every frame forever.
    const target = new Vector3(6.453599642634464, 11.89841326619784, 8.258699277511864);
    const placed = new Vector3(-111.10296306944294, 158.8020597317854, -58.59655790883305);
    orbit.target.copy(target);
    camera.position.copy(placed);
    for (let i = 0; i < 10; i++) orbit.update();
    camera.updateMatrixWorld();
    const rawA = camera.matrixWorld.elements.map(Math.fround);
    orbit.update();
    camera.updateMatrixWorld();
    const rawB = camera.matrixWorld.elements.map(Math.fround);
    expect(rawA.every((value, i) => value === rawB[i]), "witness oscillates under raw OrbitControls.update()").toBe(false);

    // Under OrbitStepper, an external camera placement runs `orbit.update()` once to aim and clamp, then rests bit-identically.
    const stepper = new OrbitStepper(orbit);
    // Start from another position so `placed` arrives as an external move, just as a caller mutating `camera.position` does.
    camera.position.set(0, 100, 300);
    stepper.sync();
    camera.position.copy(placed);
    expect(stepper.step()).toBe(true);
    camera.updateMatrixWorld();
    const settled = camera.matrixWorld.elements.slice();
    for (let i = 0; i < 30; i++) {
      expect(stepper.step()).toBe(false);
      camera.updateMatrixWorld();
      expect(camera.matrixWorld.elements).toEqual(settled);
    }
  });

  it("advances damping after gesture release, flushes the sub-threshold tail, and then stops updating", () => {
    const camera = new PerspectiveCamera(50, 1.6, 0.1, 125000);
    const orbit = new OrbitControls(camera);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.12;
    orbit.minPolarAngle = SPATIAL_MIN_POLAR_ANGLE;
    orbit.maxPolarAngle = SPATIAL_MAX_POLAR_ANGLE;
    camera.position.set(100, 120, 200);
    orbit.update();
    const stepper = new OrbitStepper(orbit);
    expect(stepper.step()).toBe(false);

    // Simulate a gesture injecting orbit rotation inertia, then releasing.
    stepper.onStart();
    orbit.rotateLeft(0.25);
    expect(stepper.step()).toBe(true);
    stepper.onEnd();

    let steps = 0;
    const before = camera.position.clone();
    while (steps < 200 && stepper.step()) steps++;
    expect(steps).toBeGreaterThan(10);
    expect(steps).toBeLessThan(200);
    expect(camera.position.distanceTo(before)).toBeGreaterThan(5);
    expect(orbit.enableDamping).toBe(true);

    // Once settled, further frames do not call `orbit.update()` and keep the camera bit-for-bit still.
    camera.updateMatrixWorld();
    const frozen = camera.matrixWorld.elements.slice();
    for (let i = 0; i < 20; i++) {
      expect(stepper.step()).toBe(false);
      camera.updateMatrixWorld();
      expect(camera.matrixWorld.elements).toEqual(frozen);
    }
  });

  it("keeps advancing while a drag is held even during sub-threshold slow steps", () => {
    const camera = new PerspectiveCamera(50, 1.6, 0.1, 125000);
    const orbit = new OrbitControls(camera);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.12;
    camera.position.set(0, 100, 200);
    orbit.update();
    const stepper = new OrbitStepper(orbit);

    stepper.onStart();
    for (let i = 0; i < 25; i++) {
      expect(stepper.step()).toBe(true);
    }
    stepper.cancelDrag();
    let tail = 0;
    while (tail < 50 && stepper.step()) tail++;
    expect(tail).toBe(12);
    expect(stepper.step()).toBe(false);
  });
});

describe("orbit-preserving damped subject tracking and multi-surface camera steps", () => {
  it("computes framerate-independent exponential damping factors and snaps under reduced motion", () => {
    expect(dampedFollowAlpha(0, 140, false)).toBe(0);
    expect(dampedFollowAlpha(16, 140, true)).toBe(1);
    const a16 = dampedFollowAlpha(16, 140, false);
    const a32 = dampedFollowAlpha(32, 140, false);
    // Two 16 ms steps must match one 32 ms step identically: (1 - a16)^2 === (1 - a32).
    expect((1 - a16) * (1 - a16)).toBeCloseTo(1 - a32, 10);
  });

  it("translates camera and orbit target together on subject drift, preserving exact orbit bearing and distance", () => {
    const target = { x: 10, y: 20, z: 30 };
    const camera = { x: 110, y: 80, z: 230 };
    const beforeOffset = { x: camera.x - target.x, y: camera.y - target.y, z: camera.z - target.z };
    const drifted = applyOrbitPreservingDrift(camera, target, target, { x: 50, y: -20, z: 90 }, 0.25);

    expect(drifted.moved).toBe(true);
    expect(drifted.camera.x - drifted.target.x).toBeCloseTo(beforeOffset.x, 10);
    expect(drifted.camera.y - drifted.target.y).toBeCloseTo(beforeOffset.y, 10);
    expect(drifted.camera.z - drifted.target.z).toBeCloseTo(beforeOffset.z, 10);
    expect(drifted.target).toEqual({ x: 20, y: 10, z: 45 });
  });

  it("computes centroids cleanly, orbits at constant radius within polar bounds, and pans in screen space", () => {
    expect(subjectCentroid([])).toBeNull();
    expect(subjectCentroid([{ x: 0, y: 10, z: -20 }, { x: 20, y: 30, z: 40 }])).toEqual({ x: 10, y: 20, z: 10 });

    const target = { x: 0, y: 0, z: 0 };
    const cam = spatialRestCameraPosition(500, target);
    const orbited = orbitCameraBy(cam, target, 0.3, -10);
    const dist = Math.hypot(orbited.x - target.x, orbited.y - target.y, orbited.z - target.z);
    expect(dist).toBeCloseTo(500, 6);
    const polar = Math.acos(orbited.y / dist);
    expect(polar).toBeGreaterThanOrEqual(SPATIAL_MIN_POLAR_ANGLE - 1e-6);
    expect(polar).toBeLessThanOrEqual(SPATIAL_MAX_POLAR_ANGLE + 1e-6);

    const persp = new PerspectiveCamera(50, 1.5, 0.1, 10000);
    persp.position.set(0, 0, 500);
    persp.lookAt(0, 0, 0);
    persp.updateMatrixWorld();
    const panned = panCameraBy(persp, target, 100, 0, 800);
    expect(panned.camera.x - panned.target.x).toBeCloseTo(0, 8);
    expect(panned.target.x).toBeLessThan(0);
  });

  it("anchors off-center cursor world points under the pointer during cursor-directed 3D wheel zoom without inverting or crossing near plane", () => {
    const camera = new PerspectiveCamera(50, 16 / 10, 0.5, 50000);
    const target = { x: 0, y: 10, z: 0 };
    camera.position.set(180, 140, 420);
    camera.lookAt(target.x, target.y, target.z);
    camera.updateMatrixWorld();

    // Off-center shell standing in the left/upper quadrant (like client · 25 beside pinned history · 32).
    const offCenterShell = { x: -160, y: 55, z: -30 };
    const projectedBefore = new Vector3(offCenterShell.x, offCenterShell.y, offCenterShell.z).project(camera);
    const ndc = { x: projectedBefore.x, y: projectedBefore.y };
    expect(Math.abs(ndc.x)).toBeGreaterThan(0.2);

    const anchor = cursorZoomPoint(camera, target, ndc, offCenterShell);
    expect(anchor.x).toBeCloseTo(offCenterShell.x, 5);
    expect(anchor.y).toBeCloseTo(offCenterShell.y, 5);
    expect(anchor.z).toBeCloseTo(offCenterShell.z, 5);

    const bearingBefore = camera.getWorldDirection(new Vector3());
    const distBefore = Math.hypot(camera.position.x - offCenterShell.x, camera.position.y - offCenterShell.y, camera.position.z - offCenterShell.z);
    const targetDistBefore = Math.hypot(target.x - offCenterShell.x, target.y - offCenterShell.y, target.z - offCenterShell.z);

    // Zoom in repeatedly toward the off-center shell: screen NDC stays rock-steady (< 1e-6), while both
    // camera and orbit target glide smoothly toward the shell and look bearing stays unchanged.
    let curCam = { x: camera.position.x, y: camera.position.y, z: camera.position.z };
    let curTgt = { ...target };
    for (let step = 0; step < 5; step++) {
      camera.position.set(curCam.x, curCam.y, curCam.z);
      camera.lookAt(curTgt.x, curTgt.y, curTgt.z);
      camera.updateMatrixWorld();
      const zoomed = cursorWheelZoomCamera(camera, curTgt, ndc, -180, { depthAnchor: offCenterShell });
      curCam = zoomed.camera;
      curTgt = zoomed.target;

      camera.position.set(curCam.x, curCam.y, curCam.z);
      camera.lookAt(curTgt.x, curTgt.y, curTgt.z);
      camera.updateMatrixWorld();
      const projectedAfter = new Vector3(offCenterShell.x, offCenterShell.y, offCenterShell.z).project(camera);
      expect(projectedAfter.x).toBeCloseTo(ndc.x, 6);
      expect(projectedAfter.y).toBeCloseTo(ndc.y, 6);
      expect(camera.getWorldDirection(new Vector3()).distanceTo(bearingBefore)).toBeLessThan(1e-9);
    }

    const distAfter = Math.hypot(curCam.x - offCenterShell.x, curCam.y - offCenterShell.y, curCam.z - offCenterShell.z);
    const targetDistAfter = Math.hypot(curTgt.x - offCenterShell.x, curTgt.y - offCenterShell.y, curTgt.z - offCenterShell.z);
    expect(distAfter).toBeLessThan(distBefore * 0.5);
    expect(targetDistAfter).toBeLessThan(targetDistBefore * 0.5);

    // Aggressive inward scrolling never inverts the camera past its orbit target or crosses camera.near.
    for (let step = 0; step < 30; step++) {
      camera.position.set(curCam.x, curCam.y, curCam.z);
      camera.lookAt(curTgt.x, curTgt.y, curTgt.z);
      camera.updateMatrixWorld();
      const zoomed = cursorWheelZoomCamera(camera, curTgt, ndc, -1000, { depthAnchor: offCenterShell });
      curCam = zoomed.camera;
      curTgt = zoomed.target;
      const camToTarget = Math.hypot(curCam.x - curTgt.x, curCam.y - curTgt.y, curCam.z - curTgt.z);
      expect(camToTarget).toBeGreaterThanOrEqual(camera.near * 10 - 1e-6);
      const look = new Vector3(curTgt.x - curCam.x, curTgt.y - curCam.y, curTgt.z - curCam.z).normalize();
      expect(look.dot(bearingBefore)).toBeGreaterThan(0.9999);
    }

    // Empty-canvas cursor zoom (no depthAnchor) falls back to the orbit-target depth plane cleanly and ignores behind-camera anchors.
    camera.position.set(0, 0, 500);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const emptyAnchor = cursorZoomPoint(camera, { x: 0, y: 0, z: 0 }, { x: 0.4, y: -0.25 });
    expect(emptyAnchor.z).toBeCloseTo(0, 6);
    expect(emptyAnchor.x).toBeGreaterThan(0);
    expect(emptyAnchor.y).toBeLessThan(0);
    const behindAnchor = cursorZoomPoint(camera, { x: 0, y: 0, z: 0 }, { x: 0.4, y: -0.25 }, { x: 0, y: 0, z: 900 });
    expect(behindAnchor.z).toBeCloseTo(0, 6);
  });

  it("nudges the initial Flow landing camera by the smallest angle clearing false wire-to-sphere T-junctions, and leaves clear or dense scenes unchanged", () => {
    const viewport = { width: 1440, height: 852 };
    const camera = new PerspectiveCamera(50, viewport.width / viewport.height, 1, 20000);
    const target = { x: 0, y: 0, z: 0 };
    const rest = spatialRestCameraPosition(600, target);

    // Already clear: non-endpoint sits far away from the edge -> returns exact (0, 0) unchanged.
    const clearBodies = [
      { id: "a", center: { x: -160, y: 0, z: 0 }, radius: 18 },
      { id: "b", center: { x: 160, y: 0, z: 0 }, radius: 18 },
      { id: "c", center: { x: 0, y: 180, z: 0 }, radius: 18 }
    ];
    const clearResult = clearLandingSightlines(camera, rest, target, viewport, clearBodies, [{ source: "a", target: "b" }], 4);
    expect(clearResult.deltaAzimuthDeg).toBe(0);
    expect(clearResult.deltaElevationDeg).toBe(0);
    expect(clearResult.collisions).toBe(0);
    expect(clearResult.camera).toEqual(rest);

    // Occluded along the resting line of sight: `c` sits behind the midpoint of `a -> b` so at (0, 0) the edge slices right through `c`.
    const dir = new Vector3(rest.x - target.x, rest.y - target.y, rest.z - target.z).normalize();
    const occludedBodies = [
      { id: "a", center: { x: -160, y: 0, z: 0 }, radius: 18 },
      { id: "b", center: { x: 160, y: 0, z: 0 }, radius: 18 },
      { id: "c", center: { x: -dir.x * 220, y: -dir.y * 220, z: -dir.z * 220 }, radius: 24 }
    ];
    const nudged = clearLandingSightlines(camera, rest, target, viewport, occludedBodies, [{ source: "a", target: "b" }], 4);
    expect(nudged.collisions).toBe(0);
    expect(nudged.minClearancePx).toBeGreaterThanOrEqual(4);
    expect(Math.hypot(nudged.deltaAzimuthDeg, nudged.deltaElevationDeg)).toBeGreaterThan(0);
    // Keeps the camera strictly above the chamber floor (>= 10° elevation).
    const nudgedOffset = new Vector3(nudged.camera.x - target.x, nudged.camera.y - target.y, nudged.camera.z - target.z);
    const elevationDeg = Math.asin(nudgedOffset.y / nudgedOffset.length()) * (180 / Math.PI);
    expect(elevationDeg).toBeGreaterThanOrEqual(10 - 1e-6);

    // Dense scenes past the compact budget return unchanged without running the angle sweep.
    const manyBodies = Array.from({ length: SIGHTLINE_MAX_BODIES + 1 }, (_, i) => ({
      id: `n${i}`,
      center: { x: i, y: 0, z: 0 },
      radius: 10
    }));
    const denseBodiesResult = clearLandingSightlines(camera, rest, target, viewport, manyBodies, [{ source: "n0", target: "n1" }], 4);
    expect(denseBodiesResult.deltaAzimuthDeg).toBe(0);
    expect(denseBodiesResult.deltaElevationDeg).toBe(0);
    const manyEdges = Array.from({ length: SIGHTLINE_MAX_EDGES + 1 }, () => ({ source: "a", target: "b" }));
    const denseEdgesResult = clearLandingSightlines(camera, rest, target, viewport, occludedBodies, manyEdges, 4);
    expect(denseEdgesResult.deltaAzimuthDeg).toBe(0);
    expect(denseEdgesResult.deltaElevationDeg).toBe(0);
  });
});

describe("a pressed ball that stays under the hand", () => {
  const viewport = { width: 800, height: 600, insets: { left: 0, right: 0, top: 50, bottom: 80 } };
  const camera = new PerspectiveCamera(60, 800 / 600, .1, 100000);
  camera.position.set(0, 0, 200); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  const about = { x: 60, y: 20, z: 0 }, ball = (x: number, y: number, z: number) => ({ center: { x, y, z }, radius: 5 });

  it("moves the camera only where something it is joined to would be out of sight, and then no farther than needed", () => {
    expect(stepBackFactor(camera, about, [ball(60, 20, 0), ball(-40, 0, 10)], viewport)).toBe(1);
    const all = [ball(60, 20, 0), ball(-260, 0, 10)], factor = stepBackFactor(camera, about, all, viewport);
    expect(factor).toBeGreaterThan(1.2);
    // The eye goes straight away from the pressed ball, which so keeps its place; the farthest one just comes into view.
    const from = new Vector3(about.x, about.y, about.z), stepped = camera.clone();
    stepped.position.copy(from.clone().addScaledVector(camera.position.clone().sub(from), factor)); stepped.updateMatrixWorld();
    const seen = (point: { x: number; y: number; z: number }, by: PerspectiveCamera): Vector3 => new Vector3(point.x, point.y, point.z).project(by);
    expect(seen(about, stepped).distanceTo(seen(about, camera))).toBeLessThan(.02);
    expect(seen(all[1].center, stepped).x).toBeGreaterThan(-1);
    expect(seen(all[1].center, stepped).x).toBeLessThan(-.9);
  });

  it("comes as near as shows them all where it is let, and no nearer than that", () => {
    const small = [ball(60, 20, 0), ball(52, 20, 0)], factor = stepBackFactor(camera, about, small, viewport, 4, .05);
    expect(factor).toBeLessThan(.5);
    expect(factor).toBeGreaterThan(.05);
    // A little nearer, and one of them would be out of view.
    const at = (share: number): PerspectiveCamera => { const from = new Vector3(about.x, about.y, about.z), stepped = camera.clone(); stepped.position.copy(from.clone().addScaledVector(camera.position.clone().sub(from), share)); stepped.updateMatrixWorld(); return stepped; };
    expect(stepBackFactor(at(factor * 1.01), about, small, viewport)).toBe(1);
    expect(stepBackFactor(at(factor * .97), about, small, viewport)).toBeGreaterThan(1);
    expect(stepBackFactor(camera, about, small, viewport, 4, .6)).toBe(.6);
    expect(stepBackFactor(camera, about, [ball(-5000, 0, 0)], viewport, 3, .1)).toBe(3);
  });

  it("slides the least that brings what it is joined to out from under a panel in the corner", () => {
    const panel = { left: 16, right: 416, top: 324, bottom: 724 };
    expect(slideFromUnder(panel, [{ x: 500, y: 600, radius: 10 }, { x: 200, y: 300, radius: 10 }])).toEqual({ x: 0, y: 0 });
    expect(slideFromUnder(panel, [{ x: 330, y: 480, radius: 14 }, { x: 390, y: 700, radius: 4 }])).toEqual({ x: 100, y: 0 });
    expect(slideFromUnder(panel, [{ x: 200, y: 340, radius: 10 }])).toEqual({ x: 0, y: -26 });
  });

  it("never steps back more than it may", () => {
    expect(stepBackFactor(camera, about, [ball(-5000, 0, 0)], viewport, 3)).toBe(3);
  });

  it("finds the middle as the camera sees it, and goes no farther toward the whole than it is let", () => {
    const { x, y } = middleSeen(camera, [ball(-10, 0, 0), ball(50, 40, 0), ball(0, 0, 0)]);
    expect([x, y]).toEqual([20, 20]);
    const near = { camera: { x: 0, y: 0, z: 100 }, target: { x: 0, y: 0, z: 0 } }, whole = { camera: { x: 0, y: 0, z: 300 }, target: { x: 0, y: 0, z: 0 } };
    expect(towardWhole(near, whole, 1.5).camera.z).toBeCloseTo(150);
    expect(towardWhole(near, whole, 5)).toEqual(whole);
  });
});
