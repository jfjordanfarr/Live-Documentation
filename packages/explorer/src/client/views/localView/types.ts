/**
 * Shared TypeScript interfaces for the 2D Local Map: the `LocalViewOptions`
 * dependency boundary, the `LocalViewApi` surface exposed to the app, subgraph
 * edges, measured bounds, and viewport transform state.
 */

import type { WireLine } from "@live-documentation/engine/live-docs/boardGraph";

import type { RelatedDocLink } from "../../../shared/staticExplorerData";
import type {
  ExplorerGraphPayload,
  ExplorerLinkKind,
  ExplorerLinkPayload,
  ExplorerNodePayload,
  ExplorerSymbolBinding
} from "../../../shared/types";
import type { HistoryChanges, HistoryMoment } from "../../history/moment";
import type { NestedRepository } from "../../nested-repos";
import type { PathHop } from "../../pathfind";
import type { ReaderLinkContext } from "../../reader-links";
import type { DirectoryLayout, DocCoverageMap, ExplorerState, InspectionTarget, TestCoverageMap } from "../../types";
import type { ShowComparison } from "./row-comparison";
import type { LocalMapState, PathResult, StateStore } from "./state";
import type { StoredExpansionLevel } from "./unconnected-symbols";

/**
 * Dependency-injection options for constructing a Local Map view.
 *
 * Carries the global explorer state, the full graph, callbacks for node
 * selection/recentering/sidebar-focus, a test-coverage lookup, and a
 * pre-built node-by-ID map for type-reference navigation.
 *
 * @remarks
 * Created 2025-12-04 when the monolithic `localView.ts` was extracted into
 * the `localView/` module. `nodesById` was added on 2025-12-05 to support
 * click-to-navigate type references in the Local Map symbol cards.
 */
