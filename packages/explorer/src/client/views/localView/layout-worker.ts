/**
 * Pure, DOM-free off-thread layout solver protocol and incremental runner for the
 * 2D Local Map's Flow shape search, multi-start ordering, and continuing search.
 *
 * Runs inside the unified inline Blob Worker (`layout-worker-entry.ts`) with
 * one-candidate-per-turn MessageChannel yielding so incoming cancellation or
 * newer folder-toggle jobs preempt stale work within a single solve (~25–50 ms),
 * and also serves the minimal in-process fallback when `Worker` is unavailable.
 */

import type { ExplorerNodePayload } from "../../../shared/types";
import { alignmentCandidates } from "./branch-alignments";
import type { BranchOrder, ForwardReference } from "./branch-order";
import type { BoundaryAlignment } from "./branch-placement";
import {
  candidateStarts,
  pictureScore,
  scoreOf,
  signalsOf,
  startName,
  startOrder,
  type Start,
  type StartCosts,
  type StartSignals
} from "./branch-restarts";
import {
  layoutScene,
  planBranches,
  type Scene,
  type SceneMeasurer,
  type ScenePlan,
  type SceneTuning
} from "./branch-scene";
import {
  beginSearch,
  judgeAlignment,
  judgeStart,
  nextTrialKind,
  pinFor,
  type CardRows,
  type SearchState
} from "./branch-search";
import {
  arrangeExploration,
  orderExploration,
  type BranchGraph,
  type Exploration
} from "./branches";
import type { DirectoryConduit } from "./directory-conduits";
import {
  nominalMeasurer,
  searchFlowShape,
  type FlowInput,
  type FlowShape,
  type ShapeSearch
} from "./directory-flow";
import type { LocalEdge } from "./types";

/** Serializable snapshot of `PageAnswers` measured once on the main thread. */
export interface SerializedPageAnswers {
  natural: Map<string, number>;
  heights: Map<string, number>;
  labelHeights: Map<string, number>;
}

/** Pure structured-cloneable projection of `FlowInput` (no closure methods). */
export interface SerializedFlowInput {
  ranked: string[][];
  opened: Set<string>;
  boxesByDir: Map<string, string[]>;
  looseByDir: Map<string, string[]>;
  directoryById: Map<string, string>;
  internalIds?: Set<string>;
}

/** Pure structured-cloneable projection of an `Exploration` (no functions or heavy doc payloads). */
export interface SerializedExploration {
  nodeIds: string[];
  closedIds: string[];
  directoryMap: Map<string, string>;
  movableNonInternals: boolean;
  links: LocalEdge[];
  back: Set<string>;
  columns: string[][];
  rows: Map<string, string[]>;
  edges: ForwardReference[];
  internal: Map<string, Array<[string, string]>>;
  leading?: Set<string>;
  kept?: Set<string>;
  arrangement?: SerializedFlowInput;
  flow: boolean;
  structure: boolean;
  conduits?: readonly DirectoryConduit[];
  conduitBack?: Set<string>;
}

/** Optional uncached Flow directory-shape search job executed off-thread before multi-start placement. */
export interface SerializedShapeJob {
  ownExploration: SerializedExploration;
  orderStarts: number;
  orderSeed: number | null;
  orderSweeps: number;
  sceneTuning: SceneTuning;
  costs: StartCosts;
}

