/**
 * Pan-zoom controller functions for Local Map.
 *
 * These are pure functions that operate on the runtime object,
 * allowing the LocalViewController to delegate pan/zoom behavior
 * while keeping the logic testable and independently improvable.
 *
 * @module pan-zoom
 */

import type { LocalViewRuntime } from "./runtime";
import type { MapTransform } from "./types";
import { CLOSEST_SCALE, UNMEASURED_FLOOR } from "./zoom-limits";

/**
 * Camera bounds shared by wheel, pinch, buttons and animated moves; zoom never changes perspective. The farthest is the
 * runtime's floor, which the controller derives from the map (2026-11-06; a fixed 0.05 before), the closest fixed.
 */
const floorOf = (runtime: LocalViewRuntime): number => runtime.zoomFloor ?? UNMEASURED_FLOOR;
const MAX_SCALE = CLOSEST_SCALE;

/**
 * Clamps a value to a range.
 */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Easing function for smooth animations.
 */
export function easeOutCubic(t: number): number {
  const p = t - 1;
  return p * p * p + 1;
}

/**
 * Zooms by a factor around the center of the viewport.
 */
export function zoomByFactor(
  runtime: LocalViewRuntime,
  factor: number,
  onTransformChange: () => void
): void {
  runtime.mapUserAdjusted = true;
  cancelInertia(runtime);
  const viewportRect = runtime.viewport.getBoundingClientRect();
  zoomAtPoint(
    runtime,
    viewportRect.width / 2,
    viewportRect.height / 2,
    Math.log(factor),
    onTransformChange
  );
}

/**
 * Zooms at a specific point in viewport coordinates.
 */
export function zoomAtPoint(
  runtime: LocalViewRuntime,
  offsetX: number,
  offsetY: number,
  delta: number,
  onTransformChange: () => void
): void {
  const scaleFactor = Math.exp(delta);
  const nextScale = clamp(runtime.mapTransform.k * scaleFactor, floorOf(runtime), MAX_SCALE);
  const localX = (offsetX - runtime.mapTransform.x) / runtime.mapTransform.k;
  const localY = (offsetY - runtime.mapTransform.y) / runtime.mapTransform.k;
  runtime.mapTransform = {
    x: offsetX - localX * nextScale,
    y: offsetY - localY * nextScale,
    k: nextScale
  };
  onTransformChange();
}

/** Default duration for programmatic camera animations (fit, focus, settle). */
export const DEFAULT_ANIMATION_DURATION_MS = 350;

/** Crisp duration for wheel zoom notches so single ticks feel snappy and rapid scrolling tracks cleanly. */
export const WHEEL_ZOOM_DURATION_MS = 180;

/**
 * Interpolates between two map transforms at normalized easing fraction `eased` in [0, 1].
 * Scale progresses logarithmically (`from.k * (to.k / from.k)^eased`) so zoom velocity feels
 * uniform across scale changes, while translation advances by `tScale = (k - from.k) / (to.k - from.k)`
 * so the zoom focal point stays locked with 0.00 px drift and every world point travels in a
 * straight screen-space line without curved swooping.
 */
export function interpolateMapTransform(from: MapTransform, to: MapTransform, eased: number): MapTransform {
  if (from.k > 0 && to.k > 0 && Math.abs(to.k - from.k) > 1e-6) {
    const k = from.k * Math.pow(to.k / from.k, eased);
    const tScale = (k - from.k) / (to.k - from.k);
    return {
      x: from.x + (to.x - from.x) * tScale,
      y: from.y + (to.y - from.y) * tScale,
      k
    };
  }
  return {
    x: from.x + (to.x - from.x) * eased,
    y: from.y + (to.y - from.y) * eased,
    k: from.k + (to.k - from.k) * eased
  };
}

/** Ends whatever moves the camera, where it stands: the frame asked for, where it was going, and an ease that somebody waits for. */
export function stopCamera(runtime: LocalViewRuntime): void {
  cancelAnimationFrame(runtime.mapAnimationFrame);
  runtime.mapAnimationTarget = null;
  runtime.mapEase = null;
}

/**
 * Animates the map transform to a target value.
 */
export function animateMapTransform(
  runtime: LocalViewRuntime,
  target: MapTransform,
  onTransformChange: () => void,
  suppressUserState = false,
  durationMs = DEFAULT_ANIMATION_DURATION_MS
): void {
  stopCamera(runtime);
  // The target lives on the runtime so that whoever shifts the camera while the
  // animation runs (for example, the layer shifting under a grown toolbar) can shift it too.
  runtime.mapAnimationTarget = {
    x: target.x,
    y: target.y,
    k: clamp(target.k, floorOf(runtime), MAX_SCALE)
  };
  const from = { ...runtime.mapTransform };
  let lastApplied = { ...from };
  const duration = Math.max(0, durationMs);
  const start = performance.now();

  const step = (now: number) => {
    const to = runtime.mapAnimationTarget ?? runtime.mapTransform;
    // Propagate any external translation applied between frames (e.g., toolbar resize or layout move hold)
    // to `from` as well so the animation glides smoothly without snapping back.
    if (runtime.mapTransform.k === lastApplied.k) {
      const extDx = runtime.mapTransform.x - lastApplied.x;
      const extDy = runtime.mapTransform.y - lastApplied.y;
      if (extDx || extDy) {
        from.x += extDx;
        from.y += extDy;
      }
    }
    const progress = duration > 0 ? clamp((now - start) / duration, 0, 1) : 1;
    const eased = easeOutCubic(progress);
    const next = progress >= 1 ? { ...to } : interpolateMapTransform(from, to, eased);
    runtime.mapTransform = next;
    lastApplied = { ...next };
    if (progress >= 1) {
      runtime.mapAnimationTarget = null;
      if (!suppressUserState) {
        runtime.mapUserAdjusted = true;
      }
    }
    // Consumers can resume geometry work only after the final camera pose has actually been installed.
    onTransformChange();
    if (progress < 1) runtime.mapAnimationFrame = requestAnimationFrame(step);
  };

  runtime.mapAnimationFrame = requestAnimationFrame(step);
}

