/**
 * One configuration of the layout's levers, laid out and scored: the same
 * ranking, order, scene and placement the page runs, with the capture's card
 * model in the page's place, then the routes and the signals. A baseline
 * evaluation at the page's own tuning is held to the capture's truth, so the
 * lab is known to draw the page's picture before it is trusted anywhere else.
 *
 * @module layout-lab/evaluate
 */
import { applyLayoutPreset, type LayoutPreset } from "../../packages/explorer/src/client/layout-presets";
import { getDefaultFilters, getDefaultTuning } from "../../packages/explorer/src/client/persistence/local-storage";
import { fileAllowedByFilters, type ExplorerFilters, type LocalMapTuning, type SymbolOrder } from "../../packages/explorer/src/client/types";
import type { BoundaryAlignment } from "../../packages/explorer/src/client/views/localView/branch-placement";
import { candidateStarts, layoutStarts, pictureScore, signalsOf, startName, startOrder, type StartSignals } from "../../packages/explorer/src/client/views/localView/branch-restarts";
import { BAND_BORDER, layoutScene, planBranches, type Scene, type SceneMeasurer } from "../../packages/explorer/src/client/views/localView/branch-scene";
import { exploreBranches, orderExploration, repackExploration, type BranchGraph, type Exploration } from "../../packages/explorer/src/client/views/localView/branches";
import { horizontalWire, returningLinks, standingOrders, walkCycleTrials } from "../../packages/explorer/src/client/views/localView/cycle-trials";
import type { ItemSize } from "../../packages/explorer/src/client/views/localView/directory-flow";
import { unconnectedSymbols, type UnconnectedSymbols } from "../../packages/explorer/src/client/views/localView/unconnected-symbols";
import { addPin, EMPTY_PIN_SET, type PinSet } from "../../packages/explorer/src/client/views/pin-state";
import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../packages/explorer/src/shared/types";
import type { Capture, CaptureUnconnected } from "./capture";
import type { CardMetrics } from "./card-model";
import { capturedMeasurer, type MeasurerOptions } from "./measurer";
import { routeScene, type Route } from "./routes";
import { retainedSubject, type ScopeRun } from "./scopes";
import { measureScene, type Signals } from "./signals";

/** The levers: the Local Map tuning the layout reads. */
export interface LabConfig {
  rankingPull: number;
  rankingTie: "fewest" | "right" | "left";
  returnCost: number;
  orderSweeps: number;
  orderSeed: number | null;
  orderStarts: number;
  crossingCost: number;
  heightCost: number;
  widthCost: number;
  symbolOrder: SymbolOrder;
  columnGap: number;
  itemGap: number;
  bandGap: number;
  membraneNeck: number;
  membranePadding: number;
  cardMaxWidth: number | null;
  membraneDepth: number | null;
  membraneEvenness: number;
  membraneSimplicity: number;
  rowLevelness: number;
}

/** The levers in the order the reports name them. */
export const LEVERS: ReadonlyArray<keyof LabConfig> = ["rankingPull", "rankingTie", "returnCost", "orderSweeps", "orderSeed", "orderStarts", "crossingCost", "heightCost", "widthCost", "symbolOrder", "columnGap", "itemGap", "bandGap", "membraneNeck", "membranePadding", "cardMaxWidth", "membraneDepth", "membraneEvenness", "membraneSimplicity", "rowLevelness"];

/** The page's own tuning: the configuration the picture was designed at. */
export function baselineConfig(preset: LayoutPreset = "relaxed"): LabConfig {
  const tuning: LocalMapTuning = applyLayoutPreset(getDefaultTuning(), preset).localMap;
  return Object.fromEntries(LEVERS.map(lever => [lever, tuning[lever]])) as unknown as LabConfig;
}

/** A configuration laid out and scored, with the exploration, the scene and the routes behind the signals. */
export interface Evaluation {
  config: LabConfig;
  signals: Signals;
  ms: number;
  branches: BranchGraph;
  scene: Scene;
  routes: Route[];
  /** Every card's metrics from the card model, by id. */
  metrics: Map<string, CardMetrics>;
  /** The start whose picture this is, and every start tried with what the page would price it at. */
  start: string;
  starts: Array<{ name: string; signals: StartSignals; score: number }>;
  /** Explicit boundary equalities used for this picture; first paint has none. */
  alignments: readonly BoundaryAlignment[];
  /**
   * What the page's continuing search would make of the picture's cycles after its first paint (2026-11-16): each other
   * order tried as the search tries it, on the capture's card model, and the picture it would leave standing; null for a
   * picture with no cycle to try.
   */
  cycleSearch: CycleSearch | null;
  /** Unconnected-symbol state computed from the full graph at evaluate(), reused by evaluateAlignment. */
  unconnected?: { choice: CaptureUnconnected; alone: UnconnectedSymbols };
}

