/**
 * Normalizes view, 2D/3D perspective, and 3D layout names read from URLs or
 * browser storage so older shared links keep opening the right surface.
 *
 * Maps retired view names (`graph`, `force`) to the 3D Local Map and treats
 * pre-rename `connections` layout values as `flow`.
 */

import type { LocalMapPerspective, SpatialLayout, ViewName } from "../types";

/** Read current and retired view names at the persistence boundary. */
export function readView(value: unknown): ViewName {
  return value === "world" || value === "sources" ? value : "map";
}

/** Old Force Graph links are the Local Map in 3D; other old links open in 2D. */
export function readPerspective(value: unknown, legacyView?: unknown): LocalMapPerspective {
  if (value === "2d" || value === "3d") return value;
  return legacyView === "graph" || legacyView === "force" ? "3d" : "2d";
}

/**
 * The 3D Local Map's layout; anything but the declared structure is Flow, the connectivity layout, so that an address or
 * saved place written before 2026-12-04, when Flow was called "connections", opens as what it meant.
 */
export function readSpatialLayout(value: unknown): SpatialLayout {
  return value === "structure" ? "structure" : "flow";
}