export interface LocalViewOptions {
  rootName?: string;
  /** Bind the pin tray to a settled pair without adding selection to the layout state. */
  bindRowComparison?: (show: ShowComparison) => void;
  /** Resolve the exact file, row and opening against the board. Return false to read the local declaration. */
  onOpenDeclaration?: (node: ExplorerNodePayload, symbol: string, binding: ExplorerSymbolBinding) => boolean;
  state: ExplorerState;
  /** Explicit symbol disclosures travel with the map but never retain a file. */
  expandedCards: Map<string, StoredExpansionLevel>;
  onExpansionChange: () => void;
  /** Shared exploration actions are owned by the application; this view supplies only their 2D presentation. */
  onPressPin: (nodeId: string, symbol: string) => void;
  onUnpinNode: (nodeId: string) => void;
  onCloseNode: (nodeId: string) => void;
  onOpenDirectory: (directory: string) => void;
  onCloseDirectory: (directory: string) => void;
  /** A closed directory's joined counts pressed (the hub trial): show its files joined to the pins, or stop showing them. */
  onToggleOpenConnected: (directory: string) => void;
  graphData: ExplorerGraphPayload;
  resolveLinkEndpoint: (endpoint: ExplorerLinkPayload["source"]) => string;
  onSelectNode: (node: ExplorerNodePayload) => void | Promise<void>;
  onRecenterNode: (node: ExplorerNodePayload) => void | Promise<void>;
  onFocusSidebar: (node: ExplorerNodePayload, symbol?: string) => void | Promise<void>;
  onShowNodeActions: (node: ExplorerNodePayload, symbol: string | undefined, anchor: { x: number; y: number }, description?: { shown: boolean } | null) => void | Promise<void>;
  onShowDirectoryActions: (directory: string, anchor: { x: number; y: number }) => void | Promise<void>;
  /** How many connections the 2D picture draws against its left-to-right order: a cycle's returning references, once each, and a forward wire whose route doubles back; never a file's own (2026-11-15). */
  onBackwardConnections?: (count: number) => void;
  /** How many distinct inter-file pair connections exist among shown file cards while 2D Structure (grid) suppresses Flow lines (2026-11-24). */
  onUnshownConnections?: (count: number) => void;
  /** Whether the off-thread Flow layout worker is currently refining the active 2D picture. */
  onRefiningChange?: (refining: boolean) => void;
  /** Step along an active FROM/TO path from keyboard or gamepad input (`-1` = previous hop, `1` = next hop). */
  onStepPath?: (delta: -1 | 1) => void;
  /** Visits in the order asked, independent of the layout and of Mirror. */
  pathStep: () => { hops: readonly PathHop[]; index: number };
  /** True when the shell could select and frame an unambiguous visit. */
  onPathPortal: (nodeId: string) => boolean;
  /** Ask for the current scan's references only when someone asks a wire. */
  referencesFor?: (link: Pick<LocalEdge, "sourceId" | "targetId" | "sourceSymbol" | "targetSymbol">) => readonly WireLine[];
  onOpenReference?: (line: WireLine) => void;
  /** Whether the camera stands at its farthest or its closest zoom, said when either changes, for the Zoom buttons. */
  onZoomLimits?: (limits: { farthest: boolean; closest: boolean }) => void;
  /** Whether the camera follows the pins (Tuning's Framing, Follows Pins), said when it changes, for Fit's pressed state. */
  onFollowing?: (following: boolean) => void;
  /** The set of pins left out of an automatic frame changed. */
  onFramingLeftOut?: () => void;
  testCoverage: TestCoverageMap;
  /** Map from source file path → linked/citing hand-authored documentation entries, for 2D Documented card halos (2026-11-25). */
  docCoverage?: DocCoverageMap;
  /** Linked and citing hand-authored document edges, projected into the 2D Local Map when Display's Show Docs is enabled. */
  relatedDocLinks?: readonly RelatedDocLink[];
  /** The box of whatever covers part of the map's frame, the open reader, so that a fit keeps the picture out from under it; null when nothing does. */
  obstruction?: () => DOMRect | null;
  /** Persistent controls along the bottom of the canvas; their top bounds the usable reading frame. */
  bottomObstructions?: () => readonly DOMRect[];
  /** Map of node IDs to node payloads for type reference navigation. */
  nodesById: Map<string, ExplorerNodePayload>;
  /** Canonical text and link destinations, shared with the full reader. */
  readingLinks?: ReaderLinkContext;
  /** A deliberate reading change, with the control the person used so that focus returns to it after the render. */
  onReadingChange?: (nodeId: string, symbol: string | undefined, open: boolean, control?: ReadingControl) => void;
  onReadTarget?: (target: InspectionTarget, fragment?: string) => void;
  /** Separately versioned submodules and nested repositories recorded in the scan (omitted when empty). */
  nestedRepositories?: readonly NestedRepository[];
}

/** The control a person used to act on a description: the item's name (opens reader) or its More menu (toggles inline description). */
export type ReadingControl = "name" | "more";

/** The view's before/after presentation work around one application-owned exploration action. */
export interface LocalExplorationFrame {
  leavingPath: boolean;
  afterRender(): void;
}

/**
 * Public contract the Local Map exposes to the parent Explorer application.
 *
 * Exposes rendering, camera alignment and explicit FROM/TO pathfinding.
 * Independent exploration pins belong to the shared Explorer state.
 */
