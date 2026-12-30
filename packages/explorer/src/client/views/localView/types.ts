/**
 * Shared TypeScript interfaces for the 2D Local Map: the `LocalViewOptions`
 * dependency boundary, the `LocalViewApi` surface exposed to the app, subgraph
 * edges, measured bounds, and viewport transform state.
 */

import type { WireLine } from "@live-documentation/engine/live-docs/boardGraph";
import type { GraphFile } from "@live-documentation/engine/live-docs/graph";

import type { RelatedDocLink } from "../../../shared/staticExplorerData";
import type {
  ExplorerGraphPayload,
  ExplorerLinkKind,
  ExplorerLinkPayload,
  ExplorerNodePayload,
  ExplorerSymbolBinding
} from "../../../shared/types";
import type { HistoryChanges, HistoryMoment } from "../../history/moment";
import type { MissingOnMap } from "../../missing-files";
import type { NestedRepository } from "../../nested-repos";
import type { PanelSubject } from "../../panels/small-panel";
import type { PathHop } from "../../pathfind";
import type { ReaderLinkContext } from "../../reader-links";
import type { CardArrangement, DocCoverageMap, ExplorerState, InspectionTarget, TestCoverageMap } from "../../types";
import type { FloorSeen, FloorView } from "../passage";
import type { AlikePart, FollowedPart } from "./followed-part";
import type { ShowComparison } from "./row-comparison";
import type { LocalMapState, PathResult, StateStore } from "./state";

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
  /** The names that are open, each by the way to it (sheets.ts), in the order they were opened. */
  openSheets: Set<string>;
  /** The open names changed. */
  onSheetsChange: () => void;
  /** Shared exploration actions are owned by the application; this view supplies only their 2D presentation. */
  onPressPin: (nodeId: string, symbol: string) => void;
  /** What the pointer or the keyboard is on, for the page's line of names. */
  onPoint?: (what: PanelSubject | { directory: string } | { says: string; lines: number } | null) => void;
  /** The light is held on a file or a name, or let go. */
  onHold?: (subject: PanelSubject | null) => void;
  onUnpinNode: (nodeId: string) => void;
  onCloseNode: (nodeId: string) => void;
  onOpenDirectory: (directory: string) => void;
  /** Close a folder, and in the same step the folders that were opened out of it. */
  onCloseDirectory: (...directories: string[]) => void;
  graphData: ExplorerGraphPayload;
  resolveLinkEndpoint: (endpoint: ExplorerLinkPayload["source"]) => string;
  onSelectNode: (node: ExplorerNodePayload) => void | Promise<void>;
  onRecenterNode: (node: ExplorerNodePayload) => void | Promise<void>;
  onFocusSidebar: (node: ExplorerNodePayload, symbol?: string) => void | Promise<void>;
  onShowNodeActions: (node: ExplorerNodePayload, symbol: string | undefined, anchor: { x: number; y: number }) => void | Promise<void>;
  onShowDirectoryActions: (directory: string, anchor: { x: number; y: number }) => void | Promise<void>;
  /** How many connections the 2D picture draws against its left-to-right order: a cycle's returning references, once each, and a forward wire whose route doubles back; never a file's own (2026-11-15). */
  onBackwardConnections?: (count: number) => void;
  /** How many pairs of shown files are joined by a connection the picture does not draw. */
  onUnshownConnections?: (count: number) => void;
  /** Whether the off-thread layout worker is currently refining the active 2D picture. */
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
  /** The picture lies among what is round it, told where its camera has it: the CSS transform that lays it there, or null where it stands in the plane of the screen. */
  lay?: (floor: FloorView) => string | null;
  /** Whether one can step back from the picture into its room or until it is a building of the board, which then sets the farthest zoom. */
  stepsBack?: () => boolean;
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
  /** Today's files as the scan has them, along whose uses the name of a value is followed. */
  scanned?: Readonly<Record<string, GraphFile>>;
  /** The files of today that are named and not there, for the picture of what is held. */
  missing?: MissingOnMap;
  /** Canonical text and link destinations, shared with the full reader. */
  readingLinks?: ReaderLinkContext;
  onReadTarget?: (target: InspectionTarget, fragment?: string) => void;
  /** Separately versioned submodules and nested repositories recorded in the scan (omitted when empty). */
  nestedRepositories?: readonly NestedRepository[];
}