/** Complete input message sent from main thread to the layout worker for one render epoch. */
export interface LayoutWorkerRequest {
  jobId: number;
  shapeJob?: SerializedShapeJob;
  /** When true, return immediately after `shapeJob` resolves so the main thread can re-measure exact widths for the chosen shape before launching multi-start/search. */
  stopAfterShape?: boolean;
  /** When true (e.g. after a shape change), emit Phase 1's winning scene even if start 0 won over starts[1..N]. */
  forceEmitInitial?: boolean;
  /** When true (e.g. small graphs where all initial starts already ran synchronously), skip Phase 1 starts and run continuing search directly. */
  skipInitialStarts?: boolean;
  /** Index inside `candidateStarts` already evaluated on the main thread (default `0`). */
  initialStartIndex?: number;
  exploration: SerializedExploration;
  answers: SerializedPageAnswers;
  rows: Map<string, CardRows>;
  sceneTuning: SceneTuning;
  costs: StartCosts;
  returnCost: number;
  orderSweeps: number;
  orderStarts: number;
  orderSeed: number | null;
  previousTops: Map<string, number> | null;
  /** Initial picture's already-painted incumbent (from main-thread start 0). */
  incumbent: {
    order: BranchOrder;
    scene: Scene;
    startName: string;
    score: number;
    baseScore: number;
  };
  /** Continuing search configuration (`to < from` disables continuing search). */
  search: {
    from: number;
    to: number;
    patience: number;
    leastGain: number;
    alignmentEnabled: boolean;
  };
  /** When true (`__localMapAdoptionOracle`), emit every individual adoption without coalescing. */
  emitEveryAdoption?: boolean;
}

/** Incremental progress or settled update posted back to the main thread. */
export interface LayoutWorkerUpdate {
  type: "update";
  jobId: number;
  /** Present when an uncached `shapeJob` finished. */
  shapeResult?: ShapeSearch;
  shapeMs?: number;
  /** Present when the worker found a strictly better picture (or a new winning shape) to apply. */
  adopted?: {
    order: BranchOrder;
    scene: Scene;
    startName: string;
    score: number;
    signals: StartSignals;
    alignments: BoundaryAlignment[];
    kind: "initial" | "seed" | "alignment";
  };
  /** Cumulative search stats for `data-search-*` attributes and tests. */
  stats: {
    tried: number;
    next: number;
    adopted: number;
    shown: number;
    best: number;
    alignmentTried: number;
    alignmentAdopted: number;
    orderStarts: number;
    status: "running" | "settled" | "capped";
    settled: boolean;
  };
}

/** Message sent from main thread to layout worker. */
export type LayoutWorkerIncoming =
  | { type: "solve"; request: LayoutWorkerRequest }
  | { type: "pause"; jobId: number }
  | { type: "resume"; jobId: number }
  | { type: "cancel"; jobId: number };

/** Minimal Worker-like scope interface for both real Web Workers and unit-test mocks. */
export interface WorkerMessageScope {
  addEventListener(type: "message", listener: (event: { data: LayoutWorkerIncoming }) => void): void;
  postMessage(message: LayoutWorkerUpdate): void;
}

function serializeFlowInput(input: FlowInput, nodeIds: readonly string[]): SerializedFlowInput {
  const opened = new Set(input.opened);
  const boxesByDir = new Map<string, string[]>();
  const looseByDir = new Map<string, string[]>();
  for (const dir of opened) {
    boxesByDir.set(dir, [...input.boxesOf(dir)]);
    looseByDir.set(dir, [...input.looseOf(dir)]);
  }
  const directoryById = new Map<string, string>();
  for (const id of nodeIds) directoryById.set(id, input.directoryOf(id));
  for (const col of input.ranked) for (const id of col) {
    if (!directoryById.has(id)) directoryById.set(id, input.directoryOf(id));
  }
  for (const list of boxesByDir.values()) for (const id of list) {
    if (!directoryById.has(id)) directoryById.set(id, input.directoryOf(id));
  }
  for (const list of looseByDir.values()) for (const id of list) {
    if (!directoryById.has(id)) directoryById.set(id, input.directoryOf(id));
  }
  return {
    ranked: input.ranked.map(col => [...col]),
    opened,
    boxesByDir,
    looseByDir,
    directoryById,
    ...(input.internalIds ? { internalIds: new Set(input.internalIds) } : null)
  };
}

function deserializeFlowInput(data: SerializedFlowInput): FlowInput {
  return {
    ranked: data.ranked,
    opened: data.opened,
    boxesOf: dir => data.boxesByDir.get(dir) ?? [],
    looseOf: dir => data.looseByDir.get(dir) ?? [],
    directoryOf: id => data.directoryById.get(id) ?? "",
    ...(data.internalIds ? { internalIds: data.internalIds } : null)
  };
}