/** A cycle trial's terms: the page's signals against the standing picture, the wires' horizontal length, the returning links. */
export interface CycleTerms {
  signals: StartSignals;
  horizontal: number;
  returns: number;
}

/** The search's cycle trials on a picture: every trial with its prices, and what stands after them. */
export interface CycleSearch {
  /** Each trial with its prices, and its terms as the page's search records them: the signals with the move's churn, the ranking's two. */
  tried: Array<{ key: string; order: string[]; withChurn: number; price: number; adopted: boolean; terms: CycleTerms }>;
  /** The first-drawn picture's price as the search compares it: churn aside, its ranking's two terms added. */
  firstPrice: number;
  orders: ReadonlyMap<string, readonly string[]>;
  branches: BranchGraph;
  scene: Scene;
  price: number;
}

/** The scope's pins, every file retained whole, and its subject. */
export function scopePins(run: ScopeRun): PinSet {
  return run.scope.reduce((set, file) => addPin(set, file, "*"), EMPTY_PIN_SET);
}

/**
 * The captured filters, or for older captures the filters the page read from the retained URL they were taken at (a
 * version 1 payload without filters, which means both shown); a pinned or selected file is always kept.
 */
export function includeNode(pins: PinSet, subject: string, filters: Partial<ExplorerFilters> = getDefaultFilters()): (node: ExplorerNodePayload) => boolean {
  const pinned = new Set(pins.entries.map(pin => pin.nodeId));
  return node => {
    if (pinned.has(node.id) || node.id === subject) return true;
    return fileAllowedByFilters(node.archetype, filters);
  };
}

/** A fresh scene for one fixed order, with optional equalities for an alignment trial. */
function placeConfiguration(capture: Capture, run: ScopeRun, config: LabConfig, branches: BranchGraph, alignments: readonly BoundaryAlignment[] = [],
  unconnected?: { choice: CaptureUnconnected; alone: UnconnectedSymbols }): { scene: Scene; metrics: Map<string, CardMetrics> } {
  const plan = planBranches(branches, config.membranePadding);
  const measurer = capturedMeasurer(capture, branches, measurerOptions(run, config, unconnected));
  const scene = layoutScene(plan, branches, measurer, {
    columnGap: config.columnGap, itemGap: config.itemGap, bandGap: config.bandGap, neck: config.membraneNeck, bandPadding: config.membranePadding, cardMaxWidth: config.cardMaxWidth,
    evenness: config.membraneEvenness, levelness: config.rowLevelness
  }, alignments);
  return { scene, metrics: measurer.metrics };
}

/**
 * A configuration laid out as the page draws it first, with nothing scored: what {@link driftOf} holds to the page. The
 * routes and the signals an {@link Evaluation} adds are the lab's scoring, and its signals' wire crossings were 93% of
 * an evaluation of a 131-card picture (11 to 12 s of 12, 2026-11-30); a check of the card model reads none of them.
 */
export type Layout = Pick<Evaluation, "config" | "branches" | "scene" | "metrics" | "start" | "starts" | "unconnected">;

/** Lays out one configuration of the levers over a capture as the page draws it first, and scores nothing. */
export function layOut(capture: Capture, graph: ExplorerGraphPayload, run: ScopeRun, config: LabConfig, orders?: ReadonlyMap<string, readonly string[]>): Layout {
  const { branches, scene, metrics, start, starts, unconnected } = layOutStarts(capture, graph, run, config, orders);
  return { config, branches, scene, metrics, start, starts, unconnected };
}

