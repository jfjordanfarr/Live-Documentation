/**
 * Stateful controller for the 2D Local Map view, owning pan/zoom camera
 * motion, zoom-band level of detail, pointer and touch gestures, text-selection
 * containment, arrival framing, and owed-render scheduling.
 *
 * Coordinates `branch-renderer`, `connections`, `card-reading`, and overlay
 * signs while delegating shared pin, inspection, and directory mutations back
 * to the parent Explorer application.
 */

import type { RelatedDocLink } from "../../../shared/staticExplorerData";
import type {
  ExplorerGraphPayload,
  ExplorerNodePayload
} from "../../../shared/types";
import { requireElement, whenHeld } from "../../dom";
import { relatedDocNodeId, withRelatedDocuments } from "../../graph-helpers";
import type { HistoryChanges, HistoryMoment } from "../../history/moment";
import { isMissing, withMissing } from "../../missing-files";
import { standsAtOnce } from "../../motion";
import type { PanelSubject } from "../../panels/small-panel";
import { fileAllowedByFilters, isShowConnectionsEnabled, type CardArrangement, type InspectionTarget } from "../../types";
import { insetCornerFrame, type CornerInsetFrame } from "../corner-insets";
import { ABOVE, wayBackOf, type FloorSeen, type FloorView, type WayBack } from "../passage";
import { EMPTY_PIN_SET, INTERNAL_SYMBOL, isSymbolPinned as isExplorationPin, retainFile, type PinSet } from "../pin-state";
import {
  buildNormalizedAnchorKey,
  tryBuildNormalizedKeyFromAnchorKey
} from "../symbolAnchors";
import { easeInOutCubic, gapBetween, type Pose, type PosedItem } from "./branch-motion";
import { cancelFlowRefinement as stopFlowRefinement, createStage, dropStage, pauseStageSearch, refreshReadingGeometry, renderBranches, resumeStageSearch, syncHandleParents, type BranchStage } from "./branch-renderer";
import { type BranchGraph } from "./branches";
import { boundsInsideFrame, cameraEaseMs, cutPan, holdAsked, HANDS_ON, poseBetween, revealPan, rowComparisonFrame, sameCamera, STEP_FLOOR_RATIO, STEP_MARK_MS, stepLinesFrame, stepWholeFrame, takesTheView, unionOf } from "./camera-intent";
import { type CardContext } from "./card-factory";
import { CardReading } from "./card-reading";
import { clearConnections, drawConnections, refreshDirectoryConduits, refreshHoverWires } from "./connections";
import { createCutSigns, type CutCard, type CutSigns } from "./cut-signs";
import { wallOf } from "./daylight";
import { flowNeighbours } from "./directory-flow";
import { NO_OPEN_DIRECTORIES, type OpenDirectories } from "./directory-state";
import { createEdgeSigns, type EdgeSigns, type FramePlace } from "./edge-signs";
import {
  computeExitPortals,
  createExitPortals,
  type ExitPortal,
  type ExitPortals,
  type FocusedWireEndpoint,
  type PortalRect
} from "./exit-portals";
import { AT_ONCE, followedPart, lineOfName, openLine, sheetOfLine, type AlikePart, type FollowedPart } from "./followed-part";
import {
  computeLayoutExtents,
  computeFitTransform,
  computePathFitTransform,
  applyContainerDimensions,
  framePadding,
  measureElementBounds,
  settleTransform,
  focusTransform,
  cardReadingTransform,
  wholeTransform,
  withTransformReset,
  ringPad,
  type Bounds,
  type Frame,
  type LayoutExtents
} from "./layout-measure";
import { runMirrorMotion, type MirrorMotion } from "./mirror-motion";
import { clampMirrorX, mirrorAxis, reflectedSpan } from "./mirror-turn";
import {
  zoomByFactor as zoomByFactorFn,
  zoomAtPoint as zoomAtPointFn,
  animateMapTransform as animateMapTransformFn,
  cancelInertia as cancelInertiaFn,
  handleDragMove,
  handleDragEnd,
  handleWheel as handleWheelFn,
  startDrag,
  stopCamera
} from "./pan-zoom";
import { effectiveReads, isMirrored, READS_ATTRIBUTE, writeReads } from "./reading-direction";
import { compareRows, type ComparisonHandle, type RowComparison } from "./row-comparison";
import {
  clearAnchorRegistry,
  createRuntime,
  getAnchor as fetchAnchor,
  registerAnchor as storeAnchor
} from "./runtime";
import { alreadyOpen, sheetFile, sheetOf } from "./sheets";
import {
  type StateStore,
  type LocalMapState,
  type PathResult,
  createStateStore,
  createInitialState,
  setHoveredSymbol,
  setActivePath as setActivePathAction
} from "./state";
import {
  computeSymbolHighlight,
  applySymbolHighlight,
  clearSymbolHighlightDOM,
  onHighlightChange,
  syncWireFlowPulses
} from "./symbol-highlight";
import { NAME } from "./thing-folders";
import { drawPicture, flashLine, flashThing, nameHere, renderThings, roadWidthOf, thingOf, toggled, type Press } from "./thing-renderer";
import type { Attention } from "./thing-wires";
import { FAR, READ_SCALE, withThoseOut } from "./things";
import { originOf } from "./twins";
import type {
  ColumnRole,
  LocalViewApi,
  LocalExplorationFrame,
  LocalViewOptions,
  LocalSubgraph,
  MapTransform
} from "./types";
import { isLit, thingCard, WireAnswers } from "./wire-answers";
import { lineOf, rideAlong } from "./wire-ride";
import { wireNames } from "./wire-words";
import { atScale, CLOSEST_SCALE, farthestScale } from "./zoom-limits";

/** Whether the person prefers reduced motion: a step's pan is then a cut. */
function prefersReducedMotion(): boolean {
  return standsAtOnce();
}

/**
 * Computes the zoom-out-only settle transform when opening a dock (such as the History scrubber and step panel)
 * shrinks the usable frame. Keeps the pan-only `settleTransform` when the content fits with frame padding, and
 * otherwise zooms out only as far as needed via `stepWholeFrame` (never zooming in, and holding the readable
 * `floor` unless the entire content already stood inside the pre-dock frame).
 */
export function settleForShrunkFrame(
  content: Bounds,
  current: MapTransform,
  frame: Frame,
  floor: number,
  fittedBefore: boolean
): MapTransform {
  const settled = settleTransform(content, current, frame);
  const { horizontal, vertical } = framePadding(frame);
  const fitsWithPadding = content.width * current.k <= frame.width - 2 * horizontal + 0.5
    && content.height * current.k <= frame.height - 2 * vertical + 0.5;
  if (fitsWithPadding && boundsInsideFrame(content, settled, frame)) return settled;
  return stepWholeFrame(content, current, frame, fittedBefore ? 0 : floor) ?? settled;
}

/** Coordinates the native Local Map, independent exploration pins and explicit FROM/TO paths. */
export class LocalViewController implements LocalViewApi {
  /** Injected options including graph data, state, and navigation callbacks. */
  readonly options: LocalViewOptions;
  /** Shared mutable runtime holding DOM refs, transform state, and anchor registry. */
  readonly runtime = createRuntime(
    requireElement<HTMLDivElement>("view-map"),
    requireElement<HTMLDivElement>("map-container"),
    requireElement<HTMLDivElement>("map-connections")
  );

  private readonly viewport = this.runtime.viewport;
  private readonly container = this.runtime.container;
  private readonly overlay = this.runtime.overlay;

  /**
   * Observable state for hover and explicit pathfinding; exploration pins are shared with the other views.
   */
  readonly localMapState: StateStore<LocalMapState>;

  /** The directory-aware graph for the current neighborhood, exploration or path. */
  branches: BranchGraph | null = null;
  /**
   * Where the last branch picture stood each card, by its top in the picture: the order step starts from it among its
   * other starts, and prices a start by the pairs of cards it would swap, so the picture stays put unless another
   * arrangement is clearly cheaper. Null until a branch picture has been drawn, and again when the branches are left.
   */
  previousTops: ReadonlyMap<string, number> | null = null;
  /** The files held when the last picture was drawn, whichever picture it was. */
  heldBefore: ReadonlySet<string> | null = null;
  /**
   * The branch picture's elements, kept across renders so that a change of picture moves them rather than redrawing
   * them; null until a branch picture is drawn, and again when the branches are left.
   */
  stage: BranchStage | null = null;
  /**
   * The file whose card the person last acted on, by a click on it or, when the tuning says hover counts, by hovering
   * it; the card a move of the picture holds still on screen (the owner's choice, 2026-10-07).
   */
  lastInteracted: string | null = null;
  /** When the action named a symbol, keep that row under the eye as rows reorder within its card. */
  lastInteractedSymbol: string | null = null;
  /** Cards whose hidden symbols the person has explicitly disclosed (`"connected"` = L1, `"all"` = L2; absent = collapsed L0). */
  /** The names that are open, each by the way to it, in the order they were opened. */
  get openSheets(): Set<string> { return this.options.openSheets; }
  /** The card under the pointer or holding the keyboard's focus while opened directories stand in flow order; null otherwise. */
  private flowHover: string | null = null;
  /** The card whose body was clicked (or activated via keyboard) to hold hop-by-hop connection focus; null when none. */
  private activeHopId: string | null = null;
  /** Pending clean click/tap on a card body (distinguished from drag/text-selection on pointerup). */
  private cardBodyTap: { pointerId: number; cardId: string; x: number; y: number } | null = null;
  /** Pending clean click/tap on empty map ground to clear `activeHopId`. */
  private groundTap: { pointerId: number; x: number; y: number } | null = null;
  /** The closed directory box under the pointer or holding the keyboard's focus (reveals macro conduits); null otherwise. */
  private closedDirectoryHover: string | null = null;
  /** Cached visual-layer endpoints for currently focused wires so pan/zoom updates exit portals without DOM thrashing. */
  private portalWires: readonly FocusedWireEndpoint[] = [];
  /** Source currently feeding off-screen exit portals ("none" at rest for O(1) camera-frame cost). */
  private portalSource: "none" | "path" | "hover" = "none";
  /** A first arrival still to be framed once the moving cards reach their destinations. A camera gesture cancels it. */
  private pendingFit = false;
  /** The exact frame set by an explicit Fit. Other arrivals and camera gestures supersede it. */
  private wholeFitPose: MapTransform | null = null;
  /** Cached count of nodes sharing each case-insensitive bare filename across the graph, for test badge disambiguation. */
  private bareNameCountsCache: Map<string, number> | null = null;
  /** Where the pointer last stood over the map, in the page's pixels; null once it has left. */
  private pointerAt: { x: number; y: number } | null = null;
  /** Only a move to a new position shows attention. Cards can move under a stationary pointer. */
  private lastPointerMove: { x: number; y: number } | null = null;
  private lastPointerType = "mouse";
  /** Stable card text and temporary attention, with deliberate choices owned by the application. */
  readonly reading: CardReading | null;
  /** Whether a gesture, inertia or an animation moves the camera, as the container's `data-camera` last said. */
  private cameraMoving = false;
  /** The frame at which the camera's motion is looked at again while it moves; 0 at rest. */
  private cameraFrame = 0;
  /** Coalesced rAF handle for hover/focus exit-portal refresh so simultaneous pointer/symbol events never force double layout. */
  private portalRefreshFrame = 0;
  private portalRefreshAllowSticky = false;
  /** Cached viewport origin alongside `moveFramePlace` so camera-motion portal updates incur zero DOM reads. */
  private cachedViewOrigin: { left: number; top: number } | null = null;
  private readingReferenceScale = 1;
  /** The frame's size as last read, against which the farthest zoom is reckoned; null before the first reading. */
  private zoomFrame: Frame | null = null;
  /** Which of the Zoom limits the camera stood at when last said, so that they are said only when they change. */
  private zoomLimitsSaid = "";
  private readingViewportSize: { width: number; windowHeight: number } | null = null;
  private readingFrameTarget: { nodeId: string; symbol?: string } | null = null;
  private keyboardFocusTarget: HTMLElement | null = null;
  /** Whether the card attended to is the keyboard's ({@link handleCardAttention}). */
  private focusAttended = false;
  /** The card builder reads only presentation facts and named actions, never this controller's state bag. */
  readonly cardContext: CardContext = {
    presentation: node => ({
      subject: this.subject?.id === node.id,
      retained: this.pins.entries.some(pin => pin.nodeId === node.id),
      filePinned: this.pins.entries.some(pin => pin.nodeId === node.id && pin.symbol === "*"),
      expanded: [...this.openSheets].some(key => sheetFile(key) === node.id),
      showTests: this.options.state.filters.showTests,
      symbolOrder: this.options.state.tuning.localMap.symbolOrder,
      testBacking: (this.moment ? this.moment.testCoverage : this.options.testCoverage).get(node.id) ?? [],
      docBacking: (this.moment ? this.moment.docCoverage : this.options.docCoverage)?.get(node.id) ?? [],
      hasBareNameCollision: name => this.hasBareNameCollision(name),
      isPinned: symbol => this.isPinned(node.id, symbol),
      isDirectlyPinned: symbol => this.pins.entries.some(pin => pin.nodeId === node.id && pin.symbol === symbol)
    }),
    registerAnchor: (nodeId, role, key, element) => this.registerAnchor(nodeId, role, key, element),
    closeNode: nodeId => this.options.onCloseNode(nodeId),
    unpinNode: nodeId => this.options.onUnpinNode(nodeId),
    openDirectory: directory => this.requestDirectoryToggle(directory, () => this.options.onOpenDirectory(directory)),
    recenterNode: node => this.recenterNode(node),
    togglePinnedSymbol: (nodeId, symbol) => this.options.onPressPin(nodeId, symbol),
    inspectNode: (node, symbol) => this.focusSidebar(node, symbol),
    focusDoorway: badge => {
      this.beginCameraGesture();
      this.focusElement(badge);
    },
    readNode: (node, symbol) => this.readNode(node, symbol),
    holdNode: (node, symbol) => this.hold({ thing: node.id, key: symbol ?? null }),
    showNodeActions: (node, symbol, anchor) => this.showNodeActions(node, symbol, anchor),
    showDirectoryActions: (directory, anchor) => this.showDirectoryActions(directory, anchor),
    highlightSymbolConnections: (nodeId, symbol) => {
      if (this.lastPointerMove) this.highlightSymbolConnections(nodeId, symbol);
    },
    clearSymbolHighlight: () => this.clearSymbolHighlight(),
    focusTypeTarget: (targetId, anchor) => {
      const target = this.options.nodesById.get(targetId);
      // The row that declares the type, by the heading the reader opens rows by; the file from its top where the scan names no row.
      const row = anchor === undefined ? undefined : target?.publicSymbolsExtended?.find(symbol => symbol.anchor === anchor)?.name;
      if (target) void this.focusSidebar(target, row);
    },
    // Both maps draw a past moment from its shape alone. A tap on the name opens the reader, which says
    // whether it shows today's text or that moment's structure.
  };
  private renderedPath = false;
  private pathFramePending = false;
  private directoryArrivalPending = false;
  /** The folder a press just opened, brought into view and marked once the picture has settled. */
  private stepNewcomer: string | null = null;
  /** Preserves an active step newcomer across provisional start-0 → off-thread Worker shape/layout refinement. */
  private workerRefiningStep: string | null = null;
  /**
   * A folder arrived at from the World Map with its question (Tuning's Way Down, a trial of 2026-11-22): framed with the
   * cards its lines reach once the picture has settled, whatever Tuning's Step says ({@link arriveWithLines}).
   */
  private linesArrival: string | null = null;
  /**
   * The folder last opened whose cut cards are said at the frame's edges (cut-signs.ts, a trial of 2026-11-21), with
   * what it opened as last measured; null after an arrival, and before any step.
   */
  private cutStep: { step: string; cards: CutCard[] } | null = null;
  /**
   * How many times the picture has been laid out or moved under the wires ({@link drawConnections} counts them), and the
   * count when the cut's cards were last measured: a cut is said from its cards as drawn, never from where a layout before
   * the last one stood them (found 2026-12-03: the first picture's count, kept through a file chosen in the search, sent
   * its press to where the root's cards had stood, and blind testers met an empty map).
   */
  private layouts = 0;
  private cutMeasuredAt = -1;
  /** How many times somebody asked to go to the far end of a line: only the last one asked holds what it leads to. */
  private hops = 0;
  /** The person takes the camera: an ease ends where it stands, and a path's frame still owed is no longer. */
  private readonly takeTheView = (): void => {
    this.pathFramePending = false;
    this.cancelEase();
  };
  /** Any input on the map ends the camera's ease where it stands; a key that only moves the focus leaves an owed frame owed. */
  private readonly onHands = (event: Event): void => {
    if (takesTheView(event.type, event instanceof KeyboardEvent ? event.key : undefined)) this.takeTheView();
    else this.cancelEase();
  };
  /** The requested identity is measured after its layout move, never from a transient pose. */
  private focusRequest: string | null = null;
  private explorationCamera: { transform: MapTransform; initial: MapTransform | null; userAdjusted: boolean; layerTop: number; things: BranchStage["things"] } | null = null;
  /**
   * The moment of the history the picture shows, or null for today (2026-11-19, the history in 2D, its first rung):
   * the moment's files-only graph in place of today's, and today's pins, subject and opened directories read at the
   * moment through its names, as the 3D map reads them. A file renamed at a step is a new card under its new name.
   */
  private moment: HistoryMoment | null = null;
  private momentChanges: HistoryChanges | null = null;
  private momentPins: { from: PinSet; moment: HistoryMoment; pins: PinSet } | null = null;
  private momentDirectories: { from: OpenDirectories; moment: HistoryMoment; directories: OpenDirectories } | null = null;
  /**
   * Show a moment, or today (null), with the step's changes for the emphasis. While the thumb drags (`settle` false) the
   * cards keep their places and only take the step's emphasis; at rest the picture is drawn at the moment. Before the
   * map's first picture nothing is drawn here: the first render draws the moment. An address naming a commit applies
   * its moment before the page's first drawing, and drawing it here as well made the first drawing a second picture
   * moved from the first, its framing owed to that move's end, which opened the map at a past moment with its pinned
   * card out of the frame (2026-11-19).
   */
  setMoment(moment: HistoryMoment | null, changes: HistoryChanges | null, settle: boolean): void {
    if (this.moment !== moment) {
      this.comparison?.close();
      this.wireAnswers.close();
    }
    this.moment = moment;
    this.momentChanges = changes;
    if (!this.isShown()) {
      // Hidden, the map draws the moment when it is shown again.
      if (this.stage) this.renderOwed = true;
      return;
    }
    if (!settle) {
      // Recomputing a path schedules a full render. While dragging keep the cards until settle().
      cancelAnimationFrame(this.pendingRender);
      this.pendingRender = 0;
      this.applyHistoryEmphasis();
    } else if (this.stage) this.render();
    else this.renderOwed = true;
  }
  /**
   * The thumb let go on the step it was dragged to: the picture, whose cards kept their places while it dragged, is drawn
   * at the moment and settles with the map's own move. The history settles without a new moment here, since the step
   * is the one already shown; until 2026-11-19 only the 3D map heard it, and the 2D map stayed on the cards of the step
   * the drag began from.
   */
  settle(): void {
    if (!this.stage) return;
    if (this.isShown()) this.render();
    else this.renderOwed = true;
  }
  private cachedDocGraph: { base: ExplorerGraphPayload; links: readonly RelatedDocLink[] | undefined; showDocs: boolean; graph: ExplorerGraphPayload } | null = null;
  /** The graph the picture draws: the moment's or today's, with projected documents when Display's Show Docs is ticked. */
  get graph(): ExplorerGraphPayload {
    const base = this.moment?.graph ?? this.options.graphData;
    const showDocs = this.options.state.filters.showDocs !== false;
    const links = showDocs ? (this.moment ? this.moment.relatedDocLinks : this.options.relatedDocLinks) : undefined;
    if (this.cachedDocGraph && this.cachedDocGraph.base === base && this.cachedDocGraph.links === links && this.cachedDocGraph.showDocs === showDocs) {
      return this.cachedDocGraph.graph;
    }
    const graph = showDocs ? withRelatedDocuments(base, links) : base;
    this.cachedDocGraph = { base, links, showDocs, graph };
    return graph;
  }
  /** The graph that what is held is drawn from: today's has the files in it that are named and not there. */
  get heldGraph(): ExplorerGraphPayload {
    return this.moment ? this.graph : withMissing(this.graph, this.options.missing);
  }
  /** A file by its name, or the empty place of one. */
  private nodeOf(id: string): ExplorerNodePayload | undefined {
    return this.options.nodesById.get(id) ?? this.options.missing?.byId.get(id);
  }
  /** The subject as it stands at the moment shown; null where it does not stand there. */
  get subject(): ExplorerNodePayload | null {
    const node = this.options.state.selectedNode ?? null;
    const moment = this.moment;
    if (!node || !moment) return node;
    const at = moment.fileAt(node.id);
    return at === undefined ? null : moment.graph.nodes.find(file => file.id === at) ?? null;
  }
  /** Shared pins are owned by the application, not this renderer; at a moment, those that stand there, by their names then. */
  get pins(): PinSet {
    const pins = this.options.state.pins ?? EMPTY_PIN_SET, moment = this.moment;
    if (!moment) return pins;
    if (this.momentPins?.from !== pins || this.momentPins.moment !== moment) {
      this.momentPins = { from: pins, moment, pins: { entries: pins.entries.flatMap(pin => {
        const at = moment.fileAt(pin.nodeId);
        return at === undefined ? [] : [{ ...pin, nodeId: at }];
      }) } };
    }
    return this.momentPins.pins;
  }
  /**
   * The opened folders this picture draws whole, owned by the application beside the pins; at a moment, by their names then.
   * What is pinned is what is seen: a folder opened before the newest pin steps back until that pin goes, one opened after
   * it stands beside it, and Show connections brings them all.
   */
  get openDirectories(): OpenDirectories {
    const { state } = this.options, moment = this.moment;
    const directories = (this.showsEverything ? state.openDirectories
      : this.asked.entries.length > this.pins.entries.length ? undefined : state.standingDirectories) ?? NO_OPEN_DIRECTORIES;
    if (!moment) return directories;
    if (this.momentDirectories?.from !== directories || this.momentDirectories.moment !== moment) {
      this.momentDirectories = { from: directories, moment, directories: new Set([...directories].map(directory => moment.directoryAt(directory))) };
    }
    return this.momentDirectories.directories;
  }
  /** Whether a moment of the history is shown, when only the file connections and backing marks survive. */
  get showsMoment(): boolean { return this.moment !== null; }

  /**
   * The step's emphasis on the cards (2026-11-19), by Tuning's Changed Files, as the 3D map's: a card the step changed
   * lit where the mode glows; where it dims, every other card faded, save what was asked about, the pins and the subject,
   * which keep their look. Only classes change: nothing is laid out again, so that it runs while the thumb drags.
   */
  applyHistoryEmphasis(): void {
    const changes = this.momentChanges, mode = changes ? this.options.state.tuning.history.changeEmphasis : "none";
    this.container.classList.toggle("history-glows", mode === "glow" || mode === "both");
    this.container.classList.toggle("history-dims", mode === "dim" || mode === "both");
    const asked = new Set([...this.pins.entries.map(pin => pin.nodeId), this.subject?.id ?? ""]);
    let visibleChanges = 0;
    for (const card of this.container.querySelectorAll<HTMLElement>(".node-card[data-id]")) {
      const id = card.dataset.id!;
      const changed = !!changes?.changed.has(id);
      if (changed) visibleChanges++;
      card.classList.toggle("is-history-changed", changed);
      card.classList.toggle("is-history-asked", asked.has(id));
    }
    // A change is shown at the innermost thing the picture draws for it, as in 3D: a file the map draws no card for,
    // under a closed directory, lights that directory's box; so does a file the step deleted from under it.
    const touched = changes ? [...changes.changed, ...changes.deletedFiles] : [];
    for (const box of this.container.querySelectorAll<HTMLElement>(".local-directory-closed[data-directory]")) {
      const directory = box.dataset.directory!, under = directory ? `${directory}/` : "";
      const changed = touched.some(path => path.startsWith(under));
      if (changed) visibleChanges++;
      box.classList.toggle("is-history-changed", changed);
    }
    // Track how many changed items are visible on the current 2D map so Dim softens its floor when 0 changes are in view.
    if (mode === "dim" || mode === "both") this.container.dataset.historyVisibleChanges = String(visibleChanges);
    else delete this.container.dataset.historyVisibleChanges;
  }
  /** Files kept available only to read; they add no neighborhood pin. */
  /** Screen position of a file's readable identity, shared across perspectives. */
  getSubjectAnchor(nodeId: string): { x: number; y: number } | null {
    const title = this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(nodeId)}"] .node-title .local-file-name`);
    if (!title || !title.getClientRects().length) return null;
    const rect = title.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  /** Keep the file under the person's eye while the surrounding representation changes. */
  placeSubjectAnchor(nodeId: string, anchor: { x: number; y: number }): void {
    stopCamera(this.runtime);
    this.cancelInertia();
    const current = this.getSubjectAnchor(nodeId);
    if (!current) return;
    this.mapTransform = { ...this.mapTransform, x: this.mapTransform.x + anchor.x - current.x, y: this.mapTransform.y + anchor.y - current.y };
    this.mapHasInitialFit = true;
    this.mapUserAdjusted = true;
    this.layerTop = this.measureLayerTop();
    this.updateMapTransform();
    this.drawConnections();
  }