/** Serialize an `Exploration` into pure structured-cloneable data for Worker transport. */
export function serializeExploration(exploration: Exploration): SerializedExploration {
  const nodeIds = exploration.subgraph.nodes.map(node => node.id);
  const closedIds = [...exploration.closed.keys()];
  const directoryMap = new Map<string, string>();
  for (const id of nodeIds) directoryMap.set(id, exploration.order.directoryOf(id));
  const internal = new Map<string, Array<[string, string]>>();
  if (exploration.order.internal) {
    for (const [id, pairs] of exploration.order.internal) {
      internal.set(id, pairs.map(([a, b]) => [a, b]));
    }
  }
  return {
    nodeIds,
    closedIds,
    directoryMap,
    movableNonInternals: Boolean(exploration.order.movable),
    links: [...exploration.subgraph.links],
    back: new Set(exploration.ranking.back),
    columns: exploration.order.columns.map(col => [...col]),
    rows: new Map([...exploration.order.rows].map(([id, list]) => [id, [...list]])),
    edges: [...exploration.order.edges],
    internal,
    ...(exploration.order.leading ? { leading: new Set(exploration.order.leading) } : null),
    ...(exploration.order.kept ? { kept: new Set(exploration.order.kept) } : null),
    ...(exploration.arrangement ? { arrangement: serializeFlowInput(exploration.arrangement, nodeIds) } : null),
    flow: exploration.flow,
    structure: exploration.structure,
    ...(exploration.conduits ? { conduits: [...exploration.conduits] } : null),
    ...(exploration.conduitBack ? { conduitBack: new Set(exploration.conduitBack) } : null)
  };
}

/** Rehydrate a `SerializedExploration` into a lightweight DOM-free `Exploration` inside the Worker. */
export function deserializeExploration(data: SerializedExploration): Exploration {
  const closedSet = new Set(data.closedIds);
  const nodes: ExplorerNodePayload[] = data.nodeIds.map(id => ({
    id,
    name: id,
    codePath: id,
    codeRelativePath: id,
    archetype: closedSet.has(id) ? "directory" : "",
    dependencies: [],
    dependents: [],
    missingDependencies: [],
    publicSymbols: []
  }));
  const byId = new Map(nodes.map(node => [node.id, node]));
  const closed = new Map(data.closedIds.map(id => [id, { path: id, name: id, files: 0, directories: 0 }]));
  return {
    subgraph: { center: null, nodes, links: data.links, inboundIds: new Set(), outboundIds: new Set() },
    ranking: {
      columns: data.columns.map(col => col.flatMap(id => byId.get(id) ?? [])),
      back: data.back,
      cycles: []
    },
    hiddenConnections: new Map(),
    relevantSymbols: new Map(),
    members: new Set(),
    closed,
    rootUnsupported: null,
    flow: data.flow,
    structure: data.structure,
    unshownConnections: 0,
    unshownPairs: [],
    ...(data.arrangement ? { arrangement: deserializeFlowInput(data.arrangement) } : null),
    directories: new Map(),
    joinedUndrawn: new Set(),
    ...(data.conduits ? { conduits: data.conduits } : null),
    ...(data.conduitBack ? { conduitBack: data.conduitBack } : null),
    order: {
      columns: data.columns,
      directoryOf: id => data.directoryMap.get(id) ?? "",
      rows: data.rows,
      ...(data.movableNonInternals ? { movable: (row: string) => row !== "__internals__" } : null),
      edges: data.edges,
      internal: data.internal,
      ...(data.leading ? { leading: data.leading } : null),
      ...(data.kept ? { kept: data.kept } : null)
    }
  };
}