/** Creates the lab's reusable branch explorer and unconnected-symbol state matching the Explorer's filters and folding. */
export function createLabExplorer(capture: Capture, rawGraph: ExplorerGraphPayload, run: ScopeRun, config: LabConfig):
  { explore: (orders?: ReadonlyMap<string, readonly string[]>) => Exploration; unconnected: { choice: CaptureUnconnected; alone: UnconnectedSymbols } } {
  // Match LocalViewController.graph: when Show Docs is off, related-doc nodes and their links are absent from the graph.
  const graph: ExplorerGraphPayload = capture.filters?.showDocs === false
    ? {
      ...rawGraph,
      nodes: rawGraph.nodes.filter(node => node.archetype !== "related-doc"),
      links: rawGraph.links.filter(link => link.kind !== "related-doc" && link.kind !== "cited-by")
    }
    : rawGraph;
  const byId = new Map(graph.nodes.map(node => [node.id, node]));
  const center = byId.get(retainedSubject(run));
  if (!center) throw new Error(`The bundle has no file ${JSON.stringify(retainedSubject(run))}.`);
  const pins = scopePins(run);
  const unconnected = { choice: capture.unconnected ?? "shown" as CaptureUnconnected, alone: unconnectedSymbols(graph) };
  const ranked = (orders?: ReadonlyMap<string, readonly string[]>): Exploration => exploreBranches(center, graph, pins, includeNode(pins, retainedSubject(run), capture.filters), {
    symbolOrder: config.symbolOrder,
    ranking: { pull: config.rankingPull, tie: config.rankingTie, orders },
    membraneDepth: config.membraneDepth,
    // The folded picture where the page drew one (Pin That Many Use, the default since 2026-12-04), nothing asked open;
    // closed folders rank in Flow beside cards via hip pins, matching `branch-renderer.ts`'s `directoryFlow: true`.
    ...(capture.folded ? { hub: {}, directoryFlow: true } : null)
  });
  // As the page does before its first draw, a tall rank wraps by the cards' own sizes, taken once.
  let sizes: ReadonlyMap<string, ItemSize> | undefined;
  const explore = (orders?: ReadonlyMap<string, readonly string[]>): Exploration => {
    const exploration = ranked(orders);
    sizes ??= sizesOf(capturedMeasurer(capture, orderExploration(exploration, { sweeps: 0 }), measurerOptions(run, config, unconnected)), config.cardMaxWidth);
    return repackExploration(exploration, sizes, { columnGap: config.columnGap, itemGap: config.itemGap, bandGap: config.bandGap, bandInset: config.membranePadding + BAND_BORDER });
  };
  return { explore, unconnected };
}

/** What the measurer is told of the page's state for a scope under a configuration. */
function measurerOptions(run: ScopeRun, config: LabConfig, unconnected?: MeasurerOptions["unconnected"]): MeasurerOptions {
  return { pins: scopePins(run), selected: retainedSubject(run), collapseOnPin: getDefaultTuning().localMap.collapseOnPin, symbolOrder: config.symbolOrder, unconnected };
}

/** Every card's and closed folder's size at the width its content asks. */
function sizesOf(measurer: SceneMeasurer, cardMaxWidth: number | null): Map<string, ItemSize> {
  const widths = measurer.widths(cardMaxWidth), { heights } = measurer.measure(widths, new Map());
  return new Map([...widths].map(([id, width]) => [id, { width, height: heights.get(id)! }]));
}

/** The page's first draw over a capture, with what the cycle trials start from: the exploration, a way to explore again and the chosen picture's price. */
function layOutStarts(capture: Capture, rawGraph: ExplorerGraphPayload, run: ScopeRun, config: LabConfig, orders?: ReadonlyMap<string, readonly string[]>):
  Layout & { explore: (orders?: ReadonlyMap<string, readonly string[]>) => Exploration; exploration: Exploration; score: number } {
  const { explore, unconnected } = createLabExplorer(capture, rawGraph, run, config);
  const exploration = explore(orders);
  // The page's own starts and choice, with the capture's card model as the measurer; the lab has no previous picture.
  const ranked = exploration.ranking.columns.map(column => column.map(node => node.id));
  const starts = candidateStarts(config.orderStarts, config.orderSeed, null, ranked);
  const metricsOf = new Map<Scene, Map<string, CardMetrics>>();
  const { chosen, outcomes } = layoutStarts(starts, start => {
    const branches = orderExploration(exploration, { sweeps: config.orderSweeps, ...startOrder(start) });
    const { scene, metrics } = placeConfiguration(capture, run, config, branches, [], unconnected);
    metricsOf.set(scene, metrics);
    return { branches, scene };
  }, { crossing: config.crossingCost, height: config.heightCost, width: config.widthCost, churn: 0, evenness: config.membraneEvenness, levelness: config.rowLevelness, steps: config.membraneSimplicity }, config.returnCost, null);
  const { branches, scene } = chosen;
  return {
    config, branches, scene, metrics: metricsOf.get(scene)!, unconnected,
    start: startName(chosen.start),
    starts: outcomes.map(outcome => ({ name: startName(outcome.start), signals: outcome.signals, score: outcome.score })),
    explore, exploration, score: chosen.score
  };
}