export interface LocalViewApi {
  render(): void;
  /** Frame the next render as a newly opened map, even when it shares a subject with the previous one. */
  prepareArrival(): void;
  /**
   * Show a moment of the history, or today (null), with the step's changes: while the thumb drags (`settle` false) only
   * the step's emphasis on the cards drawn, laying nothing out again; at rest the picture drawn at the moment.
   */
  setMoment(moment: HistoryMoment | null, changes: HistoryChanges | null, settle: boolean): void;
  /** The thumb let go on the moment already shown: the picture drawn at it, settling with the map's own move. */
  settle(): void;
  /** Refresh unchanged fixed-slot reading in place; false when a structural render is required. */
  tryRefreshReading(): boolean;
  /** Whether the Local Map is the view the page shows: the map view in its 2D perspective. */
  isShown(): boolean;
  /** The map shown again: an owed render runs; else the picture stands and its search resumes. */
  show(): void;
  /** Pause or resume background layout work when the 2D Local Map leaves or returns to the screen. */
  setVisible(visible: boolean): void;
  capturePinChange(nodeId: string, symbol: string, nextSubjectId: string | null, closeExpansion?: boolean): LocalExplorationFrame;
  captureDirectoryChange(directory: string): LocalExplorationFrame;
  captureReadingChange(nodeId: string, symbol?: string, control?: ReadingControl): LocalExplorationFrame;
  /** Clear a path for a new exploration action without restoring its old camera. */
  clearPathForExploration(): void;
  focusNode(nodeId: string, symbol?: string): void;
  focusDirectory(directory: string): void;
  getSubjectAnchor(nodeId: string): { x: number; y: number } | null;
  placeSubjectAnchor(nodeId: string, anchor: { x: number; y: number }): void;
  /** Put the subject back where it stood in the other perspective: a return, which begins no arrival and ends one begun. */
  placeReturnedSubject(nodeId: string, anchor: { x: number; y: number }): void;
  /** After a hold, slide the picture the least that brings it into the frame at its scale (optionally zooming out to fit a newly shrunk dock frame). */
  settleIntoFrame(options?: { zoomOutToFit?: boolean }): void;
  /** Keep a newly opened side reader drawer from covering the inspected 2D file card or directory handle. */
  keepInspectionVisible(target: InspectionTarget): void;
  drawConnections(): void;
  /** Re-applies 2D connection visibility in place (`Show Connections` toggle) with zero layout reflow. */
  refreshConnections(): void;
  highlightSelection(): void;
  zoomIn(): void;
  zoomOut(): void;
  /** Return to reading size, framed as on arrival: the subject or the newest pin, a path at its current step, or the picture's start. */
  resetZoom(): void;
  /** Frame the current picture. Only an explicit Fit can carry through a tray release. */
  fitWhole(source?: "layout"): void;
  /** Has the reader kept the whole picture fitted by hand? */
  isWholeFitted(): boolean;
  /** Frame what a way down from the World Map brought, an opened directory or a file's card, with the cards its lines reach (a trial, 2026-11-22). */
  arriveWithLines(target: { card: string } | { directory: string }): void;
  /** Draw the picture the way the person's setting says it reads, holding the focused card where it stands (2026-11-22). */
  applyReads(): void;
  /** Whether the camera follows the pins, which only Tuning's Framing at Follows Pins acts on (2026-11-19). */
  isFollowing(): boolean;
  /** What the automatic frame leaves out, a file by its path, a symbol as `path#symbol`, a directory as `path/`. */
  framingLeftOut(): readonly string[];
  
  /** Observable state store for hover and explicit paths. */
  readonly localMapState: StateStore<LocalMapState>;
  
  /** 
   * Sets the active path for path-mode rendering.
   * Pass null to exit path mode and return to exploration mode.
   */
  setActivePath(path: PathResult | null): void;
  
  /** Gets the current active path, or null if in exploration mode. */
  getActivePath(): PathResult | null;
  fitMapToPath(): void;

  /** Effective 2D arrangement (`"structure"` or `"flow"`) for the current scope. */
  getEffectiveLayout(): DirectoryLayout;
  getExplicitLayout(): DirectoryLayout | null;

  /** Explicitly choose `"structure"` or `"flow"` for the current 2D exploration, or `null` to clear an override. */
  setEffectiveLayout(layout: DirectoryLayout | null): void;

  /** Whether off-thread Flow layout refinement is currently active. */
  isRefiningFlow(): boolean;

