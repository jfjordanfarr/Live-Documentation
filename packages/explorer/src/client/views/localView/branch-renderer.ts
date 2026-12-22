/**
 * Builds, measures, animates, and iteratively refines the 2D Local Map's live
 * DOM scene of file cards, directory membranes, closed boxes, and routing lanes.
 *
 * Bridges the pure layout pipeline (`branch-scene`, `branch-restarts`,
 * `branch-motion`) with browser measurements, holding the acted-on card or row
 * still during animated re-layouts and pausing background search when hidden.
 */

import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../shared/types";
import { assignEmptyNestedReposToContainers, formatNestedRepoStatus, indexNestedReposByPath, nestedRepoGlyphMarkup, type HostedEmptyNestedRepo, type NestedRepository } from "../../nested-repos";
import { fileAllowedByFilters, type LocalMapTuning } from "../../types";
import { EMPTY_PIN_SET, isSymbolPinned } from "../pin-state";
import { normalizeSymbolIdentifier } from "../symbolAnchors";
import { alignmentCandidates } from "./branch-alignments";
import { boxKeyOf, easeInOutCubic, scenePose, tweenPose, type Pose } from "./branch-motion";
import type { BoundaryAlignment } from "./branch-placement";
import { candidateStarts, layoutStarts, pictureScore, scoreOf, signalsOf, startName, startOrder, type Start, type StartCosts, type StartSignals } from "./branch-restarts";
import { BAND_BORDER, hostOf, layoutScene, planBranches, sceneDifferences, type Scene, type SceneBox, type SceneMeasurer, type ScenePlan, type SceneTuning } from "./branch-scene";
import { beginSearch, endpointKey, judgeAlignment, judgeStart, nextTrialKind, pinFor, rowBounds, type CardRows, type ResolvedPin, type RowMeasure, type SearchState } from "./branch-search";
import { arrangeExploration, edgeKey, exploreBranches, isClosedDirectory, isRootUnsupported, orderExploration, repackExploration, STRUCTURE_COLUMN_GAP, type BranchGraph, type ClosedDirectory, type DirectoryDisclosure, type Exploration } from "./branches";
import { sameCamera } from "./camera-intent";
import { countsOf, createClosedDirectory, createHiddenCells, createHiddenField, createJoinedCounts, createNodeCard, createRootUnsupported, describeJoinedCounts, hasCloseAction, partitionRuntimeEntries, PIN_GLYPH } from "./card-factory";
import { textMeasure } from "./card-reading";
import { drawsReference } from "./connections";
import type { LocalViewController } from "./controller";
import { cycleOrdersOf, horizontalWire, nextCycleTrial, returningLinks, standingOrders, type CycleTrial } from "./cycle-trials";
import { ancestryButton } from "./directory-ancestry";
import { conduitKey } from "./directory-conduits";
import { isPairLine, NARROW_SHAPE, nominalMeasurer, searchFlowShape, shapeRecord, type FlowShape, type ItemSize, type ShapeSearch } from "./directory-flow";
import { chevronMarkup, fitParentPath, handleParts, handleReach, HANDLE_AIR, HANDLE_INDENT, HANDLE_LINE, HANDLE_STRIP, type Standing } from "./directory-handle";
import { onLayoutGrid } from "./layout-grid";
import { reconstructBranchGraph, serializeExploration, type LayoutWorkerUpdate } from "./layout-worker";
import { createLayoutWorkerClient, type LayoutWorkerClient } from "./layout-worker-client";
import { membranePath } from "./membrane-outline";
import { connectionCount, returningConnections } from "./returning-connections";
import { attendConnections, releaseConnections } from "./symbol-highlight";
import type { LocalEdge, MapTransform } from "./types";
import { symbolDisclosurePlan, unconnectedRow, unconnectedSymbols, type CardExpansionLevel, type UnconnectedSymbols } from "./unconnected-symbols";
import { hubLine, NODE_HUB } from "./wire-gathering";
import { countOf } from "./word-seams";

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * The branch picture's elements, kept across renders by what each one is: a
 * card's wrapper by its file, a membrane's section and a lane's spacer by
 * the pose's box key, a label by its directory. A render builds the cards
 * afresh for the state it draws, but inside the wrapper that stood for the
 * file before, so that the picture moves from where it was to where it now
 * belongs instead of being redrawn (the owner's ask, 2026-10-07). The stage
 * also carries the continuing search that runs after each picture.
 */
/** Recorded card or closed-box DOM state enabling in-place reuse across folder toggles and async refinements. */
interface CachedCardEntry {
  kind: "card" | "closed";
  signature: string;
  /** Exact node payload identity (invalidates automatically across History moments or rescans). */
  nodeRef?: ExplorerNodePayload;
  /** Recorded `(key, element | null)` anchor registrations replayed into the anchor registry on reuse. */
  anchors: Array<[string, HTMLElement | null]>;
}

/** Live DOM stage, card cache, motion state, and async layout worker/search handles for the 2D branch view. */
export interface BranchStage {
  root: HTMLElement;
  wrappers: Map<string, HTMLElement>;
  cardCache: Map<string, CachedCardEntry>;
  boxes: Map<string, HTMLElement>;
  shapes: Map<string, SVGPathElement>;
  /** Companion inset `<path>` drawn inside open directory membranes that represent nested repositories. */
  innerShapes: Map<string, SVGPathElement>;
  /** Subtle top-left corner depth accents drawn on nested directory membranes (`depth >= 1`). */
  corners: Map<string, SVGPathElement>;
  labels: Map<string, HTMLElement>;
  /** What each drawn directory's label says of it, from the exploration drawn: its state and what it hides. */
  disclosures: Map<string, DirectoryDisclosure>;
  /** Closed directories drawn as boxes in the current exploration, for the directory More menu. */
  closed: Map<string, ClosedDirectory>;
  /** The pose the page shows: the picture's once a move has ended, the frame's while one runs; null before the first picture. */
  pose: Pose | null;
  move: Move | null;
  /** Which kind of picture stands: the open folders, what a pin asks for, everything, or a path. */
  picture: string | null;
  /** Whether the last render went from one of the first three kinds to another. */
  turned: boolean;
  /** Whether the last change framed the picture, so that nothing in it is held still: it turned, or stood whole and stays so. */
  framed: boolean;
  search: Search | null;
  /** The flow shape chosen for each set of opened directories under its filters and tuning, kept while the page lives. */
  flowShapes: Map<string, ShapeSearch>;
  /** Unified inline Blob Worker client (lazily booted on first Flow/multi-start job). */
  worker: LayoutWorkerClient | null;
  /** Monotonic job epoch cancelling stale worker replies whenever a new render or user cancel occurs. */
  workerJobId: number;
  /** Whether an off-thread layout worker job is actively running (gates main-thread idle search from racing it). */
  workerActive: boolean;
  /** Whether off-thread layout refinement (or post-worker cycle trials) is currently active. */
  workerRefining: boolean;
  /** Latest deferred worker update buffered while an active move or anti-yank pointer gesture is running. */
  pendingWorkerUpdate: {
    jobId: number;
    update: LayoutWorkerUpdate;
    commit: (merged: LayoutWorkerUpdate) => void;
    shouldDeferPointer: () => boolean;
  } | null;
  /** Keep restored pre-path exploration camera exact across the initial post-restore Worker settlement. */
  preserveRestoredCamera: boolean;
  antiYankTimer: number;
  pointerDown: boolean;
  lastPointerMoveMs: number;
  pointerCleanup: (() => void) | null;
  onRefiningChange?: (refining: boolean) => void;
}

/** One move of the picture from one pose to the next, running. */
interface Move {
  frame: number;
  to: Pose;
  bandPadding: number;
  /** Elements of the previous picture that the new one has no place for: they fade out and go when the move ends. */
  leaving: HTMLElement[];
  /** Elements new to the picture: they fade in at their place. */
  entering: Array<HTMLElement | SVGElement>;
  /** Newly created pass-through lanes that stand at destination coordinates while cards are still gliding. */
  enteringLanes?: HTMLElement[];
  /** Boxed rows (or children of legacy display:contents rows), with their displacement from the new place. */
  rows: RowMotion[];
  /** Boxes whose height travels; `across` keeps horizontal overflow visible (symbol grids never clip card rings). */
  heights?: Array<{ element: HTMLElement; from: number; to: number; across?: boolean }>;
  anchor?: DOMRect;
  /** The element held still, or null to hold nothing; else the card acted on. */
  held?: HTMLElement | null;
  /** The file both pictures hold that the eye is most likely on: what was pressed, else the newest pin. */
  by: string;
  /** The camera's own way through the move, where the picture is framed rather than held: see {@link travelCamera}. */
  camera?: { from: MapTransform; to: MapTransform };
}

/**
 * The camera a fraction `eased` of the way through a move that carries it, so that the card `by`, which both pictures
 * share, goes straight from its old place on the screen to its new one while the layout moves under it.
 */
function travelCamera({ from, to }: NonNullable<Move["camera"]>, by: string, start: Pose, end: Pose, now: Pose, eased: number): MapTransform {
  const k = from.k * (to.k / from.k) ** eased;
  const was = start.items.get(by), is = now.items.get(by), willBe = end.items.get(by);
  const along = (axis: "x" | "y", side: "left" | "top"): number => was && is && willBe
    ? (from[axis] + was[side] * from.k) * (1 - eased) + (to[axis] + willBe[side] * to.k) * eased - is[side] * k
    : from[axis] * (1 - eased) + to[axis] * eased;
  return { x: along("x", "left"), y: along("y", "top"), k };
}

/** Compute a deterministic signature for a mounted file card so unchanged cards can be reused in place across renders. */
function fileCardSignature(
  controller: LocalViewController,
  node: ExplorerNodePayload,
  explored: Exploration,
  presentRow: (id: string, symbol?: string) => RowPresentationState,
  pathEndSymbol: string | undefined,
  readingKey: string
): string {
  const presentation = controller.cardContext.presentation(node);
  const level: CardExpansionLevel = controller.expandedCards.get(node.id) ?? "collapsed";
  const parts: string[] = [
    presentation.subject ? "1" : "0",
    presentation.retained ? "1" : "0",
    presentation.filePinned ? "1" : "0",
    presentation.expanded ? "1" : "0",
    level,
    presentation.showTests ? `T:${presentation.testBacking.map(t => t.id).join(",")}` : `t:${presentation.testBacking.length}`,
    `d:${presentation.docBacking.length}`,
    presentation.symbolOrder,
    explored.members.has(node.id) ? "M" : "P",
    pathEndSymbol ?? "",
    readingKey
  ];
  for (const sym of node.publicSymbols ?? []) {
    const st = presentRow(node.id, sym);
    if (st.hidden) continue;
    parts.push(`${sym}:${presentation.isPinned(sym) ? 1 : 0}${presentation.isDirectlyPinned(sym) ? 1 : 0}${st.muted ? 1 : 0}${st.dimmedUnconnected ? 1 : 0}${st.expandedUnconnected ? 1 : 0}`);
  }
  const intState = presentRow(node.id, "__internals__");
  parts.push(`I:${intState.hidden ? 0 : 1}${presentation.isPinned("__internals__") ? 1 : 0}${presentation.isDirectlyPinned("__internals__") ? 1 : 0}${intState.muted ? 1 : 0}`);
  return parts.join("\0");
}

/** Compute a deterministic signature for a closed directory box so unchanged closed boxes can be reused in place. */
function closedBoxSignature(closed: ClosedDirectory, filterKey: string): string {
  const joined = closed.joined ? `${closed.joined.used}/${closed.joined.users}` : "";
  const joinedNames = closed.joinedFiles?.length ? closed.joinedFiles.join(",") : "";
  const cellFlags = (closed.contents?.files ?? []).map(file => `${file.name}:${file.kind ?? ""}:${file.joined ? 1 : 0}`).join("|");
  const subFlags = (closed.contents?.subdirectories ?? []).map(sub => `${sub.name}:${sub.total}`).join("|");
  return `${closed.path}\0${closed.files}\0${closed.directories}\0${joined}\0${closed.directJoined ?? 0}\0${joinedNames}\0${filterKey}\0${cellFlags}\0${subFlags}`;
}

/** Whether an exploration is an opened folder's grid with no wire at all, which the fast top-packed layout can place. */
function isZeroWireStructure(explored: Exploration): boolean {
  return Boolean(
    explored.structure
    && explored.order.edges.length === 0
    && explored.subgraph.links.length === 0
    && (explored.conduits?.length ?? 0) === 0
  );
}

/** Clear per-render foot controls on a reused card before `dressCards` attaches fresh disclosure pills and cycle notes. */
function stripTransientCardControls(card: HTMLElement): void {
  card.querySelectorAll(":scope > .local-disclosure, :scope > .local-symbol-disclosures, :scope > .local-back-references").forEach(el => el.remove());
}

/** Build a recording CardContext wrapper so every anchor registered while constructing a card is captured for fast reuse. */
function recordingCardContext(
  controller: LocalViewController,
  recorded: Array<[string, HTMLElement | null]>
): typeof controller.cardContext {
  const base = controller.cardContext;
  return {
    ...base,
    registerAnchor(nodeId, role, key, element) {
      recorded.push([key, element]);
      base.registerAnchor(nodeId, role, key, element);
    }
  };
}
interface PageAnswers {
  natural: Map<string, number>;
  heights: Map<string, number>;
  /** Each drawn directory's label height at its width, by directory. */
  labelHeights: Map<string, number>;
}

/** A picture's price as the search reads it, term by term: the page's signals, its ranking's two terms, and the totals. */
interface PricedRecord {
  signals: StartSignals;
  horizontal: number;
  returns: number;
  base: number;
  withChurn: number;
}

/** One cycle trial: its prices against the shown picture's, and whether it was adopted. */
interface CycleRecord {
  shown: number;
  predicted: PricedRecord;
  measured: PricedRecord | null;
  adopted: boolean;
}

/** The continuing competition over ordering starts and boundary joins, priced from the page's measured cards and endpoints. */
interface Search {
  state: SearchState;
  incumbent: { branches: BranchGraph; scene: Scene };
  alignmentEnabled: boolean;
  alignments: BoundaryAlignment[][];
  alignmentIndex: number;
  alignmentTried: number;
  alignmentAdopted: number;
  preferAlignment: boolean;
  exploration: Exploration;
  sceneTuning: SceneTuning;
  sweeps: number;
  costs: StartCosts;
  moveMs: number;
  answers: PageAnswers;
  rows: Map<string, CardRows>;
  /**
   * The orders the picture's cycles offer, tried first (2026-11-16), and where the next trial is looked for; tried only
   * while the search searches at all. A cycle trial ranks the picture anew, so it is priced with what a ranking changes:
   * the wires' horizontal length and the Return Cost of every returning link, which `pictureScore` adds to every price
   * the order step, the search and the page's report name, so that all of them stand on one price.
   */
  cycleOrders: CycleTrial[];
  cycleNext: number;
  cyclesEnabled: boolean;
  cycleTried: number;
  cycleAdopted: number;
  returnCost: number;
  /** The opened directories' shape the picture stands in, which a cycle trial's ranking is laid out in too; none outside flow order. */
  shape: FlowShape | null;
  /** Lays another ranking's columns out by the sizes this picture's cards measured; null where none were. */
  repack: ((exploration: Exploration) => Exploration) | null;
  /**
   * Whether the cached rows hold the endpoints of every reference between two files, a returning one's too, which only
   * a cycle's trial needs: measured when the first is tried, in idle time, so that the first draw reads no endpoint
   * the search alone needs.
   */
  everyEndpoint: boolean;
  /** Each cycle trial's prices, predicted on the cached measurements and, when it went so far, measured on the page. */
  cycleRecords: CycleRecord[];
  /** The idle callback or timer waiting to run the next start; zero when none. */
  handle: number;
  /** Takes the next step when the page is idle; a move that ends calls it. */
  resume: () => void;
}

/** A stage for a root that holds nothing yet. */
export function createStage(root: HTMLElement, onRefiningChange?: (refining: boolean) => void): BranchStage {
  return {
    root, wrappers: new Map(), cardCache: new Map(), boxes: new Map(), shapes: new Map(), innerShapes: new Map(), corners: new Map(),
    labels: new Map(), disclosures: new Map(), closed: new Map(), pose: null, move: null, picture: null, turned: false, framed: false, search: null,
    flowShapes: new Map(), worker: null, workerJobId: 0, workerActive: false, workerRefining: false,
    pendingWorkerUpdate: null, preserveRestoredCamera: false, antiYankTimer: 0, pointerDown: false, lastPointerMoveMs: 0,
    pointerCleanup: null, onRefiningChange
  };
}

/** Notify listeners when Flow refinement starts or settles. */
function setRefining(stage: BranchStage, refining: boolean): void {
  if (stage.workerRefining === refining) return;
  stage.workerRefining = refining;
  stage.onRefiningChange?.(refining);
}

/** Cancel any active off-thread layout job and buffered anti-yank adoption without tearing down the worker. */
function cancelWorkerJob(stage: BranchStage): void {
  const prevId = stage.workerJobId;
  stage.workerJobId++;
  stage.workerActive = false;
  stage.pendingWorkerUpdate = null;
  stage.preserveRestoredCamera = false;
  if (stage.antiYankTimer) {
    window.clearTimeout(stage.antiYankTimer);
    stage.antiYankTimer = 0;
  }
  stage.worker?.cancel(prevId);
  setRefining(stage, false);
}

/** Flush any deferred worker update once an in-progress layout move ends or the anti-yank pointer window clears. */
function flushPendingWorkerUpdate(stage: BranchStage): void {
  const pending = stage.pendingWorkerUpdate;
  if (!pending) return;
  if (stage.workerJobId !== pending.jobId) {
    stage.pendingWorkerUpdate = null;
    return;
  }
  if (stage.move) return;
  if (pending.update.adopted && pending.shouldDeferPointer()) {
    if (!stage.antiYankTimer) {
      const waitMs = stage.pointerDown
        ? 400
        : Math.max(60, 360 - (performance.now() - stage.lastPointerMoveMs));
      stage.antiYankTimer = window.setTimeout(() => {
        stage.antiYankTimer = 0;
        const current = stage.pendingWorkerUpdate;
        if (!current || stage.workerJobId !== current.jobId || stage.move) return;
        if (current.update.adopted && current.shouldDeferPointer()) {
          // Never starve: commit after one bounded grace wait even if pointer stays resting/nudging.
          stage.antiYankTimer = window.setTimeout(() => {
            stage.antiYankTimer = 0;
            const delayed = stage.pendingWorkerUpdate;
            if (!delayed || stage.workerJobId !== delayed.jobId || stage.move) return;
            stage.pendingWorkerUpdate = null;
            delayed.commit(delayed.update);
          }, 250);
          return;
        }
        stage.pendingWorkerUpdate = null;
        current.commit(current.update);
      }, waitMs);
    }
    return;
  }
  stage.pendingWorkerUpdate = null;
  if (stage.antiYankTimer) {
    window.clearTimeout(stage.antiYankTimer);
    stage.antiYankTimer = 0;
  }
  pending.commit(pending.update);
}

/** Stop looking for a better arrangement and keep the picture that is drawn, as when two cards are being compared. */
export function cancelFlowRefinement(stage: BranchStage): void {
  cancelWorkerJob(stage);
  stopSearch(stage);
  stage.root.dataset.searchStatus = "settled";
  stage.root.dataset.layoutSettled = "true";
}

/** Pause both the active off-thread layout worker and any main-thread idle search without discarding progress. */
export function pauseStageSearch(stage: BranchStage | null): void {
  if (!stage) return;
  if (stage.search) pauseSearch(stage.search);
  if (stage.workerActive) stage.worker?.pause(stage.workerJobId);
}

/** Resume a paused layout worker or main-thread idle search from its exact saved search state. */
export function resumeStageSearch(controller: LocalViewController, stage: BranchStage | null): void {
  if (!stage) return;
  if (stage.workerActive) {
    stage.worker?.resume(stage.workerJobId);
    flushPendingWorkerUpdate(stage);
    return;
  }
  stage.search?.resume();
  void controller;
}

/** Ends whatever move the stage runs, where it stands, and its search; the stage's elements are the caller's to remove. */
export function dropStage(stage: BranchStage): void {
  cancelWorkerJob(stage);
  stage.worker?.dispose();
  stage.worker = null;
  stage.pointerCleanup?.();
  stage.pointerCleanup = null;
  stopSearch(stage);
  endMove(stage, false);
}

/** Track live pointer activity on the map container so async Worker refinements never yank cards out from under an active hand. */
function attachAntiYankListeners(controller: LocalViewController, stage: BranchStage): void {
  if (stage.pointerCleanup) return;
  const target = controller.runtime.container;
  const onDown = (): void => { stage.pointerDown = true; };
  const onUp = (): void => {
    stage.pointerDown = false;
    flushPendingWorkerUpdate(stage);
  };
  const onMove = (): void => { stage.lastPointerMoveMs = performance.now(); };
  target.addEventListener("pointerdown", onDown, { passive: true });
  window.addEventListener("pointerup", onUp, { passive: true });
  window.addEventListener("pointercancel", onUp, { passive: true });
  target.addEventListener("pointermove", onMove, { passive: true });
  stage.pointerCleanup = () => {
    target.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    target.removeEventListener("pointermove", onMove);
  };
}

/**
 * The order the continuing search last adopted for each cycle this session, by the cycle's files and references
 * (2026-11-16): where the next picture holding that cycle starts, so that a person who pins on does not watch a cycle
 * turn back and forth. It is a start, not a verdict: the search judges it in the new picture like any other.
 */
const cycleMemory = new WeakMap<LocalViewController, Map<string, string[]>>();

/** The disclosure as the controller holds it, ranked with the cycles' orders given; the greedy order for any not given. */
function exploreWith(controller: LocalViewController, orders?: ReadonlyMap<string, readonly string[]>): Exploration {
  const { state } = controller.options, graphData = controller.graph, moment = controller.showsMoment;
  const tuning = state.tuning.localMap;
  return exploreBranches(controller.subject, graphData, controller.pins, node => controller.shouldIncludeNode(node), {
    symbolOrder: tuning.symbolOrder,
    ranking: { pull: tuning.rankingPull, tie: tuning.rankingTie, orders },
    membraneDepth: tuning.membraneDepth,
    openDirectories: controller.openDirectories,
    // History omits file prose. The path, like the graph, already uses the names at the displayed commit.
    reading: moment ? [] : state.reading,
    path: controller.getActivePath() ?? undefined,
    directoryFlow: controller.showsEverything,
    onlyPinned: !controller.showsEverything,
    structure: controller.arrangement === "structure",
    // Tuning's Pin That Many Use (a trial of 2026-12-03, the default since 2026-12-04): past N joined files, the pin's
    // path in the tree with its folders closed, counted.
    ...(tuning.hubPins === "folders" ? { hub: { openConnected: controller.openConnected } } : {})
  });
}

/**
 * The same canonical disclosure is used to build a scene and to recognize a text-only reading change. Its cycles stand in
 * the greedy order, or in the order this session last adopted for them; nothing is priced before the picture is drawn.
 */
function explorationOf(controller: LocalViewController): Exploration {
  const explored = exploreWith(controller);
  const memory = cycleMemory.get(controller);
  const remembered = explored.ranking.cycles.flatMap(cycle => {
    const order = memory?.get(cycle.key);
    return order && order.join("\0") !== cycle.order.join("\0") ? [[cycle.key, order] as const] : [];
  });
  return remembered.length ? exploreWith(controller, new Map(remembered)) : explored;
}

/** The scene's dials from the tuning; an opened directory in flow order stands its columns from the top (2026-11-12), and zero-wire Structure trims the column gutter to `56 px` for clear membrane separation without unused wire lanes. */
const sceneTuningOf = (tuning: LocalMapTuning, flow: boolean, structure = false): SceneTuning => ({
  columnGap: structure ? Math.min(tuning.columnGap, STRUCTURE_COLUMN_GAP) : tuning.columnGap,
  itemGap: tuning.itemGap, bandGap: tuning.bandGap, neck: tuning.membraneNeck, bandPadding: tuning.membranePadding, cardMaxWidth: tuning.cardMaxWidth,
  evenness: tuning.membraneEvenness, levelness: tuning.rowLevelness, ...(flow ? { fromTop: true } : null)
});

/**
 * Least Gain, a share of the shown picture's price, from the tuning's per cent (0.1 by default since the owner's decision
 * of 2026-11-30); none below zero.
 */
const leastGainOf = (tuning: LocalMapTuning): number => Math.max(0, tuning.searchLeastGain ?? 0) / 100;

/** What a picture's crossings, size, churn and shape cost, from the tuning. */
const startCostsOf = (tuning: LocalMapTuning): StartCosts => ({ crossing: tuning.crossingCost, height: tuning.heightCost, width: tuning.widthCost, churn: tuning.churnCost,
  evenness: tuning.membraneEvenness, levelness: tuning.rowLevelness, steps: tuning.membraneSimplicity });


/** Another reading or ranking of the picture's files, its columns laid out as the picture's were. */
const arrangedAs = (search: Search, explored: Exploration): Exploration =>
  search.shape ? arrangeExploration(explored, search.shape) : search.repack?.(explored) ?? explored;

/** Update fixed-slot text and its controls without rebuilding an unchanged scene or restarting its search. */
export function refreshReadingPresentation(controller: LocalViewController, stage: BranchStage): boolean {
  const reading = controller.reading, search = stage.search;
  if (!reading || !search || !stage.pose) return false;
  const next = explorationOf(controller);
  if (!sameReadingScope(search.exploration, next)) return false;
  const presentRow = rowPresentation(controller, next);
  const rows: Array<{ row: HTMLElement; muted: boolean; dimmedUnconnected: boolean }> = [];
  const nodeById = new Map(next.subgraph.nodes.map(node => [node.id, node]));
  for (const card of cardsOf(stage)) {
    if (!card.classList.contains("node-card")) continue;
    const node = nodeById.get(card.dataset.id!) ?? controller.options.nodesById.get(card.dataset.id!);
    const closes = card.querySelector(".local-file-close") !== null;
    if (!node || closes !== hasCloseAction(controller.cardContext.presentation(node))) return false;
    const mounted = new Map<string, HTMLElement>();
    for (const row of card.querySelectorAll<HTMLElement>(".symbol-row")) {
      const sym = row.dataset.symbol ?? "__internals__";
      const state = presentRow(node.id, sym);
      if (state.hidden) return false;
      if (row.classList.contains("branch-symbol-hidden") !== state.hidden) return false;
      if (row.classList.contains("branch-symbol-expanded-unconnected") !== state.expandedUnconnected) return false;
      mounted.set(sym, row);
      rows.push({ row, muted: state.muted, dimmedUnconnected: state.dimmedUnconnected });
    }
    // Any previously omitted hidden row that just became visible requires a structural rebuild to mount its DOM.
    for (const sym of node.publicSymbols ?? []) {
      if (!presentRow(node.id, sym).hidden && !mounted.has(sym)) return false;
    }
    const archetype = (node.archetype || "").toLowerCase();
    const isNoSymbol = archetype === "asset" || ((archetype === "related-doc" || archetype === "document") && !(node.publicSymbols?.length));
    if (!isNoSymbol && !presentRow(node.id, "__internals__").hidden && !mounted.has("__internals__")) return false;
  }
  // Every structural check precedes every write. The current row order, measured answers and search counters survive.
  const change = (): void => {
    reading.updatePresentation();
    for (const { row, muted, dimmedUnconnected } of rows) {
      row.classList.toggle("branch-symbol-muted", muted);
      row.classList.toggle("branch-symbol-unconnected", dimmedUnconnected);
    }
    search.exploration = arrangedAs(search, next);
  };
  // A fold or a restore that shortens or lengthens a slot row (2026-11-13) changes its card's box: the same scene is laid
  // out again around the acted-on card held still, its rows, foot and height travelling together.
  if (reading.rowsChange()) refreshReadingGeometry(controller, stage, change, false);
  else change();
  return true;
}

/** Membership, not a learned arrangement or a raw list of reading choices, determines whether a scene is unchanged. */
function sameReadingScope(before: Exploration, after: Exploration): boolean {
  const links = (value: Exploration): Map<string, LocalEdge> => new Map(value.subgraph.links.map(edge => [edgeKey(edge), edge]));
  return before.structure === after.structure
    && sameMembers(before.subgraph.nodes.map(node => node.id), after.subgraph.nodes.map(node => node.id))
    && sameMap(links(before), links(after), (a, b) => a.referenceCount === b.referenceCount && a.direction === b.direction && a.gathered === b.gathered)
    && sameMembers(before.members, after.members)
    && sameMap(before.order.rows, after.order.rows, sameMembers)
    && sameMap(before.hiddenConnections, after.hiddenConnections, (a, b) => a === b)
    && sameMap(before.closed, after.closed, (a, b) => a.files === b.files && a.directories === b.directories)
    && sameMap(before.directories, after.directories, (a, b) => a.state === b.state
      && a.hiddenFiles === b.hiddenFiles && a.hiddenDirectories === b.hiddenDirectories);
}

function sameMembers<T>(before: Iterable<T>, after: Iterable<T>): boolean {
  const left = new Set(before), right = new Set(after);
  return left.size === right.size && [...left].every(value => right.has(value));
}

function sameMap<T>(before: ReadonlyMap<string, T>, after: ReadonlyMap<string, T>, same: (left: T, right: T) => boolean): boolean {
  return before.size === after.size && [...before].every(([key, value]) => after.has(key) && same(value, after.get(key)!));
}

interface RowPresentationState {
  hidden: boolean;
  muted: boolean;
  dimmedUnconnected: boolean;
  hiddenConnected: boolean;
  hiddenUnconnected: boolean;
  expandedConnected: boolean;
  expandedUnconnected: boolean;
}

/**
 * The canonical row disclosure and emphasis, shared by structural rendering and text-only reading refreshes.
 * Partitions each card's public symbols (excluding Internals) into default-visible (`V`), collapsible connected (`C`),
 * and collapsible globally-unconnected (`U`), honoring L0 (`collapsed`), L1 (`connected`), and L2 (`all`).
 */
function rowPresentation(
  controller: LocalViewController,
  exploration: Exploration,
  expandedCards: ReadonlyMap<string, CardExpansionLevel> = controller.expandedCards
): (id: string, symbol?: string) => RowPresentationState {
  const { state } = controller.options;
  const path = controller.getActivePath();
  const connected = new Set<string>();
  const key = (id: string, symbol?: string): string => `${id}\0${normalizeSymbolIdentifier(symbol) ?? "__internals__"}`;
  for (const [id, rows] of exploration.relevantSymbols) for (const row of rows) connected.add(key(id, row));
  if (!path) for (const pin of controller.pins.entries) connected.add(key(pin.nodeId, pin.symbol));
  const alone = unconnectedOf(controller.graph);
  const inspected = state.inspection?.kind === "file" ? state.inspection : null;
  const runtimeEntrySymbols = new Map<string, ReadonlySet<string>>();
  for (const node of exploration.subgraph.nodes) {
    const { bySymbol } = partitionRuntimeEntries(node);
    if (bySymbol.size > 0) runtimeEntrySymbols.set(node.id, new Set(bySymbol.keys()));
  }
  return (id, symbol) => {
    const level: CardExpansionLevel = expandedCards.get(id) ?? "collapsed";
    const isInternals = !symbol || symbol === "__internals__";
    const wholeFile = !path && !!controller.reading?.showsAllRows(id);
    // A card that draws every row because it is pinned whole or is the subject: what the Unconnected lever acts on.
    const whole = !path && (controller.isPinned(id, "*") || id === state.selectedNode?.id);
    const read = !!controller.reading?.showsRow(id, symbol ?? "__internals__");
    const joined = connected.has(key(id, symbol));
    const name = normalizeSymbolIdentifier(symbol);
    const globallyUnconnected = !isInternals && !!name && !!alone.get(id)?.has(name);
    // A symbol-matched runtime entry doorway (e.g. Java `main`, CLI command) is an active external boundary
    // and stays visible on its card rather than being folded behind `+N unconnected`.
    const runtimeDoorway = !isInternals && !!symbol && Boolean(runtimeEntrySymbols.get(id)?.has(symbol));
    const asked = read
      || runtimeDoorway
      || (!isInternals && !!symbol && isSymbolPinned(controller.pins, id, symbol))
      || (inspected?.nodeId === id && normalizeSymbolIdentifier(inspected.symbol) === name);

    if (isInternals) {
      const hidden = !(level !== "collapsed" || wholeFile || whole)
        && Boolean(path || !read)
        && Boolean(path || state.tuning.localMap.collapseOnPin)
        && !joined;
      return {
        hidden,
        muted: !controller.isPinned(id, "*") && !read && !joined && level === "collapsed",
        dimmedUnconnected: false,
        hiddenConnected: false,
        hiddenUnconnected: false,
        expandedConnected: false,
        expandedUnconnected: false
      };
    }

    const hiddenAtCollapsed = whole
      ? unconnectedRow({ unconnected: globallyUnconnected, wholeCard: true, asked, revealed: wholeFile }) === "folded"
      : !wholeFile && Boolean(path || !read) && Boolean(path || state.tuning.localMap.collapseOnPin) && !joined;

    const isC = hiddenAtCollapsed && !globallyUnconnected;
    const isU = hiddenAtCollapsed && globallyUnconnected;
    const hidden = (isC && level === "collapsed") || (isU && level !== "all");
    const expandedConnected = isC && level !== "collapsed";
    const expandedUnconnected = isU && level === "all";
    // Globally unconnected rows stay visibly dimmer than connected rows when expanded, unless the person
    // specifically asked for that symbol (pinned by name, inspected, or explicitly read).
    const dimmedUnconnected = !hidden && globallyUnconnected && !asked;
    // Non-joined connected rows on unpinned non-expanded cards stay subordinate to wired rows; explicitly expanded
    // connected rows stand inside primary .node-symbols at full connected brightness.
    const muted = !dimmedUnconnected && !controller.isPinned(id, "*") && !read && !joined && level === "collapsed";

    return {
      hidden,
      muted,
      dimmedUnconnected,
      hiddenConnected: isC && hidden,
      hiddenUnconnected: isU && hidden,
      expandedConnected,
      expandedUnconnected
    };
  };
}

/** Each graph's unconnected symbols, worked out once for the graph the map shows (today's, or a moment of the history's). */
const unconnectedByGraph = new WeakMap<ExplorerGraphPayload, UnconnectedSymbols>();
function unconnectedOf(graph: ExplorerGraphPayload): UnconnectedSymbols {
  let found = unconnectedByGraph.get(graph);
  if (!found) unconnectedByGraph.set(graph, found = unconnectedSymbols(graph));
  return found;
}

/**
 * Render the independently retained branches with the Local Map's cards,
 * symbol pins and interface colours, placed by the scene of
 * `branch-scene.ts`: the cards and lanes of every column stand where the
 * wires between pins are shortest, inside the directory membranes the order
 * chose, each membrane one segment per column following its members and
 * drawn as one outline, and each lane as tall as the slots its wires spread.
 * The exploration is ranked once and ordered from several starts (the
 * ranking's order, the previous picture's, and seeded shuffles, as
 * `branch-restarts.ts` names them); each start is measured on the page's
 * own cards and placed exactly, and the cheapest picture is drawn. This
 * module builds the cards once, measures them for every start, then builds
 * the chosen scene's sections and lanes and applies the layout; the elements
 * keep the names the router, the deck and the perspective transition read.
 * When the stage already shows a picture, the new one is not applied at once:
 * every element the two share slides from its old place to its new over the
 * tuning's move length, the rows of a card with them, what is new fades in
 * and what is gone fades out, the wires are redrawn every frame, and the card
 * the person last interacted with is held still on screen by the camera.
 * After the picture is drawn, the continuing search alternates ordering
 * starts and boundary joins in idle moments, moving to a better picture.
 * The layout's dials come from the Local Map's tuning.
 */
export function renderBranches(controller: LocalViewController, stage: BranchStage): boolean {
  const started = performance.now();
  const { state } = controller.options;
  const tuning = state.tuning.localMap;
  const { root } = stage;
  const path = controller.getActivePath();
  const scale = controller.runtime.mapTransform.k || 1;
  // Capture the visible rows before ending an interrupted move removes their current displacement.
  const oldRows = stage.pose ? rowOffsets(stage, scale) : null;
  // A move still running ends where it stands, and any previous search or worker job is cancelled immediately.
  cancelWorkerJob(stage);
  controller.clearWorkerRefiningStep();
  stopSearch(stage);
  endMove(stage, false);
  attachAntiYankListeners(controller, stage);
  const previous = stage.pose;

  const explored = explorationOf(controller);
  if (explored.subgraph.nodes.length === 0) {
    controller.branches = null;
    controller.currentSubgraph = explored.subgraph;
    return false;
  }
  // Every drawn directory's label says what this picture makes of it; the labels already made are refilled.
  stage.disclosures = explored.directories;
  stage.closed = explored.closed;
  const nestedReposForRender = controller.options.nestedRepositories;
  const nestedByPathForRender = nestedReposForRender && nestedReposForRender.length > 0
    ? indexNestedReposByPath(nestedReposForRender)
    : null;
  for (const [directory, label] of stage.labels) fillLabel(controller, label, directory, explored.directories.get(directory), nestedByPathForRender);
  root.classList.add("branch-mode", "local-placed");
  root.classList.toggle("path-mode", !!path);
  root.style.gridTemplateColumns = "";
  root.style.alignItems = "";
  const zeroWireStructure = isZeroWireStructure(explored);
  const sceneTuning = sceneTuningOf(tuning, explored.flow || zeroWireStructure, zeroWireStructure);
  const presentRow = rowPresentation(controller, explored);
  const filterKey = `${state.filters.showCode !== false ? 1 : 0}${state.filters.showTests ? 1 : 0}${state.filters.showAssets ? 1 : 0}${state.filters.showDocs !== false ? 1 : 0}${state.filters.showUnsupported !== false ? 1 : 0}`;
  const defaultReadingOpen = state.showDescriptions !== false ? "1" : "0";
  const readingChoicesByNode = new Map<string, string>();
  for (const choice of state.reading ?? []) {
    const prev = readingChoicesByNode.get(choice.nodeId) ?? "";
    readingChoicesByNode.set(choice.nodeId, `${prev}|${choice.symbol ?? ""}:${choice.open ? 1 : 0}`);
  }
  const pathEndSymbolOf = (id: string): string | undefined => {
    if (!path) return undefined;
    if (path.nodeIds[0] === id) return path.fromSymbol;
    if (path.nodeIds[path.nodeIds.length - 1] === id) return path.toSymbol;
    return undefined;
  };

  // First pass: decide which mounted cards/boxes can be reused in place so `CardReading.retain` runs before new attaches.
  const reusePlan = new Map<string, { reuse: boolean; signature: string }>();
  const reusedReadingIds = new Set<string>();
  for (const node of explored.subgraph.nodes) {
    const wrapper = stage.wrappers.get(node.id);
    const cached = stage.cardCache.get(node.id);
    if (isRootUnsupported(node)) {
      reusePlan.set(node.id, { reuse: false, signature: "" });
    } else if (isClosedDirectory(node)) {
      const closed = explored.closed.get(node.id)!;
      const sig = closedBoxSignature(closed, filterKey);
      const reuse = Boolean(wrapper?.firstElementChild?.classList.contains("local-directory-closed") && cached?.kind === "closed" && cached.signature === sig);
      reusePlan.set(node.id, { reuse, signature: sig });
    } else {
      const readingKey = `${defaultReadingOpen}${readingChoicesByNode.get(node.id) ?? ""}`;
      const sig = fileCardSignature(controller, node, explored, presentRow, pathEndSymbolOf(node.id), readingKey);
      const existing = wrapper?.firstElementChild as HTMLElement | null;
      const reuse = Boolean(
        existing?.classList.contains("node-card")
        && !existing.querySelector(".node-symbols-unconnected")
        && cached?.kind === "card"
        && cached.nodeRef === node
        && cached.signature === sig
      );
      reusePlan.set(node.id, { reuse, signature: sig });
      if (reuse) reusedReadingIds.add(node.id);
    }
  }
  controller.reading?.retain(reusedReadingIds);

  // Build only new or state-changed cards/closed boxes; reuse unchanged DOM in place and replay recorded anchors.
  const entering: HTMLElement[] = [];
  const kept = new Set<string>();
  const refocusDisclosure = new Map<string, string | null>();
  for (const node of explored.subgraph.nodes) {
    let wrapper = stage.wrappers.get(node.id);
    if (!wrapper) {
      wrapper = document.createElement("div");
      wrapper.className = "local-column center";
      wrapper.dataset.direction = "center";
      wrapper.dataset.position = "center";
      wrapper.classList.toggle("local-closed-directory", isClosedDirectory(node));
      stage.wrappers.set(node.id, wrapper);
      if (previous) entering.push(wrapper);
    }
    const planEntry = reusePlan.get(node.id)!;
    if (isRootUnsupported(node)) {
      stage.cardCache.delete(node.id);
      wrapper.replaceChildren(createRootUnsupported(controller.cardContext, explored.rootUnsupported!));
    } else if (isClosedDirectory(node)) {
      if (planEntry.reuse) {
        const cached = stage.cardCache.get(node.id)!;
        for (const [key, element] of cached.anchors) controller.registerAnchor(node.id, "center", key, element);
      } else {
        // A render builds a changed box anew; keyboard focus passes to the new handle or More button.
        const focused = wrapper.contains(document.activeElement) ? document.activeElement : null;
        const anchors: Array<[string, HTMLElement | null]> = [];
        const closedData = explored.closed.get(node.id)!;
        const closedEl = createClosedDirectory(recordingCardContext(controller, anchors), closedData);
        if (nestedByPathForRender) {
          const repo = nestedByPathForRender.get(closedData.path);
          if (repo) {
            closedEl.dataset.nestedRepo = repo.state;
            const status = formatNestedRepoStatus(repo, controller.options.rootName || ".");
            const nameBtn = closedEl.querySelector<HTMLElement>(".local-directory-closed__name");
            if (nameBtn) {
              nameBtn.insertAdjacentHTML("beforeend", `<span class="local-nested-glyph" aria-hidden="true">${nestedRepoGlyphMarkup("local-nested-svg")}</span>`);
              nameBtn.title = `${nameBtn.title}\n${status}`;
            }
            closedEl.title = `${closedEl.title} · ${status}`;
          }
        }
        wrapper.replaceChildren(closedEl);
        stage.cardCache.set(node.id, { kind: "closed", signature: planEntry.signature, anchors });
        if (focused) wrapper.querySelector<HTMLElement>(focused.classList.contains("local-directory-actions") ? ".local-directory-actions" : ".local-directory-handle")?.focus({ preventScroll: true });
      }
    } else {
      const activeEl = document.activeElement as HTMLElement | null;
      if (wrapper.contains(activeEl) && activeEl?.matches("[data-symbol-disclosure]")) {
        refocusDisclosure.set(node.id, activeEl.dataset.disclosureTarget ?? null);
      }
      if (planEntry.reuse) {
        const card = wrapper.firstElementChild as HTMLElement;
        const cached = stage.cardCache.get(node.id)!;
        for (const [key, element] of cached.anchors) controller.registerAnchor(node.id, "center", key, element);
        stripTransientCardControls(card);
        card.classList.toggle("branch-member", explored.members.has(node.id));
      } else {
        const anchors: Array<[string, HTMLElement | null]> = [];
        const card = createNodeCard(
          recordingCardContext(controller, anchors),
          node,
          "center",
          symbol => !presentRow(node.id, symbol).hidden
        );
        card.classList.add("focus-node");
        card.classList.toggle("branch-member", explored.members.has(node.id));
        wrapper.replaceChildren(card);
        stage.cardCache.set(node.id, { kind: "card", signature: planEntry.signature, nodeRef: node, anchors });
      }
    }
    const hop = path?.nodeIds.indexOf(node.id) ?? -1;
    wrapper.classList.toggle("path-node", hop >= 0);
    wrapper.classList.toggle("path-origin", hop === 0);
    wrapper.classList.toggle("path-destination", !!path && hop === path.nodeIds.length - 1);
    if (hop >= 0) wrapper.dataset.pathIndex = String(hop);
    else delete wrapper.dataset.pathIndex;
    root.append(wrapper);
    kept.add(node.id);
  }
  const leaving: HTMLElement[] = [];
  for (const [id, wrapper] of stage.wrappers) {
    if (kept.has(id)) continue;
    stage.wrappers.delete(id);
    stage.cardCache.delete(id);
    leaving.push(wrapper);
  }
  dressCards(controller, cardsOf(stage), explored, presentRow);
  for (const [id, symbol] of [[path?.nodeIds[0], path?.fromSymbol], [path?.nodeIds[path.nodeIds.length - 1], path?.toSymbol]]) {
    if (!id || !symbol) continue;
    stage.wrappers.get(id)?.querySelectorAll<HTMLElement>(".symbol-row").forEach(row => {
      if (normalizeSymbolIdentifier(row.dataset.symbol) === normalizeSymbolIdentifier(symbol)) row.classList.add("symbol-pinned", "symbol-pinned-named");
    });
  }

  // The starts, each ordered, planned, priced and placed; the cheapest picture is kept. The page's answers that no start
  // changes are kept for the search.
  const answers: PageAnswers = { natural: new Map(), heights: new Map(), labelHeights: new Map() };
  const costs = startCostsOf(tuning);
  const oracleStartMode = Boolean((window as StartOracleWindow).__localMapStartOracle);
  const oracleAdoptMode = Boolean((window as AdoptionOracleWindow).__localMapAdoptionOracle);
  const synchronous = zeroWireStructure || tuning.orderSeed !== null || oracleStartMode;
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const moveMs = reduced ? 0 : Math.max(0, tuning.moveMs);

  let exploration = explored;
  let repack: Search["repack"] = null;
  if ((zeroWireStructure || explored.pinned) && stage.wrappers.size > 0) {
    // Lay the columns out against the cards as they are: tall ones widen their folder's grid, and a long rank of a pin's
    // connected files wraps, instead of stacking beneath an estimate.
    // Rows a person has unfolded are left out of the measure: reading a card's long list never rearranges the cards round it.
    const maxWidth = tuning.cardMaxWidth === null ? "" : `${tuning.cardMaxWidth}px`;
    for (const wrapper of stage.wrappers.values()) {
      wrapper.style.width = "max-content";
      wrapper.style.maxWidth = maxWidth;
    }
    const folded = rowPresentation(controller, explored, new Map());
    const unfolded = [...controller.expandedCards.keys()].flatMap(id =>
      [...stage.wrappers.get(id)?.querySelectorAll<HTMLElement>(".symbol-row:not(.branch-symbol-hidden)") ?? []].filter(row => folded(id, row.dataset.symbol).hidden));
    for (const row of unfolded) row.classList.add("branch-symbol-hidden");
    const measuredSizes = new Map<string, ItemSize>();
    for (const [id, wrapper] of stage.wrappers) {
      const width = naturalWidthOf(wrapper, scale);
      const height = wrapper.offsetHeight;
      if (width > 0 && height > 0) measuredSizes.set(id, { width, height });
    }
    for (const row of unfolded) row.classList.remove("branch-symbol-hidden");
    if (measuredSizes.size > 0) {
      const options = { columnGap: sceneTuning.columnGap, itemGap: sceneTuning.itemGap, bandGap: sceneTuning.bandGap, bandInset: sceneTuning.bandPadding + BAND_BORDER };
      repack = other => repackExploration(other, measuredSizes, options);
      exploration = repack(explored);
    }
  }
  let shape: FlowShape | null = null;
  let shapeKey: string | null = null;
  let cachedShape: ShapeSearch | undefined;
  delete root.dataset.flowShape;
  delete root.dataset.flowShapes;
  delete root.dataset.flowShapeMs;
  if (explored.arrangement) {
    shapeKey = JSON.stringify([[...controller.openDirectories].sort(), state.filters.showCode !== false, state.filters.showTests, state.filters.showAssets, state.filters.showDocs !== false, state.filters.showUnsupported !== false, tuning]);
    cachedShape = stage.flowShapes.get(shapeKey);
    if (cachedShape) {
      shape = cachedShape.shape;
      exploration = arrangeExploration(explored, shape);
      root.dataset.flowShape = JSON.stringify(shapeRecord(cachedShape.shape));
      root.dataset.flowShapes = JSON.stringify(cachedShape.priced.map(({ shape: s, price }) => ({ ...shapeRecord(s), price: Math.round(price) })));
    } else if (synchronous) {
      const shaping = performance.now();
      cachedShape = shapeOfDirectories(controller, sceneTuning, costs);
      stage.flowShapes.set(shapeKey, cachedShape);
      root.dataset.flowShapeMs = String(Math.round(performance.now() - shaping));
      shape = cachedShape.shape;
      exploration = arrangeExploration(explored, shape);
      root.dataset.flowShape = JSON.stringify(shapeRecord(cachedShape.shape));
      root.dataset.flowShapes = JSON.stringify(cachedShape.priced.map(({ shape: s, price }) => ({ ...shapeRecord(s), price: Math.round(price) })));
    }
  }

  const needUncachedShape = Boolean(!synchronous && explored.arrangement && !cachedShape);
  // Tiny graphs (<= 16 cards, no uncached directory shape) evaluate all multi-starts in ~2 ms synchronously
  // (faster than a Worker round-trip and eliminating any provisional first-frame jump).
  const synchronousStarts = synchronous || (!needUncachedShape && exploration.subgraph.nodes.length <= 16);

  const ranked = exploration.ranking.columns.map(column => column.map(node => node.id));
  const allStarts = zeroWireStructure
    ? candidateStarts(0, tuning.orderSeed, null, ranked)
    : candidateStarts(tuning.orderStarts, tuning.orderSeed, controller.previousTops, ranked);
  if (oracleStartMode) startOracle(controller, stage, exploration, allStarts, sceneTuning, scale);

  // When deferring multi-start search to the Worker on larger graphs, prefer the `"previous"` start (index 1)
  // if available so existing cards stay calm in their prior order while the Worker explores alternatives.
  const initialStartIndex = !synchronousStarts && controller.previousTops && allStarts.length > 1 && allStarts[1].kind === "previous" ? 1 : 0;
  const initialStarts = synchronousStarts ? allStarts : [allStarts[initialStartIndex]];
  const measured: KeptAnswers = { answers, rows: new Map() };
  const { chosen, outcomes } = layoutStarts(initialStarts, start => {
    const branches = orderExploration(exploration, { sweeps: tuning.orderSweeps, ...startOrder(start) });
    const plan = planBranches(branches, sceneTuning.bandPadding);
    if (start !== initialStarts[0]) return { branches, scene: layoutScene(plan, branches, answersMeasurer(measured, plan, branches), sceneTuning) };
    orderRows(cardsOf(stage), branches.rows);
    const scene = layoutScene(plan, branches, pageMeasurer(controller, stage, plan, scale, answers), sceneTuning);
    measured.rows = rowsOf(controller, stage, scale, branches);
    return { branches, scene };
  }, costs, tuning.returnCost, controller.previousTops);
  const { branches, scene } = chosen;
  if (chosen !== outcomes[0]) orderRows(cardsOf(stage), branches.rows);
  const previousTopsForJob = controller.previousTops ? new Map(controller.previousTops) : null;
  controller.branches = branches;
  controller.currentSubgraph = branches.subgraph;
  controller.previousTops = scene.tops;
  const picture = path ? "path" : controller.showsEverything ? "everything" : controller.arrangement;
  stage.turned = previous !== null && stage.picture !== null && stage.picture !== picture && stage.picture !== "path" && !path;
  stage.picture = picture;
  root.dataset.picture = picture;
  root.dataset.placementCost = String(scene.placement.cost);
  root.dataset.placementOptimal = String(scene.placement.optimal);
  root.dataset.orderStart = startName(chosen.start);
  root.dataset.orderStarts = String(outcomes.length);
  root.dataset.orderScore = String(chosen.score);
  root.dataset.orderSignals = JSON.stringify(chosen.signals);
  root.dataset.layoutMs = String(Math.round(performance.now() - started));

  const measuredRows = measured.rows;
  showScene(controller, stage, scene, sceneTuning, previous ? moveMs : 0, leaving, entering, oldRows);
  for (const [id, target] of refocusDisclosure) {
    const wrapper = stage.wrappers.get(id);
    const button = (target ? wrapper?.querySelector<HTMLElement>(`[data-disclosure-target="${CSS.escape(target)}"]`) : null)
      ?? wrapper?.querySelector<HTMLElement>("[data-symbol-disclosure]");
    button?.focus({ preventScroll: true });
  }

  const from = (tuning.orderSeed !== null || zeroWireStructure) ? 1 : Math.max(0, Math.floor(tuning.orderStarts)) + 1;
  const to = (tuning.orderSeed !== null || zeroWireStructure) ? 0 : from - 1 + Math.max(0, Math.floor(tuning.searchStarts));
  const alignmentEnabled = to >= from && tuning.searchPatience > 0 && costs.steps > 0;
  const baseScore = pictureScore(chosen.signals, { ...costs, churn: 0 }, tuning.returnCost, scene, branches);

  // Build Search state (always present so `refreshReadingPresentation` & `refreshReadingGeometry` continue working!).
  const search: Search = {
    state: beginSearch({ from, to, patience: Math.floor(tuning.searchPatience), leastGain: leastGainOf(tuning) }, baseScore),
    cycleOrders: cycleOrdersOf(exploration.ranking.cycles), cycleNext: 0, cyclesEnabled: to >= from, cycleTried: 0, cycleAdopted: 0, returnCost: tuning.returnCost,
    shape, repack, everyEndpoint: false, cycleRecords: [],
    incumbent: { branches, scene }, alignmentEnabled, alignments: alignmentEnabled ? alignmentCandidates(scene) : [],
    alignmentIndex: 0, alignmentTried: 0, alignmentAdopted: 0, preferAlignment: true,
    exploration, sceneTuning, sweeps: tuning.orderSweeps, costs, moveMs, answers, rows: measuredRows, handle: 0,
    resume: () => scheduleSearch(controller, stage)
  };
  stage.search = search;

  const hasCycles = to >= from && cyclePending(search);
  const needWorkerStarts = !synchronousStarts && allStarts.length > 1;
  const needWorkerSearch = !synchronous && to >= from && !hasCycles;

  if (synchronous || (!needUncachedShape && !needWorkerStarts && !needWorkerSearch)) {
    writeSearch(stage);
    root.dataset.layoutSettled = root.dataset.searchStatus === "running" ? "false" : "true";
    if (!stage.move && !synchronous) scheduleSearch(controller, stage);
    else if (synchronous && to >= from && !zeroWireStructure && tuning.orderSeed === null) {
      if (!stage.move) scheduleSearch(controller, stage);
    }
    return true;
  }

  // Off-thread Worker path: keep main thread 100% interactive while resolving uncached shape, starts[1..N], and search.
  const jobId = ++stage.workerJobId;
  stage.workerActive = true;
  root.dataset.searchStatus = "running";
  root.dataset.layoutSettled = "false";
  root.dataset.searchTried = "0";
  root.dataset.searchNext = String(from);
  root.dataset.searchAdopted = "0";
  root.dataset.searchShown = String(baseScore);
  root.dataset.searchBest = String(baseScore);
  root.dataset.searchCycleTried = "0";
  root.dataset.searchCycleAdopted = "0";
  root.dataset.searchAlignmentTried = "0";
  root.dataset.searchAlignmentAdopted = "0";
  delete root.dataset.searchPriced;
  setRefining(stage, true);

  const worker = (stage.worker ??= createLayoutWorkerClient());

  /** Quietly re-measure exact DOM heights & row pins for a newly chosen shape without disturbing visible card widths. */
  const measureShapeSilently = (arranged: Exploration): {
    answers: PageAnswers;
    rows: Map<string, CardRows>;
    branches: BranchGraph;
    scene: Scene;
    score: number;
    baseScore: number;
    startLabel: string;
  } => {
    const nextRanked = arranged.ranking.columns.map(col => col.map(node => node.id));
    const nextStarts = candidateStarts(tuning.orderStarts, tuning.orderSeed, previousTopsForJob, nextRanked);
    const first = nextStarts[0];
    const nextBranches = orderExploration(arranged, { sweeps: tuning.orderSweeps, ...startOrder(first) });
    const nextPlan = planBranches(nextBranches, sceneTuning.bandPadding);
    const savedWrapperStyles = new Map<HTMLElement, { width: string; maxWidth: string }>();
    for (const wrapper of stage.wrappers.values()) {
      savedWrapperStyles.set(wrapper, { width: wrapper.style.width, maxWidth: wrapper.style.maxWidth });
    }
    const savedLabelStyles = new Map<HTMLElement, { left: string; width: string }>();
    for (const label of stage.labels.values()) {
      savedLabelStyles.set(label, { left: label.style.left, width: label.style.width });
    }
    const nextAnswers: PageAnswers = { natural: new Map(), heights: new Map(), labelHeights: new Map() };
    let nextScene: Scene;
    let nextRows: Map<string, CardRows>;
    const currentScale = controller.runtime.mapTransform.k || 1;
    try {
      orderRows(cardsOf(stage), nextBranches.rows);
      nextScene = layoutScene(nextPlan, nextBranches, pageMeasurer(controller, stage, nextPlan, currentScale, nextAnswers), sceneTuning);
      nextRows = rowsOf(controller, stage, currentScale, nextBranches);
    } finally {
      for (const [wrapper, saved] of savedWrapperStyles) {
        wrapper.style.width = saved.width;
        wrapper.style.maxWidth = saved.maxWidth;
      }
      for (const [label, saved] of savedLabelStyles) {
        label.style.left = saved.left;
        label.style.width = saved.width;
      }
      // Restore current painted row order until the calm glide applies the worker's settled winner.
      orderRows(cardsOf(stage), search.incumbent.branches.rows);
    }
    const nextSignals = signalsOf(nextBranches, nextScene, previousTopsForJob);
    return {
      answers: nextAnswers,
      rows: nextRows,
      branches: nextBranches,
      scene: nextScene,
      score: pictureScore(nextSignals, costs, tuning.returnCost, nextScene, nextBranches),
      baseScore: pictureScore(nextSignals, { ...costs, churn: 0 }, tuning.returnCost, nextScene, nextBranches),
      startLabel: startName(first)
    };
  };

  /** Apply one settled/coalesced worker adoption cleanly (deferred cleanly behind active moves and anti-yank). */
  const applyWorkerUpdate = (
    update: LayoutWorkerUpdate,
    activeExploration: Exploration,
    activeAnswers: PageAnswers,
    activeRows: Map<string, CardRows>
  ): void => {
    if (stage.workerJobId !== jobId) return;

    const commit = (effective: LayoutWorkerUpdate): void => {
      if (stage.workerJobId !== jobId) return;
      root.dataset.orderStarts = String(effective.stats.orderStarts);
      root.dataset.searchTried = String(effective.stats.tried);
      root.dataset.searchNext = String(effective.stats.next);
      root.dataset.searchAdopted = String(effective.stats.adopted);
      root.dataset.searchShown = String(effective.stats.shown);
      root.dataset.searchBest = String(effective.stats.best);
      root.dataset.searchAlignmentTried = String(effective.stats.alignmentTried);
      root.dataset.searchAlignmentAdopted = String(effective.stats.alignmentAdopted);

      if (effective.adopted) {
        const adopted = effective.adopted;
        const nextBranches = reconstructBranchGraph(activeExploration, adopted.order);
        search.exploration = activeExploration;
        search.answers = activeAnswers;
        search.rows = activeRows;
        search.cycleOrders = cycleOrdersOf(activeExploration.ranking.cycles);
        if (oracleAdoptMode && (adopted.kind === "seed" || adopted.kind === "alignment")) {
          adoptionOracle(controller, stage, search, nextBranches, adopted.scene, adopted.startName, adopted.alignments);
        }
        const liveScale = controller.runtime.mapTransform.k || 1;
        const prevRows = rowOffsets(stage, liveScale);
        orderRows(cardsOf(stage), nextBranches.rows);
        root.dataset.orderSignals = JSON.stringify(adopted.signals);
        search.incumbent = { branches: nextBranches, scene: adopted.scene };
        controller.branches = nextBranches;
        controller.currentSubgraph = nextBranches.subgraph;
        controller.previousTops = adopted.scene.tops;
        root.dataset.placementCost = String(adopted.scene.placement.cost);
        root.dataset.placementOptimal = String(adopted.scene.placement.optimal);
        root.dataset.orderStart = adopted.startName;
        root.dataset.orderScore = String(adopted.score);
        root.dataset.searchPriced = String(adopted.score);
        const holdOverride = stage.preserveRestoredCamera ? { held: null } : {};
        const rearmedStep = !stage.preserveRestoredCamera && controller.rearmWorkerRefiningStep();
        showScene(controller, stage, adopted.scene, sceneTuning, moveMs, [], [], prevRows, holdOverride);
        if (rearmedStep && !stage.move) controller.settleArrival();
        // Keep the focused subject or newest pinned anchor inside the unobstructed frame after async refinement
        // without fighting deliberate user panning/zooming, restored pre-path cameras, or an active step re-frame.
        if (!rearmedStep && !controller.framedPinsTogether && !stage.preserveRestoredCamera && !controller.runtime.mapUserAdjusted) {
          const anchorId = controller.lastInteracted
            ?? controller.options.state.selectedNode?.id
            ?? controller.pins.entries.at(-1)?.nodeId
            ?? null;
          if (anchorId) {
            const delay = moveMs > 0 ? moveMs + 24 : 0;
            window.setTimeout(() => {
              if (stage.workerJobId === jobId && !stage.preserveRestoredCamera && !controller.runtime.mapUserAdjusted) {
                controller.keepTargetInFrame(anchorId);
              }
            }, delay);
          }
        }
      }

      if (effective.stats.settled) {
        stage.workerActive = false;
        stage.preserveRestoredCamera = false;
        controller.clearWorkerRefiningStep();
        const finalStatus = effective.stats.status === "capped" ? "capped" : "settled";
        // If dependency cycles exist in this scope and search is enabled, Phase 1 ran off-thread and cycle-first
        // continuing search now runs on the main thread (preserving exact cycle -> seed/alignment parity with refine.ts).
        const runCyclesFirst = !needWorkerSearch && search.cyclesEnabled && cyclePending(search);
        if (runCyclesFirst) {
          search.state = beginSearch(
            { from, to, patience: Math.floor(tuning.searchPatience), leastGain: leastGainOf(tuning) },
            effective.stats.shown
          );
          search.alignmentEnabled = alignmentEnabled;
          search.alignments = alignmentEnabled ? alignmentCandidates(search.incumbent.scene) : [];
          search.alignmentIndex = 0;
          search.alignmentTried = 0;
          search.alignmentAdopted = 0;
          writeSearch(stage);
          if (!stage.move) scheduleSearch(controller, stage);
        } else {
          search.state = {
            ...search.state,
            status: finalStatus,
            tried: effective.stats.tried,
            adopted: effective.stats.adopted,
            next: effective.stats.next,
            shown: effective.stats.shown,
            best: effective.stats.best
          };
          search.alignmentEnabled = false;
          search.alignments = [];
          search.alignmentIndex = 0;
          search.alignmentTried = effective.stats.alignmentTried;
          search.alignmentAdopted = effective.stats.alignmentAdopted;
          root.dataset.searchStatus = finalStatus;
          root.dataset.layoutSettled = "true";
          setRefining(stage, false);
        }
      }
    };

    // Merge with any previously buffered update for this job so a settled status message never drops an unapplied adoption.
    const prior = stage.pendingWorkerUpdate?.jobId === jobId ? stage.pendingWorkerUpdate.update : null;
    const merged: LayoutWorkerUpdate = prior && !update.adopted && prior.adopted
      ? { ...update, adopted: prior.adopted }
      : update;

    const shouldDeferPointer = (): boolean => !oracleAdoptMode
      && controller.isShown()
      && (controller.runtime.isDragging || stage.pointerDown || (performance.now() - stage.lastPointerMoveMs < 350));

    // Defer visual card glides while an opening/closing layout move (`stage.move`) is actively animating OR
    // while the pointer is actively dragging/sweeping over the map (< 350 ms).
    if (merged.adopted && (stage.move !== null || shouldDeferPointer())) {
      stage.pendingWorkerUpdate = { jobId, update: merged, commit, shouldDeferPointer };
      if (!stage.move) flushPendingWorkerUpdate(stage);
      return;
    }

    stage.pendingWorkerUpdate = null;
    if (stage.antiYankTimer) {
      window.clearTimeout(stage.antiYankTimer);
      stage.antiYankTimer = 0;
    }
    commit(merged);
  };

  /** Dispatch Phase 2 (starts[1..N] + continuing search) with exact measured answers for `activeExploration`. */
  const submitPhase2 = (
    activeExploration: Exploration,
    activeAnswers: PageAnswers,
    activeRows: Map<string, CardRows>,
    incumbentBranches: BranchGraph,
    incumbentScene: Scene,
    incumbentStartName: string,
    incumbentScore: number,
    incumbentBaseScore: number,
    forceEmitInitial: boolean,
    skipInitialStarts = false,
    phaseInitialStartIndex = 0
  ): void => {
    if (stage.workerJobId !== jobId) return;
    worker.submit(
      {
        jobId,
        forceEmitInitial,
        skipInitialStarts,
        initialStartIndex: phaseInitialStartIndex,
        exploration: serializeExploration(activeExploration),
        answers: activeAnswers,
        rows: activeRows,
        sceneTuning,
        costs,
        returnCost: tuning.returnCost,
        orderSweeps: tuning.orderSweeps,
        orderStarts: tuning.orderStarts,
        orderSeed: tuning.orderSeed,
        previousTops: previousTopsForJob,
        incumbent: {
          order: incumbentBranches.order,
          scene: incumbentScene,
          startName: incumbentStartName,
          score: incumbentScore,
          baseScore: incumbentBaseScore
        },
        search: {
          from,
          to: needWorkerSearch ? to : from - 1,
          patience: Math.floor(tuning.searchPatience),
          leastGain: leastGainOf(tuning),
          alignmentEnabled: needWorkerSearch && alignmentEnabled
        },
        emitEveryAdoption: oracleAdoptMode
      },
      update => applyWorkerUpdate(update, activeExploration, activeAnswers, activeRows)
    );
    if (document.visibilityState === "hidden" || !controller.isShown() || state.inspection?.presentation === "reading") {
      worker.pause(jobId);
    }
  };

  if (needUncachedShape) {
    // Reuse `explored` directly when unpinned with no subject/reading (the common folder-browsing case), avoiding a
    // redundant `exploreBranches` call on the main thread!
    const isPureDirectoryScope = !controller.subject && !controller.pins.entries.length && !controller.readingFiles.size && !path;
    const own = isPureDirectoryScope
      ? explored
      : exploreBranches(null, controller.graph, EMPTY_PIN_SET, node => fileAllowedByFilters(node.archetype, state.filters), {
          symbolOrder: tuning.symbolOrder,
          ranking: { pull: tuning.rankingPull, tie: tuning.rankingTie },
          membraneDepth: tuning.membraneDepth,
          openDirectories: controller.openDirectories,
          directoryFlow: true
        });
    worker.submit(
      {
        jobId,
        stopAfterShape: true,
        shapeJob: {
          ownExploration: serializeExploration(own),
          orderStarts: tuning.orderStarts,
          orderSeed: tuning.orderSeed,
          orderSweeps: tuning.orderSweeps,
          sceneTuning,
          costs
        },
        exploration: serializeExploration(explored),
        answers,
        rows: measuredRows,
        sceneTuning,
        costs,
        returnCost: tuning.returnCost,
        orderSweeps: tuning.orderSweeps,
        orderStarts: tuning.orderStarts,
        orderSeed: tuning.orderSeed,
        previousTops: previousTopsForJob,
        incumbent: {
          order: branches.order,
          scene,
          startName: startName(chosen.start),
          score: chosen.score,
          baseScore
        },
        search: { from, to: needWorkerSearch ? to : from - 1, patience: Math.floor(tuning.searchPatience), leastGain: leastGainOf(tuning), alignmentEnabled: needWorkerSearch && alignmentEnabled },
        emitEveryAdoption: oracleAdoptMode
      },
      update => {
        if (stage.workerJobId !== jobId || !update.shapeResult) return;
        const found = update.shapeResult;
        if (shapeKey) stage.flowShapes.set(shapeKey, found);
        shape = found.shape;
        search.shape = shape;
        root.dataset.flowShape = JSON.stringify(shapeRecord(found.shape));
        root.dataset.flowShapes = JSON.stringify(found.priced.map(({ shape: s, price }) => ({ ...shapeRecord(s), price: Math.round(price) })));
        if (update.shapeMs !== undefined) root.dataset.flowShapeMs = String(Math.round(update.shapeMs));
        const beforeCols = JSON.stringify(exploration.order.columns);
        const arranged = arrangeExploration(explored, found.shape);
        const changed = JSON.stringify(arranged.order.columns) !== beforeCols;
        if (changed) {
          // Shape changed column layout: measure start 0 silently so answers/rows match exact new column widths (0 px drift).
          const fresh = measureShapeSilently(arranged);
          submitPhase2(arranged, fresh.answers, fresh.rows, fresh.branches, fresh.scene, fresh.startLabel, fresh.score, fresh.baseScore, true, false, 0);
        } else {
          submitPhase2(arranged, answers, measuredRows, branches, scene, startName(chosen.start), chosen.score, baseScore, false, false, initialStartIndex);
        }
      }
    );
    if (document.visibilityState === "hidden" || !controller.isShown() || state.inspection?.presentation === "reading") {
      worker.pause(jobId);
    }
  } else {
    submitPhase2(exploration, answers, measuredRows, branches, scene, startName(chosen.start), chosen.score, baseScore, false, synchronousStarts, initialStartIndex);
  }

  return true;
}

/** The window as the oracle of the first draw's pricing finds it: a test sets the flag before the page starts. */
type StartOracleWindow = Window & { __localMapStartOracle?: boolean };

/**
 * The oracle of the first draw's pricing (2026-11-30, `AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1`),
 * run only when a browser test sets `window.__localMapStartOracle` before the page starts, as `window.__worldMap` is a
 * handle for tests: every candidate start of this render laid out twice, once measured on the page as the page measures
 * a picture it draws, and once priced from the answers and rows kept from one measurement of the first start, the way
 * the continuing search prices its trials; `sceneDifferences` names where the two pictures part, and the two prices are
 * compared too. The record goes on the root as `data-start-oracle`, added up over the page's renders: the renders,
 * starts, cards and wires compared and every difference. It runs before the render's own
 * layout, which then measures the page afresh, so that what the render draws is what it draws without the oracle.
 */
function startOracle(controller: LocalViewController, stage: BranchStage, exploration: Exploration, starts: readonly Start[], sceneTuning: SceneTuning, scale: number): void {
  const tuning = controller.options.state.tuning.localMap, sweeps = tuning.orderSweeps, costs = startCostsOf(tuning);
  const ordered = (start: Start): BranchGraph => orderExploration(exploration, { sweeps, ...startOrder(start) });
  const first = ordered(starts[0]);
  orderRows(cardsOf(stage), first.rows);
  const firstPlan = planBranches(first, sceneTuning.bandPadding);
  const kept: KeptAnswers = { answers: { natural: new Map(), heights: new Map(), labelHeights: new Map() }, rows: new Map() };
  layoutScene(firstPlan, first, pageMeasurer(controller, stage, firstPlan, scale, kept.answers), sceneTuning);
  kept.rows = rowsOf(controller, stage, scale, first);
  // The record adds up over the page's renders, so that a test reads every render's since the page started.
  const record = { renders: 1, starts: 0, cards: 0, wires: 0, differences: [] as string[] };
  const before = stage.root.dataset.startOracle ? JSON.parse(stage.root.dataset.startOracle) as typeof record : null;
  if (before) Object.assign(record, { renders: before.renders + 1, starts: before.starts, cards: before.cards, wires: before.wires, differences: before.differences });
  for (const start of starts) {
    const branches = ordered(start);
    orderRows(cardsOf(stage), branches.rows);
    const pagePlan = planBranches(branches, sceneTuning.bandPadding), keptPlan = planBranches(branches, sceneTuning.bandPadding);
    const page = layoutScene(pagePlan, branches, pageMeasurer(controller, stage, pagePlan, scale, { natural: new Map(), heights: new Map(), labelHeights: new Map() }), sceneTuning);
    const priced = layoutScene(keptPlan, branches, answersMeasurer(kept, keptPlan, branches), sceneTuning);
    record.starts++;
    record.cards += page.items.size;
    record.wires += page.wires.length;
    const price = (scene: Scene): number => pictureScore(signalsOf(branches, scene, controller.previousTops), costs, tuning.returnCost, scene, branches);
    const differences = sceneDifferences(page, priced);
    if (price(page) !== price(priced)) differences.push(`price: ${price(page)} against ${price(priced)}`);
    record.differences.push(...differences.map(line => `${startName(start)}: ${line}`));
  }
  stage.root.dataset.startOracle = JSON.stringify(record);
}

/**
 * The shape the price chooses for the opened directories alone (2026-11-13): their files under the filters, with no
 * pin, no selected file and no reading, laid out on the nominal model at the cheapest of the starts the page tries from
 * nothing before, churn aside. A filter is the filters alone, with no exception for a pinned file, so that the shape
 * does not depend on what is pinned. It is priced by the signals alone (`scoreOf`), as it was chosen before cycles were
 * priced: the ranking's two terms of `pictureScore` are not part of this choice, which reports its prices only as the
 * shapes' own (`data-flow-shapes`).
 */
function shapeOfDirectories(controller: LocalViewController, sceneTuning: SceneTuning, costs: StartCosts): ShapeSearch {
  const { state } = controller.options, graphData = controller.graph;
  const tuning = state.tuning.localMap;
  const filtered = (node: ExplorerNodePayload): boolean => fileAllowedByFilters(node.archetype, state.filters);
  const own = exploreBranches(null, graphData, EMPTY_PIN_SET, filtered, {
    symbolOrder: tuning.symbolOrder, ranking: { pull: tuning.rankingPull, tie: tuning.rankingTie }, membraneDepth: tuning.membraneDepth,
    openDirectories: controller.openDirectories, directoryFlow: true
  });
  const input = own.arrangement;
  if (!input || !own.subgraph.nodes.length) return { shape: NARROW_SHAPE, price: 0, priced: [] };
  const boxes = new Set(own.closed.keys());
  const price = (shape: FlowShape): number => {
    const laid = arrangeExploration(own, shape);
    let best = Infinity;
    for (const start of candidateStarts(tuning.orderStarts, tuning.orderSeed, null, laid.ranking.columns.map(column => column.map(node => node.id)))) {
      const branches = orderExploration(laid, { sweeps: tuning.orderSweeps, ...startOrder(start) });
      const plan = planBranches(branches, sceneTuning.bandPadding);
      const scene = layoutScene(plan, branches, nominalMeasurer(plan.items.keys(), id => boxes.has(id)), sceneTuning);
      best = Math.min(best, scoreOf(signalsOf(branches, scene, null), { ...costs, churn: 0 }));
    }
    return best;
  };
  return searchFlowShape(input, price);
}

/**
 * Remeasure an existing scene after a disclosure change without rebuilding cards or changing row order: the zoom
 * fold or restore, a resize, or an arrival that unfolds. The opened or folded text changes card heights, so the
 * same branches are laid out again and moved to with the acted-on element held still, and a fresh measured
 * competition begins from the new picture.
 */
export function refreshReadingGeometry(controller: LocalViewController, stage: BranchStage, change: () => void, restart = true,
  options: { held?: HTMLElement | null; moveMs?: number; keepWidths?: boolean } = {}): void {
  const search = stage.search;
  const previous = stage.pose;
  if (!search || !previous) { change(); return; }
  if (stage.workerActive) cancelWorkerJob(stage);
  pauseSearch(search);
  const scale = controller.mapTransform.k || 1;
  const rows = rowOffsets(stage, scale);
  const fileCards = cardsOf(stage).filter(card => card.classList.contains("node-card"));
  const beforeGridHeights = new Map<HTMLElement, number>();
  for (const card of fileCards) {
    const grid = card.querySelector<HTMLElement>(".symbol-grid");
    if (grid) beforeGridHeights.set(grid, grid.getBoundingClientRect().height / scale);
  }
  const held = options.held === null ? null : options.held?.isConnected ? options.held : undefined;
  const anchor = held === null ? undefined : (held ?? elementHeld(controller, stage, previous, previous))?.getBoundingClientRect();
  endMove(stage, false);
  change();
  controller.reading?.measure();
  const branches = search.incumbent.branches;
  const plan = planBranches(branches, search.sceneTuning.bandPadding);
  const answers: PageAnswers = { natural: new Map(), heights: new Map(), labelHeights: new Map() };
  const measurer = pageMeasurer(controller, stage, plan, scale, answers);
  if (options.keepWidths) { const natural = search.answers.natural; measurer.widths = () => (answers.natural = natural); }
  const scene = layoutScene(plan, branches, measurer, search.sceneTuning);
  stage.root.dataset.placementCost = String(scene.placement.cost);
  stage.root.dataset.placementOptimal = String(scene.placement.optimal);
  search.incumbent = { branches, scene };
  search.answers = answers;
  search.rows = rowsOf(controller, stage, scale, branches, search.everyEndpoint);
  const shown = pictureScore(signalsOf(branches, scene, scene.tops), { ...search.costs, churn: 0 }, search.returnCost, scene, branches);
  if (restart) {
    const tuning = controller.options.state.tuning.localMap;
    search.state = beginSearch({ from: 1, to: Math.max(0, Math.floor(tuning.searchStarts)), patience: Math.floor(tuning.searchPatience), leastGain: leastGainOf(tuning) }, shown);
    search.alignments = search.alignmentEnabled ? alignmentCandidates(scene) : [];
    search.alignmentIndex = 0;
    search.cycleNext = 0;
  } else search.state = { ...search.state, shown, best: shown };
  controller.previousTops = scene.tops;
  // Animate inner `.symbol-grid` heights (never `.node-card` itself with `overflow: clip`) so `.test-backed::before`
  // external rings on `.node-card` remain completely unclipped throughout Descriptions fold/restore transitions.
  const heights: NonNullable<Move["heights"]> = [];
  for (const [grid, from] of beforeGridHeights) {
    const to = grid.offsetHeight;
    if (Math.abs(from - to) > 0.5) heights.push({ element: grid, from, to, across: true });
  }
  const growing = new Set(heights.map(entry => entry.element.closest<HTMLElement>(".node-card")));
  const moveMs = options.moveMs ?? Math.min(180, search.moveMs);
  showScene(controller, stage, scene, search.sceneTuning, moveMs, [], [], rows, { heights, anchor, held }, growing);
  if (!stage.move) scheduleSearch(controller, stage);
}

/** The outline's stroke, which the scene counts in a membrane's inset. */
export { BAND_BORDER };

/** Every card the stage shows, inside its wrapper. */
const cardsOf = (stage: BranchStage): HTMLElement[] => [...stage.wrappers.values()].map(wrapper => wrapper.firstElementChild as HTMLElement);

/** The drawn directory's label, made when first asked for, in the root until a section hosts it. */
function labelFor(
  controller: LocalViewController,
  stage: BranchStage,
  directory: string,
  nestedByPath?: ReadonlyMap<string, NestedRepository> | null
): HTMLElement {
  let label = stage.labels.get(directory);
  if (!label) {
    label = document.createElement("div");
    label.className = "local-directory-label";
    label.dataset.directory = directory;
    label.style.height = `${HANDLE_STRIP}px`;
    label.style.setProperty("--dir-line", String(HANDLE_LINE));
    label.style.setProperty("--dir-strip", String(HANDLE_STRIP));
    label.style.setProperty("--dir-air", String(HANDLE_AIR));
    fillLabel(controller, label, directory, stage.disclosures.get(directory), nestedByPath);
    stage.root.append(label);
    stage.labels.set(directory, label);
  }
  return label;
}

/**
 * A drawn directory's label is its handle (2026-11-15): one button, a disclosure chevron, pointing down on an opened
 * directory and right on one drawn only around what the pins need, then its name; a press closes or opens it, and the
 * button says the act and is the keyboard's stop, its focus ring around the chevron and the name together. The name
 * is the parent's path, muted, which gives way first and from its start, and the directory's own name, which is cut
 * last; while the directory is encasing, what it hides follows, "+3 files, 1 directory", drawn whole or not at all,
 * or, with Tuning's Hidden Files at Cells (a trial of 2026-11-17), a closed directory's cell or small skin for each
 * thing hidden, beside the handle and before More, which give way after the parent's path and before the name
 * (`createHiddenCells` in card-factory.ts; the count's words then stand in the handle's hover text and description).
 * More and the ancestry control stand after it and never give way; the evidence reader is behind More. It is one line
 * in a strip of constant height (`directory-handle.ts`), so the layout never waits on its text, and from the middle
 * band out the whole line is held at the file names' size, which the strip is tall enough for (local.css).
 */
function fillLabel(
  controller: LocalViewController,
  label: HTMLElement,
  directory: string,
  disclosure: DirectoryDisclosure | undefined,
  nestedByPath?: ReadonlyMap<string, NestedRepository> | null
): void {
  const open = disclosure?.state === "open";
  const asked = disclosure?.asked;
  const joined = disclosure?.hidden.joined;
  const foldConnectedOnHandle = !open && !!asked;
  const toggle = (): void => {
    if (open) controller.requestDirectoryToggle(directory, () => controller.options.onCloseDirectory(directory));
    else if (foldConnectedOnHandle) controller.options.onToggleOpenConnected(directory);
    else controller.requestDirectoryToggle(directory, () => controller.options.onOpenDirectory(directory));
  };
  const handle = document.createElement("button");
  handle.type = "button";
  handle.className = `local-directory-handle ${open ? "local-directory-close" : foldConnectedOnHandle ? "local-directory-close local-directory-fold-connected" : "local-directory-open"}`;
  if (open) {
    handle.setAttribute("aria-label", `Close ${directory}`);
    handle.setAttribute("aria-expanded", "true");
    handle.title = `Close ${directory}; what other pins need stays`;
  } else if (foldConnectedOnHandle && asked) {
    const info = describeJoinedCounts(directory, asked, true, controller.options.rootName);
    handle.setAttribute("aria-label", info.fullLabel);
    handle.setAttribute("aria-expanded", "true");
    handle.title = info.fullLabel;
  } else {
    handle.setAttribute("aria-label", `Open ${directory}`);
    handle.setAttribute("aria-expanded", "false");
    handle.title = `Open ${directory}: show the files and subdirectories inside`;
  }
  handle.addEventListener("click", event => { event.stopPropagation(); toggle(); });
  // Every drawn directory membrane visibly shows children underneath its header, so its disclosure chevron always
  // points down (only collapsed closed-folder boxes show a right-pointing chevron).
  const caption = document.createElement("span");
  caption.className = "local-directory-caption";
  caption.innerHTML = chevronMarkup(true);
  const { parent, leaf } = handleParts(directory);
  if (parent) {
    const path = document.createElement("span");
    path.className = "local-directory-parent";
    path.dataset.fullParent = parent;
    path.textContent = parent;
    caption.append(path);
  }
  const own = document.createElement("span");
  own.className = "local-directory-leaf";
  own.textContent = leaf;
  caption.append(own);
  const resolvedNested = nestedByPath !== undefined
    ? nestedByPath
    : controller.options.nestedRepositories && controller.options.nestedRepositories.length > 0
      ? indexNestedReposByPath(controller.options.nestedRepositories)
      : null;
  if (resolvedNested) {
    const repo = resolvedNested.get(directory);
    if (repo) {
      caption.insertAdjacentHTML("beforeend", `<span class="local-nested-glyph" aria-hidden="true">${nestedRepoGlyphMarkup("local-nested-svg")}</span>`);
      handle.title = `${handle.title}\n${formatNestedRepoStatus(repo, controller.options.rootName || ".")}`;
    }
  }
  // What an encasing directory hides: marks in the strip's free height under the line at the reading look,
  // and beside the name from the connections look out (local.css shows the one or the other).
  let cells: HTMLElement | null = null, field: HTMLElement | null = null, words: HTMLElement | null = null;
  if (!open && disclosure && (disclosure.hiddenFiles || disclosure.hiddenDirectories)) {
    const counted = `+${countsOf(disclosure.hiddenFiles, disclosure.hiddenDirectories)}`;
    handle.title = `${handle.title}\n${counted}`;
    handle.setAttribute("aria-description", counted);
    const actions = { rootName: controller.options.rootName, pin: (file: string) => controller.pinFromHandle(file, directory), open: (path: string) => controller.options.onOpenDirectory(path) };
    cells = createHiddenCells(directory, disclosure.hidden, actions);
    field = createHiddenField(directory, disclosure.hidden, actions);
    // The count's words, laid out unseen in the line's own type, for the room the marks may claim against the parent's
    // path (writeHandleNeeds): the marks stand in the count's room, and cost the path no more than its words did.
    words = document.createElement("span");
    words.className = "local-directory-cells-words";
    words.setAttribute("aria-hidden", "true");
    words.textContent = counted;
  }
  handle.append(caption);
  const more = document.createElement("button");
  more.type = "button";
  more.className = "local-directory-actions";
  more.title = `More actions for ${directory}`;
  more.setAttribute("aria-label", more.title);
  more.setAttribute("aria-haspopup", "menu");
  more.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/></svg>';
  more.addEventListener("click", event => {
    event.stopPropagation();
    const rect = more.getBoundingClientRect();
    void controller.showDirectoryActions(directory, { x: rect.left + rect.width / 2, y: rect.bottom });
  });
  const controls = document.createElement("span");
  controls.className = "local-directory-controls";
  // Under hub folding, the folder carries one self-evident Show/Fold connected button: positioned on a clean sub-line
  // inside the 60 px header strip at reading zoom (so the full folder name never truncates and `⋯` never spills past
  // the border) and inline beside the name at far/overview zoom when room allows.
  const counts = asked
    ? createJoinedCounts({
        rootName: controller.options.rootName,
        path: directory,
        joined: asked,
        fold: true,
        onToggle: path => controller.options.onToggleOpenConnected(path),
        onPinFile: file => controller.pinFromHandle(file, directory)
      })
    : joined
      ? createJoinedCounts({
          rootName: controller.options.rootName,
          path: directory,
          joined,
          alreadyOpen: true,
          directJoined: disclosure?.hidden.directJoined,
          joinedFiles: disclosure?.hidden.joinedFiles,
          onToggle: path => controller.options.onToggleOpenConnected(path),
          onPinFile: file => controller.pinFromHandle(file, directory)
        })
      : null;
  counts?.classList.add("local-directory-joined--handle");
  label.classList.toggle("local-directory-label--has-joined", !!counts);
  controls.append(more, ancestryButton(controller, directory));
  const row = document.createElement("span");
  row.className = "local-directory-row";
  row.classList.toggle("local-directory-row--cells", !!cells);
  row.append(handle, ...(cells ? [cells] : []), ...(counts ? [counts] : []), controls, ...(words ? [words] : []));
  if (field) label.dataset.hiddenLook = "under"; else delete label.dataset.hiddenLook;
  // A label survives renders but its buttons are made anew: the keyboard's focus passes to the new handle, More, or the
  // mark for the same file or directory in the line or the field it was in, which then keeps that toolbar's stop.
  const focused = label.contains(document.activeElement) ? document.activeElement as HTMLElement : null;
  const toolbar = focused?.closest(".local-directory-field") ? field : cells;
  const preservedEmptyTray = label.dataset.hasNestedEmpty === "1"
    ? label.querySelector<HTMLElement>(":scope > .local-nested-empty-tray")
    : null;
  label.replaceChildren(row, ...(field ? [field] : []), ...(preservedEmptyTray ? [preservedEmptyTray] : []));
  label.style.removeProperty("--dir-need");
  label.style.removeProperty("--dir-name");
  label.style.removeProperty("--cells-words");
  label.style.removeProperty("--dir-joined");
  label.style.removeProperty("--dir-joined-sub");
  if (!focused) return;
  const trigger = focused.classList.contains("local-directory-cells-trigger")
    ? toolbar?.querySelector<HTMLButtonElement>(".local-directory-cells-trigger:not([hidden])") ?? null
    : null;
  (trigger ?? (focused.classList.contains("local-directory-actions") ? more : handle)).focus({ preventScroll: true });
}

/**
 * Keep each directory handle's parent path cut on whole segments (`…/engine/src/`), never mid-word (`…rer/`), in the
 * room its line leaves, from the row's own unscaled width so that zooming back in restores the whole path. Every label is
 * read before any path is written, so that a pass lays the page out once rather than once a label.
 */
export function syncHandleParents(stage: BranchStage): void {
  const fits = [...stage.labels.values()].map(parentFit);
  for (const fit of fits) if (fit && fit.path.textContent !== fit.text) fit.path.textContent = fit.text;
}

/**
 * The parent's path a handle's line holds: the row's width less More and the name, and less what stands beside them on
 * the name's line, the count where the wrapping kept it there or the marks at the basis local.css gives them.
 */
function parentFit(label: HTMLElement): { path: HTMLElement; text: string } | null {
  const path = label.querySelector<HTMLElement>(".local-directory-parent"), full = path?.dataset.fullParent;
  const row = label.querySelector<HTMLElement>(".local-directory-row"), controls = label.querySelector<HTMLElement>(".local-directory-controls");
  if (!path || !full || !row || !controls) return null;
  const rowWidth = parseFloat(getComputedStyle(row).width);
  if (!(rowWidth > 0)) return null;
  let room = rowWidth - controls.offsetWidth - 8 - (parseFloat(label.style.getPropertyValue("--dir-name")) || 0);
  const count = label.querySelector<HTMLElement>(".local-directory-more"), leaf = label.querySelector<HTMLElement>(".local-directory-leaf");
  const cells = label.querySelector<HTMLElement>(".local-directory-cells"), cellsStyle = cells && getComputedStyle(cells);
  if (count?.offsetWidth && count.offsetTop === leaf?.offsetTop) room -= count.offsetWidth + (parseFloat(getComputedStyle(count).marginLeft) || 0);
  else if (cellsStyle && cellsStyle.display !== "none") {
    // CSS sets `flex: 1 1000000 min(var(--cells-words, 0) * 1px, 56px)`. Parsing `min(...)` with parseFloat
    // returned NaN -> 0 and caused parent prefixes like `packages/` to clip mid-word (`pacsrc`). Read the numeric token directly.
    const cellsBasis = Math.min(parseFloat(label.style.getPropertyValue("--cells-words")) || 0, 56);
    room -= Math.min(cellsBasis, parseFloat(cellsStyle.maxWidth) || Infinity) + 4;
  }
  return { path, text: fitParentPath(full, room, textMeasure(getComputedStyle(path))) };
}

/**
 * What a handle's line needs across, in the line's own units, read once from the label as laid out, after it is filled,
 * and written for the stylesheet. `--dir-name`: the chevron and the directory's own name whole, from which the
 * stylesheet brings the held line down in size before the name is cut, as a closed box's name is (2026-11-16, when
 * "Pay…" stood cut at the overview look's full size). `--dir-need`: the same and the count of what the directory hides
 * with the air before it; the stylesheet draws the count only where the line's room holds this beside More: a count is
 * drawn whole or not at all (the owner's rule for counts of 2026-11-13), and one that the line's wrapping has sent out
 * of sight is then not drawn in fact, not merely clipped. `--cells-words`, with Hidden Files' cells: the count's words
 * and the air before them as the count would stand in this line, unrounded, the room the marks claim against the
 * parent's path (the root's rule of 2026-11-17: the marks stand in the count's room, and cost the path no more than its
 * words did; local.css).
 */
function writeHandleNeeds(labels: readonly HTMLElement[]): void {
  const writes: Array<[HTMLElement, string, string]> = [];
  for (const label of labels) {
    const needName = !label.style.getPropertyValue("--dir-name"), needWords = !label.style.getPropertyValue("--cells-words"), needCount = !label.style.getPropertyValue("--dir-need");
    const count = needCount ? label.querySelector<HTMLElement>(".local-directory-more") : null;
    const words = needWords ? label.querySelector<HTMLElement>(".local-directory-cells-words") : null;
    // Full sub-row width (`--dir-joined-sub`, so hidden-file cells sit cleanly to the right of the button at reading
    // zoom) and compact far-zoom inline width (`--dir-joined`, excluding `.local-directory-joined__noun` which hides
    // below reading scale, so narrow headers keep their full name and never push `⋯` past the right border).
    const joined = !label.style.getPropertyValue("--dir-joined") ? label.querySelector<HTMLElement>(".local-directory-joined--handle") : null;
    if (joined?.scrollWidth) {
      const noun = joined.querySelector<HTMLElement>(".local-directory-joined__noun");
      const nounWidth = noun && noun.offsetWidth > 0 ? noun.offsetWidth + 4 : 0;
      const compactWidth = Math.max(24, joined.scrollWidth - nounWidth);
      writes.push(
        [label, "--dir-joined-sub", `${Math.ceil(joined.scrollWidth)}px`],
        [label, "--dir-joined", String(Math.ceil(compactWidth + 4))]
      );
    }
    if (!needName && !words && !count) continue;
    const leaf = label.querySelector<HTMLElement>(".local-directory-leaf");
    if (!leaf || !leaf.scrollWidth) continue;
    const nameWidth = HANDLE_INDENT + leaf.scrollWidth;
    if (needName) writes.push([label, "--dir-name", String(nameWidth)]);
    const row = words ? label.querySelector<HTMLElement>(".local-directory-row") : null;
    if (words && row) {
      // Read in the line's own units: the drawn width over the scale the row and the camera draw it at.
      const drawn = row.getBoundingClientRect().width, own = parseFloat(getComputedStyle(row).width);
      if (drawn > 0 && own > 0) writes.push([label, "--cells-words", (words.getBoundingClientRect().width * own / drawn + (parseFloat(getComputedStyle(words).marginLeft) || 0)).toFixed(3)]);
    }
    if (count && count.offsetWidth) writes.push([label, "--dir-need", String(Math.ceil(nameWidth + count.offsetWidth + (parseFloat(getComputedStyle(count).marginLeft) || 0)))]);
  }
  for (const [label, prop, value] of writes) label.style.setProperty(prop, value);
}

/** Where an anchor's centre stands below its card's wrapper's top, in the map's own units. */
function anchorCentre(anchor: HTMLElement, wrapper: HTMLElement, scale: number): number {
  const rect = anchor.getBoundingClientRect();
  return onLayoutGrid(((rect.top + rect.bottom) / 2 - wrapper.getBoundingClientRect().top) / scale);
}

/** Where an element stands vertically as laid out, in screen pixels. */
function laidOutBox(element: Element): { top: number; bottom: number } {
  const rect = element.getBoundingClientRect();
  return { top: rect.top, bottom: rect.bottom };
}

/**
 * A card's natural width, whole pixels, never less than its content: the browser lays out in 1/64 px, so the width
 * is read at that unit and taken up to the next pixel. `offsetWidth` rounded to the nearest, and a card whose
 * content stood a few hundredths over the pixel (a path of 304.08 px, the seams' `<wbr>` elements each a layout
 * unit wide since 2026-10-30) was given a 304 px box and wrapped its own path at a seam (found 2026-10-31).
 */
function naturalWidthOf(wrapper: HTMLElement, scale: number): number {
  return Math.ceil(onLayoutGrid(wrapper.getBoundingClientRect().width / scale));
}

/**
 * The page as the scene's measurer. Widths first, every card at its own, no
 * wider than the cap; then heights at the widths the columns give, since a
 * card's rows of test names wrap at its column's width where its own did
 * not, and a label wraps to nothing in a box not yet given a width; and
 * every pin's height on its card, in the rows as they stand. What no start
 * changes is written into `answers` for the search.
 */
function pageMeasurer(controller: LocalViewController, stage: BranchStage, plan: ScenePlan, scale: number, answers: PageAnswers): SceneMeasurer {
  return {
    widths(cardMaxWidth) {
      for (const wrapper of stage.wrappers.values()) Object.assign(wrapper.style, { width: "max-content", maxWidth: cardMaxWidth === null ? "" : `${cardMaxWidth}px` });
      const widths = new Map<string, number>();
      for (const [id, wrapper] of stage.wrappers) widths.set(id, naturalWidthOf(wrapper, scale));
      answers.natural = widths;
      return widths;
    },
    measure(cardWidths, labelWidths) {
      const boxes = new Map(plan.boxes.map(box => [box.key, box]));
      for (const [id, width] of cardWidths) { const wrapper = stage.wrappers.get(id); if (wrapper) wrapper.style.width = `${width}px`; }
      controller.reading?.measure();
      for (const [key, width] of labelWidths) { const box = boxes.get(key)!; Object.assign(labelFor(controller, stage, box.directory).style, { left: `${box.inset}px`, width: `${width}px` }); }
      const heights = new Map<string, number>();
      for (const [id, wrapper] of stage.wrappers) heights.set(id, wrapper.offsetHeight);
      const labelHeights = new Map<string, number>();
      for (const key of labelWidths.keys()) {
        const directory = boxes.get(key)!.directory;
        const height = labelFor(controller, stage, directory).offsetHeight;
        labelHeights.set(key, height);
        answers.labelHeights.set(directory, height);
      }
      answers.heights = heights;
      standHubs(stage, scale);
      const pin = (id: string, direction: "inbound" | "outbound", symbol: string | undefined): number | null => {
        const anchor = controller.getAnchor(id, "center", direction, symbol);
        const card = stage.wrappers.get(id);
        if (!anchor || !card) return null;
        const rect = anchor.getBoundingClientRect();
        if (!rect.width && !rect.height) return null;
        return Math.round(anchorCentre(anchor, card, scale) + 1e-3);
      };
      return { heights, pin, labelHeights };
    }
  };
}

/**
 * Stands each card's node-level hubs at the middle of its header's first line as the card is laid out (2026-11-19,
 * `hubLine` of wire-gathering.ts), below the card's padding edge in the map's own units, written on each hub as `--hub-y`,
 * which the stylesheet places the hubs by (view-shared.css). The line is not a constant: a name of one line shares it with
 * the room the node's controls keep, which makes it taller, and a longer name's first line does not. Every header is read
 * before any hub is written, so that the page lays itself out once for them. A growing card's hubs keep their own place
 * (reading.css). Until 2026-12-03 the value was written on the card's wrapper, for the hubs to inherit: a custom property
 * written there is inherited by everything on the card, and the page then worked every card's style out afresh, about
 * 100 ms of a pin of 19 cards' first task (the pin-on-a-hub record's fifth section). Only the hubs read it.
 */
function standHubs(stage: BranchStage, scale: number, wrappers: Iterable<HTMLElement> = stage.wrappers.values()): void {
  const lines: Array<[NodeListOf<HTMLElement>, number]> = [];
  const range = document.createRange();
  for (const wrapper of wrappers) {
    const card = wrapper.querySelector<HTMLElement>(".node-card");
    const header = card?.querySelector<HTMLElement>(":scope > .node-title"), name = header?.querySelector<HTMLElement>(".local-file-name");
    const room = name?.querySelector<HTMLElement>(".local-file-name-room");
    if (!card || !header || !name || !room) continue;
    const box = header.getBoundingClientRect(), padding = card.getBoundingClientRect().top + card.clientTop * scale;
    // A growing card's name keeps the font's own line ("normal"), which the text's first line box measures.
    const stated = parseFloat(getComputedStyle(name).lineHeight);
    const text = name.querySelector(".local-file-name-text");
    if (!Number.isFinite(stated) && text) range.selectNodeContents(text);
    const lineHeight = Number.isFinite(stated) ? stated : (range.getClientRects()[0]?.height ?? 0) / scale;
    const middle = hubLine(box.height / scale, lineHeight, room.getBoundingClientRect().height / scale);
    lines.push([card.querySelectorAll<HTMLElement>(".symbol-anchor.hub"), onLayoutGrid((box.top - padding) / scale + middle)]);
  }
  for (const [hubs, y] of lines) for (const hub of hubs) hub.style.setProperty("--hub-y", String(y));
}

/** One measurement of the page kept: its answers that no start changes, and each card's rows as they then stood. */
interface KeptAnswers {
  answers: PageAnswers;
  rows: Map<string, CardRows>;
}

/**
 * The page's answers as the scene's measurer, with every pin arithmetic from
 * the card's rows as measured once, so that a start is priced without the
 * page's layout: the search's trials, and the first draw's starts after the
 * first (2026-11-30).
 */
function answersMeasurer(kept: KeptAnswers, plan: ScenePlan, branches: BranchGraph, heights: ReadonlyMap<string, number> = kept.answers.heights): SceneMeasurer {
  const boxes = new Map(plan.boxes.map(box => [box.key, box]));
  return {
    widths: () => kept.answers.natural,
    measure: (_cardWidths, labelWidths) => ({
      heights,
      labelHeights: new Map([...labelWidths.keys()].map(key => [key, kept.answers.labelHeights.get(boxes.get(key)!.directory) ?? 0])),
      pin: (id, direction, symbol) => {
        const card = kept.rows.get(id);
        if (!card) throw new Error(`The search has no measured endpoints for card ${JSON.stringify(id)}.`);
        return pinFor(card, branches.rows.get(id), direction, symbol);
      }
    })
  };
}

/** Renders or clears the non-file hollow indicator tray for uninitialized nested repositories hosted on `host`. */
function syncEmptyNestedTray(
  host: HTMLElement,
  className: string,
  items: readonly HostedEmptyNestedRepo[] | undefined,
  rootName: string
): void {
  const existing = host.querySelector<HTMLElement>(`:scope > .${className}`);
  if (!items || items.length === 0) {
    existing?.remove();
    delete host.dataset.hasNestedEmpty;
    return;
  }
  const tray = existing ?? document.createElement("div");
  tray.className = className;
  tray.replaceChildren();
  for (const { repo, label } of items) {
    const pill = document.createElement("span");
    pill.className = "local-nested-empty";
    pill.dataset.nestedEmpty = repo.path;
    const status = formatNestedRepoStatus(repo, rootName);
    pill.title = `${repo.path} — ${status}`;
    pill.innerHTML = `${nestedRepoGlyphMarkup("local-nested-svg")}<span></span>`;
    pill.lastElementChild!.textContent = `${label} · Not checked out`;
    tray.append(pill);
  }
  host.dataset.hasNestedEmpty = "1";
  if (!existing) host.append(tray);
}

/**
 * Builds or finds the elements of a scene's boxes, hosts every element inside
 * the element of the box that holds it, publishes a drawn directory's segments
 * and a lane's slots, and shows the scene: at once when `moveMs` is zero or
 * no picture was shown, else moved to from the pose the page shows.
 */
function showScene(controller: LocalViewController, stage: BranchStage, scene: Scene, sceneTuning: SceneTuning, moveMs: number, leavingCards: HTMLElement[], enteringCards: HTMLElement[], oldRows: Map<string, Map<string, number>> | null, reading: Pick<Move, "heights" | "anchor" | "held"> = {}, footFlows: ReadonlySet<HTMLElement | null> = new Set()): void {
  // Always clean up any active move before installing a new one so leaving DOM nodes are never leaked.
  if (stage.move) endMove(stage, false);
  const { root } = stage;
  const previous = stage.pose;
  const pose = scenePose(scene);
  const by = [controller.lastInteracted, controller.pins.entries.at(-1)?.nodeId].find(id => id && previous?.items.has(id) && pose.items.has(id)) ?? "";
  const from = { ...controller.mapTransform };
  const whole = previous && !("held" in reading) && controller.isWholeFitted() ? controller.keepWhole(pose) : null;
  stage.framed = whole !== null || stage.turned;
  if (stage.framed) reading = { ...reading, held: null };
  const instantHeld = previous && moveMs <= 0 && reading.held !== null ? reading.held ?? elementHeld(controller, stage, previous, pose) : null;
  const instantAnchor = reading.anchor ?? instantHeld?.getBoundingClientRect();
  const scale = controller.runtime.mapTransform.k || 1;
  const leaving = [...leavingCards];
  const entering: Move["entering"] = [...enteringCards];
  const enteringLanes: HTMLElement[] = [];
  // The elements of the scene: a section for the root and for each directory, a drawn directory's with its outline
  // and label; a spacer for each lane; each kept by its key across renders, created when new.
  const drawn = new Set(scene.boxes.filter(box => box.kind === "directory").map(box => box.directory));
  const nestedRepos = controller.options.nestedRepositories;
  const nestedByPath = nestedRepos && nestedRepos.length > 0 ? indexNestedReposByPath(nestedRepos) : null;
  const emptyByContainer = nestedRepos && nestedRepos.length > 0 ? assignEmptyNestedReposToContainers(nestedRepos, drawn) : null;
  const nestedRootName = controller.options.rootName || ".";
  const elements = new Map<SceneBox, HTMLElement>();
  const keptBoxes = new Set<string>();
  for (const box of scene.boxes) {
    if (box.kind === "files") continue;
    const key = boxKeyOf(box);
    keptBoxes.add(key);
    let element = stage.boxes.get(key);
    if (!element) {
      if (box.kind === "lane") {
        element = laneElement(box.lane!.key);
        if (previous) enteringLanes.push(element);
      } else {
        element = document.createElement("section");
        element.className = `local-directory-band${box.kind === "root" ? " local-directory-root" : ""}`;
        element.dataset.directory = box.directory;
        if (box.kind === "directory") {
          // The membrane's outline, beneath everything the element holds, and its label at its leftmost segment's top.
          const svg = document.createElementNS(SVG_NS, "svg");
          svg.classList.add("local-membrane");
          svg.dataset.directory = box.directory;
          const shape = document.createElementNS(SVG_NS, "path");
          shape.classList.add("local-membrane-shape");
          shape.dataset.directory = box.directory;
          const corner = document.createElementNS(SVG_NS, "path");
          corner.classList.add("local-membrane-corner");
          corner.setAttribute("aria-hidden", "true");
          svg.append(shape, corner);
          const label = labelFor(controller, stage, box.directory, nestedByPath);
          element.append(svg, label);
          stage.shapes.set(key, shape);
          stage.corners.set(key, corner);
          // The folder's own marks fade in, not what it holds: a card already on the page may come to stand inside it.
          if (previous) entering.push(svg, label);
        }
      }
      stage.boxes.set(key, element);
    }
    if (box.kind === "directory") {
      const repo: NestedRepository | undefined = nestedByPath?.get(box.directory);
      if (repo) {
        element.dataset.nestedRepo = repo.state;
        if (!stage.innerShapes.has(key)) {
          const svg = element.querySelector<SVGSVGElement>(":scope > svg.local-membrane");
          if (svg) {
            const inner = document.createElementNS(SVG_NS, "path");
            inner.classList.add("local-membrane-inner");
            inner.setAttribute("aria-hidden", "true");
            svg.append(inner);
            stage.innerShapes.set(key, inner);
          }
        }
      } else {
        if (element.dataset.nestedRepo !== undefined) delete element.dataset.nestedRepo;
        const staleInner = stage.innerShapes.get(key);
        if (staleInner) {
          staleInner.remove();
          stage.innerShapes.delete(key);
        }
      }
      const dirLabel = stage.labels.get(box.directory);
      if (dirLabel && (emptyByContainer !== null || dirLabel.dataset.hasNestedEmpty === "1")) {
        syncEmptyNestedTray(dirLabel, "local-nested-empty-tray", emptyByContainer?.get(box.directory), nestedRootName);
      }
    } else if (box.kind === "root") {
      if (emptyByContainer !== null || element.dataset.hasNestedEmpty === "1") {
        syncEmptyNestedTray(element, "local-nested-empty-root", emptyByContainer?.get(""), nestedRootName);
      }
    }
    elements.set(box, element);
  }
  for (const [key, element] of stage.boxes) {
    if (keptBoxes.has(key)) continue;
    stage.boxes.delete(key);
    stage.shapes.delete(key);
    stage.innerShapes.delete(key);
    stage.corners.delete(key);
    leaving.push(element);
  }
  for (const [directory, label] of stage.labels) if (!drawn.has(directory)) { label.remove(); stage.labels.delete(directory); }
  const hostElement = (anchor: SceneBox | null): HTMLElement => (anchor ? elements.get(anchor)! : root);
  for (const box of scene.boxes) if (box.kind !== "files") {
    const element = elements.get(box)!, host = hostElement(box.anchor);
    // Appending an element to its existing parent still blurs a focused descendant in Chromium. A geometry-only
    // change has no structural move to make; keep its reading controls and keyboard focus in place.
    if (element.parentElement !== host) host.append(element);
  }
  // Each item's wrapper in the element of the box that holds it, saying its column for the router's column bounds.
  for (const item of scene.items.values()) {
    const wrapper = stage.wrappers.get(item.id)!;
    wrapper.dataset.column = String(item.column);
    const host = hostElement(hostOf(item.box));
    if (wrapper.parentElement !== host) host.append(wrapper);
  }
  // A drawn directory publishes its segments, nesting depth and the inset that keeps its members clear of their edges,
  // a lane where its slots came to rest, for the router, depth tonal stepping and the tests.
  for (const box of scene.boxes) {
    const element = elements.get(box);
    if (!element) continue;
    if (box.kind === "lane") element.dataset.slots = (scene.slotLines.get(box.lane!.key) ?? []).map(String).join(",");
    else {
      element.dataset.segments = box.segments.map(segment => `${segment.column}:${segment.left}:${segment.top}:${segment.right}:${segment.bottom}`).join(";");
      element.dataset.inset = String(box.inset);
      if (box.kind === "directory") {
        let depth = 0;
        for (let ancestor = box.parent; ancestor; ancestor = ancestor.parent) {
          if (ancestor.kind === "directory") depth++;
        }
        element.dataset.depth = String(Math.min(depth, 4));
      }
    }
  }

  // Every element at its place, at once for the first picture, else moved there from where the previous one stood it.
  if (!previous || moveMs <= 0) {
    for (const element of leaving) element.remove();
    applyPose(stage, pose, sceneTuning.bandPadding);
    stage.pose = pose;
    if (instantHeld && instantAnchor) {
      const rect = instantHeld.getBoundingClientRect();
      const camera = controller.mapTransform;
      controller.mapTransform = { ...camera, x: camera.x + instantAnchor.left - rect.left, y: camera.y + instantAnchor.top - rect.top };
      controller.updateMapTransform();
    }
    if (whole) {
      controller.mapTransform = whole;
      controller.updateMapTransform();
    }
    controller.drawConnections();
    controller.syncFarZoomOverlay();
    if (controller.framedPinsTogether) controller.settleArrival();
    return;
  }
  // A foot that follows its growing rows in the card's own flow needs no motion of its own.
  const rows = (oldRows ? rowMotions(stage, oldRows, scale) : []).filter(motion => !(motion.foot && footFlows.has(motion.element.parentElement)));
  startMove(controller, stage, previous, pose, moveMs, { to: pose, bandPadding: sceneTuning.bandPadding, leaving, entering, enteringLanes, rows, frame: 0, ...reading, by, ...(whole ? { camera: { from, to: whole } } : null) });
}

/**
 * Sets every element of the stage where the pose stands it, relative to the
 * element that holds it: a membrane's section with its outline and its label
 * at its leftmost segment's top, a lane's spacer, each card's wrapper, and
 * the picture's own size. During intermediate move frames (`animating === true`),
 * handle-need and parent-path measurements are deferred to `t === 0` and `t === 1`
 * so the tween never forces an extra layout pass before wire measurement (2026-12-01).
 */
function applyPose(stage: BranchStage, pose: Pose, bandPadding: number, animating = false): void {
  const origin = (host: string | null): { left: number; top: number } => {
    const box = host ? pose.boxes.get(host) : undefined;
    return box ? { left: box.left, top: box.top } : { left: 0, top: 0 };
  };
  const labels: HTMLElement[] = [];
  for (const box of pose.boxes.values()) {
    const element = stage.boxes.get(box.key);
    if (!element) continue;
    const at = origin(box.host);
    Object.assign(element.style, { left: `${box.left - at.left}px`, width: `${box.right - box.left}px`, top: `${box.top - at.top}px`, height: `${Math.max(0, box.bottom - box.top)}px` });
    if (box.kind !== "directory") continue;
    stage.shapes.get(box.key)?.setAttribute("d", membranePath(box.segments.map(segment => ({ left: segment.left - box.left, right: segment.right - box.left, top: segment.top - box.top, bottom: segment.bottom - box.top })), bandPadding));
    const innerShape = stage.innerShapes.get(box.key);
    if (innerShape) {
      const insetSegments = box.segments.map(segment => ({
        left: segment.left - box.left + 3,
        right: segment.right - box.left - 3,
        top: segment.top - box.top + 3,
        bottom: segment.bottom - box.top - 3
      }));
      if (insetSegments.length > 0 && insetSegments.every(segment => segment.right > segment.left && segment.bottom > segment.top)) {
        innerShape.setAttribute("d", membranePath(insetSegments, Math.max(2, bandPadding - 3)));
      } else {
        innerShape.removeAttribute("d");
      }
    }
    const corner = stage.corners.get(box.key);
    if (corner) {
      const depth = Number(element.dataset.depth ?? "0");
      if (depth >= 1 && box.segments.length) {
        const first = box.segments[0];
        const x = first.left - box.left;
        const y = first.top - box.top;
        const r = Math.max(2, Math.min(bandPadding, 10, (first.right - first.left) / 4, (first.bottom - first.top) / 4));
        const arm = Math.min(r + 7, (first.right - first.left) / 2, (first.bottom - first.top) / 2);
        corner.setAttribute("d", `M ${x} ${y + arm} L ${x} ${y + r} Q ${x} ${y} ${x + r} ${y} L ${x + arm} ${y}`);
      } else {
        corner.removeAttribute("d");
      }
    }
    const label = stage.labels.get(box.directory);
    if (label && box.segments.length) {
      label.style.top = `${box.segments[0].top - box.top + box.inset}px`;
      // What stands in the membrane, as placed: the handle reaches over its strip's columns and on over level columns that are clear under it.
      const standing: Standing[] = [...pose.items.values()].filter(item => item.host === box.key).map(item => ({ left: item.left, right: item.left + item.width, top: item.top }));
      for (const other of pose.boxes.values()) if (other.host === box.key) standing.push(...other.segments);
      const width = Math.max(0, handleReach(box.segments, box.stripColumns, box.inset + HANDLE_STRIP, standing) - 2 * box.inset);
      label.style.width = `${width}px`;
      label.style.setProperty("--dir-inset", String(box.inset));
      label.style.setProperty("--dir-room", String(width));
      labels.push(label);
    }
  }
  for (const item of pose.items.values()) {
    const wrapper = stage.wrappers.get(item.id);
    if (!wrapper) continue;
    const at = origin(item.host);
    Object.assign(wrapper.style, { left: `${item.left - at.left}px`, width: `${item.width}px`, top: `${item.top - at.top}px` });
  }
  Object.assign(stage.root.style, { width: `${pose.pictureWidth}px`, height: `${pose.pictureHeight}px` });
  if (!animating) {
    // The labels' needs and paths are read once every place is written, so that the page is laid out for them once.
    writeHandleNeeds(labels);
    syncHandleParents(stage);
  }
}

/**
 * Runs the move from one pose to the next over `duration` milliseconds: each
 * frame applies the pose part way, eased; the rows of a card slide from their
 * old place on it; new elements fade in and gone ones fade out; the camera
 * shifts to keep the held card where the eye left it on screen, measured
 * there each frame, so that the picture's own shift as its size changes is
 * held too while a drag of the person's own is left alone; and the wires are
 * redrawn to the frame (their glow, whose filters had cost more than
 * everything else in a frame, six frames a second with them and sixty
 * without on 31 cards and 172 wires on 2026-10-07, was first left out while
 * a move ran and then, on 2026-11-15, deleted from the wires altogether). The
 * stage's pose follows the frames, so a render that interrupts the move
 * starts from what the page shows. The root says `data-moving` throughout,
 * for whoever reads the page, and the search waits for the move to end.
 */
function startMove(controller: LocalViewController, stage: BranchStage, from: Pose, to: Pose, duration: number, move: Move): void {
  const { root } = stage;
  root.dataset.moving = "true";
  const initialPose = tweenPose(from, to, 0);
  applyPose(stage, initialPose, move.bandPadding, false);
  for (const element of move.entering) {
    element.style.opacity = "0";
    element.dataset.entering = "true";
  }
  for (const lane of move.enteringLanes ?? []) {
    lane.style.opacity = "0";
    lane.dataset.entering = "true";
  }
  for (const element of move.leaving) element.dataset.leaving = "true";
  for (const motion of move.rows) shiftRow(motion, motion.delta);
  let heldId = controller.lastInteracted;
  let heldSymbol = controller.lastInteractedSymbol;
  const heldOf = (): HTMLElement | null => (move.held === null ? null : move.held ?? elementHeld(controller, stage, from, to));
  let heldElement = heldOf();
  let heldRect = move.anchor ?? heldElement?.getBoundingClientRect() ?? null;
  const cameraAtStart = { ...controller.mapTransform };
  const layerTop = (): number => controller.getViewport().getBoundingClientRect().top + (controller.getContainer().parentElement?.offsetTop ?? 0);
  let layerTopAtStart = layerTop();
  for (const { element, from, across } of move.heights ?? []) {
    element.style.height = `${from}px`;
    if (across) element.style.overflow = "visible clip";
  }
  /** Measures the screen-pixel shift needed to keep `heldElement` anchored without mutating styles yet. */
  const measureHoldDelta = (): { dx: number; dy: number } | null => {
    if (!heldElement || !heldRect) return null;
    const camera = controller.mapTransform;
    const rect = heldElement.getBoundingClientRect();
    const dx = heldRect.left + (camera.x - cameraAtStart.x) - rect.left;
    const layerShift = layerTop() - layerTopAtStart;
    const dy = heldRect.top + (camera.y - cameraAtStart.y) + layerShift - rect.top;
    return dx || dy ? { dx, dy } : null;
  };
  /** Applies a previously measured hold shift to the camera (and any concurrent camera animation target). */
  const applyHoldDelta = (delta: { dx: number; dy: number } | null): void => {
    if (!delta) return;
    const camera = controller.mapTransform;
    controller.mapTransform = { ...camera, x: camera.x + delta.dx, y: camera.y + delta.dy };
    if (controller.runtime.mapAnimationTarget) {
      controller.runtime.mapAnimationTarget = {
        ...controller.runtime.mapAnimationTarget,
        x: controller.runtime.mapAnimationTarget.x + delta.dx,
        y: controller.runtime.mapAnimationTarget.y + delta.dy
      };
    }
    cameraAtStart.x += delta.dx;
    cameraAtStart.y += delta.dy;
    controller.updateMapTransform();
  };
  /** Keep camera gestures and header compensation; the latter also changes the frame's screen origin. */
  const hold = (): void => applyHoldDelta(measureHoldDelta());
  stage.pose = initialPose;
  stage.move = move;
  /** The camera as this move last put it: a gesture of the person's during the move moves it, and has it from there on. */
  let carried: MapTransform | null = null;
  // Redraw wires immediately on frame 0 so deliberate layout changes (like folding descriptions) never leave stale symbol wires hanging.
  const initialDelta = measureHoldDelta();
  controller.drawConnections();
  applyHoldDelta(initialDelta);
  const start = performance.now();
  const step = (now: number): void => {
    // A real zoom already moved the visible anchor. Rebase before changing the pose so holding corrects only
    // layout motion, rather than retaining zoom's translation while cancelling its scale.
    const changedIdentity = heldId !== controller.lastInteracted || heldSymbol !== controller.lastInteractedSymbol;
    if (changedIdentity || cameraAtStart.k !== controller.mapTransform.k) {
      if (changedIdentity) {
        heldId = controller.lastInteracted;
        heldSymbol = controller.lastInteractedSymbol;
        heldElement = heldOf();
      }
      heldRect = heldElement?.getBoundingClientRect() ?? null;
      Object.assign(cameraAtStart, controller.mapTransform);
      layerTopAtStart = layerTop();
    }
    const t = Math.min(1, (now - start) / duration);
    if (t < 1) {
      const eased = easeInOutCubic(t);
      const frame = tweenPose(from, to, eased);
      // Batch all HTML layout writes first, then read hold delta + draw wires from ONE clean layout pass, then apply camera transform.
      applyPose(stage, frame, move.bandPadding, true);
      for (const { element, from, to } of move.heights ?? []) element.style.height = `${from + (to - from) * eased}px`;
      for (const element of move.entering) element.style.opacity = String(eased);
      for (const lane of move.enteringLanes ?? []) lane.style.opacity = String(eased);
      for (const element of move.leaving) element.style.opacity = String(1 - eased);
      for (const motion of move.rows) shiftRow(motion, motion.delta * (1 - eased));
      stage.pose = frame;
      if (move.camera && carried && !sameCamera(carried, controller.mapTransform)) move.camera = undefined;
      if (move.camera) {
        carried = controller.mapTransform = travelCamera(move.camera, move.by, from, to, frame, eased);
        controller.updateMapTransform();
      }
      const delta = measureHoldDelta();
      controller.drawConnections();
      applyHoldDelta(delta);
      move.frame = requestAnimationFrame(step);
    } else {
      // The last frame installs the settled pose once (with full handle measurements) and draws the settled wires once.
      const camera = !carried || sameCamera(carried, controller.mapTransform) ? move.camera : undefined;
      endMove(stage, true);
      if (camera) {
        controller.mapTransform = { ...camera.to };
        controller.updateMapTransform();
      }
      // The end of a move settles what the frames tweened; the hold is made exact once more on the settled picture
      // (a residual of two pixels over a long move, measured 2026-10-15).
      hold();
      controller.drawConnections();
      controller.syncFarZoomOverlay();
      controller.settleArrival();
      controller.readingHold = false;
      const hovered = controller.localMapState.getState().hoveredSymbol;
      if (hovered) controller.highlightSymbolConnections(hovered.nodeId, hovered.symbol);
      stage.search?.resume();
      flushPendingWorkerUpdate(stage);
    }
  };
  move.frame = requestAnimationFrame(step);
}

/**
 * Ends the stage's move, if one runs: gone elements are removed, new ones
 * and moved rows stand plain. Finished, the picture is at its destination;
 * interrupted, it stays at the frame the page shows.
 */
function endMove(stage: BranchStage, finished: boolean): void {
  const move = stage.move;
  if (!move) return;
  cancelAnimationFrame(move.frame);
  for (const element of move.leaving) element.remove();
  for (const element of move.entering) {
    element.style.opacity = "";
    delete element.dataset.entering;
  }
  for (const lane of move.enteringLanes ?? []) {
    lane.style.opacity = "";
    delete lane.dataset.entering;
  }
  for (const motion of move.rows) {
    shiftRow(motion, null);
    motion.element.classList.remove("local-row-moving");
  }
  for (const { element } of move.heights ?? []) { element.style.height = ""; element.style.overflow = ""; }
  if (finished) {
    applyPose(stage, move.to, move.bandPadding, false);
    stage.pose = move.to;
  }
  delete stage.root.dataset.moving;
  stage.move = null;
}

/**
 * The element held still on screen through a move: the card the person last
 * interacted with, else the selected file's, when the picture has it before
 * and after; or, when what they last acted on is a directory, its label once
 * it is a membrane and its box once it is closed, so that what was clicked
 * stays under the eye while the directory opens or closes (2026-10-08). An
 * element that enters or leaves cannot be held.
 */
function elementHeld(controller: LocalViewController, stage: BranchStage, from: Pose, to: Pose): HTMLElement | null {
  if (controller.framedPinsTogether) return null;
  const newestPin = controller.pins.entries.at(-1)?.nodeId ?? null;
  for (const id of [controller.lastInteracted, controller.options.state.selectedNode?.id, newestPin]) {
    if (!id) continue;
    const membrane = `directory\0${id}`;
    if (!(from.items.has(id) || from.boxes.has(membrane)) || !(to.items.has(id) || to.boxes.has(membrane))) continue;
    // When opening a closed directory replaces the entire previous scene (e.g. opening from the root landing so only
    // this opened directory remains), holding its label at its old column edge would pan the camera into empty dark void
    // while the directory moves to x = 0; let the camera glide smoothly to frame the opened directory instead.
    if (from.items.has(id) && !from.boxes.has(membrane) && to.boxes.has(membrane) && !to.items.has(id)) {
      const keptAnyOther = [...to.items.keys()].some(itemId => from.items.has(itemId))
        || [...to.boxes.keys()].some(boxKey => boxKey !== "root" && boxKey !== membrane && from.boxes.has(boxKey));
      if (!keptAnyOther) return null;
    }
    if (id === controller.lastInteracted && controller.lastInteractedSymbol && to.items.has(id)) {
      const row = stage.wrappers.get(id)?.querySelector<HTMLElement>(
        `.symbol-row[data-symbol="${CSS.escape(controller.lastInteractedSymbol)}"] .symbol-label-wrapper`
      );
      if (row?.getClientRects().length) return row;
    }
    return (to.items.has(id) ? stage.wrappers.get(id) : stage.labels.get(id)) ?? null;
  }
  return null;
}

// ─── The continuing search ──────────────────────────────────────────────

/**
 * Waits for the page's next idle moment and runs the search's next start in
 * it, one start a moment, unless the search is over, a move runs, a step is
 * already waiting, or no one is looking: the search runs only while the map
 * is the view shown and the page visible, and the controller resumes it when
 * the map is shown again (the owner's choice, 2026-10-16; before, the search
 * went on behind another view and was begun anew on return). Without
 * `requestIdleCallback` a short timer stands in.
 */
function scheduleSearch(controller: LocalViewController, stage: BranchStage): void {
  const search = stage.search;
  if (!search || stage.workerActive || !nextTrialKind(search.state, search.alignmentIndex < search.alignments.length, search.preferAlignment, cyclePending(search)) || stage.move || search.handle) return;
  if (!searchAllowed(controller)) return;
  const run = (): void => {
    search.handle = 0;
    // A step whose moment comes after the map was hidden or a worker job started does nothing.
    if (stage.search !== search || stage.workerActive || !searchAllowed(controller)) return;
    searchStep(controller, stage, search);
    scheduleSearch(controller, stage);
  };
  search.handle = typeof requestIdleCallback === "function" ? requestIdleCallback(run, { timeout: 1000 }) : window.setTimeout(run, 32);
}

/**
 * Whether a search may step now: the map is the view shown, not animating or easing an arrival, the reading dialog is
 * closed, and the page is visible.
 */
const searchAllowed = (controller: LocalViewController): boolean => controller.isShown()
  && !controller.runtime.mapAnimationTarget && !controller.isArrivalEasing()
  && controller.options.state.inspection?.presentation !== "reading"
  && document.visibilityState !== "hidden";

/** Ends the stage's search, if one runs, and lets any waiting step go. */
function stopSearch(stage: BranchStage): void {
  const search = stage.search;
  if (!search) return;
  pauseSearch(search);
  stage.search = null;
}

/** Cancel the pending competition step while keeping its measured state available for a preview's return. */
function pauseSearch(search: Search): void {
  if (search.handle) {
    if (typeof cancelIdleCallback === "function") cancelIdleCallback(search.handle);
    window.clearTimeout(search.handle);
    search.handle = 0;
  }
}

/** Whether a cycle's order is left to try: the search searches, and some order is not the one its cycle stands in. */
const cyclePending = (search: Search): boolean =>
  search.cyclesEnabled && nextCycleTrial(search.cycleOrders, standingOrders(search.exploration.ranking.cycles), search.cycleNext) !== null;

/** A picture's price as the search compares it: the page's own, churn counted or aside, and what its ranking adds. */
const searchPrice = (search: Search, branches: BranchGraph, scene: Scene, previousTops: ReadonlyMap<string, number> | null, churn: boolean): number =>
  pictureScore(signalsOf(branches, scene, previousTops), churn ? search.costs : { ...search.costs, churn: 0 }, search.returnCost, scene, branches);

/**
 * One idle trial: a cycle's other order first, then the next ordering seed or a join of the incumbent's flat boundary
 * runs. A cycle's order comes first because it changes the ranking, the columns every other trial orders within, and
 * the seeds and joins then refine what stands (2026-11-16). Cached measurements price the trial against the shown
 * picture. A seed or a join changes the order of the files in their columns, of the rows on each card and where the
 * boundaries' runs join, and no card's size, so its picture as priced is the picture the page would measure, and an
 * improvement is adopted as priced (2026-11-30); a cycle's trial dresses its cards anew and is measured before it is
 * adopted (`tryAdoptPicture`).
 */
function searchStep(controller: LocalViewController, stage: BranchStage, search: Search): void {
  const kind = nextTrialKind(search.state, search.alignmentIndex < search.alignments.length, search.preferAlignment, cyclePending(search));
  if (!kind) return;
  if (kind === "cycle") { cycleStep(controller, stage, search); writeSearch(stage); return; }
  search.preferAlignment = kind === "seed";
  const seed = search.state.next;
  const alignments = kind === "alignment" ? search.alignments[search.alignmentIndex++] : [];
  const branches = kind === "alignment" ? search.incumbent.branches : orderExploration(search.exploration, { sweeps: search.sweeps, seed });
  if (kind === "alignment") search.alignmentTried++;
  const plan = planBranches(branches, search.sceneTuning.bandPadding);
  const scene = layoutScene(plan, branches, answersMeasurer(search, plan, branches), search.sceneTuning, alignments);
  const priced = searchPrice(search, branches, scene, controller.previousTops, true);
  const judge = kind === "alignment" ? judgeAlignment : judgeStart;
  const { state, adopt } = judge(search.state, priced, searchPrice(search, branches, scene, controller.previousTops, false));
  search.state = state;
  if (adopt) {
    adoptPriced(controller, stage, search, branches, scene, kind === "seed" ? `seed ${seed}` : stage.root.dataset.orderStart ?? "ranked", priced, alignments);
    if (kind === "alignment") search.alignmentAdopted++;
  }
  writeSearch(stage);
}

/**
 * A seed's or a join's picture adopted as the search priced it (2026-11-30): its rows stood on the cards and the picture
 * moved to. The page is not measured again: the search's kept answers and rows are the page's for every order of the
 * files and their rows (the browser case `search-adoption-pricing.spec.ts`, with the renderer's `adoptionOracle`, holds
 * the two to one picture on every adoption of real pictures, as `first-draw-pricing.spec.ts` holds the first draw's
 * starts). Before, each adoption laid the whole page out again to measure what the search already held, and then read
 * every card's rows again: a task of 0.6 to 1.6 s on this repository's map, eleven or twelve times after a landing.
 */
function adoptPriced(controller: LocalViewController, stage: BranchStage, search: Search, branches: BranchGraph, scene: Scene, name: string, priced: number,
  alignments: readonly BoundaryAlignment[]): void {
  const { root } = stage;
  const scale = controller.runtime.mapTransform.k || 1;
  const oldRows = rowOffsets(stage, scale);
  if ((window as AdoptionOracleWindow).__localMapAdoptionOracle) adoptionOracle(controller, stage, search, branches, scene, name, alignments);
  orderRows(cardsOf(stage), branches.rows);
  root.dataset.orderSignals = JSON.stringify(signalsOf(branches, scene, controller.previousTops));
  search.incumbent = { branches, scene };
  search.alignments = search.alignmentEnabled ? alignmentCandidates(scene) : [];
  search.alignmentIndex = 0;
  controller.branches = branches;
  controller.currentSubgraph = branches.subgraph;
  controller.previousTops = scene.tops;
  root.dataset.placementCost = String(scene.placement.cost);
  root.dataset.placementOptimal = String(scene.placement.optimal);
  root.dataset.orderStart = name;
  // The adopted picture's price as the search priced it, its ranking's two terms included.
  root.dataset.orderScore = String(priced);
  root.dataset.searchPriced = String(priced);
  showScene(controller, stage, scene, search.sceneTuning, search.moveMs, [], [], oldRows);
}

/** The window as the oracle of the search's adoptions finds it: a test sets the flag before the page starts. */
type AdoptionOracleWindow = Window & { __localMapAdoptionOracle?: boolean };

/**
 * The oracle of an adoption as priced (2026-11-30), run only when a browser test sets `window.__localMapAdoptionOracle`
 * before the page starts: the adopted seed's or join's picture laid out again on the page, as the page measures a picture
 * it draws (its rows stood on the cards, every card's width and height and every pin read afresh), and compared with the
 * picture the search priced from its kept answers, with `sceneDifferences` and by price; and every card's rows read again
 * and every endpoint's pin worked out from them and from the kept rows for the adopted order. The record goes on the root
 * as `data-adoption-oracle`, added up over the page's adoptions. The page is left measured in the adopted order, which the
 * adoption then stands again.
 */
function adoptionOracle(controller: LocalViewController, stage: BranchStage, search: Search, branches: BranchGraph, scene: Scene, name: string,
  alignments: readonly BoundaryAlignment[]): void {
  const scale = controller.runtime.mapTransform.k || 1;
  orderRows(cardsOf(stage), branches.rows);
  const plan = planBranches(branches, search.sceneTuning.bandPadding);
  const page = layoutScene(plan, branches, pageMeasurer(controller, stage, plan, scale, { natural: new Map(), heights: new Map(), labelHeights: new Map() }), search.sceneTuning, alignments);
  const differences = sceneDifferences(page, scene);
  const price = (laid: Scene): number => searchPrice(search, branches, laid, controller.previousTops, true);
  if (price(page) !== price(scene)) differences.push(`price: ${price(page)} against ${price(scene)}`);
  const fresh = rowsOf(controller, stage, scale, branches, search.everyEndpoint);
  let pins = 0;
  for (const id of new Set([...search.rows.keys(), ...fresh.keys()])) {
    const kept = search.rows.get(id), now = fresh.get(id);
    if (!kept || !now) { differences.push(`rows of ${id}: ${kept ? "kept" : "not kept"}, ${now ? "read" : "not read"}`); continue; }
    for (const key of new Set([...kept.endpoints.keys(), ...now.endpoints.keys()])) {
      const [direction, symbol] = key.split("\0") as ["inbound" | "outbound", string];
      if (!kept.endpoints.has(key) || !now.endpoints.has(key)) { differences.push(`endpoint ${id} ${key.replace("\0", " ")}: ${kept.endpoints.has(key) ? "kept" : "not kept"}, ${now.endpoints.has(key) ? "read" : "not read"}`); continue; }
      const order = branches.rows.get(id), before = pinFor(kept, order, direction, symbol || undefined), after = pinFor(now, order, direction, symbol || undefined);
      pins++;
      if (before !== after) differences.push(`pin ${id} ${key.replace("\0", " ")}: ${before} kept against ${after} read`);
    }
  }
  const record = { adoptions: 0, cards: 0, wires: 0, pins: 0, differences: [] as string[] };
  const before = stage.root.dataset.adoptionOracle ? JSON.parse(stage.root.dataset.adoptionOracle) as typeof record : null;
  if (before) Object.assign(record, before);
  record.adoptions++;
  record.cards += page.items.size;
  record.wires += page.wires.length;
  record.pins += pins;
  record.differences.push(...differences.map(line => `${name}: ${line}`));
  stage.root.dataset.adoptionOracle = JSON.stringify(record);
}

/**
 * A cycle's trial: the picture ranked with one cycle standing in another of its orders, in the shape the picture stands
 * in, ordered from the shown picture's own order where its files allow (so that the move's churn is what the ranking
 * makes it), laid out on the cached measurements and judged as a join is: adopted when its price with its churn is below
 * the shown picture's, without spending the seeds' patience.
 */
function cycleStep(controller: LocalViewController, stage: BranchStage, search: Search): void {
  if (!search.everyEndpoint) {
    search.rows = rowsOf(controller, stage, controller.runtime.mapTransform.k || 1, search.incumbent.branches, true);
    search.everyEndpoint = true;
  }
  const step = nextCycleTrial(search.cycleOrders, standingOrders(search.exploration.ranking.cycles), search.cycleNext)!;
  search.cycleNext = step.next;
  search.cycleTried++;
  const orders = standingOrders(search.exploration.ranking.cycles);
  orders.set(step.trial.key, step.trial.order);
  const explored = exploreWith(controller, orders);
  const exploration = arrangedAs(search, explored);
  const ranked = exploration.ranking.columns.map(column => column.map(node => node.id));
  const starts = candidateStarts(0, null, controller.previousTops, ranked);
  const branches = orderExploration(exploration, { sweeps: search.sweeps, ...startOrder(starts[starts.length - 1]) });
  const plan = planBranches(branches, search.sceneTuning.bandPadding);
  const scene = layoutScene(plan, branches, cycleTrialMeasurer(controller, stage, search, plan, branches, exploration), search.sceneTuning);
  const predicted = pricedRecord(search, branches, scene, controller.previousTops);
  const record: CycleRecord = { shown: search.state.shown, predicted, measured: null, adopted: false };
  search.cycleRecords.push(record);
  const { state, adopt } = judgeAlignment(search.state, predicted.withChurn, predicted.base);
  if (!adopt) { search.state = state; return; }
  record.adopted = tryAdoptPicture(controller, stage, search, branches, `cycle ${search.cycleTried}`, predicted.withChurn, { exploration, orders, record });
  if (record.adopted) search.cycleAdopted++;
}

/**
 * Measurer for an idle-time cycle trial: reuses cached heights and row endpoints for every card whose column width
 * and returning-connections foot are unchanged, and temporarily measures only cards whose column width or foot
 * changes under the trial order (natural clamped prose wraps/unwraps by ±17 px when a card changes columns).
 * Restores all temporary widths, feet, hubs, and truncation marks cleanly in `finally`.
 */
function cycleTrialMeasurer(
  controller: LocalViewController,
  stage: BranchStage,
  search: Search,
  plan: ScenePlan,
  branches: BranchGraph,
  trial: Exploration
): SceneMeasurer {
  const boxes = new Map(plan.boxes.map(box => [box.key, box]));
  const drawn = (edge: LocalEdge): boolean => drawsReference((nodeId, role, direction, symbol) => controller.getAnchor(nodeId, role, direction, symbol), edge);
  const feet = (exploration: Exploration): Map<string, string> =>
    new Map([...returningConnections(exploration.subgraph.links, edge => exploration.ranking.back.has(edgeKey(edge)), drawn).byFile]
      .filter(([, back]) => back.length).map(([id, back]) => [id, returnsWording(back)]));
  const beforeFeet = feet(search.exploration), afterFeet = feet(trial);
  const changedFeet = new Map<string, string | null>();
  for (const id of new Set([...beforeFeet.keys(), ...afterFeet.keys()])) {
    if (beforeFeet.get(id) !== afterFeet.get(id)) changedFeet.set(id, afterFeet.get(id) ?? null);
  }
  const incumbentWidths = new Map<string, number>();
  for (const item of search.incumbent.scene.items.values()) {
    incumbentWidths.set(item.id, search.incumbent.scene.widths[item.column] - 2 * item.inset);
  }
  const scale = controller.runtime.mapTransform.k || 1;
  return {
    widths: () => search.answers.natural,
    measure: (cardWidths, labelWidths) => {
      const labelHeights = new Map([...labelWidths.keys()].map(key => [key, search.answers.labelHeights.get(boxes.get(key)!.directory) ?? 0]));
      const resized: Array<{ id: string; wrapper: HTMLElement; card: HTMLElement; width: number; savedWidth: string }> = [];
      const dirtyCards = new Map<string, { wrapper: HTMLElement; card: HTMLElement }>();
      for (const [id, width] of cardWidths) {
        if (width === incumbentWidths.get(id)) continue;
        const wrapper = stage.wrappers.get(id);
        const card = wrapper?.querySelector<HTMLElement>(".node-card");
        if (!wrapper || !card) continue;
        resized.push({ id, wrapper, card, width, savedWidth: wrapper.style.width });
        dirtyCards.set(id, { wrapper, card });
      }
      for (const id of changedFeet.keys()) {
        if (dirtyCards.has(id)) continue;
        const wrapper = stage.wrappers.get(id);
        const card = wrapper?.querySelector<HTMLElement>(".node-card");
        if (wrapper && card) dirtyCards.set(id, { wrapper, card });
      }
      if (!dirtyCards.size) {
        return {
          heights: search.answers.heights,
          labelHeights,
          pin: (id, direction, symbol) => {
            const card = search.rows.get(id);
            if (!card) throw new Error(`The search has no measured endpoints for card ${JSON.stringify(id)}.`);
            return pinFor(card, branches.rows.get(id), direction, symbol);
          }
        };
      }
      const heights = new Map(search.answers.heights);
      const trialRows = new Map<string, CardRows>();
      const footRestores: Array<() => void> = [];
      const clearTransientTruncated = (card: HTMLElement): void => {
        for (const slot of card.querySelectorAll<HTMLElement>(".local-reading-slot.local-reading-truncated")) {
          if (slot.dataset.hasMore !== "true") slot.classList.remove("local-reading-truncated");
        }
      };
      try {
        for (const entry of resized) {
          entry.wrapper.style.width = `${entry.width}px`;
          clearTransientTruncated(entry.card);
        }
        for (const [id, wording] of changedFeet) {
          const card = dirtyCards.get(id)?.card;
          if (!card) continue;
          const note = card.querySelector<HTMLElement>(":scope > .local-back-references");
          if (note) {
            const worded = note.textContent, next = note.nextSibling;
            if (wording === null) note.remove(); else note.textContent = wording;
            footRestores.push(() => { if (wording === null) card.insertBefore(note, next); else note.textContent = worded; });
          } else if (wording !== null) {
            const probe = document.createElement(controller.reading ? "button" : "span");
            probe.className = "local-disclosure local-back-references";
            probe.textContent = wording;
            card.insertBefore(probe, card.querySelector(":scope > [data-outside]"));
            footRestores.push(() => probe.remove());
          }
        }
        for (const { card } of dirtyCards.values()) controller.reading?.measureCard(card);
        if (resized.length) standHubs(stage, scale, resized.map(entry => entry.wrapper));
        for (const [id, { wrapper }] of dirtyCards) heights.set(id, wrapper.offsetHeight);
        if (resized.length) {
          const requests = endpointRequests(branches, true);
          for (const entry of resized) {
            trialRows.set(entry.id, measureCardRows(controller, entry.id, entry.wrapper, entry.card, scale, requests.get(entry.id)));
          }
        }
      } finally {
        for (const entry of resized) {
          entry.wrapper.style.width = entry.savedWidth;
          clearTransientTruncated(entry.card);
        }
        for (const restore of footRestores) restore();
        for (const { card } of dirtyCards.values()) controller.reading?.measureCard(card);
        if (resized.length) standHubs(stage, scale, resized.map(entry => entry.wrapper));
      }
      return {
        heights,
        labelHeights,
        pin: (id, direction, symbol) => {
          const card = trialRows.get(id) ?? search.rows.get(id);
          if (!card) throw new Error(`The search has no measured endpoints for card ${JSON.stringify(id)}.`);
          return pinFor(card, branches.rows.get(id), direction, symbol);
        }
      };
    }
  };
}

/** A picture's price as the search compares it, term by term. */
function pricedRecord(search: Search, branches: BranchGraph, scene: Scene, previousTops: ReadonlyMap<string, number> | null): PricedRecord {
  return { signals: signalsOf(branches, scene, previousTops), horizontal: horizontalWire(scene, branches), returns: returningLinks(branches),
    base: searchPrice(search, branches, scene, previousTops, false), withChurn: searchPrice(search, branches, scene, previousTops, true) };
}

/**
 * Measures a cycle's promising trial on the page, dressed with the feet its order returns, which change its cards'
 * sizes, and accepts it only if its actual complete price improves the picture. A cycle's trial is the only one measured
 * before it is adopted: a seed's or a join's changes no card (`adoptPriced`), and keeps the widths the search measured
 * last, as every trial did since 2026-11-19 (on this repository's five-file scope, 98 cards read 30 times in the 80-seed
 * search, at the reading look and the far look, never differed by a pixel:
 * AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-19/Probes/map-reds/README.md).
 */
function tryAdoptPicture(controller: LocalViewController, stage: BranchStage, search: Search, branches: BranchGraph, name: string, priced: number,
  cycle: { exploration: Exploration; orders: ReadonlyMap<string, readonly string[]>; record: CycleRecord }): boolean {
  const { root } = stage;
  const scale = controller.runtime.mapTransform.k || 1;
  const oldRows = rowOffsets(stage, scale);
  orderRows(cardsOf(stage), branches.rows);
  // A cycle's order returns other references: each card's foot is the trial's before the cards are measured.
  dressReturns(controller, cardsOf(stage), cycle.exploration);
  const plan = planBranches(branches, search.sceneTuning.bandPadding);
  const answers: PageAnswers = { natural: new Map(), heights: new Map(), labelHeights: new Map() };
  const scene = layoutScene(plan, branches, pageMeasurer(controller, stage, plan, scale, answers), search.sceneTuning);
  const signals = signalsOf(branches, scene, controller.previousTops);
  const measured = searchPrice(search, branches, scene, controller.previousTops, false);
  const actual = searchPrice(search, branches, scene, controller.previousTops, true);
  cycle.record.measured = pricedRecord(search, branches, scene, controller.previousTops);
  const decision = judgeAlignment(search.state, actual, measured);
  search.state = decision.state;
  root.dataset.searchPredicted = String(priced);
  root.dataset.searchMeasured = String(actual);
  if (!decision.adopt) {
    // Measuring tries row order and widths in the existing elements. Refusing
    // that candidate must restore the displayed picture and its label widths,
    // while leaving its measurement cache uncontaminated by the rejected one.
    const incumbent = search.incumbent;
    orderRows(cardsOf(stage), incumbent.branches.rows);
    dressReturns(controller, cardsOf(stage), search.exploration);
    const drawn = new Set<string>();
    for (const box of incumbent.scene.boxes) {
      if (box.kind !== "directory") continue;
      drawn.add(box.directory);
      const label = stage.labels.get(box.directory);
      if (label) Object.assign(label.style, { left: `${box.inset}px`, width: `${Math.max(0, box.segments[0].right - box.segments[0].left - 2 * box.inset)}px` });
    }
    for (const [directory, label] of stage.labels) if (!drawn.has(directory)) { label.remove(); stage.labels.delete(directory); }
    applyPose(stage, scenePose(incumbent.scene), search.sceneTuning.bandPadding);
    return false;
  }
  search.answers = answers;
  search.incumbent = { branches, scene };
  search.exploration = cycle.exploration;
  const memory = cycleMemory.get(controller) ?? cycleMemory.set(controller, new Map()).get(controller)!;
  for (const [key, order] of cycle.orders) memory.set(key, [...order]);
  search.alignments = search.alignmentEnabled ? alignmentCandidates(scene) : [];
  search.alignmentIndex = 0;
  search.rows = rowsOf(controller, stage, scale, branches, search.everyEndpoint);
  controller.branches = branches;
  controller.currentSubgraph = branches.subgraph;
  controller.previousTops = scene.tops;
  root.dataset.placementCost = String(scene.placement.cost);
  root.dataset.placementOptimal = String(scene.placement.optimal);
  root.dataset.orderStart = name;
  // The adopted picture's price as the search measured it, its ranking's two terms included, as its prediction is.
  root.dataset.orderScore = String(actual);
  root.dataset.orderSignals = JSON.stringify(signals);
  root.dataset.searchPriced = String(priced);
  showScene(controller, stage, scene, search.sceneTuning, search.moveMs, [], [], oldRows);
  return true;
}

/** What the search has done, on the root, for whoever reads the page: no text announces it. */
function writeSearch(stage: BranchStage): void {
  const search = stage.search;
  if (!search) return;
  const { state } = search;
  const running = search.alignmentIndex < search.alignments.length || cyclePending(search) || state.status === "running";
  stage.root.dataset.searchStatus = running ? "running" : state.status;
  stage.root.dataset.layoutSettled = running ? "false" : "true";
  if (!running && stage.workerRefining) setRefining(stage, false);
  stage.root.dataset.searchCycleTried = String(search.cycleTried);
  stage.root.dataset.searchCycleAdopted = String(search.cycleAdopted);
  stage.root.dataset.searchEndpoints = search.everyEndpoint ? "every" : "drawn";
  stage.root.dataset.searchCycleTrials = JSON.stringify(search.cycleRecords);
  stage.root.dataset.searchAlignmentTried = String(search.alignmentTried);
  stage.root.dataset.searchAlignmentAdopted = String(search.alignmentAdopted);
  stage.root.dataset.searchTried = String(state.tried);
  stage.root.dataset.searchNext = String(state.next);
  stage.root.dataset.searchAdopted = String(state.adopted);
  stage.root.dataset.searchShown = String(state.shown);
  stage.root.dataset.searchBest = String(state.best);
}

// ─── Measuring the cards ────────────────────────────────────────────────

/** An exact projected heading and its occurrence among duplicates; case and declaration-kind distinctions remain separate. */
function rowKeys(card: HTMLElement): Array<[HTMLElement, string]> {
  const seen = new Map<string, number>();
  return [...card.querySelectorAll<HTMLElement>(".symbol-row")].map(row => {
    const name = normalizeSymbolIdentifier(row.dataset.symbol) ?? "__internals__";
    const count = seen.get(name) ?? 0;
    seen.set(name, count + 1);
    return [row, `${name}\0${count}`];
  });
}

type EndpointRequestMap = Map<string, { direction: "inbound" | "outbound"; symbol: string | undefined }>;

/** Collect every wire and conduit endpoint needed per entity so `rowsOf` and `cycleTrialMeasurer` share one rule. */
function endpointRequests(branches: BranchGraph, everyEndpoint: boolean): Map<string, EndpointRequestMap> {
  const requests = new Map<string, EndpointRequestMap>();
  const request = (id: string, direction: "inbound" | "outbound", symbol: string | undefined): void => {
    const endpoints = requests.get(id) ?? new Map<string, { direction: "inbound" | "outbound"; symbol: string | undefined }>();
    endpoints.set(endpointKey(direction, symbol), { direction, symbol });
    requests.set(id, endpoints);
  };
  // The drawn wires' endpoints; with `everyEndpoint`, a returning reference's too, which a cycle's trial may rank forward
  // and draw (2026-11-16): the search asks for them when it first tries a cycle's order, not the first draw.
  for (const edge of branches.subgraph.links) {
    if (edge.sourceId === edge.targetId || (!everyEndpoint && branches.back.has(edgeKey(edge)))) continue;
    request(edge.targetId, "outbound", edge.targetSymbol);
    request(edge.sourceId, "inbound", edge.sourceSymbol);
  }
  for (const conduit of branches.conduits ?? []) {
    if (!everyEndpoint && branches.conduitBack?.has(conduitKey(conduit))) continue;
    request(conduit.fromId, "outbound", NODE_HUB);
    request(conduit.toId, "inbound", NODE_HUB);
  }
  return requests;
}

/** Measure one file card's row bands and resolved endpoint offsets at its current laid-out width. */
function measureCardRows(
  controller: LocalViewController,
  id: string,
  wrapper: HTMLElement,
  card: HTMLElement,
  scale: number,
  cardRequests: EndpointRequestMap | undefined
): CardRows {
  const cardTop = wrapper.getBoundingClientRect().top;
  const grid = card.querySelector<HTMLElement>(":scope > .node-symbols:not(.node-symbols-unconnected) > .symbol-grid") ?? card.querySelector<HTMLElement>(".symbol-grid");
  const gap = grid ? Number.parseFloat(getComputedStyle(grid).rowGap) || 0 : 0;
  const rows: RowMeasure[] = [];
  const unconnectedRows: RowMeasure[] = [];
  const rowPositions = new Map<HTMLElement, { key: string; top: number }>();
  let internals: string | null = null;
  let header = 0;
  let unconnectedHeader = 0;
  for (const [row, key] of rowKeys(card)) {
    const inUnconnected = Boolean(row.closest(".node-symbols-unconnected"));
    const bounds = getComputedStyle(row).display === "contents" ? rowBounds([...row.children].flatMap(child => {
      const rect = child.getBoundingClientRect();
      if (!rect.width && !rect.height) return [];
      const style = getComputedStyle(child), box = laidOutBox(child);
      return [{ top: onLayoutGrid((box.top - cardTop) / scale), bottom: onLayoutGrid((box.bottom - cardTop) / scale),
        marginTop: Number.parseFloat(style.marginTop) || 0, marginBottom: Number.parseFloat(style.marginBottom) || 0 }];
    })) : ownBounds(row, cardTop, scale);
    if (!bounds) continue;
    rowPositions.set(row, { key, top: bounds.top });
    if (inUnconnected) {
      if (!unconnectedRows.length) unconnectedHeader = bounds.top;
      unconnectedRows.push({ key, height: bounds.bottom - bounds.top });
    } else {
      if (!rows.length) header = bounds.top;
      rows.push({ key, height: bounds.bottom - bounds.top });
      if (row.classList.contains("internals-row")) internals = key;
    }
  }
  const unconnectedGrid = unconnectedRows.length ? card.querySelector<HTMLElement>(".node-symbols-unconnected > .symbol-grid") : null;
  const unconnected = unconnectedRows.length
    ? { header: unconnectedHeader, gap: unconnectedGrid ? Number.parseFloat(getComputedStyle(unconnectedGrid).rowGap) || 0 : gap, rows: unconnectedRows }
    : undefined;
  const endpoints = new Map<string, ResolvedPin | null>();
  for (const [key, { direction, symbol }] of cardRequests ?? []) {
    const anchor = controller.getAnchor(id, "center", direction, symbol);
    const rect = anchor?.getBoundingClientRect();
    if (!anchor || !rect || (!rect.width && !rect.height)) { endpoints.set(key, null); continue; }
    const row = anchor.closest<HTMLElement>(".symbol-row");
    const at = row ? rowPositions.get(row) : undefined;
    if (row && !at) throw new Error(`The visible endpoint ${JSON.stringify(symbol ?? "*")} of ${JSON.stringify(id)} has no measured row.`);
    const box = laidOutBox(anchor);
    endpoints.set(key, { row: at?.key ?? null, offset: onLayoutGrid(((box.top + box.bottom) / 2 - cardTop) / scale) - (at?.top ?? 0) });
  }
  return { header, gap, rows, internals, ...(unconnected ? { unconnected } : {}), endpoints };
}

/**
 * Each card's rows as they stand, measured once in the picture's pixels:
 * the header above the first visible grid track, the grid's gap and each
 * track's height. Endpoints use the runtime's exact anchor resolution, so
 * duplicate names, file hubs and hidden rows agree with the page measurer.
 */
function rowsOf(controller: LocalViewController, stage: BranchStage, scale: number, branches: BranchGraph, everyEndpoint = false): Map<string, CardRows> {
  const measured = new Map<string, CardRows>();
  const requests = endpointRequests(branches, everyEndpoint);
  for (const [id, wrapper] of stage.wrappers) {
    const card = wrapper.querySelector<HTMLElement>(".node-card");
    if (!card) {
      const boxRequests = requests.get(id);
      if (!boxRequests) continue;
      const boxTop = wrapper.getBoundingClientRect().top;
      const endpoints = new Map<string, ResolvedPin | null>();
      for (const [key, { direction, symbol }] of boxRequests) {
        const anchor = controller.getAnchor(id, "center", direction, NODE_HUB);
        const rect = anchor?.getBoundingClientRect();
        if (!anchor || !rect || (!rect.width && !rect.height)) {
          endpoints.set(key, null);
          continue;
        }
        const box = laidOutBox(anchor);
        endpoints.set(key, { row: null, offset: onLayoutGrid(((box.top + box.bottom) / 2 - boxTop) / scale) });
        void symbol;
      }
      measured.set(id, { header: 0, gap: 0, rows: [], internals: null, endpoints });
      continue;
    }
    measured.set(id, measureCardRows(controller, id, wrapper, card, scale, requests.get(id)));
  }
  return measured;
}

/** A boxed row's own extent from its card's top, in the picture's pixels on the layout's grid; null when it is not laid out. */
function ownBounds(row: HTMLElement, cardTop: number, scale: number): { top: number; bottom: number } | null {
  const rect = row.getBoundingClientRect();
  if (!rect.width && !rect.height) return null;
  return { top: onLayoutGrid((rect.top - cardTop) / scale), bottom: onLayoutGrid((rect.bottom - cardTop) / scale) };
}

/**
 * Where each visible row of each card stands, from its card's top, in the
 * picture's pixels, by the row's key. Hidden rows have no place.
 */
function rowOffsets(stage: BranchStage, scale: number): Map<string, Map<string, number>> {
  const offsets = new Map<string, Map<string, number>>();
  for (const [id, wrapper] of stage.wrappers) {
    const card = wrapper.querySelector<HTMLElement>(".node-card");
    if (!card) continue;
    const cardTop = card.getBoundingClientRect().top;
    const rows = new Map<string, number>();
    for (const [row, key] of rowKeys(card)) {
      const rect = row.firstElementChild?.getBoundingClientRect();
      if (!rect || (!rect.width && !rect.height)) continue;
      rows.set(key, (rect.top - cardTop) / scale);
    }
    for (const [element, key] of footKeys(card)) {
      const rect = element.getBoundingClientRect();
      if (rect.width || rect.height) rows.set(key, (rect.top - cardTop) / scale);
    }
    offsets.set(id, rows);
  }
  return offsets;
}

/** A row, or a part of a card's foot, travelling from where it stood by `delta` back to its place. */
interface RowMotion {
  element: HTMLElement;
  delta: number;
  /** A foot's part moves by its `translate`, which composes with a transform the stylesheet may hold it at. */
  foot?: boolean;
}

/** Draw a travelling row or foot part `by` above or below its place, or at its place again (null). */
function shiftRow(motion: RowMotion, by: number | null): void {
  if (motion.foot) motion.element.style.translate = by === null ? "" : `0 ${by}px`;
  else motion.element.style.transform = by === null ? "" : `translateY(${by}px)`;
}

/**
 * The parts of a card below its rows, its test chips, directory line and counts, by a key of their own: when a fold or
 * a restore changes a slot row's height (2026-11-13), they travel with the rows above them instead of standing at once
 * where the rows will end, which had laid the directory line over a row still on its way.
 */
function footKeys(card: HTMLElement): Array<[HTMLElement, string]> {
  return [...card.children].filter((child): child is HTMLElement => child instanceof HTMLElement
    && child.matches(".node-tests, .node-directory, .local-disclosure:not(.local-refold-symbols), .local-symbol-disclosures:not(.local-refold-symbols)")).map((element, index) => [element, `\0foot\0${index}`]);
}

/**
 * Move a boxed symbol as one surface, so its explanation and name cannot be interleaved with another row's text
 * when their order changes. Legacy display:contents rows have no surface and still move through their children.
 */
function rowMotions(stage: BranchStage, before: Map<string, Map<string, number>>, scale: number): RowMotion[] {
  const motions: RowMotion[] = [];
  const after = rowOffsets(stage, scale);
  for (const [id, wrapper] of stage.wrappers) {
    const was = before.get(id), now = after.get(id);
    if (!was || !now) continue;
    const card = wrapper.querySelector<HTMLElement>(".node-card");
    if (!card) continue;
    for (const [element, key] of footKeys(card)) {
      const from = was.get(key), to = now.get(key);
      if (from !== undefined && to !== undefined && Math.abs(from - to) >= 0.5) motions.push({ element, delta: from - to, foot: true });
    }
    for (const [row, key] of rowKeys(card)) {
      const from = was.get(key), to = now.get(key);
      if (from === undefined || to === undefined || Math.abs(from - to) < 0.5) continue;
      if (getComputedStyle(row).display !== "contents") {
        row.classList.add("local-row-moving");
        motions.push({ element: row, delta: from - to });
      } else {
        for (const child of row.children) motions.push({ element: child as HTMLElement, delta: from - to });
      }
    }
  }
  return motions;
}

/**
 * Each card's rows in the order a start chose; rows the order does not name
 * keep their place after them, Internals last. Two symbols may share a
 * normalized name (LinkTarget and linkTarget), so a name claims one row per
 * mention. Run once per start, since a start's pins stand where its rows do; it tells the card ladder again how many
 * rows stand above the first pinned one, which bounds the file's name at the overview band.
 */
function orderRows(cards: readonly HTMLElement[], rows: ReadonlyMap<string, readonly string[]>): void {
  for (const card of cards) {
    const rowOrder = rows.get(card.dataset.id!);
    if (!rowOrder) continue;
    const byName = new Map<string, HTMLElement[]>();
    card.querySelectorAll<HTMLElement>(".symbol-row").forEach(row => {
      const name = normalizeSymbolIdentifier(row.dataset.symbol) ?? "__internals__";
      (byName.get(name) ?? byName.set(name, []).get(name)!).push(row);
    });
    for (const name of rowOrder) {
      const row = byName.get(name)?.shift();
      if (row) row.parentElement?.append(row);
    }
    for (const list of byName.values()) for (const row of list) row.parentElement?.append(row);
    const internals = card.querySelector<HTMLElement>(".symbol-row.internals-row");
    if (internals) internals.parentElement?.append(internals);
  }
}

/**
 * The cards' hidden rows counted and their notes on references read back and
 * connections outside the view, which every start shares: they stand before
 * any start is measured, since they take room on the card. A card's note on
 * references read back counts the returning references the picture draws at
 * it, from the rows disclosed, by the same function the 3D button's number
 * comes from (2026-11-15): a returning reference whose rows the disclosure
 * hides draws no lace, and is told by the card's "+N symbols" until shown.
 */
function dressCards(
  controller: LocalViewController,
  cards: readonly HTMLElement[],
  exploration: Exploration,
  presentRow: (id: string, symbol?: string) => RowPresentationState = rowPresentation(controller, exploration)
): void {
  // Every card's rows are disclosed or hidden before any card counts its returns, since a return has a row on two cards.
  const nodeById = new Map(exploration.subgraph.nodes.map(node => [node.id, node]));
  const countsByCard = new Map<HTMLElement, { hiddenConnected: number; hiddenUnconnected: number; expandedConnected: number; expandedUnconnected: number }>();
  for (const card of cards) {
    // A closed directory's box has no rows and no notes.
    if (!card.classList.contains("node-card")) continue;
    const id = card.dataset.id!;
    const counts = { hiddenConnected: 0, hiddenUnconnected: 0, expandedConnected: 0, expandedUnconnected: 0 };
    card.querySelectorAll<HTMLElement>(".symbol-row").forEach(row => {
      const state = presentRow(id, row.dataset.symbol);
      row.classList.toggle("branch-symbol-hidden", state.hidden);
      row.classList.toggle("branch-symbol-muted", state.muted);
      row.classList.toggle("branch-symbol-unconnected", state.dimmedUnconnected);
      row.classList.toggle("branch-symbol-expanded-unconnected", state.expandedUnconnected);
    });
    // Count hidden and expanded public symbols directly from canonical node data so collapsed cards need not mount
    // hidden `.symbol-row` DOM subtrees (excluding Internals, which is private implementation, not a public symbol).
    const node = nodeById.get(id);
    for (const symbol of node?.publicSymbols ?? []) {
      const state = presentRow(id, symbol);
      if (state.hiddenConnected) counts.hiddenConnected++;
      if (state.hiddenUnconnected) counts.hiddenUnconnected++;
      if (state.expandedConnected) counts.expandedConnected++;
      if (state.expandedUnconnected) counts.expandedUnconnected++;
    }
    countsByCard.set(card, counts);
  }
  for (const card of cards) {
    if (!card.classList.contains("node-card")) continue;
    const id = card.dataset.id!;
    const counts = countsByCard.get(card) ?? { hiddenConnected: 0, hiddenUnconnected: 0, expandedConnected: 0, expandedUnconnected: 0 };
    const level: CardExpansionLevel = controller.expandedCards.get(id) ?? "collapsed";
    const plan = symbolDisclosurePlan({ ...counts, level });
    if (plan.pills.length) {
      const makeButton = (pill: (typeof plan.pills)[number], seamSingle: boolean): HTMLButtonElement => {
        const button = document.createElement("button");
        button.type = "button";
        button.className = seamSingle ? "local-disclosure local-refold-symbols" : "local-disclosure";
        button.dataset.symbolDisclosure = pill.kind;
        button.dataset.disclosureTarget = pill.target;
        button.textContent = pill.label;
        button.setAttribute("aria-label", pill.ariaLabel);
        button.title = pill.title;
        button.addEventListener("click", event => {
          event.stopPropagation();
          controller.toggleCardExpansion(id, pill.target);
        });
        return button;
      };
      const buildControl = (seam: boolean): HTMLElement => {
        if (plan.pills.length === 1) return makeButton(plan.pills[0], seam);
        const group = document.createElement("div");
        group.className = seam ? "local-symbol-disclosures local-refold-symbols" : "local-symbol-disclosures";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", "Symbol disclosure");
        for (const pill of plan.pills) group.append(makeButton(pill, false));
        return group;
      };
      if (plan.placement === "seam") {
        // Keep ALL connected rows (V + expanded C) and Internals in the primary .node-symbols block above the seam;
        // move ONLY globally unconnected rows (U) into .node-symbols-unconnected below the refold bar.
        const symbols = card.querySelector<HTMLElement>(":scope > .node-symbols");
        const control = buildControl(true);
        if (symbols) {
          symbols.classList.add("local-symbols-split");
          const unconnected = document.createElement("div");
          unconnected.className = "node-symbols node-symbols-unconnected";
          const unconnectedGrid = document.createElement("div");
          unconnectedGrid.className = "symbol-grid";
          for (const row of symbols.querySelectorAll<HTMLElement>(".symbol-row.branch-symbol-expanded-unconnected")) {
            unconnectedGrid.append(row);
          }
          unconnected.append(unconnectedGrid);
          symbols.after(control, unconnected);
        } else {
          card.append(control);
        }
      } else {
        card.append(buildControl(false));
      }
    }
    const outside = exploration.hiddenConnections.get(id) ?? 0;
    // While only folders stand no card draws a connection, and pointing at one draws its own: nothing is left out to count.
    if (outside && controller.arrangement === "flow") {
      const control = !controller.getActivePath() && controller.isPinned(id, "*")
        ? hiddenByFilters(outside) : revealControl(controller, id, outside);
      control.dataset.outside = "";
      card.append(control);
    }
  }
  dressReturns(controller, cards, exploration);
}

/** A foot's words on the references a card returns in a cycle. */
const returnsWording = (back: readonly LocalEdge[]): string => `${countOf(connectionCount(back), "connection returns", "connections return")} in a cycle`;

/**
 * Each card's foot on the references it returns in a cycle, from the rows disclosed, before its count of connections
 * outside the view: the first paint's, and a cycle's trial's again, since another order returns other references.
 */
function dressReturns(controller: LocalViewController, cards: readonly HTMLElement[], exploration: Exploration): void {
  const returning = returningConnections(exploration.subgraph.links, edge => exploration.ranking.back.has(edgeKey(edge)),
    edge => drawsReference((nodeId, role, direction, symbol) => controller.getAnchor(nodeId, role, direction, symbol), edge));
  for (const card of cards) {
    if (!card.classList.contains("node-card")) continue;
    const id = card.dataset.id!;
    // A foot redrawn under the pointer or the focus (a cycle's trial redraws them) puts out the connections it lit.
    card.querySelectorAll(":scope > .local-back-references").forEach(note => { releaseConnections(controller.runtime.container, controller.runtime.overlay, note); note.remove(); });
    const back = returning.byFile.get(id) ?? [];
    // A pair line names no symbol: its return is told by its two files, and counted by the links it stands for.
    controller.reading?.setBackReferences(id, back.map(edge => (isPairLine(edge) ? { ...edge, sourceSymbol: undefined, targetSymbol: undefined } : edge)));
    if (!back.length) continue;
    const note = document.createElement(controller.reading ? "button" : "span");
    note.className = "local-disclosure local-back-references";
    note.textContent = returnsWording(back);
    note.title = "Show the files joined by connections that return against the layout's reading direction";
    // The pointer or the keyboard on the foot keeps its returning connections whole, their laces, routes and cards, and
    // fades the rest, as pointing at one of their laces does (2026-11-19).
    attendConnections(note, controller.runtime.container, controller.runtime.overlay, () => back);
    if (controller.reading) {
      note.setAttribute("aria-haspopup", "menu");
      note.addEventListener("click", event => {
        event.stopPropagation();
        const rect = note.getBoundingClientRect();
        controller.reading!.showBackReferences(id, { x: rect.left, y: rect.bottom + 4 });
      });
    }
    card.insertBefore(note, card.querySelector(":scope > [data-outside]"));
  }
}

/** A pinned file's count of the connections the display filters hide: a fact, not a control. */
function hiddenByFilters(count: number): HTMLElement {
  const note = document.createElement("span");
  note.className = "local-disclosure";
  note.textContent = `${countOf(count, "connection")} hidden by filters`;
  return note;
}

/**
 * The control a card's connections outside the view are counted on, which pins the file and so reveals them (since
 * 2026-10-02). A newcomer read the faint line, "21 connections outside this view", as static text and concluded the map
 * draws no connections (the first-visit review of 2026-11-12). It is drawn as the card's other text control, the
 * directory's Open, is: framed, the Pin glyph, the action's own icon, beside the count in the card's idiom of what is not
 * drawn here, "+21 connections", as "+4 symbols" above it says. Its name begins with those words and carries the rest,
 * so that a spoken command using what is drawn finds it. The root chose this form over an underlined link the same day:
 * on a card what acts is framed or filled, and underlined text is a link to a file. It keeps the line's box.
 */
function revealControl(controller: LocalViewController, id: string, count: number): HTMLElement {
  const reveal = document.createElement("button");
  reveal.className = "local-disclosure local-reveal-connections";
  const drawn = `+${countOf(count, "connection")}`;
  reveal.setAttribute("aria-label", `${drawn} outside this view`);
  reveal.title = controller.getActivePath()
    ? "Leave this path to explore the file’s connections"
    : "Pin this file to reveal its connections; display filters still apply";
  reveal.innerHTML = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${PIN_GLYPH}"/></svg>`;
  reveal.prepend(drawn);
  reveal.addEventListener("click", event => { event.stopPropagation(); controller.options.onPressPin(id, "*"); });
  return reveal;
}

/** The room a lane's bundles pass through; the placement sizes it, and the router reads its place and its slots back from the page. */
function laneElement(laneKey: string): HTMLElement {
  const element = document.createElement("div");
  element.className = "local-pass-through";
  element.dataset.lane = laneKey;
  return element;
}