/**
 * Lays out and scores one configuration of the levers over a capture, as the page draws it first, its cycles in the greedy
 * order or the orders given (the page's session memory), and beside it what the search's cycle trials would leave.
 */
export function evaluate(capture: Capture, graph: ExplorerGraphPayload, run: ScopeRun, config: LabConfig, orders?: ReadonlyMap<string, readonly string[]>): Evaluation {
  const started = performance.now();
  const { explore, exploration, score, ...layout } = layOutStarts(capture, graph, run, config, orders);
  const { branches, scene, metrics, unconnected } = layout;
  const routes = routeScene(scene, branches, capture, metrics, getDefaultTuning().bezier);
  const signals = measureScene(scene, branches, routes);
  const cycleSearch = exploration.ranking.cycles.some(cycle => cycle.candidates.length > 1)
    ? searchCycles(capture, run, config, explore, exploration, branches, scene, score, unconnected) : null;
  return { ...layout, signals, ms: performance.now() - started, routes, alignments: [], cycleSearch };
}

/**
 * The search's cycle trials as the page runs them after its first paint, by the same walk (`walkCycleTrials`): each
 * trial ranked, ordered from the standing picture's own order where its files allow, laid out on the capture's card model
 * and priced by the page's price with its churn against the standing picture, the ranking's two terms added.
 */
function searchCycles(capture: Capture, run: ScopeRun, config: LabConfig, explore: (orders?: ReadonlyMap<string, readonly string[]>) => Exploration,
  exploration: Exploration, branches: BranchGraph, scene: Scene, score: number,
  unconnected?: { choice: CaptureUnconnected; alone: UnconnectedSymbols }): CycleSearch {
  const defaults = getDefaultTuning().localMap;
  const costs = { crossing: config.crossingCost, height: config.heightCost, width: config.widthCost, churn: defaults.churnCost,
    evenness: config.membraneEvenness, levelness: config.rowLevelness, steps: config.membraneSimplicity };
  const leastGain = Math.max(0, defaults.searchLeastGain ?? 0) / 100;
  // The first draw's price is already the search's: `layoutStarts` priced it by `pictureScore`, churn aside.
  const firstPrice = score;
  type Walked = { orders: ReadonlyMap<string, readonly string[]>; price: number; branches: BranchGraph; scene: Scene };
  const terms: CycleTerms[] = [];
  const walk = walkCycleTrials<Walked>({ orders: standingOrders(exploration.ranking.cycles), price: firstPrice, branches, scene }, exploration.ranking.cycles, (orders, standing) => {
    const trial = explore(orders);
    const starts = candidateStarts(0, null, standing.scene.tops, trial.ranking.columns.map(column => column.map(node => node.id)));
    const trialBranches = orderExploration(trial, { sweeps: config.orderSweeps, ...startOrder(starts[starts.length - 1]) });
    const { scene: trialScene } = placeConfiguration(capture, run, config, trialBranches, [], unconnected);
    const signals = signalsOf(trialBranches, trialScene, standing.scene.tops);
    terms.push({ signals, horizontal: horizontalWire(trialScene, trialBranches), returns: returningLinks(trialBranches) });
    return {
      picture: { orders, price: pictureScore(signalsOf(trialBranches, trialScene, null), { ...costs, churn: 0 }, config.returnCost, trialScene, trialBranches), branches: trialBranches, scene: trialScene },
      withChurn: pictureScore(signals, costs, config.returnCost, trialScene, trialBranches)
    };
  }, leastGain);
  return { tried: walk.tried.map((trial, index) => ({ ...trial, terms: terms[index] })), firstPrice, orders: walk.picture.orders, branches: walk.picture.branches, scene: walk.picture.scene, price: walk.picture.price };
}

/** A placed and shape-priced candidate before routed-wire diagnostics (`routeScene` and `measureScene`) are computed. */
export type PlacedEvaluation = Omit<Evaluation, "signals" | "routes">;

/**
 * Places and shape-prices an ordered branch graph (cycle, seed, or alignment trial) against a previous picture without
 * routing or counting wire crossings. Call {@link finalizeEvaluation} only on the picture that is kept.
 */
