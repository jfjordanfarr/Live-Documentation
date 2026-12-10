/** URL navigation and the remembered Local Map representation. */
import type { LocalMapPerspective, SpatialLayout, ViewName } from "../types";
import { decompressSnapshot, compressSnapshot } from "./compressed-url-state";
import { commitUrl } from "./history";
import { readPerspective, readSpatialLayout, readView } from "./navigation";
import { hasExplorerParams, mergeExplorerSearchParams, parseHashParams, readLocationParam } from "./view-code";

/** The Local Map keeps its established `view=local` address. */
const viewNameToUrl = (name: ViewName): string => name === "map" ? "local" : name;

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
    perspective: local || mode !== null ? readPerspective(mode, view) : null,
    // Existing subject/directory links named a Flow scope (then called Connections) before layout was explicit. Preserve
    // those places; only a fresh arrival with no requested subject takes the remembered choice or Structure, the default.
    spatialLayout: layout !== null ? readSpatialLayout(layout)
      : view === "graph" || view === "force" || node !== null || directory !== null ? "flow" : null,
    nodeId: node,
    openDirectories: new Set(directory !== null ? [directory.replace(/\/+$/u, "")] : []),
    hasUrlState
  };
}

/** URL navigation takes precedence over saved navigation. A board chooses World Map on a fresh visit. */
export const parseInitialState = (): InitialUrlState => parseNavigation(window.location.search, window.location.hash);

/** Write view, subject, representation and 3D layout together, preserving foreign query parameters and exploration state. */
export function updateUrlState(view: ViewName, nodeId: string | null, perspective: LocalMapPerspective, spatialLayout: SpatialLayout): void {
  const compressed = readLocationParam(window.location, "s");
  const nextHref = mergeExplorerSearchParams(window.location.href, {
    ...(compressed ? { s: compressSnapshot({ ...decompressSnapshot(compressed), view, perspective, spatialLayout, selectedNodeId: nodeId }) } : {}),
    view: viewNameToUrl(view),
    mode: perspective,
    layout: spatialLayout,
    node: nodeId
  });
  const next = new URL(nextHref);
  commitUrl(next.search ? `${next.pathname}${next.search}` : next.pathname);
}