/**
 * Starts inertia-based panning after a drag release.
 */
export function startInertia(
  runtime: LocalViewRuntime,
  initialVx: number,
  initialVy: number,
  onTransformChange: () => void
): void {
  cancelInertia(runtime);
  runtime.mapUserAdjusted = true;
  let vx = initialVx;
  let vy = initialVy;
  const friction = 0.92;
  
  const step = () => {
    runtime.mapTransform = {
      x: runtime.mapTransform.x + vx,
      y: runtime.mapTransform.y + vy,
      k: runtime.mapTransform.k
    };
    onTransformChange();
    vx *= friction;
    vy *= friction;
    if (Math.abs(vx) < 0.06 && Math.abs(vy) < 0.06) {
      cancelInertia(runtime);
      return;
    }
    runtime.mapInertiaFrame = requestAnimationFrame(step);
  };
  
  runtime.mapInertiaFrame = requestAnimationFrame(step);
}

/**
 * Cancels any ongoing inertia animation.
 */
export function cancelInertia(runtime: LocalViewRuntime): void {
  if (runtime.mapInertiaFrame) {
    cancelAnimationFrame(runtime.mapInertiaFrame);
    runtime.mapInertiaFrame = 0;
  }
}

/**
 * Handles mouse move during drag.
 */
export function handleDragMove(
  runtime: LocalViewRuntime,
  clientX: number,
  clientY: number,
  onTransformChange: () => void
): void {
  const lastDragPosition = runtime.lastDragPosition;
  if (!runtime.isDragging || !lastDragPosition) {
    return;
  }
  
  const now = performance.now();
  const deltaX = clientX - lastDragPosition.x;
  const deltaY = clientY - lastDragPosition.y;
  
  runtime.mapTransform = {
    x: runtime.mapTransform.x + deltaX,
    y: runtime.mapTransform.y + deltaY,
    k: runtime.mapTransform.k
  };
  onTransformChange();
  
  const elapsed = Math.max(1, now - lastDragPosition.time);
  runtime.dragVelocity = {
    x: deltaX / elapsed,
    y: deltaY / elapsed
  };
  runtime.lastDragPosition = { x: clientX, y: clientY, time: now };
}

/**
 * Handles mouse up after drag, potentially starting inertia.
 */
export function handleDragEnd(
  runtime: LocalViewRuntime,
  viewport: HTMLElement,
  onTransformChange: () => void
): void {
  if (!runtime.isDragging) {
    return;
  }
  
  runtime.isDragging = false;
  viewport.style.cursor = "grab";
  document.body.classList.remove("dragging");
  
  const lastDragPosition = runtime.lastDragPosition;
  if (!lastDragPosition) {
    return;
  }
  
  const vx = runtime.dragVelocity.x * 16;
  const vy = runtime.dragVelocity.y * 16;
  if (Math.abs(vx) > 0.4 || Math.abs(vy) > 0.4) {
    startInertia(runtime, vx, vy, onTransformChange);
  }
}

/**
 * Handles wheel events for pan and zoom.
 */
export function handleWheel(
  runtime: LocalViewRuntime,
  event: WheelEvent,
  onTransformChange: () => void
): void {
  // Wheel approaches detail; Shift-wheel and horizontal trackpad motion pan.
  if (!event.shiftKey && Math.abs(event.deltaY) >= Math.abs(event.deltaX)) {
    event.preventDefault();
    runtime.mapUserAdjusted = true;
    cancelInertia(runtime);
    const rect = runtime.viewport.getBoundingClientRect();
    const from = runtime.mapAnimationTarget ?? runtime.mapTransform;
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1);
    const k = clamp(from.k * Math.exp(-delta * 0.0015), floorOf(runtime), MAX_SCALE);
    // Already at or easing to the limit. Consume the notch without restarting an unchanged animation.
    if (k === from.k) return;
    const x = event.clientX - rect.left, y = event.clientY - rect.top;
    const target = { x: x - (x - from.x) * k / from.k, y: y - (y - from.y) * k / from.k, k };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stopCamera(runtime);
      runtime.mapTransform = target;
      onTransformChange();
    } else animateMapTransform(runtime, target, onTransformChange, false, WHEEL_ZOOM_DURATION_MS);
    return;
  }

  // Normal wheel = pan
  event.preventDefault();
  runtime.mapUserAdjusted = true;
  cancelInertia(runtime);
  runtime.mapTransform = {
    x: runtime.mapTransform.x - event.deltaX,
    y: runtime.mapTransform.y - event.deltaY,
    k: runtime.mapTransform.k
  };
  onTransformChange();
}

/**
 * Starts a drag operation.
 */
export function startDrag(
  runtime: LocalViewRuntime,
  clientX: number,
  clientY: number,
  viewport: HTMLElement
): void {
  runtime.isDragging = true;
  runtime.mapUserAdjusted = true;
  cancelInertia(runtime);
  // A drag takes the camera from an animation, whose destination goes with it: left standing, it said that the camera
  // was still on its way (2026-11-06), which held the layout's search, sent the next wheel zoom from that destination
  // and kept the camera's motion from ending.
  stopCamera(runtime);
  runtime.lastDragPosition = { x: clientX, y: clientY, time: performance.now() };
  runtime.dragVelocity = { x: 0, y: 0 };
  viewport.style.cursor = "grabbing";
  document.body.classList.add("dragging");
}