export function placeBranches(
  previous: Pick<Evaluation, "config" | "unconnected" | "scene" | "cycleSearch">,
  capture: Capture,
  run: ScopeRun,
  branches: BranchGraph,
  start: string,
  alignments: readonly BoundaryAlignment[] = []
): PlacedEvaluation {
  const started = performance.now();
  const { config, unconnected } = previous;
  const { scene, metrics } = placeConfiguration(capture, run, config, branches, alignments, unconnected);
  const signals = signalsOf(branches, scene, previous.scene.tops);
  const score = pictureScore(signals, { crossing: config.crossingCost, height: config.heightCost, width: config.widthCost, churn: 0, evenness: config.membraneEvenness, levelness: config.rowLevelness, steps: config.membraneSimplicity }, config.returnCost, scene, branches);
  return {
    config, ms: performance.now() - started, branches, scene, metrics,
    start, starts: [{ name: start, signals, score }], alignments: [...alignments], cycleSearch: previous.cycleSearch, unconnected
  };
}

/** Routes and measures wire signals for a placed candidate once it is chosen as a kept {@link Evaluation}. */
export function finalizeEvaluation(placed: PlacedEvaluation, capture: Capture): Evaluation {
  const started = performance.now();
  const routes = routeScene(placed.scene, placed.branches, capture, placed.metrics, getDefaultTuning().bezier);
  const signals = measureScene(placed.scene, placed.branches, routes);
  return { ...placed, signals, routes, ms: placed.ms + (performance.now() - started) };
}

/** Places and scores an ordered branch graph (cycle trial, seed trial, or alignment trial) against a previous picture. */
export function evaluateBranches(
  previous: Evaluation,
  capture: Capture,
  run: ScopeRun,
  branches: BranchGraph,
  start: string,
  alignments: readonly BoundaryAlignment[] = []
): Evaluation {
  return finalizeEvaluation(placeBranches(previous, capture, run, branches, start, alignments), capture);
}

/** Re-solves a shown order with explicit alignment constraints, preserving its source scene and reporting the same shape price as the page. */
export function evaluateAlignment(previous: Evaluation, capture: Capture, run: ScopeRun, alignments: readonly BoundaryAlignment[]): Evaluation {
  return evaluateBranches(previous, capture, run, previous.branches, previous.start, alignments);
}

/** Where the baseline layout differs from what the page showed at capture: nothing, when the model is right. */
export function driftOf(capture: Capture, evaluation: Pick<Layout, "config" | "scene" | "metrics">): string[] {
  const drift: string[] = [];
  const { scene } = evaluation;
  for (const card of Object.values(capture.cards)) {
    const item = scene.items.get(card.id);
    if (!item) { drift.push(`${card.id}: not in the lab's exploration`); continue; }
    const width = Math.min(scene.widths[item.column] - 2 * item.inset, evaluation.config.cardMaxWidth ?? Infinity);
    if (width !== card.truth.width) drift.push(`${card.id}: width ${width}, page ${card.truth.width}`);
    const height = scene.heights.get(card.id);
    if (height !== card.truth.height) drift.push(`${card.id}: height ${height}, page ${card.truth.height}`);
    const metrics = evaluation.metrics.get(card.id);
    for (const [key, offset] of Object.entries(card.truth.pins)) {
      const mine = metrics?.pins.get(key);
      const rounded = mine === undefined ? undefined : Math.round(mine + 1e-3);
      if (rounded !== offset) drift.push(`${card.id} ${key}: ${rounded ?? "no pin"}, page ${offset}`);
    }
  }
  // A folded picture's closed folders: each where the lab's exploration stands it, at the page's width and height.
  for (const [directory, box] of Object.entries(capture.closed ?? {})) {
    const item = scene.items.get(directory);
    if (!item) { drift.push(`${directory}: a closed folder not in the lab's exploration`); continue; }
    const width = Math.min(scene.widths[item.column] - 2 * item.inset, evaluation.config.cardMaxWidth ?? Infinity);
    if (width !== box.width) drift.push(`${directory}: width ${width}, page ${box.width}`);
    if (scene.heights.get(directory) !== box.height) drift.push(`${directory}: height ${scene.heights.get(directory)}, page ${box.height}`);
  }
  if (scene.placement.cost !== capture.truth.placementCost) drift.push(`placement measure ${scene.placement.cost}, page ${capture.truth.placementCost}`);
  if (scene.pictureWidth !== capture.truth.pictureWidth) drift.push(`picture width ${scene.pictureWidth}, page ${capture.truth.pictureWidth}`);
  if (scene.pictureHeight !== capture.truth.pictureHeight) drift.push(`picture height ${scene.pictureHeight}, page ${capture.truth.pictureHeight}`);
  for (const box of scene.boxes) {
    if (box.kind !== "directory") continue;
    const page = capture.truth.labelHeights[box.directory];
    const model = box.insetTop - box.inset;
    if (page !== undefined && model !== page) drift.push(`label ${box.directory}: height ${model}, page ${page}`);
  }
  return drift;
}