/** The view's before/after presentation work around one application-owned exploration action. */
export interface LocalExplorationFrame {
  leavingPath: boolean;
  /** Finishes the change once it is drawn, and says whether the 2D camera was set by it, so that nothing else sets it. */
  afterRender(): boolean;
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
  /** Whether the Local Map is the view the page shows: the map view in its 2D perspective. */
  isShown(): boolean;
  /** The map shown again: an owed render runs; else the picture stands and its search resumes. */
  show(): void;
  /** Pause or resume background layout work when the 2D Local Map leaves or returns to the screen. */
  setVisible(visible: boolean): void;
  capturePinChange(nodeId: string, symbol: string, nextSubjectId: string | null): LocalExplorationFrame;
  captureDirectoryChange(directory: string): LocalExplorationFrame;
  /** A change of what is held made off the map: in the tray, a menu or the frame. */
  captureHeldChange(): Pick<LocalExplorationFrame, "afterRender">;
  /** Clear a path for a new exploration action without restoring its old camera. */
  clearPathForExploration(): void;
  focusNode(nodeId: string, symbol?: string): void;
  focusDirectory(directory: string): void;
  getSubjectAnchor(nodeId: string): { x: number; y: number } | null;
  placeSubjectAnchor(nodeId: string, anchor: { x: number; y: number }): void;
  /** After a hold, slide the picture the least that brings it into the frame at its scale (optionally zooming out to fit a newly shrunk dock frame). */
  settleIntoFrame(options?: { zoomOutToFit?: boolean }): void;
  /** Stand the camera as after a press on this file, its name here on the screen, and slide nothing. */
  standAbout(nodeId: string, at: { x: number; y: number }): void;
  /** Keep a newly opened side reader drawer from covering the inspected 2D file card or directory handle. */
  keepInspectionVisible(target: InspectionTarget): void;
  drawConnections(): void;
  /** Re-applies 2D connection visibility in place (`Show Connections` toggle) with zero layout reflow. */
  refreshConnections(): void;
  highlightSelection(): void;
  zoomIn(): void;
  zoomOut(): void;
  /** Return to reading size: the file arrived at or the newest pin, a path at its current step, or the picture's start. */
  resetZoom(): void;
  /** The same where the picture stands too small to be read, and nothing otherwise. */
  comeNear(): void;
  /** Show the whole picture. It then stays whole as pins come and go, until the person moves the camera. */
  fitWhole(): void;
  /** Frame a folder arrived at from the World Map with the cards its lines reach (a trial, 2026-11-22). */
  arriveWithLines(directory: string): void;
  /** Draw the picture the way the person's setting says it reads, holding the focused card where it stands (2026-11-22). */
  applyReads(): void;
  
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

  /** How the cards stand: by folder while nothing is asked, in reading order once something is. */
  readonly arrangement: CardArrangement;

  /** Smoothly pan the 2D camera by screen-pixel deltas (used by canvas keyboard and Gamepad controls). */
  panBy(dx: number, dy: number): void;
  /** One step of a gamepad's cross along the cards and wires, as the arrow keys take it; false when there is none to take. */
  walk(dx: -1 | 0 | 1, dy: -1 | 0 | 1): boolean;

  /** Lay the picture again where it stands: what lies round it has moved. */
  restand(): void;
  /** The picture's floor as it stands on the screen, seen straight from above. */
  floorSeen(): FloorSeen | null;
  /** Stand the camera so that the picture's floor is this large on the screen, its middle here; with nothing, so that the whole picture shows. */
  standAt(standing: Pick<FloorView, "size" | "at"> | null): void;

  /** Smoothly zoom the 2D camera by a relative scale multiplier centered on the unobstructed viewport. */
  zoomByFactor(factor: number): void;

  /** Let go of the light that a press holds. */
  letGo(): void;
  /** Light the line to one far end of what is held, alone; null gives the whole of its light back. */
  lightEnd(end: { file: string; symbol: string | null; side: "uses" | "usedBy" } | null): void;
  /** Where on the screen a file or a name of it stands; null where it does not. */
  spotOf(file: string, symbol: string | null): { x: number; y: number } | null;
  /** What is pinned or let go from elsewhere keeps its place on the screen as if it had been pressed itself. */
  keepPlace(file: string, symbol: string | null): void;
  /** Go to the far end of a line of what is held, and pin it; the way back pins only what the picture no longer has. */
  hop(end: { file: string; symbol: string | null; side: "uses" | "usedBy" }, back?: boolean): Promise<void>;
  /** A line of an open sheet, or a public name that is a part of another, with everywhere its name goes on; null for any other. */
  followed(subject: PanelSubject): FollowedPart | null;
  /** Whether every place of the name was brought out together, and the press that does it or takes it back. */
  showsAll(part: FollowedPart): boolean;
  toggleAll(part: FollowedPart): void;
  /** Go to a place where the same name stands: open the name it is a part of, where that is not open, and hold the light on it. */
  goToPart(part: AlikePart): void;
  /** How far down the picture a file stands; null where it does not. */
  heightOf(file: string): number | null;
  /** What a file's, or one of its names', author wrote of it. */
  aboutOf(node: ExplorerNodePayload, symbol?: string): string | undefined;
  /** Open the whole of what is written of a file, or of one of its names, over the map. */
  readNode(node: ExplorerNodePayload, symbol?: string): Promise<void>;
  /** What is pressed on the map for a file or a name of it; null where it does not stand. */
  buttonOf(file: string, symbol: string | null): HTMLElement | null;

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