/** Rebuild a full `BranchGraph` on the main thread from the live `Exploration` and a Worker-computed `BranchOrder`. */
export function reconstructBranchGraph(exploration: Exploration, order: BranchOrder): BranchGraph {
  const byId = new Map(exploration.subgraph.nodes.map(node => [node.id, node]));
  return {
    subgraph: exploration.subgraph,
    columns: order.columns.map(ids => ids.flatMap(nodeId => byId.get(nodeId) ?? [])),
    hiddenConnections: exploration.hiddenConnections,
    relevantSymbols: exploration.relevantSymbols,
    back: exploration.ranking.back,
    rows: order.rows,
    order,
    unshownConnections: exploration.unshownConnections,
    unshownPairs: exploration.unshownPairs,
    ...(exploration.flow ? { flow: true } : null),
    ...(exploration.structure ? { structure: true } : null),
    ...(exploration.foldedAround ? { foldedAround: exploration.foldedAround } : null),
    ...(exploration.conduits ? { conduits: exploration.conduits, conduitBack: exploration.conduitBack } : null)
  };
}

/** Pure `SceneMeasurer` backed by the main thread's once-measured `PageAnswers` and `CardRows`. */
function workerAnswersMeasurer(
  answers: SerializedPageAnswers,
  rows: ReadonlyMap<string, CardRows>,
  plan: ScenePlan,
  branches: BranchGraph
): SceneMeasurer {
  const boxes = new Map(plan.boxes.map(box => [box.key, box]));
  return {
    widths: () => answers.natural,
    measure: (_cardWidths, labelWidths) => ({
      heights: answers.heights,
      labelHeights: new Map([...labelWidths.keys()].map(key => [key, answers.labelHeights.get(boxes.get(key)!.directory) ?? 0])),
      pin: (id, direction, symbol) => {
        const card = rows.get(id);
        if (!card) throw new Error(`Layout worker has no measured endpoints for card ${JSON.stringify(id)}.`);
        return pinFor(card, branches.rows.get(id), direction, symbol);
      }
    })
  };
}

/**
 * Create an incremental step function that executes one layout candidate per invocation
 * (shape candidate, initial multi-start, or continuing-search seed/alignment), allowing
 * cooperative preemption whenever a newer job or cancel message arrives.
 *
 * Returns `true` while more steps remain and `false` once settled or cancelled.
 */