  /** Stand the camera as after a press on this file, its name here on the screen, and slide nothing. */
  standAbout(nodeId: string, at: { x: number; y: number }): void {
    const card = this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(nodeId)}"]`), name = this.getSubjectAnchor(nodeId), k = this.mapTransform.k;
    const camera = card && name && this.stage?.things?.about(nodeId, (name.x - card.getBoundingClientRect().left) / k, at);
    if (!camera) { this.placeSubjectAnchor(nodeId, at); return; }
    this.placeCamera(camera);
    this.drawConnections();
  }

  /** The picture's bounds in the layer's pixels as last measured, which the edge signs and the settle read; null before a picture. */
  private contentBounds: Bounds | null = null;
  /** The part of it that the shades at the edges lie on: the ground inside the wall, or everything. */
  private shadedBounds: Bounds | null = null;
  /** The motion between the picture as laid out and mirrored, while one runs (mirror-motion.ts). */
  private mirrorMotion: MirrorMotion | null = null;
  /** The fades at the frame's edges that say the picture continues past them. */
  private readonly edgeSigns: EdgeSigns;
  private readonly cutSigns: CutSigns;
  /** Clickable border portals projecting off-screen partners of actively focused wires (0 at rest). */
  private readonly exitPortals: ExitPortals;
  /** The Wire Answers trial (2026-11-21): a wire's words beside it, on a rest, a press or the keyboard's focus. */
  private readonly wireAnswers: WireAnswers;
  private comparison?: ReturnType<typeof compareRows>;

  /** Called after the two held rows and their common destination have a settled layout. */
  showRowComparison(pair: RowComparison): ComparisonHandle | null {
    const layer = this.container.parentElement;
    if (!layer || !this.isShown() || this.stage?.move || this.mirrorMotion || this.moment || this.cameraMoving) return null;
    this.comparison?.close();
    this.wireAnswers.close();
    const handle = compareRows(this.viewport, layer, pair, () => this.framePlace(), (cards, room, panel) => {
      this.keyboardFocusTarget = null;
      this.mapTransform = rowComparisonFrame(cards, room, panel, this.readingReferenceScale);
      this.mapInitialTransform = { ...this.mapTransform };
      this.updateMapTransform();
    });
    if (!handle) return null;
    if (this.stage) stopFlowRefinement(this.stage);
    this.comparison = handle;
    return handle;
  }
  /** The width of a wire's band last written, in the map's units: twelve of the screen's pixels at the camera's scale. */
  private wireBand = 0;
  /** The band's width is owed but held back two frames after the camera stopped, clear of the frame a look changes in. */
  private bandWaits = false;

  /** Watches the map layer so the picture stays put on screen when the toolbar above it grows or shrinks. */
  private layerObserver: ResizeObserver | null = null;
  /** The map layer's top edge, transform reset, as last seen by a fit or by {@link keepContentPutWhenLayerMoves}. */
  private layerTop: number | null = null;

  /** Cleanup function for state subscription */
  private stateUnsubscribe: (() => void) | null = null;
  private pendingRender = 0;
  private connectionRedrawFrame = 0;
  /** Cached frame place during an active `stage.move` so intermediate move frames avoid re-measuring static viewport/sidebar boxes. */
  private moveFramePlace: FramePlace | null = null;
  private readonly handlePointerLeave = (): void => this.clearSymbolHighlight();
  /**
   * A render asked for while the map was not the view shown, owed when it is shown again (the owner's choice,
   * 2026-10-16): the picture is drawn for a view someone is looking at, and a return to an unchanged picture draws
   * nothing.
   */
  private renderOwed = false;
  /** The continuing search and off-thread worker run only while the page is visible; hiding pauses and returning resumes them. */
  private readonly handleVisibilityChange = (): void => {
    if (!this.stage) return;
    if (document.visibilityState === "hidden") {
      pauseStageSearch(this.stage);
    } else if (this.isShown()) {
      resumeStageSearch(this, this.stage);
    }
  };

  /** The pointers pressed on the viewport, by id: one drags, two pinch. */
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private pinch: { distance: number; x: number; y: number } | null = null;
  private pendingCardTouch: { pointerId: number; x: number; y: number } | null = null;
  /** A mouse or pen press on a card's text, held: the card its selection stays in, and where the press began. */
  private selectionPress: { card: HTMLElement; pointerId: number; x: number; y: number } | null = null;
  private disposeItemEvents = (): void => {};

  private readonly handleWindowPointerMove = (event: PointerEvent): void => {
    this.holdSelectionDrag(event);
    const { state } = this.options;
    if (state.view !== "map" || state.perspective !== "2d" || !this.pointers.has(event.pointerId)) {
      return;
    }
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const pending = this.pendingCardTouch;
    if (pending?.pointerId === event.pointerId) {
      if (Math.hypot(event.clientX - pending.x, event.clientY - pending.y) <= 6) return;
      this.pendingCardTouch = null;
      this.beginCameraGesture();
      startDrag(this.runtime, pending.x, pending.y, this.viewport);
    }
    if (this.pointers.size >= 2 && this.pinch) {
      // Two fingers: zoom around their midpoint by the change in their distance, and pan with the midpoint.
      event.preventDefault();
      this.wholeFitPose = null;
      const [a, b] = [...this.pointers.values()];
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const frame = this.viewport.getBoundingClientRect();
      if (this.pinch.distance > 0 && distance > 0) {
        this.zoomsByHand();
        zoomAtPointFn(this.runtime, mid.x - frame.left, mid.y - frame.top, Math.log(distance / this.pinch.distance), () => this.updateMapTransform());
      }
      this.mapTransform = { ...this.mapTransform, x: this.mapTransform.x + mid.x - this.pinch.x, y: this.mapTransform.y + mid.y - this.pinch.y };
      this.updateMapTransform();
      this.pinch = { distance, ...mid };
      return;
    }
    if (!this.isDragging || !this.runtime.lastDragPosition) {
      return;
    }
    event.preventDefault();
    // Only a drag that moves gives up the whole picture; a press that does not move leaves it.
    this.wholeFitPose = null;
    handleDragMove(this.runtime, event.clientX, event.clientY, () => this.updateMapTransform());
  };

  private readonly handleWheel = (event: WheelEvent): void => {
    const { state } = this.options;
    if ((state.view !== "map" || state.perspective !== "2d")) {
      return;
    }
    this.beginCameraGesture();
    this.wholeFitPose = null;
    this.zoomsByHand();
    handleWheelFn(this.runtime, event, () => this.updateMapTransform());
    this.watchCamera();
  };

  private readonly handleWindowPointerUp = (event: PointerEvent): void => {
    if (this.selectionPress?.pointerId === event.pointerId) this.endSelectionPress();
    if (this.pendingCardTouch?.pointerId === event.pointerId) this.pendingCardTouch = null;
    if (this.cardBodyTap?.pointerId === event.pointerId) {
      const tap = this.cardBodyTap;
      this.cardBodyTap = null;
      if (event.type === "pointerup" && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 6) {
        const selected = getSelection()?.toString().trim() ?? "";
        if (!selected) this.hold({ thing: tap.cardId, key: null });
      }
    }
    if (this.groundTap?.pointerId === event.pointerId) {
      const tap = this.groundTap;
      this.groundTap = null;
      if (event.type === "pointerup" && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) <= 6 && (this.holding || this.activeHopId !== null)) {
        this.hold(null);
      }
    }
    if (!this.pointers.delete(event.pointerId)) {
      return;
    }
    if (this.pinch) {
      // The pinch ends; a finger still down goes on dragging from where it is.
      this.pinch = null;
      const remaining = [...this.pointers.values()][0];
      if (remaining) startDrag(this.runtime, remaining.x, remaining.y, this.viewport);
      else if (this.isDragging) handleDragEnd(this.runtime, this.viewport, () => this.updateMapTransform());
      return;
    }
    if (this.isDragging) handleDragEnd(this.runtime, this.viewport, () => this.updateMapTransform());
  };

  constructor(options: LocalViewOptions) {
    this.options = options;
    this.cardContext.rootName = options.rootName || ".";
    this.cardContext.onOpenDeclaration = options.onOpenDeclaration;
    this.reading = options.readingLinks ? new CardReading({
      links: options.readingLinks,
      inspect: target => options.onReadTarget?.(target),
      navigate: node => { void this.recenterNode(node); }
    }) : null;
    this.localMapState = createStateStore(createInitialState());
    if (!this.viewport.hasAttribute("tabindex")) this.viewport.tabIndex = 0;
    this.container.classList.add("cluster-host", "local-map-host");
    this.edgeSigns = createEdgeSigns(this.viewport);
    // A sign's press brings the nearest card cut at its edge wholly into view, in an ease which any
    // input ends. What it counts is said again first, from the picture as it stands, so the pan goes where those cards are.
    this.cutSigns = createCutSigns(this.viewport, edge => {
      this.sayCut();
      const cards = this.cutSigns.cardsPast(edge);
      if (!cards.length) return;
      const frame = this.frameRect();
      this.easeCamera(this.fromInsetFrame(cutPan(cards, edge, this.toInsetFrame(this.mapTransform, frame), frame), frame), frame);
    });
    this.exitPortals = createExitPortals(this.viewport, portal => this.navigateToExitPortal(portal));
    onHighlightChange(this.overlay, () => this.scheduleExitPortalsRefresh(this.lastPointerType !== "touch"));
    this.wireAnswers = new WireAnswers({
      view: this.viewport,
      readingLinks: options.readingLinks,
      referencesFor: link => this.moment ? [] : options.referencesFor?.(link) ?? [],
      onOpenReference: options.onOpenReference,
      following: () => !!this.getActivePath()?.exact,
      ride: (band, id, unseen) => this.goTo(id, band, unseen),
      hop: (end, band) => void this.hop(end, false, band),
      pointed: what => { if (this.pointed === null) this.options.onPoint?.(what); },
      lit: keys => {
        const same = keys === null ? this.litLines === null : this.litLines !== null && keys.length === this.litLines.size && keys.every(key => this.litLines!.has(key));
        if (same) return;
        this.litLines = keys && new Set(keys);
        this.drawConnections();
      },
      room: () => this.framePlaceForFrame(),
      layer: () => this.container.parentElement,
      container: this.container,
      overlay: this.overlay,
      scale: () => this.mapTransform.k,
      taken: () => {
        if (!this.holding) return;
        this.holding = null;
        this.setActiveHop(null);
        this.options.onHold?.(null);
      },
      roadWidth: () => this.stage?.things ? roadWidthOf(this.stage.things.busiest, this.options.state.tuning.localMap.roadWidth) : 2,
      enabled: () => this.isShown() && !this.container.parentElement?.hasAttribute("data-comparing"),
      dragging: () => this.runtime.isDragging || this.pinch !== null,
      moving: () => this.cameraMoving || !!this.stage?.move || !!this.mirrorMotion
    });
    this.viewport.style.cursor = "grab";
    this.bindItemEvents();
    this.bindPointerEvents();
    this.bindWheelEvents();
    this.viewport.addEventListener("pointerleave", this.handlePointerLeave);
    for (const type of HANDS_ON) this.viewport.addEventListener(type, this.onHands, { capture: true, passive: true });
    this.container.addEventListener("pointerover", this.handleCardAttention);
    this.container.addEventListener("pointerleave", this.handleCardAttention);
    this.container.addEventListener("focusin", this.handleCardAttention);
    this.container.addEventListener("focusout", this.handleCardAttention);
    document.addEventListener("visibilitychange", this.handleVisibilityChange);
    this.subscribeToStateChanges();
    this.bindLayerObserver();
    options.bindRowComparison?.(pair => this.showRowComparison(pair));
  }

  /** Whether the Local Map is the view the page shows: the map view in its 2D perspective. */
  isShown(): boolean {
    const { state } = this.options;
    return state.view === "map" && state.perspective === "2d";
  }

  /**
   * The map shown again after another view: an owed render runs now; otherwise the picture stands as it was and its
   * search/worker, paused while the map was hidden, goes on from where it stopped.
   */
  show(): void {
    if (this.renderOwed || !this.stage) {
      this.render();
      return;
    }
    resumeStageSearch(this, this.stage);
  }

  /** Pause or resume background layout work when the 2D Local Map is hidden behind another view or brought back. */
  setVisible(visible: boolean): void {
    if (visible) {
      this.show();
      return;
    }
    pauseStageSearch(this.stage);
  }

  /**
   * The toolbar above the map takes a status line or the path strip when it has
   * one, and the map layer below it moves down by that much. The picture must not
   * move with it: a status line is not a camera move. Whenever the layer's top
   * edge moves, the transform is shifted the other way by the same amount.
   */
  private bindLayerObserver(): void {
    const layer = this.container.parentElement;
    if (!layer || typeof ResizeObserver === "undefined") {
      return;
    }
    this.layerObserver = new ResizeObserver(() => this.keepContentPutWhenLayerMoves());
    this.layerObserver.observe(layer);
  }

  /** The map layer's top edge in the page, measured with its transform reset. */
  private measureLayerTop(): number {
    const layer = this.container.parentElement ?? this.viewport;
    return withTransformReset(this.container, () => layer.getBoundingClientRect().top);
  }

  private keepContentPutWhenLayerMoves(): void {
    this.moveFramePlace = null;
    if (!this.isShown()) return;
    const things = this.stage?.things, asFramed = !!things?.first && !!things.camera && sameCamera(this.mapTransform, things.camera);
    const top = this.measureLayerTop();
    if (this.layerTop !== null && top !== this.layerTop) {
      const dy = top - this.layerTop;
      const held = this.actedOnElement()?.getBoundingClientRect();
      // A new status/header may cover an identity that was visible before it grew. Keep ordinary anchors still,
      // but move that newly covered identity just below the new edge rather than preserving an invisible place.
      const uncover = dy > 0 && held && held.top - dy >= this.layerTop ? Math.max(0, top + 8 - (held.top - dy)) : 0;
      const shift = -dy + uncover;
      this.mapTransform = { ...this.mapTransform, y: this.mapTransform.y + shift };
      if (this.mapInitialTransform) {
        this.mapInitialTransform = { ...this.mapInitialTransform, y: this.mapInitialTransform.y + shift };
      }
      if (this.runtime.mapAnimationTarget) {
        this.runtime.mapAnimationTarget = { ...this.runtime.mapAnimationTarget, y: this.runtime.mapAnimationTarget.y + shift };
      }
      this.updateMapTransform();
    }
    this.layerTop = top;
    if (this.reading && this.stage && this.readingViewportSize) {
      const view = this.viewport.getBoundingClientRect(), before = this.readingViewportSize;
      // A path/status strip moves the layer but is not a window resize. Keep that picture put, including its text.
      if (view.width !== before.width || window.innerHeight !== before.windowHeight) {
        if (things) {
          // A first view that nobody has moved or pressed in is made again for the new window: a phone turned on its side
          // has another room for names. Any other stays where it is, and its edges learn the new frame.
          this.rememberViewport();
          if (asFramed) { this.prepareArrival(); this.render(); }
          else this.updateMapTransform();
          return;
        }
        const target = this.readingFrameTarget;
        const subject = target?.nodeId ?? this.subject?.id ?? this.pins.entries.at(-1)?.nodeId;
        const card = subject ? `.node-card[data-id="${CSS.escape(subject)}"]` : null;
        const selector = target?.symbol ? this.lineOf(target.nodeId, target.symbol) : card;
        // A layout improvement can move the camera to keep its subject still. Remember who owns the reading frame;
        // neither the responsive rectangle nor the old transform can reliably reconstruct that intent afterwards.
        const centered = !!target;
        this.rememberViewport();
        refreshReadingGeometry(this, this.stage, () => undefined);
        if (this.getActivePath() && !this.mapUserAdjusted) this.fitMapToPath();
        else if (centered && selector) { this.focusRequest = selector; this.settleArrival(); }
      }
    }
  }

  /**
   * Subscribes to localMapState changes for reactive updates.
   * Renders a new explicit path without modifying independent exploration pins.
   */
  private subscribeToStateChanges(): void {
    this.stateUnsubscribe = this.localMapState.subscribe((state, prevState) => {
      // When activePath changes, trigger full re-render for path-mode layout
      if (state.activePath !== prevState.activePath) {
        // Defer render to avoid recursive updates
        cancelAnimationFrame(this.pendingRender);
        this.pendingRender = requestAnimationFrame(() => this.render());
        return;
      }

    });
  }

  /**
   * Cleanup method to unsubscribe from state store.
   * Should be called when the controller is disposed.
   */
  dispose(): void {
    this.comparison?.close();
    cancelAnimationFrame(this.cameraFrame);
    this.cameraFrame = 0;
    cancelAnimationFrame(this.portalRefreshFrame);
    this.portalRefreshFrame = 0;
    this.cachedViewOrigin = null;
    this.reading?.dispose();
    cancelAnimationFrame(this.pendingRender);
    cancelAnimationFrame(this.connectionRedrawFrame);
    this.connectionRedrawFrame = 0;
    this.moveFramePlace = null;
    this.viewport.removeEventListener("pointerleave", this.handlePointerLeave);
    for (const type of HANDS_ON) this.viewport.removeEventListener(type, this.onHands, { capture: true });
    this.container.removeEventListener("pointerover", this.handleCardAttention);
    this.container.removeEventListener("pointerleave", this.handleCardAttention);
    this.container.removeEventListener("focusin", this.handleCardAttention);
    this.container.removeEventListener("focusout", this.handleCardAttention);
    document.removeEventListener("visibilitychange", this.handleVisibilityChange);
    if (this.stateUnsubscribe) {
      this.stateUnsubscribe();
      this.stateUnsubscribe = null;
    }
    this.layerObserver?.disconnect();
    this.layerObserver = null;
    this.clearBusyDirectory();
    this.disposeItemEvents();
    this.exitPortals.dispose();
    this.dropStage();
  }

  private pendingDirectoryToggleFrame = 0;
  private pendingDirectoryToggleTimer = 0;
  private busyDirectoryHandle: HTMLElement | null = null;

  /**
   * Run a folder open/close action with immediate non-blocking busy feedback:
   * marks the clicked folder handle `aria-busy="true"` (CSS delays the chevron spinner
   * by 100 ms so instant folders never flicker) and yields 1 animation frame ONLY when
   * estimated work is non-trivial so the UI never freezes silently before first paint.
   */
  requestDirectoryToggle(directory: string, action: () => void): void {
    this.clearBusyDirectory();
    const sel = `.local-directory-closed[data-directory="${CSS.escape(directory)}"] .local-directory-handle, .local-directory-label[data-directory="${CSS.escape(directory)}"] .local-directory-handle`;
    const handle = this.container.querySelector<HTMLElement>(sel);
    const closedInfo = this.stage?.closed.get(directory);
    const mountedCards = this.stage?.wrappers.size ?? 0;
    const isFlow = this.arrangement === "flow";
    const heavy = Boolean(
      (closedInfo && closedInfo.files > 25)
      || (isFlow && mountedCards + (closedInfo?.files ?? 0) > 30)
    );
    if (handle) {
      handle.classList.add("is-busy");
      handle.setAttribute("aria-busy", "true");
      this.busyDirectoryHandle = handle;
    }
    if (!heavy) {
      action();
      this.clearBusyDirectory();
      return;
    }
    // Yield one paint (rAF → macrotask) so the compositor commits `.is-busy` before heavy DOM work starts.
    this.container.dataset.directoryBusy = "true";
    this.pendingDirectoryToggleFrame = requestAnimationFrame(() => {
      this.pendingDirectoryToggleFrame = 0;
      this.pendingDirectoryToggleTimer = window.setTimeout(() => {
        this.pendingDirectoryToggleTimer = 0;
        action();
        this.clearBusyDirectory();
      }, 0);
    });
  }

  private clearBusyDirectory(): void {
    delete this.container.dataset.directoryBusy;
    if (this.pendingDirectoryToggleFrame) {
      cancelAnimationFrame(this.pendingDirectoryToggleFrame);
      this.pendingDirectoryToggleFrame = 0;
    }
    if (this.pendingDirectoryToggleTimer) {
      window.clearTimeout(this.pendingDirectoryToggleTimer);
      this.pendingDirectoryToggleTimer = 0;
    }
    if (this.busyDirectoryHandle) {
      this.busyDirectoryHandle.classList.remove("is-busy");
      this.busyDirectoryHandle.removeAttribute("aria-busy");
      this.busyDirectoryHandle = null;
    }
  }

  /** Pan the 2D viewport by `(dx, dy)` screen pixels (keyboard / gamepad navigation). */
  panBy(dx: number, dy: number): void {
    if (!this.isShown() || (!dx && !dy)) return;
    this.beginCameraGesture();
    this.wholeFitPose = null;
    this.cancelInertia();
    this.runtime.mapUserAdjusted = true;
    this.mapTransform = { ...this.mapTransform, x: this.mapTransform.x + dx, y: this.mapTransform.y + dy };
    this.updateMapTransform();
    this.drawConnections();
  }

  /**
   * One step of a gamepad's cross, the arrow keys' own walk: from a card to a wire, from a wire along it to the card at
   * its end (wire-answers.ts). With nothing of the picture focused the first step only takes up the walk, at the file
   * last asked about. False when there is no walk to take, or none that way.
   */
  walk(dx: -1 | 0 | 1, dy: -1 | 0 | 1): boolean {
    if (!this.isShown()) return false;
    const at = document.activeElement;
    if (at && this.viewport.contains(at) && at.matches(".node-card, .thing-folder, .wire-band")) {
      const key = dx ? (dx > 0 ? "ArrowRight" : "ArrowLeft") : dy > 0 ? "ArrowDown" : "ArrowUp";
      return !at.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
    }
    const asked = this.pins.entries.at(-1)?.nodeId ?? this.subject?.id;
    const card = asked ? this.container.querySelector<HTMLElement>(thingCard(asked)) : null;
    card?.focus({ preventScroll: true });
    return !!card;
  }

  /** Zoom the 2D viewport by `factor` around the unobstructed frame center (keyboard / gamepad navigation). */
  zoomByFactor(factor: number): void {
    if (!this.isShown() || !(factor > 0) || factor === 1) return;
    this.beginCameraGesture();
    this.wholeFitPose = null;
    this.cancelInertia();
    this.runtime.mapUserAdjusted = true;
    this.zoomsByHand();
    const frame = this.frameRect();
    const viewRect = this.viewport.getBoundingClientRect();
    const cx = frame.left - viewRect.left + frame.width / 2;
    const cy = frame.top - viewRect.top + frame.height / 2;
    const { x, y, k } = this.mapTransform;
    const floor = this.runtime.zoomFloor ?? 0.05;
    const nextK = Math.max(floor, Math.min(CLOSEST_SCALE, k * factor));
    if (nextK === k) return;
    const ratio = nextK / k;
    this.mapTransform = { x: cx - (cx - x) * ratio, y: cy - (cy - y) * ratio, k: nextK };
    this.updateMapTransform();
    this.drawConnections();
  }

  /**
   * Gently nudge the active subject, newest pin, or opened folder back inside the unobstructed frame
   * after an async Worker refinement shifts cards, yielding immediately if the user moved the camera manually.
   */
  keepTargetInFrame(id: string): void {
    if (!this.isShown() || this.runtime.mapUserAdjusted || this.runtime.isDragging || this.runtime.mapAnimationTarget) return;
    const target = this.stage?.wrappers.get(id)
      ?? this.stage?.labels.get(id)
      ?? this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(id)}"]`);
    if (!target) return;
    const rect = target.getBoundingClientRect();
    if (!rect.width && !rect.height) return;
    const frame = this.frameRect();
    const pad = 16;
    const innerLeft = frame.left + pad, innerRight = frame.left + frame.width - pad;
    const innerTop = frame.top + pad, innerBottom = frame.top + frame.height - pad;
    let dx = 0, dy = 0;
    if (rect.right < innerLeft || rect.left > innerRight) {
      dx = (frame.left + frame.width / 2) - (rect.left + rect.width / 2);
    } else if (rect.left < frame.left) {
      dx = innerLeft - rect.left;
    } else if (rect.right > frame.left + frame.width && rect.width <= frame.width - pad * 2) {
      dx = innerRight - rect.right;
    }
    if (rect.bottom < innerTop || rect.top > innerBottom) {
      dy = (frame.top + frame.height / 2) - (rect.top + rect.height / 2);
    } else if (rect.top < frame.top) {
      dy = innerTop - rect.top;
    } else if (rect.bottom > frame.top + frame.height && rect.height <= frame.height - pad * 2) {
      dy = innerBottom - rect.bottom;
    }
    if (Math.hypot(dx, dy) < 8) return;
    const next: MapTransform = { ...this.mapTransform, x: this.mapTransform.x + dx, y: this.mapTransform.y + dy };
    animateMapTransformFn(this.runtime, next, () => this.updateMapTransform(), !prefersReducedMotion());
  }

  /** Lets the branch picture's stage go, ending any move it runs; its elements are the container's to clear. */
  dropStage(): void {
    if (!this.stage) return;
    dropStage(this.stage);
    this.stage = null;
  }

  /** A shared place replaces the old scene. Neither a path's borrowed camera nor a familiar card is an anchor. */
  prepareArrival(): void {
    this.beginCameraGesture();
    this.dropStage();
    this.explorationCamera = null;
    this.renderedPath = false;
    this.mapUserAdjusted = false;
  }

  /**
   * Triggers a full re-render of the Local Map view, while the map is the view shown;
   * otherwise the render is owed and {@link show} runs it when the map is shown again.
   */
  render(): void {
    this.comparison?.close();
    this.viewport.dataset.scanFiles = String((this.moment?.graph ?? this.options.graphData).stats.nodes);
    cancelAnimationFrame(this.pendingRender);
    this.pendingRender = 0;
    this.moveFramePlace = null;
    if (!this.isShown()) {
      this.renderOwed = true;
      return;
    }
    this.renderOwed = false;
    this.standFlat();
    this.leaveFolders();
    // Apply pending toolbar displacement before capturing the visible subject.
    this.keepContentPutWhenLayerMoves();
    const path = this.localMapState.getState().activePath, pressed = this.freshPress()?.thing;
    this.drawScene();
    // A path left by a press on one of its cards keeps that card under the pointer; left any other way, the view before it returns.
    if (!path && pressed !== undefined && this.stage?.things?.places.has(pressed)) this.explorationCamera = null;
    if (!path && this.explorationCamera) {
      stopCamera(this.runtime);
      this.mapTransform = { ...this.explorationCamera.transform };
      const layerTop = this.measureLayerTop();
      this.mapTransform.y += this.explorationCamera.layerTop - layerTop;
      const before = this.explorationCamera.things, now = this.stage?.things;
      if (before && now) {
        // Things stand where they stood; one that came or went on the way moved only the corner they are counted from.
        this.mapTransform.x += (now.origin.left - before.origin.left) * this.mapTransform.k * (now.mirrored ? -1 : 1);
        this.mapTransform.y += (now.origin.top - before.origin.top) * this.mapTransform.k;
        now.camera = { ...this.mapTransform };
      }
      this.mapInitialTransform = this.explorationCamera.initial;
      this.mapUserAdjusted = this.explorationCamera.userAdjusted;
      this.mapHasInitialFit = true;
      this.layerTop = layerTop;
      this.updateMapTransform();
      this.drawConnections();
      if (this.stage) this.stage.preserveRestoredCamera = true;
      this.explorationCamera = null;
    }
    this.renderedPath = !!path;
  }

  /** Draw every scope through the same branch stage while owning its camera and render lifecycle. */
  private drawScene(): void {
    const { state } = this.options, graphData = this.graph;
    const tuning = state.tuning.localMap;
    this.rememberViewport();
    this.container.style.setProperty("--local-column-gap", `${tuning.columnGap}px`);
    this.container.style.setProperty("--hover-dim-symbols", String(tuning.hoverDimSymbols));
    this.container.style.setProperty("--hover-dim-connections", String(tuning.hoverDimConnections));

    this.currentSubgraph = null;
    this.branches = null;
    this.closedDirectoryHover = null;
    this.container.classList.remove("symbol-hover-active");
    this.overlay.classList.remove("symbol-hover-active");
    this.clearAnchors();
    const path = this.getActivePath();
    // A path borrows the view, not the exploration's camera or retained arrangement.
    const opening = !this.stage;
    const keepStage = this.stage?.root.parentElement === this.container
      && this.stage.root.classList.contains("path-mode") === !!path;
    if (!keepStage) {
      this.reading?.reset();
      this.dropStage();
      this.previousTops = null;
      this.container.innerHTML = "";
      this.contentRoot = null;
    }

    if (!graphData.nodes.length) {
      this.renderEmpty("No files in this graph.");
      return;
    }

    if (!this.mapUserAdjusted) {
      this.mapHasInitialFit = false;
      this.mapInitialTransform = null;
    }
    const centeredId = this.subject?.id ?? null;
    if (opening || centeredId !== this.lastCenteredNodeId) {
      this.cutStep = null;
      this.mapHasInitialFit = false;
      this.mapUserAdjusted = false;
      this.lastCenteredNodeId = centeredId;
      this.mapInitialTransform = null;
      this.lastInteracted = centeredId;
      this.lastInteractedSymbol = null;
      // Replacing an unpinned subject (e.g. clicking a relationship menu item or pressing Browser Back with 0 pins and
      // 0 open directories) starts a fresh arrival and must produce the canonical, history-independent layout rather
      // than biasing the new subject's candidate order with the departing subject's previousTops.
      if (this.pins.entries.length === 0 && this.openDirectories.size === 0) {
        this.previousTops = null;
      }
    }

    const root = keepStage ? this.stage!.root : document.createElement("div");
    if (!keepStage) {
      root.className = "local-layout";
      this.container.append(root);
    }
    this.contentRoot = root;
    const stage = this.stage ?? (this.stage = createStage(root, refining => this.options.onRefiningChange?.(refining)));
    // Every full render applies the effective reading direction synchronously before branches and fit measure the page;
    // Mirror Turn animations run only on in-place applyReads() calls when the scene itself stays put.
    const layer = this.container.parentElement;
    if (layer) {
      this.mirrorMotion?.end();
      writeReads(layer, effectiveReads(this.options.state));
    }
    // What was held before a path stands where it stood when the path is left.
    if (!keepStage && !path && this.explorationCamera) stage.things = this.explorationCamera.things;
    if (!this.holdsThings) this.openedHere.clear();
    if (!(this.holdsThings ? renderThings(this, stage) : renderBranches(this, stage))) {
      this.dropStage();
      this.previousTops = null;
      this.contentRoot = null;
      this.renderEmpty("No files match the current filters.");
      return;
    }
    this.heldBefore = new Set(this.asked.entries.map(pin => pin.nodeId));
    this.applyHistoryEmphasis();
    // On an initial root or single-directory landing (no subject, pins, or path), populate `cutStep` so off-screen
    // items immediately advertise their edge cut count (`> N`) and let the reader pan directly to them (2026-12-01).
    if (path) {
      this.cutStep = null;
    } else if (!this.subject && this.pins.entries.length === 0 && this.openDirectories.size <= 1 && !this.cutStep && !this.stage?.move) {
      const initialDir = this.openDirectories.size === 1 ? [...this.openDirectories][0] : "";
      const opened = this.stepProduced(initialDir);
      if (opened) this.cutStep = { step: initialDir, cards: opened.cards };
    }
    if (path) this.fitMapToPath();
    else if (this.mapHasInitialFit || this.explorationCamera) this.updateMapTransform();
    else if (this.stage?.turned && this.foldersAsLeft()) this.frameTurnedPicture();
    else this.fitMapToContent();
    this.sayCut();
    this.scheduleConnectionRedraw();
  }

  /** Whether every connection among the files of the opened folders is asked for (Show connections). */
  get showsEverything(): boolean {
    return isShowConnectionsEnabled(this.options.state.showConnections, "2d");
  }

  /** What is asked: the pins, with the file arrived at while it holds no pin of its own. */
  get asked(): PinSet {
    const { subject, pins } = this;
    if (!subject || pins.entries.some(pin => pin.nodeId === subject.id)) return pins;
    if (this.askedWith?.pins !== pins || this.askedWith.subject !== subject.id) {
      this.askedWith = { pins, subject: subject.id, asked: retainFile(pins, subject.id) };
    }
    return this.askedWith.asked;
  }
  private askedWith: { pins: PinSet; subject: string; asked: PinSet } | null = null;

  /** Whether something is held, so that the picture is what it touches: a file pinned or arrived at, or a name open. */
  get holdsThings(): boolean {
    return !this.getActivePath() && (this.asked.entries.length > 0 || this.openSheets.size > 0);
  }

  /** The folders shown whole beside what is held: those opened there, once something was. */
  get openFolders(): OpenDirectories {
    const standing = this.options.state.standingDirectories ?? NO_OPEN_DIRECTORIES;
    return this.pins.entries.length ? standing : new Set([...standing].filter(directory => this.openedHere.has(directory)));
  }
  private readonly openedHere = new Set<string>();

  /** The scan's own name, for the folder that has no path. */
  get rootLabel(): string {
    return this.options.rootName || ".";
  }

  /** Open a name into what it is made of, or close it with everything opened from it. */
  toggleSheet(key: string): void {
    const fileOf = (id: string): ExplorerNodePayload | undefined => this.graph.nodes.find(node => node.id === id);
    const above = this.openSheets.has(key) ? null : alreadyOpen(key, fileOf);
    if (above !== null) { flashThing(this, above); return; }
    this.takeTheView();
    const next = toggled(this.openSheets, key);
    this.openSheets.clear();
    for (const each of next) this.openSheets.add(each);
    const change = this.captureHeldChange();
    this.render();
    change.afterRender();
    this.options.onSheetsChange();
  }

  /** The held files whose many quiet names, which nothing uses, were asked for. */
  readonly quietShown = new Set<string>();

  /** Bring a held file's quiet names out in columns, or put them back to their count. */
  toggleQuiet(file: string): void {
    this.takeTheView();
    if (!this.quietShown.delete(file)) this.quietShown.add(file);
    const change = this.captureHeldChange();
    this.render();
    change.afterRender();
  }

  /** Where a symbol is read on the map: its row on its file's card. */
  private lineOf(nodeId: string, symbol: string): string {
    return `.node-card[data-id="${CSS.escape(nodeId)}"] [data-key="${CSS.escape(nameHere(this.options.nodesById.get(nodeId), symbol) ?? symbol)}"]`;
  }

  /** Bring a folder out whole, or put it back with every folder opened out of it. */
  toggleFolder(directory: string): void {
    const open = this.openFolders.has(directory), out = this.stage?.things?.out;
    this.openedHere.add(directory);
    this.requestDirectoryToggle(directory, () => open ? this.options.onCloseDirectory(...out ? withThoseOut(out, directory) : [directory]) : this.options.onOpenDirectory(directory));
  }

  /** What the last press on the map landed on, for the picture it brings about; taken once. */
  private press: { press: Press; at: number } | null = null;
  /** What a file's, or one of its names', author wrote of it, for its card; nothing at a past moment, whose words are not kept. */
  aboutOf(node: ExplorerNodePayload, symbol?: string): string | undefined {
    return this.moment ? undefined : this.reading?.aboutOf(node, symbol);
  }

  /** The last press, while it is recent enough to be what brings the next picture about. */
  private freshPress(): Press | null {
    return this.press && performance.now() - this.press.at < 1000 ? this.press.press : null;
  }

  /** Take the press that brought about the picture now drawn, if one did. */
  takePress(): Press | null {
    const press = this.freshPress();
    this.press = null;
    return press;
  }

  /** The open part of the window for the map, in screen pixels, and where the camera's own (0, 0) lies in it. */
  screenFrame(): { left: number; top: number; width: number; height: number; originX: number; originY: number } {
    const place = this.framePlace(), view = this.viewport.getBoundingClientRect(), originX = view.left + place.left, originY = view.top + place.top;
    // What stands over the left of the window covers a picture as a wall would: until January 1, 2027 the panel of the file one came to lay over half of what that file uses.
    const clear = insetCornerFrame(place, this.cornerPanelRect({ left: originX, top: originY }));
    return { left: originX + clear.insetLeft, top: originY + clear.insetTop, width: clear.width, height: clear.height, originX, originY };
  }

  /** Put the camera where the held picture needs it; that picture frames itself, so nothing else does. */
  placeCamera(camera: MapTransform): void {
    this.cancelInertia();
    stopCamera(this.runtime);
    this.mapTransform = { ...camera };
    this.mapInitialTransform = { ...camera };
    this.mapHasInitialFit = true;
    this.mapUserAdjusted = true;
    this.updateMapTransform();
  }

  /** The element a thing of the picture stands in. */
  stageWrapper(id: string): HTMLElement | undefined {
    return this.stage?.wrappers.get(id);
  }

  /** One kind of picture gives way to the other: what was lit and drawn for the pointer goes with it. */
  forgetHover(): void {
    this.flowHover = this.closedDirectoryHover = this.activeHopId = this.pointed = null;
    this.applyFlowHover(false);
    clearConnections(this.runtime);
  }

  /** What the pointer or the keyboard is on in the held picture. */
  private pointed: Attention | null = null;
  /** What was pressed: its light stays while the pointer goes elsewhere, until the same press, a press beside it, or Escape. */
  private holding: Attention | null = null;
  /** What the picture is lit for: what is pointed at, or else what the panel is about. */
  get attention(): Attention | null {
    return this.pointed ?? this.holding;
  }
  /** The lines the wire's panel holds lit, by their keys. */
  litLines: ReadonlySet<string> | null = null;
  private attend(next: Attention | null): void {
    if (next?.thing === this.pointed?.thing && next?.key === this.pointed?.key) return;
    this.pointed = next;
    this.options.onPoint?.(next && (this.subjectOf(next) ?? { directory: originOf(next.thing) }));
    this.drawConnections();
  }

  /** The file, and the name in it, that a place in the picture stands for; a folder's line stands for its file. */
  private subjectOf({ thing: standing, key }: Attention): PanelSubject | null {
    const sheet = this.stage?.things?.sheets.get(standing);
    if (sheet) return key !== null && sheet.parts.some(line => line.key === key) ? { file: sheet.home.id, symbol: null, part: key } : null;
    const thing = originOf(standing), node = this.nodeOf(thing);
    if (node) return { file: thing, symbol: key !== null && key !== NAME && (key === INTERNAL_SYMBOL || !!node.publicSymbols?.includes(key)) ? key : null };
    return key !== null && this.nodeOf(key) ? { file: key, symbol: null } : null;
  }

  /** Hold the light where it is pressed, and move nothing. The same press lets it go; null lets go of whatever is held. */
  hold(next: Attention | null): void {
    const same = next !== null && this.holding !== null && next.thing === this.holding.thing && next.key === this.holding.key;
    this.wireAnswers.close();
    if (!this.stage?.things) {
      const file = next && this.options.nodesById.has(next.thing) ? next.thing : null, lets = same || file === null;
      this.holding = lets ? null : next;
      this.setActiveHop(lets ? null : file);
      this.markHeld();
    } else {
      this.holding = same ? null : next;
      this.drawConnections();
    }
    this.options.onHold?.(this.holding && this.subjectOf(this.holding));
  }

  /** What was last followed, and where its name led. A large scan takes some tenths of a second to answer, so a name is followed when it is pressed, and not when it is passed over. */
  private lastFollowed: { name: string; part: FollowedPart | null } | null = null;
  /** A line of an open sheet, or a public name that is a part of another, with everywhere its name goes on; null for any other, and at a moment of the history. */
  followed({ file, symbol, part }: PanelSubject): FollowedPart | null {
    const files = this.moment ? undefined : this.options.scanned, fileOf = (id: string): ExplorerNodePayload | undefined => this.options.nodesById.get(id), node = fileOf(file);
    if (!files || !node || part === undefined && symbol === null) return null;
    const name = JSON.stringify([file, symbol, part]);
    if (this.lastFollowed?.name === name) return this.lastFollowed.part;
    const line = part === undefined ? lineOfName(node, symbol!, fileOf) : { sheet: sheetOf(sheetOfLine(part), fileOf), key: part };
    this.lastFollowed = { name, part: line?.sheet ? followedPart(line.sheet, line.key, files, fileOf) : null };
    return this.lastFollowed.part;
  }
  /** Where the name attended to leads, if it is the one held. */
  followedAt(at: Attention): FollowedPart | null {
    const subject = at.key !== null && this.holding?.thing === at.thing && this.holding.key === at.key ? this.subjectOf(at) : null;
    return subject && this.followed(subject);
  }
  /** The sheets that were opened together to show every place of one name, and the name; the same press closes them. */
  private broughtOut: { name: string; sheets: readonly string[] } | null = null;
  /** Whether every place of this name was brought out, and nothing of it closed since. */
  showsAll({ key }: FollowedPart): boolean {
    return this.broughtOut?.name === key && this.broughtOut.sheets.every(sheet => this.openSheets.has(sheet));
  }
  /** The places that were asked for all at once, for the picture that brings them out; taken once. */
  private allAsked: readonly AlikePart[] | null = null;
  /** Take the places whose picture this is, if a press asked for all of them, and what their name was followed from. */
  takeAllAsked(): { from: Attention | null; places: readonly AlikePart[] } | null {
    const places = this.allAsked;
    this.allAsked = null;
    return places && { from: this.holding, places };
  }
  /** Open the names that the nearest places of this one are parts of, all at once, or close those that this opened. The light stays where it is, and the view steps back as far as shows them all. */
  toggleAll(part: FollowedPart): void {
    const things = this.stage?.things, shown = this.showsAll(part);
    if (!things) return;
    const places = part.alike.slice(0, AT_ONCE), sheets = shown ? this.broughtOut!.sheets : [...new Set(places.filter(each => !openLine(each, things)).map(each => sheetOfLine(each.key)))];
    this.allAsked = shown ? null : places;
    // It was pressed in the panel: nothing on the map is under the hand.
    this.press = null;
    this.broughtOut = shown ? null : { name: part.key, sheets };
    this.takeTheView();
    for (const sheet of sheets) if (shown) this.openSheets.delete(sheet); else this.openSheets.add(sheet);
    const change = this.captureHeldChange();
    this.render();
    change.afterRender();
    this.options.onSheetsChange();
    this.options.onHold?.(this.holding && this.subjectOf(this.holding));
  }
  /** Go to a place where the same name stands: open the name it is a part of, where that is not open, and hold the light on it. */
  goToPart(part: AlikePart): void {
    const here = (): Attention | null => this.stage?.things ? openLine(part, this.stage.things) : null;
    this.press = null;
    if (!here()) this.toggleSheet(sheetOfLine(part.key));
    const at = here();
    if (!at) return;
    this.holding = null;
    this.hold(at);
    const line = this.stageWrapper(at.thing)?.querySelector(`[data-key="${CSS.escape(at.key!)}"]`);
    if (line && !this.stage?.move) flashLine(this, line);
  }

  /** How far down the picture a file stands, as a card or as a line of its folder; null where it does not. */
  heightOf(file: string): number | null {
    const element = this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(file)}"]`) ?? this.container.querySelector<HTMLElement>(`.thing-folder [data-key="${CSS.escape(file)}"]`);
    return element ? element.getBoundingClientRect().top : null;
  }

  /** What the light is held on wears a ring among what is held, and its button says that it is pressed. */
  markHeld(): void {
    const at = this.holding, card = at && (this.stageWrapper(at.thing) ?? this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(at.thing)}"]`));
    const mark = at && (at.key === null ? card?.querySelector<HTMLElement>(".node-title") : card?.querySelector<HTMLElement>(`:is([data-key="${CSS.escape(at.key)}"], .symbol-row[data-symbol="${CSS.escape(at.key)}"])`));
    for (const element of this.container.querySelectorAll(".thing-holding")) if (element !== mark) element.classList.remove("thing-holding");
    if (this.stage?.things) mark?.classList.add("thing-holding");
    const button = mark?.matches("button") ? mark : mark?.querySelector(".symbol-label, .local-file-name");
    for (const element of this.container.querySelectorAll('[aria-pressed="true"]:is(.symbol-label, .local-file-name, .thing-row)')) if (element !== button) element.setAttribute("aria-pressed", "false");
    button?.setAttribute("aria-pressed", "true");
  }

  /** After the picture changed: the light goes on where its file or name stands now, and is let go where it stands no longer. */
  keepHold(): void {
    if (!this.holding || this.stageWrapper(this.holding.thing)) return;
    const subject = this.subjectOf(this.holding), stands = subject && this.standsAt(subject.file, subject.symbol), thing = stands && thingOf(stands);
    if (thing === null) { this.holding = null; this.options.onHold?.(null); }
    else this.holding = { thing, key: stands!.dataset.key ?? null };
  }

  /** Let go of the light, if it is held. */
  letGo(): void {
    if (this.holding) this.hold(null);
  }

  /** Light the line to one far end of what is held, alone; null gives the whole of its light back. */
  lightEnd(end: { file: string; symbol: string | null; side: "uses" | "usedBy" } | null): void {
    const held = this.holding && this.subjectOf(this.holding);
    if (!held) return;
    this.wireAnswers.lightLines(end && (edge => {
      const [near, far] = end.side === "uses" ? ["source", "target"] as const : ["target", "source"] as const;
      const is = (which: "source" | "target", file: string, symbol: string | null): boolean => edge[`${which}Id`] === file && (symbol === null || (edge[`${which}Symbol`] ?? (which === "source" ? INTERNAL_SYMBOL : null)) === symbol);
      return is(near, held.file, held.symbol) && is(far, end.file, end.symbol);
    }));
    if (!end) this.drawConnections();
  }

  /** Where a file or a name of it stands in the picture: its line on the card, its card's name, or its line in a folder's list. */
  private standsAt(file: string, symbol: string | null): HTMLElement | null {
    const card = this.stageWrapper(file), line = symbol === null ? null : card?.querySelector<HTMLElement>(`[data-key="${CSS.escape(symbol)}"]`);
    return line ?? card?.querySelector<HTMLElement>(".node-title") ?? this.container.querySelector<HTMLElement>(`.thing-folder [data-key="${CSS.escape(file)}"]`);
  }

  /** What is pressed on the map for a file or a name of it. */
  buttonOf(file: string, symbol: string | null): HTMLElement | null {
    const line = this.standsAt(file, symbol) ?? this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(file)}"]`);
    return line?.matches("button") ? line : line?.querySelector<HTMLElement>(".symbol-label, .local-file-name") ?? null;
  }

  /** Where on the screen a file or a name of it stands. */
  spotOf(file: string, symbol: string | null): { x: number; y: number } | null {
    const box = this.standsAt(file, symbol)?.getBoundingClientRect();
    return box?.width ? { x: box.left + Math.min(box.width / 2, 40), y: box.top + box.height / 2 } : null;
  }

  /** What is about to be pinned or let go from elsewhere, such as the small panel, keeps its place on the screen as if it had been pressed itself. */
  keepPlace(file: string, symbol: string | null): void {
    const line = this.standsAt(file, symbol), thing = line && thingOf(line);
    if (!line || thing === null) return;
    const box = line.getBoundingClientRect();
    this.press = { press: { thing, key: line.dataset.key ?? null, control: "", left: box.left, top: box.top, across: 0, down: 0, name: JSON.stringify(["panel", file, symbol]) }, at: performance.now() };
  }

  /** Go to the far end of a line: ride there where it is out of view, pin it, and hold the light on it. The way back pins only what the picture no longer has. */
  async hop(end: { file: string; symbol: string | null; side: "uses" | "usedBy" }, back = false, band = this.wireAnswers.bandTo(end.file)): Promise<void> {
    const { file, symbol } = end;
    const mine = ++this.hops;
    this.wireAnswers.lightLines(null);
    const stands = (): HTMLElement | null => this.standsAt(file, symbol);
    const card = stands()?.closest<HTMLElement>(".thing-card");
    if (card) {
      this.goTo(thingOf(card)!, band, true);
      const ease = this.runtime.mapEase;
      while (ease && this.runtime.mapEase === ease) await new Promise(requestAnimationFrame);
      if (mine !== this.hops) return;
    }
    // A line of a folder's list stands for a file, and for none of its names; nor does a card that folds the name away.
    const line = stands(), had = back && line !== null && (symbol === null || !this.stage?.things || line.dataset.key === symbol);
    // An empty place cannot be held itself. It stands beside what names it, which is held in its stead where it does not stand yet.
    const [holds, name] = isMissing(file) ? [card ? null : this.holding && this.subjectOf(this.holding)?.file, null] : [file, symbol];
    if (!had && holds && !this.isPinned(holds, name ?? "*")) {
      this.keepPlace(holds, name);
      this.options.onPressPin(holds, name ?? "*");
    }
    this.holding = null;
    this.hold(had && line.closest(".thing-folder") ? { thing: thingOf(line)!, key: file } : { thing: file, key: symbol });
  }

  /** The line whose words are pinned open. */
  get heldLine(): string | null {
    return this.wireAnswers.held;
  }

  /** How the cards stand: by folder while nothing is asked, in reading order once a file, a path or everything is. */
  get arrangement(): CardArrangement {
    return this.getActivePath() || this.showsEverything || this.asked.entries.length ? "flow" : "structure";
  }

  /** Effective card id driving hover or click-held hop-by-hop connection highlighting. */
  private activeCardFocus(): string | null {
    return this.flowHover ?? this.activeHopId;
  }

  /** Sets or clears card-body hop focus without moving cards or changing pins. */
  private setActiveHop(cardId: string | null): void {
    const next = cardId && this.branches?.subgraph.nodes.some(node => node.id === cardId) ? cardId : null;
    if (next === this.activeHopId) return;
    this.activeHopId = next;
    this.applyFlowHover(true);
  }

  /** Refreshes 2D connection visibility in place (`Show Connections` toggle) with zero layout reflow. */
  refreshConnections(): void {
    if (!this.isShown()) return;
    this.drawConnections();
  }

  /**
   * Card-level hover, in every picture: the card the pointer is over, or the card holding keyboard focus, as the
   * pointer moves between elements and focus between controls. The cards are built afresh by every render, so the
   * map's container listens for them all. The focus a mouse press leaves on a button is not attention: a card whose
   * pin was just released would keep its wires after the pointer had gone.
   */
  private readonly handleCardAttention = (event: Event): void => {
    if (event.type === "pointerover" && !this.lastPointerMove) return;
    if (this.stage?.things) {
      const leaves = event.type === "pointerleave" || event.type === "focusout";
      const over = leaves ? (event as FocusEvent).relatedTarget : event.target;
      const on = over instanceof Element && this.container.contains(over) ? over : null, thing = on && thingOf(on);
      if (event.type === "focusin" && !(on)?.matches(":focus-visible")) return;
      const key = on?.closest<HTMLElement>("[data-key]")?.dataset.key ?? null;
      this.attend(thing === null ? null : { thing, key });
      return;
    }
    if (event.type === "focusin" || event.type === "focusout") {
      const attended = this.focusAttended;
      this.focusAttended = event.type === "focusin" && (event.target as Element).matches(":focus-visible");
      if (!attended && !this.focusAttended) return;
    }
    const leaving = event.type === "pointerleave" || event.type === "focusout";
    const target = leaving ? (event as FocusEvent).relatedTarget : event.target;
    const inside = target instanceof Element && this.container.contains(target) ? target : null;
    const card = inside?.closest<HTMLElement>(".node-card");
    const closedBox = inside?.closest<HTMLElement>(".local-directory-closed[data-directory]");
    const id = this.branches && !this.getActivePath() ? card?.dataset.id ?? null : null;
    const closedDir = !this.getActivePath() ? closedBox?.dataset.directory ?? null : null;
    const changedFolder = closedDir !== this.closedDirectoryHover;
    const changedCard = id !== this.flowHover;
    if (changedFolder || changedCard) this.options.onPoint?.(id !== null ? { file: id, symbol: null } : closedDir !== null ? { directory: closedDir } : null);
    this.closedDirectoryHover = closedDir;
    if (changedCard) {
      this.flowHover = id;
      this.applyFlowHover(true);
    }
    // At rest both kinds of wires are refreshed in one pass when moving between a file and a folder.
    if (changedFolder && !(changedCard && !this.showsEverything)) this.refreshClosedDirectoryConduits();
  };

  /**
   * The whole picture moves under a still pointer: the card that was pointed at has left it, one that comes to lie
   * there was not pointed at, and the pointer points again when it moves. A card holding the keyboard's focus keeps it.
   */
  private leavePointer(): void {
    this.lastPointerMove = null;
    if (this.focusAttended) return;
    if (this.pointed || this.flowHover !== null || this.closedDirectoryHover !== null) this.options.onPoint?.(null);
    this.pointed = null;
    this.flowHover = null;
    this.closedDirectoryHover = null;
    this.applyFlowHover(true);
  }

  /**
   * Lights the partners of the card under the pointer, or of the one whose body was clicked, and fades the rest. Its
   * drawn wires light, its undrawn ones are drawn for as long as it is pointed at, and the pins' other wires stay as a
   * faint trail. Nothing moves. A hovered symbol row's own highlight outranks it.
   */
  private applyFlowHover(refreshWires = true): void {
    if (this.stage?.things) return;
    const branches = this.branches;
    if (this.activeHopId && (!branches || this.getActivePath() || !branches.subgraph.nodes.some(node => node.id === this.activeHopId))) {
      this.activeHopId = null;
    }
    const id = this.activeCardFocus();
    const hoverLinks = branches ? (branches.unshownPairs.length ? [...branches.subgraph.links, ...branches.unshownPairs] : branches.subgraph.links) : [];
    const lit = id && branches && !this.getActivePath() ? flowNeighbours(hoverLinks, new Set(branches.subgraph.nodes.map(node => node.id)), id) : null;
    const on = lit !== null;
    const pinnedIds = new Set(this.pins.entries.map(pin => pin.nodeId));
    const wasActive = this.container.classList.contains("flow-hover") || this.container.querySelector(".hop-focused") !== null;
    if (!on && !wasActive) {
      if (refreshWires && branches?.structure) refreshHoverWires(this.connectionsContext());
      return;
    }
    this.container.classList.toggle("flow-hover", on);
    this.overlay.classList.toggle("flow-hover", on);
    // In a folder's grid a card that reaches closed folders alone has no unshown pair, and its lines still come and go.
    if (refreshWires && (branches?.structure || branches?.unshownPairs.length)) refreshHoverWires(this.connectionsContext());
    for (const path of this.overlay.querySelectorAll<SVGElement>(".connection-path, .wire-band")) {
      const src = path.dataset.sourceId ?? "";
      const tgt = path.dataset.targetId ?? "";
      const direct = on && (src === id || tgt === id);
      const trail = on && !direct && pinnedIds.size > 0 && (pinnedIds.has(src) || pinnedIds.has(tgt));
      path.classList.toggle("flow-lit", direct);
      path.classList.toggle("hop-trail", trail);
    }
    for (const card of this.container.querySelectorAll<HTMLElement>(".node-card")) {
      const cardId = card.dataset.id ?? "";
      const isLit = !!lit?.has(cardId);
      card.classList.toggle("flow-lit", isLit);
      card.classList.toggle("hop-focused", this.activeHopId !== null && cardId === this.activeHopId);
      card.classList.toggle("hop-trail-card", on && !isLit && pinnedIds.has(cardId));
    }
    if (!branches?.structure && this.runtime.wires?.conduitElements.size) {
      let litConduits = 0;
      for (const [key, el] of this.runtime.wires.conduitElements) {
        const matchesDir = this.closedDirectoryHover !== null && key.includes(`"dir",${JSON.stringify(this.closedDirectoryHover)}`);
        const matchesFile = id !== null && key.includes(`"file",${JSON.stringify(id)}`);
        const litConduit = matchesDir || matchesFile;
        el.classList.toggle("conduit-lit", litConduit);
        if (litConduit) litConduits++;
      }
      this.runtime.wires.conduitsGroup.classList.toggle("conduit-hover-active", litConduits > 0);
    }
    this.lightConduitDestinations();
    syncWireFlowPulses(this.overlay);
    this.scheduleExitPortalsRefresh(this.lastPointerType !== "touch");
  }

  /** Shared context passed to `drawConnections` and targeted conduit refreshes. */
  private connectionsContext() {
    const { filters } = this.options.state;
    const pinned = this.pins.entries.length
      ? [...new Set(this.pins.entries.map(pin => pin.nodeId))].sort().join("\0")
      : "";
    const everything = this.showsEverything;
    return {
      runtime: this.runtime,
      state: this.options.state,
      svgNamespace: this.svgNamespace,
      getAnchor: (nodeId: string, columnRole: ColumnRole, direction: "inbound" | "outbound", symbol?: string) => this.getAnchor(nodeId, columnRole, direction, symbol),
      measureLayoutExtents: () => this.measureLayoutExtents(),
      onLayoutExtents: (extents: LayoutExtents | null) => this.applyLayoutExtents(extents),
      branches: this.branches ?? undefined,
      activePath: this.getActivePath(),
      graph: this.graph,
      includeNode: (node: ExplorerNodePayload) => this.shouldIncludeNode(node),
      includeSignature: `${filters.showCode === false ? 0 : 1}:${filters.showTests ? 1 : 0}:${filters.showAssets ? 1 : 0}:${filters.showDocs === false ? 0 : 1}:${filters.showUnsupported === false ? 0 : 1}:${this.subject?.id ?? ""}:${pinned}`,
      hoveredClosedDirectory: this.closedDirectoryHover,
      everything,
      hoverId: everything ? null : this.activeCardFocus(),
      activeHopId: this.activeHopId
    };
  }

  /** Fast closed-directory conduit refresh on closed-box hover/focus without re-measuring file wires. */
  private refreshClosedDirectoryConduits(): void {
    if (this.mirrorMotion?.holdsWires || !this.isShown()) return;
    refreshDirectoryConduits(this.connectionsContext());
    this.lightConduitDestinations();
  }

  /** A lit line reaches an undimmed destination, even when that destination is a folded folder. */
  private lightConduitDestinations(): void {
    const reached = new Set<string>();
    if (this.container.classList.contains("flow-hover")) {
      for (const path of this.overlay.querySelectorAll<SVGElement>(".directory-conduit.conduit-lit")) {
        const { fromEntity, toEntity } = path.dataset;
        if (fromEntity) reached.add(fromEntity);
        if (toEntity) reached.add(toEntity);
      }
    }
    for (const folder of this.container.querySelectorAll<HTMLElement>(".local-directory-closed[data-directory]")) {
      folder.classList.toggle("flow-lit", reached.has(`dir:${folder.dataset.directory}`));
    }
  }

  /** Redraws all SVG connection lines between symbol anchors in the current subgraph. */
  drawConnections(): void {
    if (this.connectionRedrawFrame) {
      cancelAnimationFrame(this.connectionRedrawFrame);
      this.connectionRedrawFrame = 0;
    }
    this.layouts++;
    // While the picture's plane turns, a measurement of the page is not the layout's: the wires wait for its rest.
    if (this.mirrorMotion?.holdsWires) return;
    this.standFlat();
    this.drawWires();
    this.restand();
  }

  private drawWires(): void {
    const { things, pose } = this.stage ?? {};
    if (things && pose) {
      drawPicture(this, this.stage!);
      this.applyLayoutExtents({ content: this.pictureBounds(pose), focus: null, wall: this.wallBounds(pose) });
      if (!this.stage!.move) {
        this.options.onBackwardConnections?.(Number(this.overlay.dataset.backwardConnections ?? "0"));
        this.options.onUnshownConnections?.(Number(this.overlay.dataset.unshownConnections ?? "0"));
      }
      this.wireAnswers.redrawn();
      // Held a moment after the pointer leaves a card, so that it can reach the button at the edge.
      this.refreshExitPortals(this.lastPointerType !== "touch");
      return;
    }
    const backward = drawConnections(this.connectionsContext());
    // A transient crossing during rearrangement is not a reason to leave 2D, nor a move a reason to let the cue go out and
    // light again: the frames of a move report nothing, and its final frame reports the picture it arrived at (2026-11-15).
    if (!this.stage?.move) {
      this.options.onBackwardConnections?.(backward);
      this.options.onUnshownConnections?.(Number(this.overlay.dataset.unshownConnections ?? "0"));
    }
    if (this.activeCardFocus()) this.applyFlowHover(false);
    else {
      this.applyFlowHover(false);
      syncWireFlowPulses(this.overlay);
    }
    this.wireAnswers.redrawn();
    this.refreshExitPortals(false);
    // The picture at rest says its cut again from its cards as now drawn; a move's frames wait for its end.
    if (!this.stage?.move) this.sayCut();
  }

  /**
   * Collects actively focused wire endpoints in visual unscaled layer coordinates (already reflecting
   * mirroring) so off-screen partners can be projected onto border exit portals.
   */
  private collectFocusedPortalWires(): { source: "none" | "path" | "hover"; wires: FocusedWireEndpoint[] } {
    const branches = this.branches;
    if (!branches) return { source: "none", wires: [] };

    // A finger has no hover: when the latest input is touch, skip ephemeral hover portal sources so an explicit
    // FROM/TO path portal is never cleared mid-tap by a stale mouse hover left behind on a symbol or card (2026-12-15).
    const allowHover = this.lastPointerType !== "touch";
    const hasSymbolHover = allowHover && this.overlay.classList.contains("symbol-hover-active");
    const things = this.stage?.things, pointed = things && this.attention && !things.sheets.has(this.attention.thing) ? this.attention.thing : null;
    const hasFlowHover = allowHover && (pointed !== null || this.overlay.classList.contains("flow-hover") && !!this.activeCardFocus());
    const activePath = this.getActivePath();
    const hasPath = !!activePath && activePath.nodeIds.length >= 2;
    // Fast exit before touching layout (`getBoundingClientRect` / `framePlace`) when nothing is focused.
    if (!hasSymbolHover && !hasFlowHover && !hasPath) return { source: "none", wires: [] };

    const viewRect = this.viewport.getBoundingClientRect();
    const place = this.framePlaceForFrame();
    const originX = viewRect.left + place.left;
    const originY = viewRect.top + place.top;
    const { x: tx, y: ty, k } = this.mapTransform;
    const scale = k || 1;

    const cardBoundsCache = new Map<string, Bounds | null>();
    const boundsOf = (id: string): Bounds | null => {
      if (cardBoundsCache.has(id)) return cardBoundsCache.get(id)!;
      const card = this.container.querySelector<HTMLElement>(thingCard(id));
      if (!card) { cardBoundsCache.set(id, null); return null; }
      const rect = card.getBoundingClientRect();
      if (!rect.width && !rect.height) { cardBoundsCache.set(id, null); return null; }
      const left = (rect.left - originX - tx) / scale;
      const top = (rect.top - originY - ty) / scale;
      const width = rect.width / scale;
      const height = rect.height / scale;
      const bounds: Bounds = { left, top, right: left + width, bottom: top + height, width, height };
      cardBoundsCache.set(id, bounds);
      return bounds;
    };

    const centerOf = (bounds: Bounds): { x: number; y: number } => ({
      x: bounds.left + bounds.width / 2,
      y: bounds.top + bounds.height / 2
    });
    const names = wireNames(branches.subgraph.nodes);
    const nameOf = (id: string): string => names.get(id) ?? this.nodeOf(id)?.name ?? id.split("/").pop() ?? id;

    const wires: FocusedWireEndpoint[] = [];
    const pushPair = (providerId: string, consumerId: string, onlyFromId?: string): void => {
      if (!providerId || !consumerId || providerId === consumerId) return;
      const providerBounds = boundsOf(providerId);
      const consumerBounds = boundsOf(consumerId);
      if (!providerBounds || !consumerBounds) return;
      const providerCenter = centerOf(providerBounds);
      const consumerCenter = centerOf(consumerBounds);
      if (!onlyFromId || onlyFromId === providerId) {
        wires.push({
          from: providerCenter,
          to: consumerCenter,
          role: "uses",
          partnerId: consumerId,
          partnerName: nameOf(consumerId),
          partnerBounds: consumerBounds,
          originBounds: providerBounds
        });
      }
      if (!onlyFromId || onlyFromId === consumerId) {
        wires.push({
          from: consumerCenter,
          to: providerCenter,
          role: "offers",
          partnerId: providerId,
          partnerName: nameOf(providerId),
          partnerBounds: providerBounds,
          originBounds: consumerBounds
        });
      }
    };

    // 1. Symbol / returning-lace / Wire-Answers highlight
    if (hasSymbolHover) {
      const seen = new Set<string>();
      this.overlay.querySelectorAll<SVGElement>(".connection-path.connection-highlighted:not(.bundle-run):not(.self-loop)").forEach(path => {
        const consumerId = path.dataset.sourceId;
        const providerId = path.dataset.targetId;
        if (!consumerId || !providerId || consumerId === providerId) return;
        const pairKey = `${providerId}\0${consumerId}`;
        if (seen.has(pairKey)) return;
        seen.add(pairKey);
        pushPair(providerId, consumerId);
      });
      return { source: wires.length ? "hover" : "none", wires };
    }

    // 2. Flow / Structure card hover, keyboard focus, or card-body hop focus
    if (hasFlowHover) {
      const focusedId = pointed ?? this.activeCardFocus()!;
      const seen = new Set<string>();
      const hoverLinks = things ? things.lines.flatMap(({ from, to }) => this.stage!.wrappers.get(from === pointed ? to : from)?.classList.contains("thing--reached") ? [{ sourceId: to, targetId: from }] : []) : branches.unshownPairs.length
        ? [...branches.subgraph.links, ...branches.unshownPairs]
        : branches.subgraph.links;
      for (const edge of hoverLinks) {
        if (edge.sourceId !== focusedId && edge.targetId !== focusedId) continue;
        const pairKey = `${edge.targetId}\0${edge.sourceId}`;
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        pushPair(edge.targetId, edge.sourceId, focusedId);
      }
      return { source: wires.length ? "hover" : "none", wires };
    }

    // 3. Explicit FROM/TO active path
    if (hasPath) {
      const adjacent = new Set<string>();
      for (let i = 0; i < activePath.nodeIds.length - 1; i++) {
        adjacent.add(`${activePath.nodeIds[i]}\0${activePath.nodeIds[i + 1]}`);
        adjacent.add(`${activePath.nodeIds[i + 1]}\0${activePath.nodeIds[i]}`);
      }
      const seen = new Set<string>();
      for (const edge of branches.subgraph.links) {
        if (!adjacent.has(`${edge.sourceId}\0${edge.targetId}`)) continue;
        const pairKey = `${edge.targetId}\0${edge.sourceId}`;
        if (seen.has(pairKey)) continue;
        seen.add(pairKey);
        pushPair(edge.targetId, edge.sourceId);
      }
      return { source: wires.length ? "path" : "none", wires };
    }

    return { source: "none", wires: [] };
  }

  /** Coalesces hover/focus portal updates onto the next animation frame to avoid synchronous forced layout during pointer entry. */
  private scheduleExitPortalsRefresh(allowSticky: boolean): void {
    this.portalRefreshAllowSticky = this.portalRefreshAllowSticky || allowSticky;
    if (this.portalRefreshFrame) return;
    this.portalRefreshFrame = requestAnimationFrame(() => {
      this.portalRefreshFrame = 0;
      const sticky = this.portalRefreshAllowSticky;
      this.portalRefreshAllowSticky = false;
      this.refreshExitPortals(sticky);
    });
  }

  /** Rebuilds focused wire candidates and projects off-screen border portals. */
  private refreshExitPortals(allowSticky: boolean): void {
    if (this.portalRefreshFrame) {
      cancelAnimationFrame(this.portalRefreshFrame);
      this.portalRefreshFrame = 0;
      this.portalRefreshAllowSticky = false;
    }
    const previousSource = this.portalSource;
    if (!this.isShown() || !this.branches || this.isDragging) {
      this.portalSource = "none";
      this.portalWires = [];
      if (previousSource !== "none") this.exitPortals.clear();
      return;
    }
    const { source, wires } = this.collectFocusedPortalWires();
    // A finger has no hover: touch-compatibility `mouseenter` after a tap must never spawn ephemeral hover portals
    // (which would otherwise land over the tapped card near the viewport border). Explicit path portals still render.
    if (source === "hover" && this.lastPointerType === "touch") {
      this.portalSource = "none";
      this.portalWires = [];
      if (previousSource !== "none") this.exitPortals.clear();
      return;
    }
    this.portalSource = source;
    this.portalWires = wires;
    if (source === "none") {
      if (previousSource === "none") return;
      this.exitPortals.update([], this.framePlaceForFrame(), { sticky: allowSticky });
      return;
    }
    this.projectExitPortals();
  }

  /** Cheaply re-projects cached exit-portal rays on camera pan/zoom (O(1) no-op at rest). */
  private updateExitPortalsForCamera(place?: FramePlace): void {
    if (this.portalSource === "none") return;
    if (!this.isShown() || this.isDragging) {
      this.exitPortals.clear();
      return;
    }
    this.projectExitPortals(place);
  }

  /** Keep the edge control for a wire's other end clear of its answer and the cut counts. */
  private projectExitPortals(knownPlace?: FramePlace): void {
    const place = knownPlace ?? this.framePlaceForFrame();
    const viewOrigin = (this.stage?.move || this.cameraMoving) && this.cachedViewOrigin
      ? this.cachedViewOrigin
      : (() => {
        const rect = this.viewport.getBoundingClientRect();
        this.cachedViewOrigin = { left: rect.left, top: rect.top };
        return this.cachedViewOrigin;
      })();
    const originX = viewOrigin.left + place.left;
    const originY = viewOrigin.top + place.top;
    const obstacles: PortalRect[] = [];
    if (!this.cameraMoving && !this.stage?.move) {
      const counts = this.cutSigns.element.querySelectorAll<HTMLElement>(".map-cut-sign:not([hidden])");
      const help = document.getElementById("local-help-btn");
      for (const sign of [this.wireAnswers.panel, ...counts, help]) {
        if (!sign) continue;
        const rect = sign.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          obstacles.push({
            left: rect.left - originX,
            top: rect.top - originY,
            right: rect.right - originX,
            bottom: rect.bottom - originY
          });
        }
      }
    }
    // Ignore touch coordinates and pointers resting directly on an active/focused portal pill so a refresh
    // between pointerdown/touchstart and the synthetic click never drops the portal the user is activating.
    const pointer = this.pointerAt
      && this.lastPointerType !== "touch"
      && !this.exitPortals.element.matches(":hover")
      && !this.exitPortals.element.contains(document.activeElement)
      ? { x: this.pointerAt.x - originX, y: this.pointerAt.y - originY }
      : null;
    const portals = computeExitPortals({
      frame: place,
      transform: this.mapTransform,
      mirrored: false,
      wires: this.portalWires,
      obstacles,
      covers: place.under ? (this.options.bottomObstructions?.() ?? []).map(({ left, top, right, bottom }) => ({ left: left - originX, top: top - originY, right: right - originX, bottom: bottom - originY })) : [],
      pointer
    });
    this.exitPortals.update(portals, place, { sticky: false });
  }

  /** Take the camera to the card a wire leaves the frame for, along that wire. */
  private navigateToExitPortal(portal: ExitPortal): void {
    this.takeTheView();
    this.wholeFitPose = null;
    this.exitPortals.clear();
    if (this.getActivePath() && this.options.onPathPortal(portal.partnerId)) return;
    // The wire that leaves the frame here, lit where several reach the same card.
    const bands = [...this.overlay.querySelectorAll<SVGElement>(".wire-band:not(.run-band)")].filter(band => [band.dataset.sourceId, band.dataset.targetId].includes(portal.partnerId));
    this.goTo(portal.partnerId, bands.find(isLit) ?? bands[0]);
    const card = this.container.querySelector<HTMLElement>(thingCard(portal.partnerId));
    if (card) this.markNewcomer(card);
  }

  /** Applies or removes the `selected` / `local-focus` CSS classes on node cards to reflect the current selection. */
  highlightSelection(): void {
    const { state } = this.options;
    this.container.querySelectorAll<HTMLElement>(".node-card").forEach(element => {
      const id = element.dataset.id;
      if (!state.selectedNode || !id) {
        element.classList.remove("selected", "local-focus");
        return;
      }
      if (id === state.selectedNode.id) {
        element.classList.add("selected", "local-focus");
      } else {
        element.classList.remove("local-focus");
        element.classList.remove("selected");
      }
    });
  }

  /**
   * Highlights connections related to a hovered symbol by dimming unrelated elements.
   * Called when a symbol row gains hover focus.
   * 
   * Edge structure reminder:
   * - sourceId/sourceSymbol: the node+symbol where the edge originates (consuming side)
   * - targetId/targetSymbol: the node+symbol being referenced (providing side)
   * - For cross-file edges, one of sourceId/targetId is the center node
   * 
   * Symbol format note:
   * - Symbol rows store display names: "collectIdentifierUsage"
   * - Cross-file and self-loop edges store complete documented headings: "OracleEdge"
   * - The special "__internals__" symbol represents private implementation
   * Names keep their case, kind and overload distinctions throughout matching.
   * 
   * Special cases:
   * - Hovering "__internals__" isolates edges with no named symbol on that file,
   *   independently of which retained file currently has reading focus.
   */
  highlightSymbolConnections(nodeId: string, symbol: string): void {
    const { currentSubgraph, options } = this;
    if (!currentSubgraph || this.branches?.structure || this.stage?.things) return;

    clearSymbolHighlightDOM(this.container, this.overlay);

    // Update hover state in the state store (for reactive updates)
    this.localMapState.update(s => setHoveredSymbol(s, { nodeId, symbol }));

    // Compute the highlight using pure function
    const highlight = computeSymbolHighlight(currentSubgraph, nodeId, symbol);

    // Get dimming values from tuning config
    const dimSymbols = options.state.tuning.localMap?.hoverDimSymbols ?? 0.5;
    const dimConnections = options.state.tuning.localMap?.hoverDimConnections ?? 0.1;

    // Apply the highlight to the DOM
    applySymbolHighlight(
      this.container,
      this.overlay,
      highlight,
      dimSymbols,
      dimConnections
    );
  }

  /**
   * Clears symbol hover highlighting, restoring all elements to normal opacity.
   * Persistent pins remain; only transient attention is cleared.
   */
  clearSymbolHighlight(_force = false): void {
    if (this.stage?.things) return;
    // Clear hover state in the state store
    this.localMapState.update(s => setHoveredSymbol(s, null));

    // Clear the DOM highlight using pure function
    clearSymbolHighlightDOM(this.container, this.overlay);
    // A wire's pinned words keep their wire lit once another hover has ended.
    this.wireAnswers.relight();
  }

  /** What a pin's press leaves in place in 2D: the keyboard's focus on the thing pressed. Pin policy belongs to the application, and the picture frames itself. */
  capturePinChange(nodeId: string, symbol: string, nextSubjectId: string | null): LocalExplorationFrame {
    this.lastInteracted = nodeId;
    this.lastInteractedSymbol = symbol === "*" ? null : symbol;
    // A subject changed by a pin must not be mistaken for a direct choice that re-fits the camera.
    this.lastCenteredNodeId = nextSubjectId;
    const selector = symbol === "*"
      ? `.node-card[data-id="${CSS.escape(nodeId)}"] .node-title`
      : this.lineOf(nodeId, symbol);
    const focusSelector = symbol === "*"
      ? `.node-card[data-id="${CSS.escape(nodeId)}"] .local-file-pin`
      : `${selector} .local-symbol-pin`;
    return this.captureExplorationFrame(selector, focusSelector, ".local-file-name, .local-directory-closed__name, .empty-hint");
  }

  /** Whether `directory` is currently the sole opened directory on the canvas (no subject, pins, or reading files). */
  private isSoleOpenedDirectory(directory: string): boolean {
    return !this.subject && this.pins.entries.length === 0
      && this.openDirectories.size === 1 && this.openDirectories.has(directory);
  }

  /** Capture an opened directory's label or closed box before the application changes the opened set. */
  captureDirectoryChange(directory: string): LocalExplorationFrame {
    this.lastInteracted = directory;
    this.lastInteractedSymbol = null;
    const wasRootLanding = this.isShown() && !this.getActivePath() && !this.subject && this.pins.entries.length === 0
      && this.openDirectories.size === 0;
    const label = `.local-directory-label[data-directory="${CSS.escape(directory)}"]`;
    const closed = `.local-directory-closed[data-directory="${CSS.escape(directory)}"]`;
    // Priority-ordered selectors: prefer the new membrane label over any fading closed box in document order.
    const selector = [label, closed] as const;
    // What the directory is after the change takes the focus: its label's handle where it is drawn as a membrane, else its
    // box's (a closed directory's label is gone by then). In that order, since on opening the box it was stays in the page
    // while it fades, before the label in the document, and
    // the focus had stayed on it and been dropped with it (found 2026-11-15, on the keyboard's way to close what it opened).
    const focusSelector = [`${label} .local-directory-handle`, `${closed} .local-directory-handle`];
    const isSoleOpenedFromRoot = (): boolean => wasRootLanding
      && this.isSoleOpenedDirectory(directory)
      && !this.focusRequest
      && !!this.container.querySelector(label);
    const frame = this.captureExplorationFrame(selector, focusSelector, ".local-file-name, .local-directory-closed__name, .empty-hint", {
      skipAnchor: isSoleOpenedFromRoot
    });
    return { ...frame, afterRender: () => {
      const framed = frame.afterRender();
      const openedLabel = !!this.container.querySelector(label);
      // Every opening is a step whose newcomer is the opened directory, its handle's label drawn before or not: a
      // directory opened by the handle on its drawn label is a directory opened (the root's ruling, 2026-11-21; until
      // then only a label not drawn before was, and live-docs/history opened by its handle stood cut at the view's edge).
      if (openedLabel) this.stepNewcomer = directory;
      // When opening a directory from the visible root replaces the whole picture (no other items remain), pan smoothly
      // to its destination frame instead of pinning its left edge at its old root column offset over empty dark void (2026-12-01).
      if (isSoleOpenedFromRoot() && this.stage?.move) {
        const to = this.stage.move.to;
        const toBounds: Bounds = { left: 0, top: 0, right: to.pictureWidth, bottom: to.pictureHeight, width: to.pictureWidth, height: to.pictureHeight };
        const k = this.mapTransform.k;
        const frame = this.frameRect();
        const target = this.fromInsetFrame(computeFitTransform({ content: toBounds, focus: null }, frame, { maxScale: k }), frame);
        this.focusRequest = null;
        this.readingFrameTarget = null;
        this.mapHasInitialFit = true;
        this.mapUserAdjusted = true;
        this.mapInitialTransform = { ...target };
        this.animateCamera(target);
      }
      this.directoryArrivalPending = this.isShown();
      if (!this.stage?.move) this.settleArrival();
      return framed;
    } };
  }

  /**
   * The window and the frame that the picture is drawn for: a resize is told by them from a strip that opens or closes
   * above the map, and the farthest zoom is reckoned against the frame from the first drawing on.
   */
  private rememberViewport(): void {
    this.frameRect();
    this.readingViewportSize = { width: this.viewport.getBoundingClientRect().width, windowHeight: window.innerHeight };
  }

  /** Keep the opened identity through its unfolding, then recover usable space; a person's camera gesture cancels this. */
  settleArrival(): void {
    this.moveFramePlace = null;
    if (this.stage?.move || !this.isShown()) return;
    if (this.comparison?.reframe()) return;
    if (this.stage?.things) {
      // The held picture framed itself as it moved: only a request made of it from outside is owed.
      const element = this.focusRequest ? this.container.querySelector<HTMLElement>(this.focusRequest) : null;
      this.focusRequest = null;
      this.stepNewcomer = null;
      this.directoryArrivalPending = false;
      this.cutStep = null;
      if (element) this.showLine(element);
      return;
    }
    if (this.pathFramePending) {
      this.fitMapToPath();
      return;
    }
    if (this.pendingFit) {
      this.pendingFit = false;
      this.fitMapToContent();
      this.sayCut();
      return;
    }
    if (this.focusRequest) {
      const element = this.container.querySelector<HTMLElement>(this.focusRequest);
      this.focusRequest = null;
      this.stepNewcomer = null;
      this.directoryArrivalPending = false;
      if (element) this.focusElement(element);
      return;
    }
    const step = this.stepNewcomer, settle = this.directoryArrivalPending;
    this.stepNewcomer = null;
    this.directoryArrivalPending = false;
    if (step !== null && this.stage?.workerRefining) {
      this.workerRefiningStep = step;
    }
    // What the last step opened, measured again once the picture has settled, since the layout may have moved it.
    const cut = step ?? this.cutStep?.step;
    let opened = cut === undefined ? null : this.stepProduced(cut);
    if (!opened && !this.getActivePath() && !this.subject && this.pins.entries.length === 0 && this.openDirectories.size <= 1) {
      const initialDir = this.openDirectories.size === 1 ? [...this.openDirectories][0] : "";
      opened = this.stepProduced(initialDir);
      this.cutStep = opened ? { step: initialDir, cards: opened.cards } : null;
    } else {
      this.cutStep = cut !== undefined && opened ? { step: cut, cards: opened.cards } : null;
    }
    this.sayCut();
    if (settle || step !== null) this.settleFrame(settle, step);
  }

  /** Says at the frame's edges what of the last step's opening is cut. */
  private sayCut(knownPlace?: FramePlace): void {
    const on = this.isShown();
    // The cards counted are the step's as drawn now: measured again, in the picture's own units, once the picture has been
    // laid out since they were last measured and no move or turn is under way (a camera's move changes none of them).
    if (on && this.cutStep && this.cutMeasuredAt !== this.layouts && !this.stage?.move && !this.mirrorMotion) {
      const opened = this.stepProduced(this.cutStep.step);
      this.cutStep = opened ? { step: this.cutStep.step, cards: opened.cards } : null;
      this.cutMeasuredAt = this.layouts;
    }
    // What the controls watch, said on the map for whoever reads the page: the step's thing and how many cards it holds.
    const watched = this.cutStep ? `${this.cutStep.step}/` : null;
    if (watched === null) { delete this.container.dataset.cutOf; delete this.container.dataset.cutCards; }
    else if (this.container.dataset.cutOf !== watched || this.container.dataset.cutCards !== String(this.cutStep!.cards.length)) {
      this.container.dataset.cutOf = watched;
      this.container.dataset.cutCards = String(this.cutStep!.cards.length);
    }
    this.cutSigns.update(on ? this.cutStep?.cards ?? null : null, this.mapTransform, knownPlace ?? this.framePlaceForFrame());
  }

  /**
   * The camera's ease to a frame: its length grows with the distance (cameraEaseMs), the scale even in its logarithm, a
   * cut where the person prefers reduced motion. It moves as the camera's other animations do, through the runtime's
   * target, so that the person's input or another move ends it where it stands.
   */
  private easeCamera(next: MapTransform, frame: Frame, ride?: { ms: number; at: (moment: number) => MapTransform }): void {
    const runtime = this.runtime;
    if (sameCamera(runtime.mapAnimationTarget ?? this.mapTransform, next)) return;
    this.cancelInertia();
    stopCamera(runtime);
    if (prefersReducedMotion()) {
      this.mapTransform = { ...next };
      ride?.at(1);
      this.updateMapTransform();
      this.drawConnections();
      return;
    }
    const start = { ...this.mapTransform }, began = performance.now(), duration = ride?.ms ?? cameraEaseMs(start, next, frame);
    const ease = runtime.mapEase = { ride: Boolean(ride) };
    runtime.mapAnimationTarget = { ...next };
    const tick = (now: number): void => {
      const to = runtime.mapAnimationTarget;
      if (runtime.mapEase !== ease || !to) return;
      const t = Math.min(1, (now - began) / duration);
      this.mapTransform = ride && (t < 1 || sameCamera(to, next)) ? ride.at(t) : t >= 1 ? { ...to } : poseBetween(start, to, easeInOutCubic(t), frame);
      if (t >= 1) stopCamera(runtime);
      this.updateMapTransform();
      if (t < 1) runtime.mapAnimationFrame = requestAnimationFrame(tick);
      else this.drawConnections();
    };
    runtime.mapAnimationFrame = requestAnimationFrame(tick);
    this.watchCamera();
  }

  /** Take the camera to a thing of the picture, a file's twin included, and light it, or the line of it that is this file's, for a moment. */
  goToThing(id: string, file: string): void {
    const card = this.container.querySelector<HTMLElement>(thingCard(id)), line = card?.querySelector(`[data-key="${CSS.escape(file)}"]`);
    if (line) { flashLine(this, line); return; }
    this.goTo(id, undefined, true);
    flashThing(this, id);
  }

  /**
   * Take the camera to a card along one of its wires, as the wire is drawn (wire-ride.ts), or straight there where no
   * wire is given, at the person's own zoom. The card ends in the middle of the frame; one taller than the frame is
   * entered at its top, as a page is, unless the wire meets it further down. With `unseen`, a card wholly in view
   * already moves nothing.
   */
  private goTo(id: string, band?: SVGElement, unseen = false): void {
    const layer = this.container.parentElement, card = this.container.querySelector<HTMLElement>(thingCard(id));
    if (!layer || !card) return;
    const frame = this.frameRect(), start = this.toInsetFrame(this.mapTransform, frame), k = start.k || 1;
    const origin = layer.getBoundingClientRect(), box = card.getBoundingClientRect();
    const onMap = ({ x, y }: { x: number; y: number }): { x: number; y: number } => ({ x: (x - origin.left) / k, y: (y - origin.top) / k });
    const { x: left, y: top } = onMap(box), width = box.width / k, height = box.height / k;
    if (unseen && boundsInsideFrame({ left, top, right: left + width, bottom: top + height, width, height }, start, frame)) return;
    // The wire is read once: the picture may draw it again while the camera is on its way.
    const path = band as unknown as SVGGeometryElement | undefined, matrix = path?.getScreenCTM(), toEnd = id === band?.dataset.sourceId;
    const line = path && matrix ? lineOf(path.getTotalLength(), along => onMap(path.getPointAtLength(along).matrixTransform(matrix))) : null;
    const meets = line?.at(toEnd ? line.length : 0);
    const { horizontal, vertical } = framePadding(frame), tall = height * k > frame.height - 2 * vertical, entered = vertical - top * k;
    const end = {
      x: width * k > frame.width - 2 * horizontal ? horizontal - left * k : frame.width / 2 - (left + width / 2) * k,
      y: !tall ? frame.height / 2 - (top + height / 2) * k
        : meets && entered + meets.y * k > frame.height - vertical ? frame.height / 2 - meets.y * k : entered,
      k
    };
    const ride = line && rideAlong(line, toEnd, start, end, frame);
    this.wholeFitPose = null;
    this.mapHasInitialFit = true;
    this.mapUserAdjusted = true;
    this.easeCamera(this.fromInsetFrame(end, frame), frame, ride ? { ms: ride.ms, at: moment => {
      const { camera, point } = ride.at(moment);
      this.wireAnswers.standAt(point, moment >= 1);
      if (moment >= 1) this.keyboardFocusTarget = null;
      return this.fromInsetFrame(camera, frame);
    } } : undefined);
  }

  /** End the camera's ease where it stands. */
  private cancelEase(): void {
    if (!this.runtime.mapEase) return;
    stopCamera(this.runtime);
    this.watchCamera();
  }

  /** A pin or opening leaves path mode without restoring the former exploration camera. */
  clearPathForExploration(): void {
    this.explorationCamera = null;
    this.localMapState.update(s => ({ ...s, activePath: null }));
  }

  /** The view's visual half of an application-owned exploration transaction. */
  private captureExplorationFrame(
    selector: string | readonly string[],
    focusSelector: string | readonly string[],
    fallbackSelector: string,
    options?: { skipAnchor?: () => boolean }
  ): LocalExplorationFrame {
    this.readingFrameTarget = null;
    const leavingPath = !!this.localMapState.getState().activePath;
    const selectors = typeof selector === "string" ? [selector] : selector;
    const findAnchor = (): HTMLElement | null => selectors.map(each => this.container.querySelector<HTMLElement>(each)).find(found => found) ?? null;
    const before = this.isShown() ? findAnchor()?.getBoundingClientRect() : undefined;
    const keyboardFocus = this.container.contains(document.activeElement);
    const picture = this.captureHeldChange();
    return {
      leavingPath,
      afterRender: () => {
        const framed = picture.afterRender();
        const after = framed || options?.skipAnchor?.() ? undefined : findAnchor()?.getBoundingClientRect();
        if (before && after) {
          // An anchored action owns this arrival, including when leaving a path requested an incidental pending fit.
          this.focusRequest = null;
          this.readingFrameTarget = null;
          stopCamera(this.runtime);
          this.mapHasInitialFit = true;
          this.mapUserAdjusted = true;
          const top = this.viewport.getBoundingClientRect().top + this.framePlace().top;
          const heldTop = Math.max(before.top, top + 8);
          this.mapTransform = { ...this.mapTransform, x: this.mapTransform.x + before.left - after.left, y: this.mapTransform.y + heldTop - after.top };
          this.updateMapTransform();
          this.drawConnections();
        }
        // A picture that gave the focus back to the very button pressed is not overruled; what is on its way out has it no longer.
        const kept = [...this.stage?.wrappers.values() ?? []].some(wrapper => wrapper.contains(document.activeElement));
        if (keyboardFocus && !kept) {
          // Several selectors are tried in the order given; one selector takes its first match in the document.
          const element = [focusSelector].flat().map(each => this.container.querySelector<HTMLElement>(each)).find(found => found)
            ?? this.container.querySelector<HTMLElement>(fallbackSelector);
          element?.focus({ preventScroll: true });
        }
        return framed || !!(before && after);
      }
    };
  }

  /**
   * Any change of what is held, wherever it was pressed (a card, the tray, a menu): once drawn, a picture that turned
   * or stood whole is framed, and the answer says so, since nothing in it is then held still.
   */
  captureHeldChange(): Pick<LocalExplorationFrame, "afterRender"> {
    return {
      afterRender: () => {
        const framed = !!this.stage?.framed && this.isShown();
        if (framed && !this.stage?.things) this.frameTurnedPicture();
        return framed;
      }
    };
  }

  /** The folders now open, and how they are arranged; null where the picture is of what is held, or a path. */
  private get foldersOpen(): string | null {
    return this.holdsThings || this.getActivePath() ? null : [this.arrangement, ...[...this.openDirectories].sort()].join("\0");
  }
  /** The folders last drawn, and the camera each picture of folders had when it was left, so that it comes back as it was. */
  private foldersDrawn: string | null = null;
  private readonly foldersLeft = new Map<string, { camera: MapTransform; width: number; height: number }>();

  /** Keep the camera of the folder picture that gives way to another. */
  private leaveFolders(): void {
    const drawn = this.foldersDrawn;
    this.foldersDrawn = this.foldersOpen;
    if (drawn === null || drawn === this.foldersDrawn || !this.isShown()) return;
    const { width, height } = this.framePlace();
    this.foldersLeft.set(drawn, { camera: { ...(this.runtime.mapAnimationTarget ?? this.mapTransform) }, width, height });
  }

  /** The camera of the folders now open as it was when they were last left; null in another window, or for others. */
  private foldersAsLeft(): MapTransform | null {
    const left = this.foldersLeft.get(this.foldersOpen ?? ""), { width, height } = this.framePlace();
    return left && left.width === width && left.height === height ? left.camera : null;
  }

  /**
   * The first pin puts its answer in the place of the folders, and the last release brings the folders back. Each is a
   * whole new picture, so the camera frames it in the same move that lays it out: the answer whole and as large as it
   * fits, never smaller than the scale the person was at, and the folders exactly as they were left. A picture that
   * already stood whole stays whole ({@link keepWhole}).
   */
  private frameTurnedPicture(): void {
    const camera = this.mapTransform, frame = this.frameRect(), move = this.stage?.move;
    this.leavePointer();
    this.focusRequest = null;
    this.readingFrameTarget = null;
    this.mapHasInitialFit = true;
    this.mapUserAdjusted = true;
    let target = this.foldersAsLeft(), stands = false;
    // Folders given back stand where they were left; nothing in them is slid into view after.
    this.directoryArrivalPending = target === null;
    if (!target) {
      if (!this.stage?.turned || this.isWholeFitted()) return;
      const content = move ? this.pictureBounds(move.to) : this.measureLayoutExtents()?.content;
      if (!content) return;
      let next = wholeTransform(content, frame, this.readingReferenceScale);
      stands = next.k >= camera.k;
      if (!stands) {
        // Too large to show whole without shrinking what the person reads: what was pressed is held, moved only as far as
        // shows it whole with as many of the cards nearest it as fit, and the rest slides in.
        const pose = move?.to ?? this.stage?.pose, to = pose?.items.get(this.lastInteracted ?? "");
        const from = move && to && this.stage?.pose?.items.get(to.id);
        const held = from ? { x: camera.x + (from.left - to.left) * camera.k, y: camera.y + (from.top - to.top) * camera.k, k: camera.k } : camera;
        const nearest = pose && to ? [...pose.items.values()].sort((a, b) => gapBetween(b, to) - gapBetween(a, to)).map(item => this.itemBounds(item)) : [];
        next = settleTransform(content, holdAsked(this.toInsetFrame(held, frame), nearest, frame), frame);
      }
      target = this.fromInsetFrame(next, frame);
    }
    this.mapInitialTransform = { ...target };
    if (stands) this.wholeFitPose = this.mapInitialTransform;
    this.cancelInertia();
    stopCamera(this.runtime);
    if (move) move.camera = { from: { ...camera }, to: target };
    else {
      this.mapTransform = target;
      this.updateMapTransform();
      this.drawConnections();
    }
  }

  /** The bounds a picture will have once its cards stand, their rings included: what Fit measures when they do. */
  private pictureBounds(pose: Pose): Bounds {
    const { offsetLeft = 0, offsetTop = 0 } = this.contentRoot ?? {};
    const { pictureWidth: width, pictureHeight: height } = pose;
    return unionOf([{ left: offsetLeft, top: offsetTop, right: offsetLeft + width, bottom: offsetTop + height, width, height },
      ...[...pose.items.values()].map(item => this.itemBounds(item))])!;
  }

  /** The bounds of the outline round everything, where there is one. */
  private wallBounds(pose: Pose): Bounds | null {
    const { offsetLeft = 0, offsetTop = 0 } = this.contentRoot ?? {}, wall = wallOf(pose);
    return wall && { left: offsetLeft + wall.left, top: offsetTop + wall.top, right: offsetLeft + wall.right, bottom: offsetTop + wall.bottom, width: wall.right - wall.left, height: wall.bottom - wall.top };
  }

  /** A card's or a closed folder's bounds once it stands, its ring included, from the host's corner as the camera counts: a pose counts from the picture's own, a padding further in. */
  private itemBounds({ id, left, top, width, height }: PosedItem): Bounds {
    const { offsetLeft = 0, offsetTop = 0 } = this.contentRoot ?? {};
    const card = this.stage?.wrappers.get(id)?.querySelector(":scope > .node-card"), ring = card ? ringPad(card) : 0;
    return {
      left: offsetLeft + left - ring, top: offsetTop + top - ring, right: offsetLeft + left + width + ring, bottom: offsetTop + top + height + ring,
      width: width + 2 * ring, height: height + 2 * ring
    };
  }

  /**
   * A picture shown whole stays whole while pins come and go and a better arrangement is taken over, until the person
   * takes the camera: the camera for the picture given, kept as the one the next change starts from.
   */
  keepWhole(pose: Pose): MapTransform {
    const frame = this.frameRect();
    const next = this.fromInsetFrame(wholeTransform(this.pictureBounds(pose), frame, this.readingReferenceScale), frame);
    this.cancelInertia();
    stopCamera(this.runtime);
    this.mapInitialTransform = { ...next };
    this.wholeFitPose = this.mapInitialTransform;
    return next;
  }

  private actedOnElement(): HTMLElement | null {
    if (!this.lastInteracted) return null;
    const card = this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(this.lastInteracted)}"]`);
    return (this.lastInteractedSymbol ? this.container.querySelector<HTMLElement>(this.lineOf(this.lastInteracted, this.lastInteractedSymbol)) : null)
      ?? card?.querySelector<HTMLElement>(".node-title") ?? null;
  }

  /**
   * Sets the active path for path-mode rendering.
   * Path mode renders ONLY the nodes in the path as a linear chain,
   * without showing the full Dependencies/Dependents subgraphs of each node.
   * 
   * It uses the same directory-aware layout as exploration, while keeping
   * the exploration pins and camera available for Clear.
   * 
   * @param path - The path result containing nodeIds and symbols, or null to exit path mode
   */
  setActivePath(path: PathResult | null): void {
    this.comparison?.close();
    const previous = this.localMapState.getState().activePath;
    if (!path && !previous) {
      // Nothing to leave: the person's own pins and camera stay as they are.
      return;
    }
    if (path && !previous && this.stage && !this.renderedPath) {
      this.explorationCamera = {
        transform: { ...(this.runtime.mapAnimationTarget ?? this.mapTransform) },
        initial: this.mapInitialTransform ? { ...this.mapInitialTransform } : null,
        userAdjusted: this.mapUserAdjusted,
        layerTop: this.layerTop ?? this.measureLayerTop(),
        things: this.stage.things
      };
    }
    if (previous !== path) this.wireAnswers.close();
    this.pathFramePending = false;
    this.localMapState.update(s => setActivePathAction(s, path));
    
  }

  /**
   * Gets the current active path, or null if in exploration mode.
   */
  getActivePath(): PathResult | null {
    return this.localMapState.getState().activePath;
  }

  /**
   * Checks if a symbol is currently pinned.
   */
  isPinned(nodeId: string, symbol: string): boolean {
    return isExplorationPin(this.pins, nodeId, symbol) || isExplorationPin(this.pins, nodeId, "*");
  }

  /** Bring a retained file into reading position without changing the retained selections. */
  focusNode(nodeId: string, symbol?: string): void {
    this.lastInteracted = nodeId;
    this.lastInteractedSymbol = symbol ?? null;
    this.focusRequest = symbol ? this.lineOf(nodeId, symbol) : `.node-card[data-id="${CSS.escape(nodeId)}"]`;
    this.settleArrival();
  }

  /**
   * A folder arrived at from the World Map with its question (Tuning's Way Down, a trial of 2026-11-22): once the picture
   * has settled it is framed with the cards its lines reach, by the rule of Step's With Its Lines (camera-intent.ts's
   * `stepLinesFrame`): never closer than reading scale, never past the scale at which every name still reads, and where
   * that floor cannot hold it, entered at its start as a step enters it.
   */
  arriveWithLines(directory: string): void {
    this.focusRequest = null;
    this.readingFrameTarget = null;
    this.linesArrival = directory;
    this.stepNewcomer = directory;
    this.directoryArrivalPending = false;
    if (!this.stage?.move) this.settleArrival();
  }

  /** Bring a directory's label into reading position without opening or pinning anything. */
  focusDirectory(directory: string): void {
    const selector = `.local-directory-label[data-directory="${CSS.escape(directory)}"], .local-directory-closed[data-directory="${CSS.escape(directory)}"]`;
    const element = this.container.querySelector<HTMLElement>(selector);
    if (element) {
      this.lastInteracted = directory;
      this.lastInteractedSymbol = null;
      this.focusRequest = selector;
      // A search can open a folder larger than the frame on both axes. Its
      // label is already the place to enter. Pan with the unfolding cards
      // before they leave an empty view, then check the settled measurement.
      const box = this.stage?.move?.to.boxes.get(`directory\0${directory}`);
      if (box && element.classList.contains("local-directory-label")) {
        const frame = this.frameRect();
        const { horizontal, vertical } = framePadding(frame);
        if (box.right - box.left > frame.width - 2 * horizontal && box.bottom - box.top > frame.height - 2 * vertical) {
          const label = withTransformReset(this.container, origin => measureElementBounds(element, origin));
          if (label) this.animateCamera(this.fromInsetFrame({ x: horizontal - label.left, y: vertical - label.top, k: 1 }, frame));
        }
      }
      this.settleArrival();
    }
    else if (directory === "") this.fitMapToContent();
  }

  /** Lead the eye to a thing or a line asked for from outside the map: the least slide that shows it, at a size that reads. */
  private showLine(element: HTMLElement): void {
    if (this.mapTransform.k < READ_SCALE) this.focusElement(element);
    else flashLine(this, element);
  }

  private focusElement(element: HTMLElement): void {
    const nodeId = element.closest<HTMLElement>(".node-card")?.dataset.id;
    const symbol = element.closest<HTMLElement>(".symbol-row")?.dataset.symbol;
    this.readingFrameTarget = nodeId ? { nodeId, ...(symbol ? { symbol } : {}) } : null;
    this.cancelInertia();
    const frame = this.frameRect();
    let entry: { left: number; top: number } | undefined;
    const target = withTransformReset(this.container, origin => {
      const card = element.closest<HTMLElement>(".node-card");
      // An opened directory is framed by its whole box, centred where it fits and entered at its label where it does not;
      // framed by its label alone, a folder chosen in the search stood centred on its name with the half of the window
      // above it empty (blind playtest of 2026-11-21, `estate-directory-sonnet-medium-look-only`, shot 005).
      const band = element.classList.contains("local-directory-label") ? element.closest<HTMLElement>(".local-directory-band") : null;
      const across = (card ?? band ?? element).getBoundingClientRect();
      const whole = (band ?? element).getBoundingClientRect();
      // A tall file is entered at its name; a symbol is entered at its own row, however far down the file it lies.
      const vertical = !this.reading && element === card && whole.height > frame.height
        ? card.querySelector<HTMLElement>(".node-title")!.getBoundingClientRect() : whole;
      const left = across.left - origin.left, top = vertical.top - origin.top;
      // A directory no frame holds is entered as a step enters it: at its label and its first row.
      if (band) entry = this.directoryHead(element, band, origin);
      return { left, top, right: left + across.width, bottom: top + vertical.height, width: across.width, height: vertical.height };
    });
    let next = this.reading && element.classList.contains("node-card")
      ? cardReadingTransform(target, frame) : focusTransform(target, this.toInsetFrame(this.mapTransform, frame), frame, entry);
    if (this.reading && nodeId) this.readingReferenceScale = next.k;
    // A focus asked for on one thing (the pin tray, a search choice of a retained file) is the person's own frame.
    this.wholeFitPose = null;
    next = this.fromInsetFrame(next, frame);
    this.mapHasInitialFit = true;
    this.mapInitialTransform = { ...next };
    this.mapUserAdjusted = true;
    if (!sameCamera(this.runtime.mapAnimationTarget ?? this.mapTransform, next)) this.animateCamera(next);
  }

  /** Zooms the map in by 20%. */
  zoomIn(): void {
    this.takeTheView();
    this.wholeFitPose = null;
    this.pendingFit = false;
    this.readingFrameTarget = null;
    this.focusRequest = null;
    this.zoomsByHand();
    zoomByFactorFn(this.runtime, 1.2, () => this.updateMapTransform());
  }

  /** Zooms the map out by ~17%. */
  zoomOut(): void {
    this.takeTheView();
    this.wholeFitPose = null;
    this.pendingFit = false;
    this.readingFrameTarget = null;
    this.focusRequest = null;
    this.zoomsByHand();
    zoomByFactorFn(this.runtime, 1 / 1.2, () => this.updateMapTransform());
    this.keepWholeAtFloor();
  }

  /**
   * At the farthest zoom where the whole map is what sets it, the whole map stands in the frame (2026-12-04): a press of
   * Zoom Out zooms about the frame's middle, and a picture tall and narrow stood with its
   * foot below the frame at the farthest zoom though it fitted. The camera moves the least that brings the picture inside; a picture larger than the frame is left as it is.
   */
  private keepWholeAtFloor(): void {
    const floor = this.runtime.zoomFloor, bounds = this.contentBounds, frame = this.zoomFrame, { x, y, k } = this.mapTransform;
    if (floor === null || !bounds || !frame || !atScale(k, floor)) return;
    const across = (start: number, size: number, room: number, at: number): number =>
      size * k > room ? at : Math.min(Math.max(at, -start * k), room - (start + size) * k);
    const next = { x: across(bounds.left, bounds.width, frame.width, x), y: across(bounds.top, bounds.height, frame.height, y), k };
    if (next.x === x && next.y === y) return;
    this.mapTransform = next;
    this.updateMapTransform();
  }


  /**
   * Frames the picture again, as a first arrival would: the path's frame in path mode, else the content's. A fresh fit
   * rather than the stored one (2026-10-30), since the frame may have changed since, the reader opened over it or the
   * window resized, and the picture may have moved under the continuing search.
   */
  resetZoom(): void {
    this.takeTheView();
    // Reading size asked for is the person's frame, no longer the whole picture's.
    this.wholeFitPose = null;
    this.focusRequest = null;
    if (!this.runtime.contentRoot) {
      return;
    }
    const things = this.stage?.things;
    if (this.getActivePath()) this.fitMapToPath();
    else if (things) this.animateCamera(things.arrival());
    else this.fitMapToContent();
  }

  /** Return to reading size where the picture stands too small to be read, as after somebody has stepped back from it. */
  comeNear(): void {
    if (this.mapTransform.k < READ_SCALE) this.resetZoom();
  }

  /**
   * Writes which way the picture reads (the person's own setting, reading-direction.ts) on the map's layer, where the
   * stylesheet draws the reflection from. When it changes under a shown picture the card last acted on, else the
   * subject's, else the newest pin's, keeps its place and the others change sides round it; with none of them, the
   * picture is reflected about the middle of the view, so that what was on screen stays on screen. How it moves there is
   * Tuning's Mirror Turn (mirror-motion.ts), and a cut under reduced motion; the wires are drawn again as it comes to
   * rest, since they are laid out in the layout's own across and reflected with the cards.
   */
  applyReads(): void {
    const layer = this.container.parentElement;
    if (!layer) return;
    const reads = effectiveReads(this.options.state), mirrored = isMirrored(reads);
    // A full re-render is already queued (e.g. leaving or switching path mode): end any stale turn and let render()
    // write the new scene's reading direction cleanly rather than spinning the outgoing cards.
    if (this.pendingRender !== 0) {
      this.mirrorMotion?.end();
      return;
    }
    // Asked again for what the motion under way is already going to: nothing to do. A press while the picture still
    // moves: that motion ends at once where it was going, so that the picture is never left between its two states,
    // and this change starts from there.
    if (this.mirrorMotion?.toMirrored === mirrored) return;
    this.mirrorMotion?.end();
    // Coming to rest draws the wires, and the page, told their count, may ask for this again from inside that rest
    // (found by the second press's browser case, 2026-11-22: the asking started a motion, and the press that had ended
    // the first one started another over it from a picture already turning). Whatever motion stands now was started
    // from the state wanted, so there is nothing more to do.
    if (this.mirrorMotion) return;
    if (layer.hasAttribute(READS_ATTRIBUTE) === mirrored) return;
    const pairCenter = this.comparison?.centerX();
    this.comparison?.close();
    // A turn needs the settled position of the marked step, even when the two presses come together.
    if (this.getActivePath() && this.runtime.mapAnimationTarget) return;
    const root = this.isShown() ? this.contentRoot : null;
    if (!root) { writeReads(layer, reads); return; }
    const frame = this.frameRect(), rootRect = root.getBoundingClientRect();
    const newest = this.pins.entries.at(-1)?.nodeId;
    const candidate = this.actedOnElement()?.closest<HTMLElement>(".node-card")
      ?? root.querySelector<HTMLElement>(".node-card.local-focus")
      ?? (newest ? root.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(newest)}"]`) : null);
    const path = this.getActivePath();
    const held = path ? root.querySelector<HTMLElement>('[aria-current="step"]')?.closest<HTMLElement>(".node-card") ?? null
      : pairCenter === undefined ? candidate : null;
    const heldRect = held?.getBoundingClientRect();
    // Reflect a comparison about the pair, including any space reserved beside it for the controls.
    const holdAt = pairCenter ?? (heldRect ? heldRect.left + heldRect.width / 2 : frame.left + frame.width / 2);
    // The layout's own edge on the page: the root's box lies to its right as laid out and to its left mirrored.
    const rootEdge = mirrored ? rootRect.left : rootRect.right;
    const scale = this.mapTransform.k || 1;
    const axis = mirrorAxis(holdAt, rootEdge, this.mapTransform, !mirrored);
    const rootEdgeInLayer = (rootEdge - this.container.getBoundingClientRect().left) / scale;
    // A path reflects the visible pair across the frame. The marked card stays legible through the turn.
    const reflectAt = path ? mirrorAxis(frame.left + frame.width / 2, rootEdge, this.mapTransform, !mirrored) : axis;
    const rawTargetX = mirrored ? axis.mirroredX : axis.laidOutX;
    const reflectedX = mirrored ? reflectAt.mirroredX : reflectAt.laidOutX;
    const currentBounds = this.measureLayoutExtents()?.content ?? null;
    const targetX = currentBounds && pairCenter === undefined
      ? clampMirrorX(reflectedX, reflectedSpan(currentBounds, rootEdgeInLayer), scale, frame)
      : reflectedX;
    const glide = targetX - rawTargetX;
    const cameraAcross = (x: number): void => {
      const shift = x - this.mapTransform.x;
      this.mapTransform = { ...this.mapTransform, x };
      if (this.mapInitialTransform) this.mapInitialTransform = { ...this.mapInitialTransform, x: this.mapInitialTransform.x + shift };
      if (this.runtime.mapAnimationTarget) this.runtime.mapAnimationTarget = { ...this.runtime.mapAnimationTarget, x: this.runtime.mapAnimationTarget.x + shift };
      this.updateMapTransform();
    };
    this.mirrorMotion = runMirrorMotion({
      form: prefersReducedMotion() ? "cut" : "turn",
      toMirrored: mirrored, view: this.viewport, layer, overlay: this.overlay, held, holdAt, axis,
      rootEdgeInLayer,
      reach: Math.max(Math.abs(rootRect.left - holdAt), Math.abs(rootRect.right - holdAt)),
      glide,
      scale,
      cameraAcross,
      exchange: () => writeReads(layer, reads),
      settle: () => {
        writeReads(layer, reads);
        cameraAcross(targetX);
        this.measureLayoutExtents();
        // What the last step opened has changed sides with everything else: its cards are measured again, or the
        // cut's signs would go on counting where they lay (seen 2026-11-22: a sign at the right edge counting 32
        // while the directory went on to the left).
        if (this.cutStep) {
          const opened = this.stepProduced(this.cutStep.step);
          this.cutStep = opened ? { step: this.cutStep.step, cards: opened.cards } : null;
        }
        this.updateMapTransform();
        this.drawConnections();
        if (this.pathFramePending) this.fitMapToPath();
      },
      done: () => { this.mirrorMotion = null; }
    });
  }

  private canKeepWholeFit(): boolean {
    return this.isShown() && !this.getActivePath() && !this.options.state.compare;
  }

  /** Whether the whole picture is what the camera shows, and the person has not moved it since. */
  isWholeFitted(): boolean {
    return !!this.wholeFitPose && this.wholeFitPose === this.mapInitialTransform
      && this.canKeepWholeFit()
      && sameCamera(this.stage?.move?.camera?.to ?? this.runtime.mapAnimationTarget ?? this.mapTransform, this.wholeFitPose);
  }

  /**
   * Fit, the 3D map's first control in 2D: frames everything the map shows, with the camera's eased move, at reading
   * scale or smaller. Called while the layout moves (Show connections), it goes there with that move.
   */
  fitWhole(): void {
    this.wholeFitPose = null;
    if (!this.runtime.contentRoot) return;
    this.beginCameraGesture();
    if (this.comparison?.reframe()) return;
    const move = this.stage?.move;
    if (move) {
      move.camera = { from: { ...this.mapTransform }, to: this.keepWhole(move.to) };
      this.mapHasInitialFit = true;
    } else {
      this.fitMap((extents, frame) => wholeTransform(extents.content, frame, this.readingReferenceScale));
    }
    this.wholeFitPose = this.canKeepWholeFit() ? this.mapInitialTransform : null;
    this.mapUserAdjusted = true;
  }

  private cancelInertia(): void {
    cancelInertiaFn(this.runtime);
  }

  /** The SVG XML namespace URI used when creating connection path elements. */
  get svgNamespace(): string {
    return "http://www.w3.org/2000/svg";
  }

  /** Returns the `map-container` div that hosts node cards and columns. */
  getContainer(): HTMLDivElement {
    return this.container;
  }

  /** Returns the `map-connections` SVG overlay div used for drawing connection lines. */
  getOverlay(): HTMLDivElement {
    return this.overlay;
  }

  /** Returns the `view-map` scrollable viewport wrapper. */
  getViewport(): HTMLDivElement {
    return this.viewport;
  }

  /** Whether the user is currently dragging the map (pointer is down and moving). */
  get isDragging(): boolean {
    return this.runtime.isDragging;
  }

  /** @see isDragging */
  set isDragging(value: boolean) {
    this.runtime.isDragging = value;
  }

  /** Current pan/zoom transform `{ x, y, k }` applied to the viewport. */
  get mapTransform(): MapTransform {
    return this.runtime.mapTransform;
  }

  /** @see mapTransform */
  set mapTransform(transform: MapTransform) {
    this.runtime.mapTransform = transform;
  }

  /** The currently rendered disclosure, or `null` before the first render. */
  get currentSubgraph(): LocalSubgraph | null {
    return this.runtime.currentSubgraph;
  }

  /** @see currentSubgraph */
  set currentSubgraph(value: LocalSubgraph | null) {
    this.runtime.currentSubgraph = value;
  }

  /** The `id` of the node most recently placed in the center column, used to avoid redundant renders. */
  get lastCenteredNodeId(): string | null {
    return this.runtime.lastCenteredNodeId;
  }

  /** @see lastCenteredNodeId */
  set lastCenteredNodeId(value: string | null) {
    this.runtime.lastCenteredNodeId = value;
  }

  /** Whether a fit-to-content pass has been applied since the last subgraph change. */
  get mapHasInitialFit(): boolean {
    return this.runtime.mapHasInitialFit;
  }

  /** @see mapHasInitialFit */
  set mapHasInitialFit(value: boolean) {
    this.runtime.mapHasInitialFit = value;
  }

  /** Whether the user has manually panned or zoomed since the last fit. */
  get mapUserAdjusted(): boolean {
    return this.runtime.mapUserAdjusted;
  }

  /** @see mapUserAdjusted */
  set mapUserAdjusted(value: boolean) {
    this.runtime.mapUserAdjusted = value;
  }

  /** The transform captured at the end of the most recent fit-to-content, used by {@link resetZoom}. */
  get mapInitialTransform(): MapTransform | null {
    return this.runtime.mapInitialTransform;
  }

  /** @see mapInitialTransform */
  set mapInitialTransform(value: MapTransform | null) {
    this.runtime.mapInitialTransform = value;
  }

  /** The top-level `local-map-root` element created by the renderer, or `null` before first render. */
  get contentRoot(): HTMLElement | null {
    return this.runtime.contentRoot;
  }

  /** @see contentRoot */
  set contentRoot(value: HTMLElement | null) {
    this.runtime.contentRoot = value;
  }

  /** Registers a DOM element (or explicit null for an omitted hidden symbol) as a connection anchor. */
  registerAnchor(nodeId: string, columnRole: ColumnRole, key: string, element: HTMLElement | null): void {
    storeAnchor(this.runtime.anchorRegistry, nodeId, columnRole, key, element, keyValue =>
      this.tryBuildNormalizedKey(keyValue)
    );
  }

  /** Removes all registered anchor entries, typically called before re-rendering columns. */
  clearAnchors(): void {
    clearAnchorRegistry(this.runtime.anchorRegistry);
  }

  /** Looks up a registered anchor element for a node/column/direction, optionally filtering by symbol. */
  getAnchor(nodeId: string, columnRole: ColumnRole, direction: "inbound" | "outbound", symbol?: string): HTMLElement | null {
    return fetchAnchor(this.runtime.anchorRegistry, nodeId, columnRole, direction, symbol, (dir, sym) =>
      this.buildNormalizedAnchorKey(dir, sym)
    );
  }

  /**
   * Produces a normalized anchor key string from a direction and symbol,
   * used to match symbol rows across columns during connection drawing.
   */
  buildNormalizedAnchorKey(direction: "inbound" | "outbound", symbol: string): string | null {
    return this.options.state ? this.normalizeSymbol(direction, symbol) : null;
  }

  /** Attempts to extract a normalized key from an existing anchor key string. */
  tryBuildNormalizedKey(anchorKey: string): string | null {
    return this.normalizeAnchorKey(anchorKey);
  }

  /** Schedules a single coalesced connection line redraw on the next animation frame. */
  scheduleConnectionRedraw(): void {
    if (this.connectionRedrawFrame) return;
    this.connectionRedrawFrame = requestAnimationFrame(() => {
      this.connectionRedrawFrame = 0;
      if (this.stage?.move) return;
      this.drawConnections();
    });
  }

  /**
   * Returns `true` when the node should appear in the local subgraph
   * based on current filter settings (code/test/asset/unsupported visibility toggles).
   */
  shouldIncludeNode(node: ExplorerNodePayload): boolean {
    const { state } = this.options;
    if (this.pins.entries.some(pin => pin.nodeId === node.id)) return true;
    if (node.id === this.subject?.id) return true;
    return fileAllowedByFilters(node.archetype, state.filters);
  }

  /** Clear the map surface cleanly and show a status message when no files can be drawn. */
  private renderEmpty(message: string): void {
    clearConnections(this.runtime);
    this.portalWires = [];
    this.portalSource = "none";
    this.exitPortals.clear();
    this.cutStep = null;
    this.sayCut();
    this.options.onBackwardConnections?.(0);
    this.options.onUnshownConnections?.(0);
    const hint = document.createElement("div");
    hint.className = "empty-hint";
    hint.tabIndex = -1;
    hint.setAttribute("role", "status");
    hint.textContent = message;
    this.container.replaceChildren(hint);
    this.mapTransform = { x: 0, y: 0, k: 1 };
    this.mapHasInitialFit = false;
    this.mapUserAdjusted = false;
    this.lastCenteredNodeId = null;
    this.mapInitialTransform = null;
    this.updateMapTransform();
  }

  /** Resolves a node by `id` from the full graph data, or returns `undefined` if not found. */
  resolveNode(id: string): ExplorerNodePayload | undefined {
    return this.graph.nodes.find(node => node.id === id);
  }

  /** Invokes the `onSelectNode` callback to open a node in the detail panel. */
  async selectNode(node: ExplorerNodePayload): Promise<void> {
    await this.options.onSelectNode(node);
  }

  /** Follow a file while retaining independently pinned branches. */
  async recenterNode(node: ExplorerNodePayload): Promise<void> {
    const keyboard = this.keyboardFocusTarget?.matches(".local-file-recentre:focus-visible");
    await this.options.onRecenterNode(node);
    // Centre disappears when its file becomes the subject. Keep the keyboard in that same header.
    if (keyboard && document.activeElement === document.body) {
      this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(node.id)}"] .local-file-name`)?.focus({ preventScroll: true });
    }
  }

  /** A name's tap opens or folds what it names; a card with nothing to open inspects instead. */
  async readNode(node: ExplorerNodePayload, symbol?: string): Promise<void> {
    if (!this.moment && this.reading?.open(node, symbol)) return;
    await this.focusSidebar(node, symbol);
  }

  /** Inspect a file or symbol without changing its retained pins or the map subject. */
  async focusSidebar(node: ExplorerNodePayload, symbol?: string): Promise<void> {
    this.lastInteracted = node.id;
    this.lastInteractedSymbol = symbol ?? null;
    await this.options.onFocusSidebar(node, symbol);
  }

  /** Open the application-owned actions beside the node element that named them. */
  async showNodeActions(node: ExplorerNodePayload, symbol: string | undefined, anchor: { x: number; y: number }): Promise<void> {
    this.lastInteracted = node.id;
    this.lastInteractedSymbol = symbol ?? null;
    await this.options.onShowNodeActions(node, symbol, anchor);
  }

  /** Open the same directory commands from its visible More control or a context gesture. */
  async showDirectoryActions(directory: string, anchor: { x: number; y: number }): Promise<void> {
    this.lastInteracted = directory;
    this.lastInteractedSymbol = null;
    await this.options.onShowDirectoryActions(directory, anchor);
  }

  /** Records measured layout extents and refreshes the camera's farthest zoom floor. */
  private applyLayoutExtents(extents: LayoutExtents | null): void {
    this.contentBounds = extents?.content ?? null;
    this.shadedBounds = extents?.wall ?? this.contentBounds;
    this.updateZoomFloor();
  }

  /**
   * Measures content and column bounding boxes used for fit-to-content and centering calculations, and derives from them
   * the camera's farthest zoom, which follows the picture whenever it is measured.
   */
  measureLayoutExtents(): LayoutExtents | null {
    const extents = computeLayoutExtents(this.container, this.contentRoot);
    this.applyLayoutExtents(extents);
    return extents;
  }

  /**
   * The farthest zoom (2026-11-06, the far bands' second milestone): the card ladder's last step, or four fifths of the
   * scale that shows the whole map where that is farther, from the picture as last measured, the frame as last read and
   * the calibrated reading scale; unknown before the first layout, when nothing but a guard holds the camera. A camera
   * left beyond it, a remembered view or a frame grown since, is brought to it about the frame's middle at once, unless a
   * gesture or a move holds the camera.
   */
  private updateZoomFloor(): void {
    const picture = this.zoomFrame && this.options.stepsBack?.() ? this.floorBox() : null, ladder = farthestScale(this.contentBounds, this.zoomFrame, this.readingReferenceScale);
    // Where the picture has a room, or is a building of the board, one can step back until one is there.
    const floor = picture ? this.wayBack(picture, this.zoomFrame!).far / Math.max(picture.width, picture.height) : ladder;
    this.runtime.zoomFloor = floor;
    const runtime = this.runtime, moving = runtime.isDragging || this.pinch !== null || runtime.mapInertiaFrame !== 0 || runtime.mapAnimationTarget !== null || !!this.stage?.move;
    if (floor !== null && !moving && this.mapTransform.k < floor && !atScale(this.mapTransform.k, floor) && this.zoomFrame) {
      const { x, y, k } = this.mapTransform, middle = { x: this.zoomFrame.width / 2, y: this.zoomFrame.height / 2 };
      this.mapTransform = { x: middle.x - (middle.x - x) * floor / k, y: middle.y - (middle.y - y) * floor / k, k: floor };
      this.updateMapTransform();
    }
    this.reportZoomLimits();
  }

  /** Tells the Zoom buttons whether the camera stands at its farthest or its closest zoom, when either changes. */
  private reportZoomLimits(): void {
    const k = this.mapTransform.k, floor = this.runtime.zoomFloor;
    const limits = { farthest: floor !== null && (k <= floor || atScale(k, floor)), closest: k >= CLOSEST_SCALE || atScale(k, CLOSEST_SCALE) };
    const said = `${limits.farthest} ${limits.closest}`;
    if (said === this.zoomLimitsSaid) return;
    this.zoomLimitsSaid = said;
    this.options.onZoomLimits?.(limits);
  }

  /**
   * Under Wire Answers, a wire's band stays twelve of the screen's pixels wide at every zoom, and a wire's words move
   * with it. The width is written only when the scale has moved by more than a hundredth, and only while the camera is
   * at rest: it is a property the overlay hands down to every wire, so writing it restyles them all, and written in
   * every frame of a zoom it restyled 1,293 elements a frame through the default arrival's ease on
   * `liveDocumentationConfig.ts` (measured 2026-11-22, the day the answers became the default). A pointer cannot rest
   * on a wire that is moving, so the band is brought to its width once the camera has stopped, two frames after
   * (watchCamera).
   */
  private answerWires(): void {
    const band = 12 / (this.mapTransform.k || 1);
    if (!this.cameraMoving && !this.bandWaits) {
      if (Math.abs(band - this.wireBand) > band * 0.01) {
        this.wireBand = band;
        this.overlay.style.setProperty("--wire-band", `${band.toFixed(2)}px`);
        // A folder's name grows as the view steps back, and its parents' path gives it the room.
        if (this.stage) syncHandleParents(this.stage);
      }
    }
    this.wireAnswers.follow();
  }

  /** Applies the current {@link mapTransform} to the viewport's GPU CSS `transform`, keeping HUD and overlays in sync with zero layout reflow. */
  updateMapTransform(): void {
    const viewport = this.runtime.container.parentElement;
    if (viewport) {
      viewport.toggleAttribute("data-below-reading", this.mapTransform.k < 1);
      viewport.style.setProperty("--k", this.mapTransform.k.toFixed(3));
      if (this.mapTransform.k >= FAR.titlesGrow) delete viewport.dataset.far;
      else viewport.dataset.far = this.mapTransform.k >= FAR.namesGo ? "names" : "titles";
      this.restand();
      if (!this.lying && this.revealKeyboardFocus()) this.restand();
    }
    const place = this.framePlaceForFrame();
    this.edgeSigns.update(this.contentRoot ? this.contentBounds : null, this.mapTransform, place, this.shadedBounds);
    this.sayCut(place);
    this.updateExitPortalsForCamera(place);
    this.answerWires();
    if (!this.runtime.mapAnimationTarget && !this.stage?.move) this.stage?.search?.resume();
    this.reportZoomLimits();
    this.watchCamera();
  }

  /** Eases the camera to a pose, saying from its first moment that the camera moves. */
  private animateCamera(next: MapTransform): void {
    animateMapTransformFn(this.runtime, next, () => this.updateMapTransform(), true);
    this.watchCamera();
  }

  /** Mark motion on the container. The viewport keeps its compositor layer at rest to avoid gaps on the next move. */
  private watchCamera(): void {
    const runtime = this.runtime;
    const moving = runtime.isDragging || this.pinch !== null || runtime.mapInertiaFrame !== 0 || runtime.mapAnimationTarget !== null;
    if (moving !== this.cameraMoving) {
      this.cameraMoving = moving;
      if (moving) {
        this.container.dataset.camera = "moving";
        this.wireAnswers.follow();
      } else {
        delete this.container.dataset.camera;
        if (this.getActivePath()) this.applyReads();
        this.moveFramePlace = null;
        this.cachedViewOrigin = null;
        // During the move we skipped measuring the fixed controls at the edges.
        this.updateExitPortalsForCamera();
        this.bandWaits = true;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          this.bandWaits = false;
          if (!this.cameraMoving) this.answerWires();
        }));
      }
      this.container.parentElement?.classList.toggle("camera-moving", moving);
    }
    if (moving && !this.cameraFrame) this.cameraFrame = requestAnimationFrame(() => {
      this.cameraFrame = 0;
      this.watchCamera();
    });
  }

  /** The picture's floor, its wall or, without one, all that it draws, in the map's own units, and the pose it was read from. */
  private floor: { pose: Pose; mirrored: boolean; box: Bounds } | null = null;
  /** Whether the picture lies among what is round it, and is not to be read. */
  private lying = false;

  private floorBox(): Bounds | null {
    const pose = this.stage?.pose, mirrored = isMirrored(effectiveReads(this.options.state));
    if (!pose) return null;
    if (this.floor?.pose !== pose || this.floor.mirrored !== mirrored) {
      const box = this.wallBounds(pose) ?? this.pictureBounds(pose), across = mirrored ? 2 * (this.contentRoot?.offsetLeft ?? 0) + pose.pictureWidth - box.right - box.left : 0;
      if (!this.lying) this.handScale = null;
      this.floor = { pose, mirrored, box: { ...box, left: box.left + across, right: box.right + across } };
    }
    return this.floor.box;
  }

  /** How far one steps back from a floor like this, whose whole picture this frame can show. */
  private wayBack(floor: Bounds, frame: Frame): WayBack {
    const whole = wholeTransform(this.contentBounds ?? floor, frame, this.readingReferenceScale).k;
    return wayBackOf(Math.max(floor.width, floor.height) * Math.min(whole, this.handScale ?? this.mapTransform.k));
  }
  /**
   * The nearest that a hand has had this picture since it began to zoom, or nothing where none has: one steps back by
   * hand alone, and a picture that turns small under a press, or is framed small by us, stays before one.
   */
  private handScale: number | null = null;
  private zoomsByHand(): void {
    this.handScale = Math.max(this.handScale ?? 0, this.mapTransform.k);
    this.updateZoomFloor();
  }

  /** The picture's floor as it stands on the screen, seen straight from above. */
  floorSeen(): FloorSeen | null {
    const floor = this.floorBox(), place = floor && this.framePlaceForFrame(), view = this.cachedViewOrigin, { x, y, k } = this.mapTransform;
    return floor && place && view ? { camera: ABOVE, size: k * Math.max(floor.width, floor.height),
      at: [view.left + place.left + x + k * (floor.left + floor.width / 2), view.top + place.top + y + k * (floor.top + floor.height / 2)] } : null;
  }

  /** The picture is measured on the page as it stands in the plane of the screen; {@link restand} lays it again. */
  private standFlat(): void {
    const layer = this.container.parentElement, { x, y, k } = this.mapTransform;
    if (layer && this.lying) layer.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${k})`;
  }

  /** Stands the layer where the camera has it: in the plane of the screen or, seen from farther back, among what lies round it. */
  restand(): void {
    const layer = this.container.parentElement, { x, y, k } = this.mapTransform;
    if (!layer) return;
    const floor = this.options.lay && this.floorBox(), seen = floor && this.floorSeen();
    let laid: string | null = null;
    if (floor && seen) {
      const frame = this.framePlaceForFrame(), view = this.cachedViewOrigin!;
      laid = this.options.lay!({ box: floor, origin: [view.left + frame.left, view.top + frame.top], wayBack: this.wayBack(floor, frame), size: seen.size, at: seen.at });
    }
    if (laid && !this.lying) this.wireAnswers.close();
    this.lying = laid !== null;
    layer.style.transform = laid ?? `translate3d(${x}px, ${y}px, 0) scale(${k})`;
  }

  /** Stand the camera so that the picture's floor is this large on the screen, its middle here; with nothing, so that the whole picture shows. */
  standAt(standing: Pick<FloorView, "size" | "at"> | null): void {
    const floor = this.floorBox(), place = this.framePlace(), view = this.cachedViewOrigin;
    if (!floor || !view) return;
    stopCamera(this.runtime);
    this.cancelInertia();
    if (standing) {
      const k = standing.size / Math.max(floor.width, floor.height);
      this.mapTransform = { k, x: standing.at[0] - view.left - place.left - k * (floor.left + floor.width / 2), y: standing.at[1] - view.top - place.top - k * (floor.top + floor.height / 2) };
    } else this.mapTransform = wholeTransform(this.contentBounds ?? floor, place, this.readingReferenceScale);
    this.updateMapTransform();
  }

  /** Pan only as far as the focused command needs, including while its native row is moving. */
  private revealKeyboardFocus(): boolean {
    const target = this.keyboardFocusTarget;
    if (!this.isShown() || !target?.isConnected || target !== document.activeElement) return false;
    // While one rides along a wire, the card it leads to is not brought into view another way.
    if (this.runtime.mapEase?.ride) return false;
    const box = target.getBoundingClientRect();
    if (!box.width || !box.height) return false;
    const place = this.framePlace(), view = this.viewport.getBoundingClientRect();
    const left = view.left + place.left + 8, top = view.top + place.top + 8;
    const right = left + Math.max(1, place.width - 16), bottom = top + Math.max(1, place.height - 16);
    const shift = (start: number, end: number, min: number, max: number): number =>
      start < min ? min - start : end > max ? Math.max(min - start, max - end) : 0;
    const x = shift(box.left, box.right, left, right), y = shift(box.top, box.bottom, top, bottom);
    if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) return false;
    this.mapTransform = { ...this.mapTransform, x: this.mapTransform.x + x, y: this.mapTransform.y + y };
    return true;
  }

  /**
   * Reuses the measured frame place across intermediate `stage.move` and active camera-motion frames so wheel zoom
   * and pan ticks incur zero forced DOM layout reads; clears immediately when at rest or on resize/render.
   */
  private framePlaceForFrame(): FramePlace {
    if (this.stage?.move || this.cameraMoving) return (this.moveFramePlace ??= this.framePlace());
    this.moveFramePlace = null;
    return this.framePlace();
  }

  /**
   * Where the map layer stands inside the view and how much of it is open: its offsets, which no transform changes,
   * less what the open reader covers at the right. Cheap enough to read on every camera move.
   */
  private framePlace(): FramePlace {
    const layer = this.container.parentElement ?? this.viewport;
    const view = this.viewport.getBoundingClientRect();
    this.cachedViewOrigin = { left: view.left, top: view.top };
    const left = layer.offsetLeft, top = layer.offsetTop, width = layer.offsetWidth, height = layer.offsetHeight;
    const frame = { left: view.left + left, top: view.top + top, right: view.left + left + width, bottom: view.top + top + height, width };
    const open = this.uncoveredHeight(frame), under = this.options.stepsBack?.() ? this.viewport.parentElement!.getBoundingClientRect().bottom - frame.top - open : 0;
    return { left, top, width: width - this.coveredWidth(frame), height: open, under };
  }

  /**
   * How much of the frame's width the open reader covers at its right, so that a fit keeps the picture out from under
   * it (the October 23 review's finding 13, 2026-10-30). A reader that leaves less than 240 px, the narrow screens'
   * full-width reader, covers nothing for this purpose: the fit is then for the map the reader will uncover.
   */
  private coveredWidth(frame: { left: number; top: number; right: number; bottom: number; width: number }): number {
    const obstruction = this.options.obstruction?.() ?? null;
    if (!obstruction || obstruction.bottom <= frame.top || obstruction.top >= frame.bottom || obstruction.left >= frame.right) return 0;
    const covered = frame.right - Math.max(obstruction.left, frame.left);
    return frame.width - covered < 240 ? 0 : covered;
  }

  /** Keep a fit above the persistent floating controls, using their actual boxes at this viewport size. */
  private uncoveredHeight(frame: { left: number; top: number; right: number; bottom: number }): number {
    let bottom = frame.bottom;
    for (const box of this.options.bottomObstructions?.() ?? []) {
      if (box.right > frame.left && box.left < frame.right && box.top >= frame.top && box.top < bottom) bottom = box.top;
    }
    return Math.max(1, bottom - frame.top);
  }

  /** Translates a layer-space camera transform into the inset-adjusted frame origin (`(0, 0)`). */
  private toInsetFrame(transform: MapTransform, frame: { insetLeft: number; insetTop: number }): MapTransform {
    return frame.insetLeft || frame.insetTop
      ? { x: transform.x - frame.insetLeft, y: transform.y - frame.insetTop, k: transform.k }
      : transform;
  }

  /** Translates an inset-frame camera transform back into `#map-layer` transform coordinates. */
  private fromInsetFrame(transform: MapTransform, frame: { insetLeft: number; insetTop: number }): MapTransform {
    return frame.insetLeft || frame.insetTop
      ? { x: transform.x + frame.insetLeft, y: transform.y + frame.insetTop, k: transform.k }
      : transform;
  }

  /**
   * How far whatever stands at the left reaches into the frame: the open step panel, and in a wide window a story's card
   * and the panel of the file one came down to in the one scene. The picture stands beside them; it stood over the
   * story's card until 2026-12-31, in half the height there was.
   */
  private cornerPanelRect(frame: { left: number; top: number }): { right: number; bottom: number } | null {
    const wide = window.innerWidth > 1160, boxes = [...document.querySelectorAll<HTMLElement>(`.history-step-panel:not([hidden])${wide ? ", .story-card:not([hidden]), body.scene-on:not(.story-on) .small-panel:not([hidden], .panel-aside)" : ""}`)].map(panel => panel.getBoundingClientRect()).filter(box => box.width && box.height);
    if (!boxes.length) return null;
    return { right: Math.max(...boxes.map(box => box.right)) - frame.left, bottom: Math.max(...boxes.map(box => box.bottom)) - frame.top };
  }

  /**
   * The frame a fit is computed for: the map layer's own box under the toolbar, measured with its transform reset,
   * less what the open reader, bottom controls/scrubber, and top-left history step panel cover. The layer's top is
   * kept for {@link keepContentPutWhenLayerMoves}.
   */
  private frameRect(): CornerInsetFrame & { left: number; top: number } {
    this.moveFramePlace = null;
    const layer = this.container.parentElement ?? this.viewport;
    const rect = withTransformReset(this.container, () => layer.getBoundingClientRect());
    this.layerTop = rect.top;
    const baseWidth = Math.max(1, rect.width - this.coveredWidth(rect));
    const baseHeight = this.uncoveredHeight(rect);
    const safe = insetCornerFrame({ width: baseWidth, height: baseHeight }, this.cornerPanelRect(rect));
    const frame = {
      left: rect.left + safe.insetLeft,
      top: rect.top + safe.insetTop,
      width: safe.width,
      height: safe.height,
      insetLeft: safe.insetLeft,
      insetTop: safe.insetTop
    };
    // The farthest zoom is reckoned against the frame as last read, so that the camera's limit never reads the page.
    this.zoomFrame = { width: frame.width, height: frame.height };
    return frame;
  }

  /** Estimates the usable frame before the History dock's `--history-room` and top-left step panel reduced it. */
  private preHistoryFrame(): Frame {
    const layer = this.container.parentElement ?? this.viewport;
    const rect = withTransformReset(this.container, () => layer.getBoundingClientRect());
    const main = document.getElementById("main") ?? document.documentElement;
    const historyRoom = parseFloat(getComputedStyle(main).getPropertyValue("--history-room")) || 0;
    return {
      width: Math.max(1, rect.width - this.coveredWidth(rect)),
      height: Math.max(1, this.uncoveredHeight(rect) + historyRoom)
    };
  }

  /**
   * After the subject has been held where another view left it, the picture slides the least that brings it into the
   * frame at its current scale: inside the padding when it fits, the frame full when it does not; a picture already in
   * the frame stays. When `options.zoomOutToFit` is set (used once on opening the History dock in 2D), zooms out only
   * as far as needed so content clear of the frame before opening is not clipped behind the newly raised dock.
   */
  settleIntoFrame(options?: { zoomOutToFit?: boolean }): void {
    this.settleFrame(true, null, options);
  }

  private settleFrame(
    settle = true,
    step: LocalViewController["stepNewcomer"] = null,
    options?: { zoomOutToFit?: boolean }
  ): void {
    const extents = this.measureLayoutExtents();
    if (!extents) return;
    const frame = this.frameRect();
    const rawCurrent = this.runtime.mapAnimationTarget ?? this.mapTransform;
    const current = this.toInsetFrame(rawCurrent, frame);
    // When an opened directory is the sole item on the canvas (no subject, pins, or other opened directories), frame it
    // cleanly at the current scale (centred when it fits, left/top padded when larger) rather than leaving empty void
    // beside its old root column position (2026-12-01).
    const soleOpenedDirectory = step !== null && this.isSoleOpenedDirectory(step);
    let next: MapTransform;
    if (soleOpenedDirectory) {
      next = computeFitTransform(extents, frame, { maxScale: current.k });
    } else if (settle && options?.zoomOutToFit) {
      const fittedBefore = boundsInsideFrame(extents.content, rawCurrent, this.preHistoryFrame());
      next = settleForShrunkFrame(extents.content, current, frame, this.readingReferenceScale * STEP_FLOOR_RATIO, fittedBefore);
    } else {
      next = settle ? settleTransform(extents.content, current, frame) : current;
    }
    // A step's newcomer (camera-intent.ts): the least pan that brings it wholly into view at this scale, which wins over
    // the hold of what was pressed, and its outline emphasised for a moment, so that the eye finds it.
    const newcomer = step === null ? null : this.newcomerOf(step);
    // An arrival that carries the World Map's question is framed with its lines, whatever the lever says.
    const carried = step !== null && this.linesArrival === step;
    this.linesArrival = null;
    const lever = carried ? "lines" : this.options.state.tuning.localMap.step;
    const whole = step !== null && (lever === "whole" || lever === "lines") ? this.stepProduced(step) : null;
    if (newcomer && whole) {
      // Tuning's Step, a trial (2026-11-21): the whole newcomer, eased out only as far as it needs; or the newcomer with
      // the cards its lines reach, as Fit would frame them; never past the connections look's farthest press. Any input
      // of the person's ends the ease where it stands and reduced motion makes it a cut.
      const floor = this.readingReferenceScale * STEP_FLOOR_RATIO;
      const end = lever === "whole" ? stepWholeFrame(whole.bounds, next, frame, floor)
        : stepLinesFrame(unionOf([whole.bounds, ...this.reachedBy(whole.ids)])!, whole.bounds, next, frame, this.readingReferenceScale, floor);
      // Where no scale at or above the floor holds it whole, the step does what Least Pan does, below.
      if (end) {
        this.markNewcomer(newcomer.mark);
        this.easeCamera(this.fromInsetFrame(end, frame), frame);
        return;
      }
    }
    if (newcomer) {
      const pan = revealPan(newcomer.bounds, next, frame);
      next = { x: next.x + pan.x, y: next.y + pan.y, k: next.k };
      // If an opened directory's full width fits horizontally inside the frame at this scale, bring its horizontal span
      // cleanly into view too so its opened membrane never stays clipped off the right edge.
      if (step !== null) {
        const produced = whole ?? this.stepProduced(step);
        const { horizontal } = framePadding(frame);
        if (produced && produced.bounds.width * next.k <= frame.width - 2 * horizontal + 0.5) {
          const widthPan = revealPan(produced.bounds, next, frame);
          next = { x: next.x + widthPan.x, y: next.y, k: next.k };
        }
      }
      this.markNewcomer(newcomer.mark);
    }
    if (Math.abs(next.x - current.x) < 0.5 && Math.abs(next.y - current.y) < 0.5 && Math.abs(next.k - current.k) < 1e-4) return;
    const target = this.fromInsetFrame(next, frame);
    this.cancelInertia();
    if ((newcomer || options?.zoomOutToFit) && prefersReducedMotion()) {
      // Where the person prefers reduced motion the step's pan is a cut.
      stopCamera(this.runtime);
      this.mapTransform = target;
      this.updateMapTransform();
      this.drawConnections();
      return;
    }
    this.animateCamera(target);
  }

  /**
   * When the side reader drawer opens over the right edge of the 2D Local Map and covers the inspected file card or
   * directory handle, pan left by the least distance that reveals it beside the drawer (never pushing its left edge
   * off-screen). When the inspected card is already clear of the drawer, or when the reader is modal / full-width,
   * move nothing.
   */
  keepInspectionVisible(target: InspectionTarget): void {
    this.moveFramePlace = null;
    if (!this.isShown()) return;
    const layer = this.container.parentElement ?? this.viewport;
    const place = this.framePlace();
    if (place.width >= layer.offsetWidth) return;
    const view = this.viewport.getBoundingClientRect();
    const selector = target.kind === "file"
      ? `.node-card[data-id="${CSS.escape(target.nodeId)}"]`
      : target.kind === "bundled-doc"
        ? `.node-card[data-id="${CSS.escape(relatedDocNodeId(target.path))}"]`
        : `.local-directory-label[data-directory="${CSS.escape(target.directory)}"], .local-directory-closed[data-directory="${CSS.escape(target.directory)}"]`;
    const element = this.container.querySelector<HTMLElement>(selector);
    if (!element) return;
    const box = element.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const corner = insetCornerFrame(
      { width: place.width, height: place.height },
      this.cornerPanelRect({ left: view.left + place.left, top: view.top + place.top })
    );
    const pad = 16;
    const visibleLeft = view.left + place.left + corner.insetLeft + pad;
    const visibleRight = view.left + place.left + place.width - pad;
    if (box.right <= visibleRight) return;
    const shift = Math.min(box.right - visibleRight, Math.max(0, box.left - visibleLeft));
    if (shift < 0.5) return;
    this.readingFrameTarget = null;
    // The box was measured where the camera stands now, so a move in flight ends there and the shift is taken from it.
    stopCamera(this.runtime);
    this.easeCamera({ ...this.mapTransform, x: this.mapTransform.x - shift }, this.frameRect());
  }

  /**
   * A step's newcomer as laid out, in the picture's own units: a file's card, drawn emphasised round its card; or an
   * opened directory's label with the first row of what it holds, drawn emphasised round its membrane. Null when it is
   * not drawn.
   */
  private newcomerOf(directory: string): { bounds: Bounds; mark: Element } | null {
    return withTransformReset(this.container, origin => {
      const key = CSS.escape(directory);
      const label = this.container.querySelector<HTMLElement>(`.local-directory-label[data-directory="${key}"]`);
      const band = label?.closest<HTMLElement>(".local-directory-band");
      if (!label || !band) return null;
      const shape = this.container.querySelector(`.local-membrane-shape[data-directory="${key}"]`) ?? label;
      return { bounds: this.directoryHead(label, band, origin), mark: shape };
    });
  }

  /**
   * Where an opened directory is read from, in the picture's own units from `origin`: its label and the first row of what
   * it holds directly (its cards, closed boxes and inner membranes) under the label. The first row is read under the
   * label: an opened directory's membrane need not be a rectangle, and what it holds can stand above its label beside the
   * columns of the directory that encloses it (found 2026-11-21 on live-docs/history, where the first row read from the
   * whole held set lay above the label and the pan entered there, the label below the view).
   */
  private directoryHead(label: HTMLElement, band: HTMLElement, origin: { left: number; top: number }): Bounds {
    const local = (element: Element): Bounds => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left - origin.left, top: rect.top - origin.top, right: rect.right - origin.left, bottom: rect.bottom - origin.top, width: rect.width, height: rect.height };
    };
    const head = local(label);
    const direct = [...band.querySelectorAll<HTMLElement>(".node-card, .local-directory-closed, .local-directory-band")]
      .filter(element => element.parentElement?.closest(".local-directory-band") === band);
    // In Flow, a multi-column membrane spans distant columns across intervening cards while its label sits over its
    // leftmost segment; read the first row from that leading segment so a card several columns away never pulls the head.
    const leftmost = band.dataset.segments?.split(";")[0]?.split(":")[0];
    const inLeading = leftmost
      ? direct.filter(element => (element.closest<HTMLElement>("[data-column]")?.dataset.column ?? element.dataset.segments?.split(";")[0]?.split(":")[0]) === leftmost)
      : direct;
    const leadingUnder = inLeading.map(local).filter(box => box.top >= head.top);
    const held = leadingUnder.length ? leadingUnder : direct.map(local).filter(box => box.top >= head.top);
    const top = Math.min(...held.map(box => box.top));
    return unionOf([head, ...held.filter(box => box.top <= top + 8)])!;
  }

  /**
   * The whole of what a step produced, in the picture's own units (Tuning's Step, 2026-11-21): the new card, or the opened
   * directory's box with its label; with the ids of the file cards it holds, at every depth, and each card and closed box
   * it holds by its key (a file's id, a directory's path). Null when it is not drawn.
   */
  private stepProduced(directory: string): { bounds: Bounds; ids: string[]; cards: { key: string; bounds: Bounds }[] } | null {
    return withTransformReset(this.container, origin => {
      const local = (element: Element): Bounds => {
        const rect = element.getBoundingClientRect();
        return { left: rect.left - origin.left, top: rect.top - origin.top, right: rect.right - origin.left, bottom: rect.bottom - origin.top, width: rect.width, height: rect.height };
      };
      if (directory === "") {
        const root = this.container.querySelector<HTMLElement>(".local-directory-root") ?? this.contentRoot;
        if (!root) return null;
        const held = [...root.querySelectorAll<HTMLElement>(".node-card[data-id], .local-directory-closed[data-directory]")];
        if (!held.length) return null;
        const cards = held.map(element => ({ key: element.dataset.id ?? element.dataset.directory ?? "", bounds: local(element) }));
        return {
          bounds: unionOf(cards.map(card => card.bounds))!,
          ids: held.filter(element => element.classList.contains("node-card")).map(element => element.dataset.id!),
          cards
        };
      }
      const key = CSS.escape(directory);
      const label = this.container.querySelector<HTMLElement>(`.local-directory-label[data-directory="${key}"]`);
      const band = label?.closest<HTMLElement>(".local-directory-band");
      if (!label || !band) return null;
      const held = [...band.querySelectorAll<HTMLElement>(".node-card[data-id], .local-directory-closed[data-directory]")];
      const cards = held.map(element => ({ key: element.dataset.id ?? element.dataset.directory ?? "", bounds: local(element) }));
      return { bounds: unionOf([local(label), local(band), ...cards.map(card => card.bounds)])!,
        ids: held.filter(element => element.classList.contains("node-card")).map(element => element.dataset.id!), cards };
    });
  }

  /** The cards, in the picture's own units, at the far end of a line drawn from any of these files' cards. */
  private reachedBy(ids: readonly string[]): Bounds[] {
    const own = new Set(ids), far = new Set<string>();
    for (const path of this.overlay.querySelectorAll<SVGElement>("[data-source-id][data-target-id]")) {
      const { sourceId, targetId } = path.dataset;
      if (!sourceId || !targetId) continue;
      if (own.has(sourceId) && !own.has(targetId)) far.add(targetId);
      if (own.has(targetId) && !own.has(sourceId)) far.add(sourceId);
    }
    return withTransformReset(this.container, origin => [...far].flatMap(id => {
      const card = this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(id)}"]`);
      if (!card) return [];
      const rect = card.getBoundingClientRect();
      return [{ left: rect.left - origin.left, top: rect.top - origin.top, right: rect.right - origin.left, bottom: rect.bottom - origin.top, width: rect.width, height: rect.height }];
    }));
  }

  /** Draw a newcomer's outline emphasised, fading to its usual look over {@link STEP_MARK_MS} (local.css). */
  private markNewcomer(element: Element): void {
    const styled = element as HTMLElement | SVGElement;
    styled.classList.remove("local-step-mark");
    styled.style.setProperty("--step-mark-ms", `${STEP_MARK_MS}ms`);
    // A new animation starts only from a style without the class: reading a box flushes it.
    void styled.getBoundingClientRect();
    styled.classList.add("local-step-mark");
    window.setTimeout(() => styled.classList.remove("local-step-mark"), STEP_MARK_MS + 50);
  }

  // Placeholder utilities to be implemented below
  protected normalizeSymbol(direction: "inbound" | "outbound", symbol: string): string | null {
    return buildNormalizedAnchorKey(direction, symbol);
  }

  protected normalizeAnchorKey(key: string): string | null {
    return tryBuildNormalizedKeyFromAnchorKey(key);
  }

  /** Entity context gestures share one lifetime; dragging and multi-pointer gestures cancel pending activation. */
  private bindItemEvents(): void {
    type Press = { pointerId: number; x: number; y: number; target: HTMLElement; cancelled: boolean; held: boolean };
    let press: Press | null = null;
    let letGo = (): void => {};
    let multiPointerGesture = false;
    const pressed = new Set<number>();
    const entitySelector = ".node-card, .thing-card, .local-directory-label, .local-directory-closed";
    const htmlTarget = (target: EventTarget | null): HTMLElement | null => {
      for (let element = target instanceof Element ? target : null; element; element = element.parentElement) {
        if (element instanceof HTMLElement) return element;
      }
      return null;
    };
    const cancel = (): void => { letGo(); if (press) press.cancelled = true; };
    const context = (target: HTMLElement, anchor: { x: number; y: number }): boolean => {
      const card = target.closest<HTMLElement>(".node-card");
      const node = card?.dataset.id ? this.options.nodesById.get(card.dataset.id) : undefined;
      if (node) {
        void this.showNodeActions(node, target.closest<HTMLElement>(".symbol-row")?.dataset.symbol, anchor);
        return true;
      }
      const directory = target.closest<HTMLElement>(".thing-folder, .local-directory-label, .local-directory-closed")?.dataset.directory;
      if (directory !== undefined) { void this.showDirectoryActions(directory, anchor); return true; }
      return false;
    };
    const middleOf = (pin: DOMRect, card: DOMRect, k: number): { x: number; y: number; in: number; down: number } => {
      const x = (pin.left + pin.right) / 2, y = (pin.top + pin.bottom) / 2;
      return { x, y, in: (card.right - x) / k, down: (y - card.top) / k };
    };
    // Where what is pressed stands on the screen, for the picture the press brings about to keep it there.
    const notePress = (event: MouseEvent): void => {
      const target = htmlTarget(event.target), thing = target && this.container.contains(target) ? thingOf(target) : null;
      const handle = target?.closest<HTMLElement>(".thing-outline .local-directory-handle");
      if (handle) {
        // A folder's name keeps to the end of its outline where it begins, which a mirrored picture draws at the right.
        const box = handle.getBoundingClientRect(), { k } = this.mapTransform, mirrored = isMirrored(effectiveReads(this.options.state)), corner = mirrored ? box.right : box.left;
        const at = event.detail === 0 ? { x: corner, y: box.top } : { x: event.clientX, y: event.clientY };
        this.press = { press: { thing: handle.closest<HTMLElement>(".thing-outline")!.dataset.directory!, key: NAME, control: "", left: at.x, top: at.y, across: Math.abs(at.x - corner) / k, down: (at.y - box.top) / k }, at: performance.now() };
        return;
      }
      if (thing === null) return;
      const line = target!.closest<HTMLElement>("[data-key], .symbol-row[data-symbol]"), key = line?.dataset.key ?? line?.dataset.symbol ?? null;
      const box = (line ?? target!.closest<HTMLElement>(".node-title, .thing-head") ?? target!).getBoundingClientRect();
      const control = target!.closest(".local-card-actions button, .local-file-pin, .local-symbol-pin, .local-file-close");
      const pin = control?.getBoundingClientRect(), card = target!.closest(".thing, .node-card")?.getBoundingClientRect(), { k } = this.mapTransform;
      // A key pressed has no place of its own: its line is held by the line's corner.
      const at = event.detail === 0 ? { x: box.left, y: box.top } : { x: event.clientX, y: event.clientY };
      this.press = { press: { thing, key, control: control?.className ?? "", left: at.x, top: at.y, across: (at.x - box.left) / k, down: (at.y - box.top) / k,
        ...(pin && card ? { pin: middleOf(pin, card, k) } : {}) }, at: performance.now() };
    };
    const pointerDown = (event: PointerEvent): void => {
      this.keyboardFocusTarget = null;
      pressed.add(event.pointerId);
      letGo();
      if (pressed.size > 1) { multiPointerGesture = true; cancel(); return; }
      multiPointerGesture = false;
      press = null;
      const target = htmlTarget(event.target);
      if (!this.isShown() || event.button !== 0 || !target) return;
      if (!target.closest(entitySelector)) return;
      press = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, target, cancelled: false, held: false };
      // The primary action of a visible command remains that command; only entity surfaces have a held gesture.
      if (target.closest(".thing-sheet, button:not(.local-file-name):not(.symbol-label):not(.local-directory-handle), a, input, select")) return;
      const pending = press, before = getSelection()?.toString();
      letGo = whenHeld(() => {
        if (press !== pending || pending.cancelled || !target.isConnected || !this.isShown()) return;
        // A slow hand that has its first letter within the 6 px a click may wander is selecting, and no menu comes between.
        const chosen = getSelection()?.toString();
        if (chosen && chosen !== before && event.pointerType !== "touch") return;
        pending.held = true;
        // A directory's body can begin a pan. A stationary hold ends that press before showing its actions.
        this.pointers.delete(pending.pointerId);
        if (this.isDragging) handleDragEnd(this.runtime, this.viewport, () => this.updateMapTransform());
        // Inset by 4 px so the finger's lift point sits inside the menu's 6 px padding ground rather than outside its 8 px border-radius corner.
        context(target, { x: pending.x - 4, y: pending.y - 4 });
        // The finger lifts over the menu it opened, and the click a browser makes of that chooses nothing there.
        const lifted = (click: MouseEvent): void => { if (click.detail !== 0) { click.preventDefault(); click.stopImmediatePropagation(); } };
        window.addEventListener("click", lifted, { capture: true, once: true });
        window.addEventListener("pointerdown", () => window.removeEventListener("click", lifted, true), { capture: true, once: true });
      });
    };
    const pointerMove = (event: PointerEvent): void => {
      if (press?.pointerId === event.pointerId && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 6) cancel();
    };
    const pointerUp = (event: PointerEvent): void => {
      pressed.delete(event.pointerId);
      if (press?.pointerId === event.pointerId) {
        pointerMove(event);
        letGo();
        if (event.type === "pointercancel") press.cancelled = true;
      }
    };
    const mouseDown = (event: MouseEvent): void => {
      // If a held touch opened a menu clamped away from the finger, keep the compatibility mousedown from stealing menu focus.
      if (press?.held) event.preventDefault();
    };
    const click = (event: MouseEvent): void => {
      const suppress = event.detail !== 0 && (multiPointerGesture || (press && (press.cancelled || press.held)));
      letGo();
      press = null;
      if (suppress) { event.preventDefault(); event.stopImmediatePropagation(); }
      else notePress(event);
    };
    const contextMenu = (event: MouseEvent): void => {
      const target = htmlTarget(event.target);
      if (!this.isShown() || !target?.closest(entitySelector)) return;
      event.preventDefault();
      event.stopPropagation();
      letGo();
      if (press?.held || press?.cancelled) return;
      if (press) press.held = true;
      const rect = target.getBoundingClientRect();
      context(target, event.clientX || event.clientY
        ? { x: event.clientX, y: event.clientY } : { x: rect.left + rect.width / 2, y: rect.bottom });
    };
    const keyDown = (event: KeyboardEvent): void => {
      // Wire Answers handles arrows first when they move focus along a connection.
      if (event.defaultPrevented) return;
      const target = htmlTarget(event.target);
      if (target && (target.matches("input, textarea, select") || target.isContentEditable || target.closest('[role="menu"], [role="dialog"], .wire-answer'))) return;
      if (target?.closest(entitySelector) && (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10"))) {
        event.preventDefault();
        event.stopPropagation();
        cancel();
        const rect = target.getBoundingClientRect();
        context(target, { x: rect.left + rect.width / 2, y: rect.bottom });
        return;
      }
      // Canvas-scoped keyboard pan/zoom/fit/path-step (WCAG 2.1.1 / 2.1.4 safe: active only inside #view-map focus).
      if (!this.isShown() || event.ctrlKey || event.metaKey) return;
      const panStep = event.shiftKey ? 240 : 120;
      if (event.altKey && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
        if (this.getActivePath()) {
          event.preventDefault();
          this.options.onStepPath?.(event.key === "ArrowLeft" ? -1 : 1);
        }
        return;
      }
      if (event.altKey) return;
      // Only hijack bare WASD/F/[ ] when focus is on the viewport or a non-button card surface.
      const onInteractiveControl = Boolean(target?.closest("button, a, [role='button'], [role='menuitem']"));
      if ((event.key === "Enter" || event.key === " ") && !onInteractiveControl && target?.classList.contains("node-card") && target.dataset.id) {
        event.preventDefault();
        this.hold({ thing: target.dataset.id, key: null });
        return;
      }
      switch (event.key) {
        case "ArrowLeft":
          event.preventDefault();
          this.panBy(panStep, 0);
          return;
        case "ArrowRight":
          event.preventDefault();
          this.panBy(-panStep, 0);
          return;
        case "ArrowUp":
          event.preventDefault();
          this.panBy(0, panStep);
          return;
        case "ArrowDown":
          event.preventDefault();
          this.panBy(0, -panStep);
          return;
        case "+":
        case "=":
          event.preventDefault();
          this.zoomByFactor(1.2);
          return;
        case "-":
        case "_":
          event.preventDefault();
          this.zoomByFactor(1 / 1.2);
          return;
        case "[":
          if (this.getActivePath()) {
            event.preventDefault();
            this.options.onStepPath?.(-1);
          }
          return;
        case "]":
          if (this.getActivePath()) {
            event.preventDefault();
            this.options.onStepPath?.(1);
          }
          return;
        case "f":
        case "F":
          if (!onInteractiveControl) {
            event.preventDefault();
            this.fitWhole();
          }
          return;
        case "a":
        case "A":
          if (!onInteractiveControl) { event.preventDefault(); this.panBy(panStep, 0); }
          return;
        case "d":
        case "D":
          if (!onInteractiveControl) { event.preventDefault(); this.panBy(-panStep, 0); }
          return;
        case "w":
        case "W":
          if (!onInteractiveControl) { event.preventDefault(); this.panBy(0, panStep); }
          return;
        case "s":
        case "S":
          if (!onInteractiveControl) { event.preventDefault(); this.panBy(0, -panStep); }
          return;
      }
    };
    const escape = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        cancel();
        if (!event.defaultPrevented && (this.holding || this.activeHopId !== null)) this.hold(null);
      }
    };
    const focusIn = (event: FocusEvent): void => {
      const target = htmlTarget(event.target);
      this.keyboardFocusTarget = target?.closest(".node-card, .thing-card, .local-directory-closed, .local-directory-label") && target.matches(":focus-visible") ? target : null;
      if (this.keyboardFocusTarget && this.isShown()) {
        this.cancelInertia();
        this.updateMapTransform();
      }
    };
    const focusOut = (): void => { this.keyboardFocusTarget = null; };
    const wheel = (): void => { this.keyboardFocusTarget = null; cancel(); };
    const blur = (): void => { cancel(); pressed.clear(); };
    const visibility = (): void => { if (document.visibilityState !== "visible") blur(); };
    this.viewport.addEventListener("pointerdown", pointerDown, true);
    this.viewport.addEventListener("mousedown", mouseDown, true);
    this.viewport.addEventListener("click", click, true);
    this.viewport.addEventListener("contextmenu", contextMenu);
    this.viewport.addEventListener("keydown", keyDown);
    this.viewport.addEventListener("focusin", focusIn);
    this.viewport.addEventListener("focusout", focusOut);
    this.viewport.addEventListener("wheel", wheel, { passive: true });
    window.addEventListener("pointermove", pointerMove, true);
    window.addEventListener("pointerup", pointerUp, true);
    window.addEventListener("pointercancel", pointerUp, true);
    window.addEventListener("keydown", escape);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", visibility);
    this.disposeItemEvents = () => {
      letGo();
      this.viewport.removeEventListener("pointerdown", pointerDown, true);
      this.viewport.removeEventListener("mousedown", mouseDown, true);
      this.viewport.removeEventListener("click", click, true);
      this.viewport.removeEventListener("contextmenu", contextMenu);
      this.viewport.removeEventListener("keydown", keyDown);
      this.viewport.removeEventListener("focusin", focusIn);
      this.viewport.removeEventListener("focusout", focusOut);
      this.viewport.removeEventListener("wheel", wheel);
      window.removeEventListener("pointermove", pointerMove, true);
      window.removeEventListener("pointerup", pointerUp, true);
      window.removeEventListener("pointercancel", pointerUp, true);
      window.removeEventListener("keydown", escape);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
    };
  }

  /**
   * The pan and the pinch on pointer events, so that a mouse, a pen and a finger do the same (2026-10-15; the pan had
   * listened to mouse events alone, which a touch screen's drag never sends). The viewport's `touch-action: none`
   * keeps the browser's own scrolling and zooming off it.
   */
  private bindPointerEvents(): void {
    // Where the pointer stands, for the element files only at the overview holds still (2026-11-13) and for keeping
    // newly spawned exit portals clear of the active pointer (2026-11-25). Capture phase ensures `pointerAt` updates
    // before any child's `mouseenter`/`pointerover` fires `highlightSymbolConnections` -> `refreshExitPortals`.
    const trackPointer = (event: PointerEvent): void => {
      this.pointerAt = { x: event.clientX, y: event.clientY };
      this.lastPointerType = event.pointerType;
      if (event.type !== "pointermove" || event.pointerType === "touch") return;
      const previous = this.lastPointerMove;
      if (previous?.x === event.clientX && previous.y === event.clientY) return;
      this.lastPointerMove = this.pointerAt;
      // On opening a link the card and row may already have received their enter events. The first
      // real movement can stay inside both, so give it the same response as moving in from outside.
      if (!previous && event.target instanceof Element && this.container.contains(event.target)) {
        this.handleCardAttention(event);
        const row = event.target.closest<HTMLElement>(".symbol-row");
        if (row?.dataset.nodeId && row.dataset.symbol) this.highlightSymbolConnections(row.dataset.nodeId, row.dataset.symbol);
      }
    };
    this.viewport.addEventListener("pointermove", trackPointer, { capture: true, passive: true });
    this.viewport.addEventListener("pointerover", trackPointer, { capture: true, passive: true });
    this.viewport.addEventListener("pointerleave", event => {
      if (event.pointerType === "touch") return;
      this.pointerAt = null;
    });
    this.viewport.addEventListener("keydown", () => {
      this.lastPointerType = "keyboard";
    }, { capture: true, passive: true });
    this.viewport.addEventListener("pointerdown", event => {
      trackPointer(event);
      const target = event.target as HTMLElement | null;
      if (!target?.closest?.(".map-exit-portals")) {
        // Any press or tap outside the exit-portal pills clears sticky portals at once so a subsequent tap never hits a ghost pill.
        this.exitPortals.clear();
      }
      if (event.pointerType !== "touch" && event.button === 0) this.beginSelectionPress(event, target);
      const cardBodyInteractive = "button, a, [role=button], input, select, textarea, .local-file-name, .symbol-label, .local-disclosure, .local-card-actions, .local-symbol-pin, .local-symbol-more, .type-badge, .local-reading-more";
      if (event.button === 0 || event.pointerType === "touch") {
        const hitCard = target?.closest<HTMLElement>(".node-card");
        if (hitCard && this.container.contains(hitCard) && hitCard.dataset.id && !target?.closest(cardBodyInteractive)) {
          this.cardBodyTap = { pointerId: event.pointerId, cardId: hitCard.dataset.id, x: event.clientX, y: event.clientY };
          this.groundTap = null;
        } else if (!hitCard && !target?.closest(".local-directory-closed, .local-directory-label, .perspective-controls, .pin-tray, .wire-answer, .map-exit-portals, .map-cut-signs, button, a, input, select")) {
          this.groundTap = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
          this.cardBodyTap = null;
        } else {
          this.cardBodyTap = null;
          this.groundTap = null;
        }
      }
      // Mouse presses on cards select text, as on a page; neither a command nor a mouse's other button starts a drag.
      // A drag marks the camera as the person's own, after which no render re-fits
      // it; toolbar clicks used to do that too, which left Clear unable to bring
      // the subject back into the frame (measured 3,846 px off, 2026-10-01).
      if (event.pointerType === "mouse" && event.button !== 0) return;
      // A finger that moves pans wherever on the picture it began, as it scrolls a page from a link: a held card's names
      // are buttons side by side, and a phone's browser gives a touch between two of them to the nearer (2026-12-22).
      const finger = event.pointerType === "touch" && !!target && this.container.contains(target);
      const pressable = target?.closest?.(".pathfind-toolbar, button, [role=button], input, select, textarea, a, .node-card, .thing-card");
      if (pressable && !finger) return;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (this.pointers.size === 2) {
        this.pendingCardTouch = null;
        this.beginCameraGesture();
        const [a, b] = [...this.pointers.values()];
        if (this.isDragging) handleDragEnd(this.runtime, this.viewport, () => this.updateMapTransform());
        this.pinch = { distance: Math.hypot(b.x - a.x, b.y - a.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        return;
      }
      if (this.pointers.size > 2) return;
      if (pressable) {
        this.pendingCardTouch = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
        return;
      }
      // A press on the ground ends a selection, as a press on a page's blank part does, whether or not it becomes a
      // pan. The browser would end it itself, but the pan's `dragging` (theme.css), which keeps the drag from selecting,
      // makes the press land on text that cannot be selected, where the browser leaves a selection standing: the owner,
      // 2026-11-30, found every card's text selected and no press on the map that would end it.
      getSelection()?.removeAllRanges();
      this.beginCameraGesture();
      startDrag(this.runtime, event.clientX, event.clientY, this.viewport);
    });

    window.addEventListener("pointermove", this.handleWindowPointerMove);
    window.addEventListener("pointerup", this.handleWindowPointerUp);
    window.addEventListener("pointercancel", this.handleWindowPointerUp);
    // A press whose release never came (the button let go outside the window, a lost event) is ended at the next press
    // anywhere, before the map's own handler takes the new one, and when the window loses focus or the page is hidden,
    // so that its card never keeps the pointer past the hand that held it.
    const endStalePress = (): void => { if (this.selectionPress) this.endSelectionPress(); };
    window.addEventListener("pointerdown", endStalePress, true);
    window.addEventListener("blur", endStalePress);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") endStalePress(); });
  }

  /**
   * A mouse or pen press on a card's text: the card its selection stays in. A press on a card's control (its Pin,
   * More, a disclosure) selects nothing and leaves a standing selection as a page's button does; a file's and a
   * symbol's names are buttons that are also text. A Shift-press extends a selection from where it stands, so on a card
   * other than the one it stands in it is refused (its default prevented), and the selection stays as it stood: the
   * page's order would have carried it across every card between.
   */
  private beginSelectionPress(event: PointerEvent, target: HTMLElement | null): void {
    this.endSelectionPress();
    if (target?.closest?.("button:not(.local-file-name):not(.symbol-label):not(.thing-name):not(.thing-row):not(.thing-home), [role=button], a, input, select, textarea")) return;
    const card = target?.closest?.<HTMLElement>(".node-card, .thing-card");
    if (!card || !this.container.contains(card)) return;
    if (event.shiftKey) {
      const selection = getSelection();
      const anchor = selection?.rangeCount ? selection.anchorNode : null;
      if (anchor && !card.contains(anchor)) { event.preventDefault(); return; }
    }
    this.selectionPress = { card, pointerId: event.pointerId, x: event.clientX, y: event.clientY };
  }

  /**
   * A selection begun on a card stays in that card, as one begun in a table's cell or a text box stays there: once the
   * press becomes a drag (past the 6 px a click may wander, `bindItemEvents`), the card takes the pointer
   * (`setPointerCapture`), and the browser, finding every point of the drag in the card, carries the selection to the
   * card's edge and no farther, however far the hand goes or the picture moves or zooms under it. The map's order in the
   * page is not the order a reader sees, and a drag across cards selected text the reader never pointed at, as far as
   * all of it (the owner's report of 2026-11-30). Measured that day, this costs a press what a press cost before; the
   * first form, which made every other text of the page unselectable for the hold, restyled the whole page at each
   * press and release, some 100 to 250 ms on this repository's map. A click is not captured, so that it stays the
   * click of the name or row it was pressed on.
   */
  private holdSelectionDrag(event: PointerEvent): void {
    const press = this.selectionPress;
    if (press?.pointerId !== event.pointerId || !press.card.isConnected || press.card.hasPointerCapture(event.pointerId)) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) <= 6) return;
    try { press.card.setPointerCapture(event.pointerId); } catch { this.selectionPress = null; }
  }

  /** Lets go of the press's card: at the release, at a press that follows a release never delivered, at a blur. */
  private endSelectionPress(): void {
    const press = this.selectionPress;
    this.selectionPress = null;
    if (press?.card.hasPointerCapture(press.pointerId)) press.card.releasePointerCapture(press.pointerId);
  }

  /** Whether more than one node in the current graph shares `name` (case-insensitive bare filename). */
  private hasBareNameCollision(name: string): boolean {
    if (!this.bareNameCountsCache) {
      const counts = new Map<string, number>();
      for (const node of this.options.nodesById.values()) {
        const key = node.name.toLowerCase();
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      this.bareNameCountsCache = counts;
    }
    return (this.bareNameCountsCache.get(name.toLowerCase()) ?? 0) > 1;
  }

  /** Re-arm a step newcomer captured before an off-thread Worker layout refinement settles. */
  rearmWorkerRefiningStep(): boolean {
    if (this.workerRefiningStep === null) return false;
    this.stepNewcomer = this.workerRefiningStep;
    return true;
  }

  /** Clear any saved step newcomer once off-thread Worker refinement settles or is cancelled. */
  clearWorkerRefiningStep(): void {
    this.workerRefiningStep = null;
  }

  /** A movement, rather than a tap on readable prose, takes ownership of the camera. */
  private beginCameraGesture(): void {
    this.takeTheView();
    if (this.stage) this.stage.preserveRestoredCamera = false;
    if (this.portalSource === "none") this.exitPortals.clear();
    this.stepNewcomer = null;
    this.workerRefiningStep = null;
    this.pendingFit = false;
    this.directoryArrivalPending = false;
    this.focusRequest = null;
    this.readingFrameTarget = null;
  }

  private bindWheelEvents(): void {
    this.viewport.addEventListener("wheel", this.handleWheel, { passive: false });
  }

  /**
   * Computes and animates a transform that frames the selected card with its
   * surroundings, then stores it as {@link mapInitialTransform} for later
   * {@link resetZoom} calls.
   */
  fitMapToContent(): void {
    const subject = this.subject?.id ?? this.pins.entries.at(-1)?.nodeId;
    const card = subject ? this.container.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(subject)}"]`) : null;
    if (this.reading && card) {
      this.readingFrameTarget = subject ? { nodeId: subject } : null;
      stopCamera(this.runtime);
      this.cancelInertia();
      if (this.stage?.move) {
        this.focusRequest = `.node-card[data-id="${CSS.escape(subject!)}"]`;
        return;
      }
      this.fitMap((extents, frame) => {
        const bounds = extents.focus && this.subject?.id === subject ? extents.focus : withTransformReset(this.container, origin => measureElementBounds(card, origin));
        if (!bounds) return computeFitTransform(extents, frame, this.branches ? { minScale: 1 } : undefined);
        const next = cardReadingTransform(bounds, frame);
        this.readingReferenceScale = next.k;
        return next;
      });
      return;
    }
    // Directory and path-free root arrivals still frame their disclosed contents.
    this.fitMap((extents, frame) => computeFitTransform(extents, frame, this.branches ? { minScale: 1 } : undefined));
  }

  /** One frame for opening, stepping, sharing and returning, in the order shown in the strip. */
  fitMapToPath(): void {
    this.mapUserAdjusted = false;
    this.pendingFit = false;
    this.linesArrival = null;
    this.stepNewcomer = null;
    this.focusRequest = null;
    this.readingFrameTarget = null;
    const { hops, index } = this.options.pathStep();
    const hop = hops[index];
    const cardAt = (i: number): HTMLElement | null => hops[i]
      ? this.contentRoot?.querySelector<HTMLElement>(`.node-card[data-id="${CSS.escape(hops[i].nodeId)}"]`) ?? null : null;
    const card = cardAt(index);
    const row = card && hop.symbol ? this.contentRoot!.querySelector<HTMLElement>(this.lineOf(hop.nodeId, hop.symbol)) : null;
    this.contentRoot?.querySelector('[aria-current="step"]')?.removeAttribute("aria-current");
    (row ?? card?.querySelector(".local-file-name"))?.setAttribute("aria-current", "step");
    this.pathFramePending = !!(this.mirrorMotion?.holdsWires || this.stage?.move);
    if (this.pathFramePending) return;
    this.fitMap((extents, frame) => withTransformReset(this.container, origin => {
      let target = measureElementBounds(card, origin);
      const label = card?.closest(".local-directory-band")?.querySelector<HTMLElement>(":scope > .local-directory-label") ?? null;
      const top = measureElementBounds(label, origin)?.top;
      const room = frame.height - 2 * framePadding(frame).vertical;
      if (target && top !== undefined && target.bottom - top <= room) {
        target = { ...target, top, height: target.bottom - top };
      } else if (target && row && target.height > room) {
        const name = measureElementBounds(row, origin);
        if (name && name.bottom - target.top > room) target = { ...target, top: name.top, bottom: name.bottom, height: name.height };
      }
      // On a narrow map a card wider than it is entered at the step's own name, where that would not fit otherwise.
      const words = row ? measureElementBounds(row.querySelector<HTMLElement>(".symbol-label"), origin) : null, wide = frame.width - 2 * framePadding(frame).horizontal;
      if (target && words && target.width > wide && words.right - target.left > wide) target = { ...target, left: words.left, right: words.right, width: words.width };
      const near = [index - 1, index + 1].flatMap(i => measureElementBounds(cardAt(i), origin) ?? []);
      return computePathFitTransform(extents.content, frame, target, near);
    }));
  }

  /**
   * Measures the content and the map layer's own frame (the transformed layer
   * under the toolbar, measured with its transform reset, not the whole view),
   * sizes the container, and animates to the transform `target` computes.
   */
  private fitMap(target: (extents: LayoutExtents, frame: CornerInsetFrame) => MapTransform): void {
    cancelInertiaFn(this.runtime);
    const measured = this.measureLayoutExtents(), move = this.stage?.move, focus = move?.to.items.get(this.subject?.id ?? "");
    // A picture on its way is framed as it will stand: what the page holds meanwhile is partly the picture it leaves.
    const extents = measured && move ? { content: this.pictureBounds(move.to), focus: focus ? this.itemBounds(focus) : null } : measured;
    const frame = this.frameRect();

    if (!extents) {
      this.mapTransform = { x: 0, y: 0, k: 1 };
      this.updateMapTransform();
      this.mapHasInitialFit = true;
      this.mapInitialTransform = { ...this.mapTransform };
      this.scheduleConnectionRedraw();
      return;
    }

    applyContainerDimensions(this.container, this.overlay, extents.content);
    const next = this.fromInsetFrame(target(extents, frame), frame);
    // At reading size a fractional stop softens the text. Leave all intermediate frames and gestures continuous.
    if (next.k === 1) {
      const ratio = window.devicePixelRatio;
      next.x = Math.round(next.x * ratio) / ratio;
      next.y = Math.round(next.y * ratio) / ratio;
    }
    const path = this.getActivePath();
    if (!path) this.animateCamera(next);
    else if (this.renderedPath) this.easeCamera(next, frame);
    else {
      // A new path replaces the previous scene. Open straight on the chosen rows.
      stopCamera(this.runtime);
      this.mapTransform = next;
      this.updateMapTransform();
    }
    this.mapHasInitialFit = true;
    this.mapInitialTransform = { ...next };
    this.scheduleConnectionRedraw();
  }

}
