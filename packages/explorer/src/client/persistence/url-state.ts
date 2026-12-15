/** URL navigation and the remembered Local Map representation. */
import type { LocalMapPerspective, SpatialLayout, ViewName } from "../types";
import { decompressSnapshot } from "./compressed-url-state";
import { historyAddress, usesLocalNavigation } from "./history";
import { readPerspective, readSpatialLayout, readView } from "./navigation";
import { hasExplorerParams, mergeExplorerSearchParams, parseHashParams } from "./view-code";

/** Navigation read from an address. An omitted perspective outside Local Map uses the saved preference. */
export interface InitialUrlState {
  view: ViewName;
  perspective: LocalMapPerspective | null;
  /** The explicitly named 3D layout; when omitted, the remembered choice or bundle's default supplies it. */
  spatialLayout: SpatialLayout | null;
  nodeId: string | null;
  openDirectories: ReadonlySet<string>;
  hasUrlState: boolean;
}

/** Parse an address without consulting browser storage; falls back passively to `hash` when `search` carries no Explorer params. */
export function parseNavigation(search: string, hash = ""): InitialUrlState {
  const searchParams = new URLSearchParams(search);
  const params = hasExplorerParams(searchParams) ? searchParams : parseHashParams(hash);
  const compressed = params.get("s");
  if (compressed) {
    const snapshot = decompressSnapshot(compressed);
    return { view: snapshot.view, perspective: snapshot.perspective, spatialLayout: snapshot.spatialLayout, nodeId: snapshot.selectedNodeId,
      openDirectories: snapshot.openDirectories, hasUrlState: true };
  }
  const view = params.get("view");
  const node = params.get("node");
  const directory = params.get("dir");
  const mode = params.get("mode");
  const layout = params.get("layout");
  const hasUrlState = view !== null || node !== null || directory !== null || mode !== null || layout !== null;
  const local = hasUrlState && readView(view) === "map";
  return {
    view: readView(view),
    perspective: local || mode !== null ? readPerspective(mode) : null,
    // File and directory visits use Flow. An unscoped visit keeps the remembered layout or the page default.
    spatialLayout: layout !== null ? readSpatialLayout(layout)
      : node !== null || directory !== null ? "flow" : null,
    nodeId: node,
    openDirectories: new Set(directory !== null ? [directory.replace(/\/+$/u, "")] : []),
    hasUrlState
  };
}

/** URL navigation takes precedence over saved navigation. A board chooses World Map on a fresh visit. */
export const parseInitialState = (): InitialUrlState => {
  const address = historyAddress();
  return parseNavigation(address.search, address.hash);
};

/** A file can open in another tab only when the page itself supplies the scan and history. */
export function localMapHref(file: string): string | undefined {
  if (usesLocalNavigation()) return undefined;
  const href = mergeExplorerSearchParams(window.location.href, {
    s: null,
    dir: null,
    view: "local",
    node: file,
    mode: parseInitialState().perspective ?? "2d"
  });
  const url = new URL(href);
  return `${url.pathname}${url.search}`;
}