export function createLayoutJobRunner(
  request: LayoutWorkerRequest,
  isCancelled: () => boolean,
  emit: (update: LayoutWorkerUpdate) => void,
  onPhaseChange?: (phase: "initial" | "search") => void
): () => boolean {
  let exploration = deserializeExploration(request.exploration);
  const { answers, rows, sceneTuning, costs, returnCost, orderSweeps, previousTops } = request;
  const emitEvery = Boolean(request.emitEveryAdoption);

  // Phase 0: Optional uncached Flow shape search (exact `searchFlowShape` over nominal cards).
  let shapeResult: ShapeSearch | undefined;
  let shapeMs: number | undefined;
  let shapeDone = !request.shapeJob;

  // Phase 1: Initial multi-start search (`starts[0..N]` if shape changed, else `starts[1..N]`).
  let startsInitialized = false;
  let starts: Start[] = [];
  let startIndex = 0;
  let totalStartsRun = 1;
  let bestOrder: BranchOrder = request.incumbent.order;
  let bestScene: Scene = request.incumbent.scene;
  let bestBranches: BranchGraph = reconstructBranchGraph(exploration, bestOrder);
  let bestStartName = request.incumbent.startName;
  let bestScore = request.incumbent.score;
  let bestBaseScore = request.incumbent.baseScore;
  let bestSignals: StartSignals = signalsOf(bestBranches, bestScene, previousTops);
  let bestAlignments: BoundaryAlignment[] = [];
  let initialImproved = Boolean(request.forceEmitInitial);
  let shapeChanged = false;
  let initialEmitted = false;

  // Phase 2: Continuing search (`starts[from..to]` + boundary alignments).
  let searchInitialized = false;
  let searchState: SearchState | null = null;
  let alignments: BoundaryAlignment[][] = [];
  let alignmentIndex = 0;
  let alignmentTried = 0;
  let alignmentAdopted = 0;
  let preferAlignment = true;
  let searchHasUnemittedWin = false;
  let searchWinKind: "seed" | "alignment" = "seed";
  let lastEmitTime = Date.now();
  let lastStatsEmitTime = lastEmitTime;
  let trialsSinceStatsEmit = 0;
  let lastEmittedScore = bestScore;

  // During Phase 2 continuing search, churn is always priced against the currently standing incumbent (`bestScene.tops`),
  // matching `branch-renderer.ts` (`searchStep`) and `scripts/layout-lab/refine.ts`.
  const searchPriceOf = (branches: BranchGraph, scene: Scene, withChurn: boolean): number =>
    pictureScore(signalsOf(branches, scene, bestScene.tops), withChurn ? costs : { ...costs, churn: 0 }, returnCost, scene, branches);

  const emitSnapshot = (
    includeAdopted: boolean,
    kind: "initial" | "seed" | "alignment",
    settled: boolean,
    status: "running" | "settled" | "capped"
  ): void => {
    const update: LayoutWorkerUpdate = {
      type: "update",
      jobId: request.jobId,
      ...(shapeResult ? { shapeResult, shapeMs } : null),
      ...(includeAdopted ? {
        adopted: {
          order: bestOrder,
          scene: bestScene,
          startName: bestStartName,
          score: bestScore,
          signals: bestSignals,
          alignments: bestAlignments,
          kind
        }
      } : null),
      stats: {
        tried: searchState?.tried ?? 0,
        next: searchState?.next ?? request.search.from,
        adopted: searchState?.adopted ?? 0,
        shown: searchState?.shown ?? bestBaseScore,
        best: searchState?.best ?? bestBaseScore,
        alignmentTried,
        alignmentAdopted,
        orderStarts: totalStartsRun,
        status,
        settled
      }
    };
    const now = Date.now();
    lastStatsEmitTime = now;
    trialsSinceStatsEmit = 0;
    if (includeAdopted) {
      lastEmitTime = now;
      lastEmittedScore = bestScore;
      searchHasUnemittedWin = false;
    }
    emit(update);
  };

  // Lazy incremental Flow shape search state (steps one start of one candidate shape per turn).
  let ownExploration: Exploration | null = null;
  let shapeStartTime = 0;
  let shapeIterator: Iterator<void, ShapeSearch> | null = null;

  function* runShapeSearchGenerator(): Generator<void, ShapeSearch> {
    const job = request.shapeJob!;
    ownExploration = deserializeExploration(job.ownExploration);
    const input = ownExploration.arrangement;
    if (!input || !ownExploration.subgraph.nodes.length) {
      return { shape: { rows: null, boxRows: new Map(), looseColumns: new Map() }, price: 0, priced: [] };
    }
    const boxes = new Set(ownExploration.closed.keys());
    const nominalCache = new Map<string, number>();
    const shapeKeyOf = (shape: FlowShape): string => JSON.stringify([
      shape.rows,
      [...shape.boxRows].sort(([a], [b]) => a.localeCompare(b)),
      [...shape.looseColumns].sort(([a], [b]) => a.localeCompare(b))
    ]);

    // First discover the exact candidate shapes by evaluating each shape incrementally with cancellation yields.
    // Because `searchFlowShape` is a greedy coordinate descent whose next candidates depend on the winner of each
    // round, we drive its exact synchronous `price(shape)` callback by yielding between candidate evaluations via
    // a small pre-evaluated cache; whenever `searchFlowShape` requests an uncached shape, we evaluate its starts
    // across turns and retry `searchFlowShape` cleanly (at most ~12 shapes total, 0 wasted solves via `nominalCache`).
    class ShapeYieldSignal extends Error {
      constructor(readonly shape: FlowShape) {
        super("yield-shape");
      }
    }

    while (true) {
      try {
        const result = searchFlowShape(input, shape => {
          const key = shapeKeyOf(shape);
          const cached = nominalCache.get(key);
          if (cached !== undefined) return cached;
          throw new ShapeYieldSignal(shape);
        });
        return result;
      } catch (caught) {
        if (!(caught instanceof ShapeYieldSignal)) throw caught;
        const shapeToPrice = caught.shape;
        const laid = arrangeExploration(ownExploration, shapeToPrice);
        const ranked = laid.ranking.columns.map(col => col.map(node => node.id));
        const shapeStarts = candidateStarts(job.orderStarts, job.orderSeed, null, ranked);
        let best = Infinity;
        for (const start of shapeStarts) {
          if (isCancelled()) return { shape: shapeToPrice, price: best, priced: [] };
          const branches = orderExploration(laid, { sweeps: job.orderSweeps, ...startOrder(start) });
          const plan = planBranches(branches, job.sceneTuning.bandPadding);
          const scene = layoutScene(plan, branches, nominalMeasurer(plan.items.keys(), id => boxes.has(id)), job.sceneTuning);
          best = Math.min(best, scoreOf(signalsOf(branches, scene, null), { ...job.costs, churn: 0 }));
          yield;
        }
        nominalCache.set(shapeKeyOf(shapeToPrice), best);
      }
    }
  }

  return function step(): boolean {
    if (isCancelled()) return false;

    // 1. Shape search step
    if (!shapeDone) {
      if (!shapeIterator) {
        shapeStartTime = Date.now();
        shapeIterator = runShapeSearchGenerator();
      }
      const next = shapeIterator.next();
      if (isCancelled()) return false;
      if (!next.done) return true;
      shapeResult = next.value;
      shapeMs = Date.now() - shapeStartTime;
      shapeDone = true;
      if (request.stopAfterShape) {
        emit({
          type: "update",
          jobId: request.jobId,
          shapeResult,
          shapeMs,
          stats: {
            tried: 0,
            next: request.search.from,
            adopted: 0,
            shown: bestBaseScore,
            best: bestBaseScore,
            alignmentTried: 0,
            alignmentAdopted: 0,
            orderStarts: 1,
            status: "running",
            settled: false
          }
        });
        return false;
      }
      if (exploration.arrangement) {
        const beforeCols = JSON.stringify(exploration.order.columns);
        exploration = arrangeExploration(exploration, shapeResult.shape);
        shapeChanged = JSON.stringify(exploration.order.columns) !== beforeCols;
        if (shapeChanged) {
          // Shape changed the column assignment; evaluate all candidate starts from scratch on the winning shape.
          bestScore = Infinity;
          bestBaseScore = Infinity;
        }
      }
      return true;
    }

    // 2. Initial multi-start step
    if (!startsInitialized) {
      if (request.skipInitialStarts && !shapeChanged) {
        starts = [];
        startIndex = 0;
        const ranked = exploration.ranking.columns.map(col => col.map(node => node.id));
        totalStartsRun = candidateStarts(request.orderStarts, request.orderSeed, previousTops, ranked).length;
      } else {
        const ranked = exploration.ranking.columns.map(col => col.map(node => node.id));
        const allStarts = candidateStarts(request.orderStarts, request.orderSeed, previousTops, ranked);
        const alreadyRun = request.initialStartIndex ?? 0;
        starts = shapeChanged ? allStarts : allStarts.filter((_, idx) => idx !== alreadyRun);
        startIndex = 0;
        totalStartsRun = shapeChanged ? 0 : 1;
      }
      startsInitialized = true;
    }

    if (startIndex < starts.length) {
      const start = starts[startIndex++];
      const branches = orderExploration(exploration, { sweeps: orderSweeps, ...startOrder(start) });
      const plan = planBranches(branches, sceneTuning.bandPadding);
      const scene = layoutScene(plan, branches, workerAnswersMeasurer(answers, rows, plan, branches), sceneTuning);
      const signals = signalsOf(branches, scene, previousTops);
      const score = pictureScore(signals, costs, returnCost, scene, branches);
      totalStartsRun++;
      if (score < bestScore) {
        bestOrder = branches.order;
        bestScene = scene;
        bestBranches = branches;
        bestStartName = startName(start);
        bestScore = score;
        bestBaseScore = pictureScore(signals, { ...costs, churn: 0 }, returnCost, scene, branches);
        bestSignals = signals;
        bestAlignments = [];
        initialImproved = true;
      }
      return true;
    }

    // Emit initial multi-start / shape winner once Phase 1 finishes.
    const hasSearch = request.search.to >= request.search.from;
    if (!initialEmitted) {
      initialEmitted = true;
      if (!hasSearch) {
        emitSnapshot(initialImproved || shapeChanged, "initial", true, "settled");
        return false;
      }
      // Emit the settled initial picture right away if shape changed or multi-start found a better layout.
      if (initialImproved || shapeChanged || shapeResult) {
        emitSnapshot(initialImproved || shapeChanged, "initial", false, "running");
      }
    }

    // 3. Continuing search step (seeds + boundary alignments)
    if (!searchInitialized) {
      searchState = beginSearch(
        {
          from: request.search.from,
          to: request.search.to,
          patience: request.search.patience,
          leastGain: request.search.leastGain
        },
        bestBaseScore
      );
      alignments = request.search.alignmentEnabled ? alignmentCandidates(bestScene) : [];
      alignmentIndex = 0;
      preferAlignment = true;
      searchInitialized = true;
      onPhaseChange?.("search");
    }

    const kind = nextTrialKind(searchState!, alignmentIndex < alignments.length, preferAlignment, false);
    if (!kind || kind === "cycle") {
      const finalStatus = searchState!.status === "capped" ? "capped" : "settled";
      emitSnapshot(searchHasUnemittedWin, searchWinKind, true, finalStatus);
      return false;
    }

    preferAlignment = kind === "seed";
    const seed = searchState!.next;
    const trialAlignments = kind === "alignment" ? alignments[alignmentIndex++] : [];
    const branches = kind === "alignment"
      ? bestBranches
      : orderExploration(exploration, { sweeps: orderSweeps, seed });
    if (kind === "alignment") alignmentTried++;
    const plan = planBranches(branches, sceneTuning.bandPadding);
    const scene = layoutScene(plan, branches, workerAnswersMeasurer(answers, rows, plan, branches), sceneTuning, trialAlignments);
    const priced = searchPriceOf(branches, scene, true);
    const base = searchPriceOf(branches, scene, false);
    const judge = kind === "alignment" ? judgeAlignment : judgeStart;
    const outcome = judge(searchState!, priced, base);
    searchState = outcome.state;
    let emittedThisTurn = false;

    if (outcome.adopt) {
      const adoptedSignals = signalsOf(branches, scene, bestScene.tops);
      bestOrder = branches.order;
      bestScene = scene;
      bestBranches = branches;
      if (kind === "seed") bestStartName = `seed ${seed}`;
      bestScore = priced;
      bestBaseScore = base;
      bestSignals = adoptedSignals;
      bestAlignments = trialAlignments;
      if (kind === "alignment") alignmentAdopted++;
      alignments = request.search.alignmentEnabled ? alignmentCandidates(scene) : [];
      alignmentIndex = 0;
      searchHasUnemittedWin = true;
      searchWinKind = kind;

      if (emitEvery) {
        // Adoption-oracle parity mode: emit every adoption so `adoptionOracle` verifies each one individually.
        emitSnapshot(true, kind, false, "running");
        emittedThisTurn = true;
      } else {
        // Calm coalescing: emit an early mid-search win only when substantial (>= 3%) after >= 800 ms.
        const relativeGain = lastEmittedScore > 0 && Number.isFinite(lastEmittedScore)
          ? (lastEmittedScore - bestScore) / lastEmittedScore
          : 0;
        if (relativeGain >= 0.03 && Date.now() - lastEmitTime >= 800) {
          emitSnapshot(true, kind, false, "running");
          emittedThisTurn = true;
        }
      }
    }

    // Check whether another trial remains; if not, finalize now.
    const nextKind = nextTrialKind(searchState, alignmentIndex < alignments.length, preferAlignment, false);
    if (!nextKind || nextKind === "cycle") {
      const finalStatus = searchState.status === "capped" ? "capped" : "settled";
      emitSnapshot(searchHasUnemittedWin, searchWinKind, true, finalStatus);
      return false;
    }

    // Periodically report lightweight search progress (`data-search-tried`/`next`) without triggering layout churn.
    trialsSinceStatsEmit++;
    if (!emittedThisTurn && (trialsSinceStatsEmit >= 4 || Date.now() - lastStatsEmitTime >= 50)) {
      emitSnapshot(false, searchWinKind, false, "running");
    }
    return true;
  };
}