  /** Stop further off-thread Flow refinement while keeping the currently displayed layout. */
  cancelFlowRefinement(): void;

  /** Smoothly pan the 2D camera by screen-pixel deltas (used by canvas keyboard and Gamepad controls). */
  panBy(dx: number, dy: number): void;

  /** Smoothly zoom the 2D camera by a relative scale multiplier centered on the unobstructed viewport. */
  zoomByFactor(factor: number): void;

  /** Cleanup method to unsubscribe from state store. */
  dispose(): void;
}

/**
 * A directed edge in the local subgraph, annotated with direction relative
 * to the center (focus) node.
 *
 * `direction` is `"outbound"` when the center node depends on the target,
 * and `"inbound"` when the source depends on the center node. This drives
 * column placement and connection-line coloring (inbound = teal, outbound
 * = amber).
 *
 * @remarks
 * Created 2025-12-04 during Local Map modularization.
 */
export interface LocalEdge {
  sourceId: string;
  targetId: string;
  direction: "outbound" | "inbound";
  kind: ExplorerLinkKind;
  sourceSymbol?: string;
  targetSymbol?: string;
  /** Number of documented references sharing these endpoints, preserved by the graph projection. */
  referenceCount?: number;
  /**
   * On a pair line of an opened directory (the directory flow trial, 2026-11-12): how many of the graph's links between
   * its two files it stands for, the unit a card's count of connections outside the view uses. Absent on a reference.
   */
  gathered?: number;
  /**
   * On a pair line: the symbols at the two ends of each link it stands for, in the graph's order, so that a hovered row
   * keeps the line that carries one of its links (2026-11-19); an unnamed offering end is the file itself.
   */
  standsFor?: ReadonlyArray<Partial<Pick<LocalEdge, "sourceSymbol" | "targetSymbol" | "referenceCount" | "kind">>>;
}

/**
 * Alias for LocalEdge - used in subgraph contexts.
 */
export type LocalSubgraphLink = LocalEdge;

/**
 * The graph disclosed by the current Local Map scope: its files and
 * annotated references. Path construction also classifies adjacent hops
 * by direction; the common scene determines their layout.
 */
export interface LocalSubgraph {
  /** The file in focus; null for a picture entered by directory, which has none (2026-10-08). */
  center: ExplorerNodePayload | null;
  nodes: ExplorerNodePayload[];
  links: LocalEdge[];
  inboundIds: Set<string>;
  outboundIds: Set<string>;
}

/**
 * Axis-aligned bounding rectangle in pixel coordinates, used for DOM
 * measurement of cards, columns, and the overall layout container.
 */
export interface Bounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
}

/**
 * The measured bounding boxes of the Local Map layout, used by
 * `fitMapToContent()` to compute an initial pan/zoom that frames all
 * visible content.
 *
 * `focus` is nullable because the center card may not yet be in the DOM
 * at measurement time (e.g. during initial render before the selected
 * node's card mounts).
 */
export interface LayoutExtents {
  content: Bounds;
  focus: Bounds | null;
}

/**
 * Pan/zoom state for the Local Map viewport.
 *
 * `x` and `y` are the CSS translate offsets (in pixels), and `k` is the
 * scale factor. Consumed by `updateMapTransform()`, `animateMapTransform()`,
 * and `zoomAtPoint()` to apply affine transforms to the map container
 * and its SVG connection overlay.
 */
export interface MapTransform {
  x: number;
  y: number;
  k: number;
}

/**
 * Column role for anchor registration disambiguation.
 * Uses semantic names (upstream/downstream) instead of spatial (left/right)
 * to future-proof for multi-hop graph expansion.
 * 
 * - `upstream`: Dependencies column (data flows FROM these nodes)
 * - `center`: Focus/selected node column
 * - `downstream`: Dependents column (data flows TO these nodes)
 */
export type ColumnRole = "upstream" | "center" | "downstream";
