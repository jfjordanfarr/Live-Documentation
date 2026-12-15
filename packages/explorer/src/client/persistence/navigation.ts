/** Normalize the navigable view, perspective and 3D layout from addresses and browser storage. */
import type { LocalMapPerspective, SpatialLayout, ViewName } from "../types";

/** Default to the Local Map. */
export function readView(value: unknown): ViewName {
  return value === "world" || value === "sources" ? value : "map";
}

/** A Local Map visit is 2D unless the reader chose 3D. */
export function readPerspective(value: unknown): LocalMapPerspective {
  return value === "3d" ? "3d" : "2d";
}

/** A compressed address or saved place names Structure explicitly and can omit Flow. */
export function readSpatialLayout(value: unknown): SpatialLayout {
  return value === "structure" ? "structure" : "flow";
}