/**
 * Serve layout jobs on a Worker (or Worker-like message scope), yielding once per
 * candidate solve via `MessageChannel` (or `setTimeout`) so cancel/supersede messages
 * interrupt long searches immediately.
 */
export function serveLayoutWorker(scope: WorkerMessageScope): void {
  let activeJobId = 0;
  let activeStep: (() => boolean) | null = null;
  let activePhase: "initial" | "search" = "initial";
  let activeSearchFrom = 1;
  let activeBaseScore = 0;
  let paused = false;
  let scheduled = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const channel = typeof MessageChannel === "function" ? new MessageChannel() : null;
  const clearScheduledTimer = (): void => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
      scheduled = false;
    }
  };
  const schedule = (fn: () => void): void => {
    if (activePhase === "search") {
      timer = setTimeout(fn, 16);
    } else if (channel) {
      channel.port2.postMessage(0);
    } else {
      timer = setTimeout(fn, 0);
    }
  };

  const pump = (): void => {
    timer = null;
    scheduled = false;
    if (paused) return;
    const step = activeStep;
    const jobId = activeJobId;
    if (!step) return;
    let more: boolean;
    try {
      more = step();
    } catch {
      more = false;
      if (activeJobId === jobId) {
        scope.postMessage({
          type: "update",
          jobId,
          stats: {
            tried: 0,
            next: activeSearchFrom,
            adopted: 0,
            shown: activeBaseScore,
            best: activeBaseScore,
            alignmentTried: 0,
            alignmentAdopted: 0,
            orderStarts: 1,
            status: "settled",
            settled: true
          }
        });
      }
    }
    if (activeJobId !== jobId) return;
    if (more) {
      if (!paused) {
        scheduled = true;
        schedule(pump);
      }
    } else {
      activeStep = null;
    }
  };

  if (channel) {
    channel.port1.onmessage = pump;
  }

  scope.addEventListener("message", event => {
    const message = event.data;
    if (!message) return;
    if (message.type === "cancel") {
      if (message.jobId === activeJobId) {
        activeJobId++;
        activeStep = null;
        paused = false;
        clearScheduledTimer();
      }
      return;
    }
    if (message.type === "pause") {
      if (message.jobId === activeJobId && !paused) {
        paused = true;
        clearScheduledTimer();
      }
      return;
    }
    if (message.type === "resume") {
      if (message.jobId === activeJobId && paused) {
        paused = false;
        if (activeStep && !scheduled) {
          scheduled = true;
          schedule(pump);
        }
      }
      return;
    }
    if (message.type === "solve") {
      const { request } = message;
      clearScheduledTimer();
      activeJobId = request.jobId;
      activePhase = "initial";
      activeSearchFrom = request.search.from;
      activeBaseScore = request.incumbent.baseScore;
      paused = false;
      activeStep = createLayoutJobRunner(
        request,
        () => activeJobId !== request.jobId,
        update => {
          if (activeJobId === request.jobId) scope.postMessage(update);
        },
        phase => {
          if (activeJobId === request.jobId) activePhase = phase;
        }
      );
      if (!scheduled) {
        scheduled = true;
        schedule(pump);
      }
    }
  });
}
