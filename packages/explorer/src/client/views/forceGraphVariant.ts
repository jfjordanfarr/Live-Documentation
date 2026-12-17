/**
 * Temporary build-time 3D layout variant and pointer drag-mode switch injected by esbuild (`buildAssets.ts`).
 *
 * Defaults safely to `"control"` and `"orbit"` under Vitest/Node where esbuild `define` globals are absent.
 */

import type { SpatialLayoutVariant } from "./forceGraphLayoutVariants";

/** Supported 3D Local Map layout experiment variants (canonical definition in `forceGraphLayoutVariants.ts`). */
export type { SpatialLayoutVariant };

/** Supported 3D Local Map primary mouse-drag bindings (`"orbit"` = left-drag rotates; `"pan"` = left-drag pans). */
export type SpatialDragMode = "orbit" | "pan";

declare const SPATIAL_LAYOUT_VARIANT: string | undefined;
declare const SPATIAL_DRAG_OVERRIDE: string | undefined;

/** Returns the active build-time 3D layout variant (`"control"` when unset or unrecognized). */
export function activeSpatialLayoutVariant(): SpatialLayoutVariant {
  const raw = typeof SPATIAL_LAYOUT_VARIANT !== "undefined" ? SPATIAL_LAYOUT_VARIANT : undefined;
  if (raw === "var-a" || raw === "var-b") {
    return raw;
  }
  return "control";
}

/** Returns the active build-time 3D primary drag mode, honoring an explicit `SPATIAL_DRAG_OVERRIDE` first. */
export function activeSpatialDragMode(): SpatialDragMode {
  const override = typeof SPATIAL_DRAG_OVERRIDE !== "undefined" ? SPATIAL_DRAG_OVERRIDE : undefined;
  if (override === "pan" || override === "orbit") {
    return override;
  }
  return activeSpatialLayoutVariant() === "var-a" ? "pan" : "orbit";
}
