/**
 * The page's continuing competition, run from a capture without a browser: interleave ordering seeds with neighboring
 * membrane alignments, judge both by the shared score, and regenerate alignment candidates whenever a picture wins.
 * The lab's captured card model supplies measurements; the shared scheduler and judges supply the trial sequence.
 *
 * @module layout-lab/refine
 */
import type { LocalMapTuning } from "../../packages/explorer/src/client/types";
import { alignmentCandidates } from "../../packages/explorer/src/client/views/localView/branch-alignments";
import type { BoundaryAlignment } from "../../packages/explorer/src/client/views/localView/branch-placement";
import { candidateStarts, pictureScore, signalsOf, startOrder, type StartCosts, type StartSignals } from "../../packages/explorer/src/client/views/localView/branch-restarts";
import { beginSearch, judgeAlignment, judgeStart, nextTrialKind, type SearchState } from "../../packages/explorer/src/client/views/localView/branch-search";
import { orderExploration } from "../../packages/explorer/src/client/views/localView/branches";
import { cycleOrdersOf, nextCycleTrial, standingOrders } from "../../packages/explorer/src/client/views/localView/cycle-trials";
import type { ExplorerGraphPayload } from "../../packages/explorer/src/shared/types";
import type { Capture } from "./capture";
import { createLabExplorer, evaluate, finalizeEvaluation, placeBranches, type Evaluation, type LabConfig, type PlacedEvaluation } from "./evaluate";
import type { ScopeRun } from "./scopes";

/**
 * The continuing search's settings, with the same names and meanings as the page's tuning. Least Gain, in per cent of
 * the shown picture's price, is judged as the page judges it; absent, it is none, the search as it was until the
 * page's default became 0.1 (2026-11-30), so that the command and the page agree whenever both are given the same.
 */
export type RefinementSettings = Pick<LocalMapTuning, "searchStarts" | "searchPatience" | "churnCost"> & Partial<Pick<LocalMapTuning, "searchLeastGain">>;

/** One priced trial, including unsuccessful trials so the complete search can be inspected. */
export interface RefinementTrial {
  kind: "cycle" | "seed" | "alignment";
  seed: number | null;
  start: string;
  alignments: readonly BoundaryAlignment[];
  signals: StartSignals;
  score: number;
  base: number;
  adopted: boolean;
  /** Improvement in the shown price before this trial, with churn included; positive exactly when adopted. */
  gain: number;
}

/** The initial and final pictures and the complete competition between them. */
export interface Refinement {
  initial: Evaluation;
  final: Evaluation;
  costs: StartCosts;
  settings: RefinementSettings;
  state: SearchState;
  trials: RefinementTrial[];
  cycleTried: number;
  cycleAdopted: number;
  alignmentTried: number;
  alignmentAdopted: number;
}

/** Runs the same finite cycle, seed, and alignment competition as the page, using the capture's measurements. */
export function refine(capture: Capture, graph: ExplorerGraphPayload, run: ScopeRun, config: LabConfig, settings: RefinementSettings): Refinement {
  const initial = evaluate(capture, graph, run, config);
  const { explore } = createLabExplorer(capture, graph, run, config);
  let standingExploration = explore();
  const costs: StartCosts = { crossing: config.crossingCost, height: config.heightCost, width: config.widthCost, churn: settings.churnCost,
    evenness: config.membraneEvenness, levelness: config.rowLevelness, steps: config.membraneSimplicity };
  const from = config.orderSeed !== null ? 1 : Math.max(0, Math.floor(config.orderStarts)) + 1;
  const to = config.orderSeed !== null ? 0 : from - 1 + Math.max(0, Math.floor(settings.searchStarts));
  const alignmentEnabled = to >= from && settings.searchPatience > 0 && costs.steps > 0;
  const cyclesEnabled = to >= from;
  const cycleOrders = cycleOrdersOf(standingExploration.ranking.cycles);
  let cycleNext = 0, cycleTried = 0, cycleAdopted = 0;
  let shown: PlacedEvaluation = initial;
  // Every picture is priced as the page prices it, by `pictureScore`: its ranking's two terms belong to the price the
  // command reports (`state.shown`) whether or not a cycle offers another order.
  let state = beginSearch({ from, to, patience: Math.floor(settings.searchPatience), leastGain: Math.max(0, settings.searchLeastGain ?? 0) / 100 }, pictureScore(signalsOf(initial.branches, initial.scene, null), { ...costs, churn: 0 }, config.returnCost, initial.scene, initial.branches));
  let alignments = alignmentEnabled ? alignmentCandidates(shown.scene) : [];
  let alignmentIndex = 0, alignmentTried = 0, alignmentAdopted = 0;
  let preferAlignment = true;
  const trials: RefinementTrial[] = [];
  for (;;) {
    // Match `branch-renderer.ts`: try alternative cycle orders first (they reshape the ranking columns), then interleave seeds and alignment joins on the standing exploration.
    const nextCycle = cyclesEnabled ? nextCycleTrial(cycleOrders, standingOrders(standingExploration.ranking.cycles), cycleNext) : null;
    const kind = nextTrialKind(state, alignmentIndex < alignments.length, preferAlignment, nextCycle !== null);
    if (!kind) break;
    if (kind === "cycle") {
      cycleNext = nextCycle!.next;
      cycleTried++;
      const orders = standingOrders(standingExploration.ranking.cycles);
      orders.set(nextCycle!.trial.key, nextCycle!.trial.order);
      const trialExploration = explore(orders);
      const ranked = trialExploration.ranking.columns.map(column => column.map(node => node.id));
      const starts = candidateStarts(0, null, shown.scene.tops, ranked);
      const branches = orderExploration(trialExploration, { sweeps: config.orderSweeps, ...startOrder(starts[starts.length - 1]) });
      const candidate = placeBranches(shown, capture, run, branches, `cycle ${cycleTried}`);
      const signals = signalsOf(candidate.branches, candidate.scene, shown.scene.tops);
      const score = pictureScore(signals, costs, config.returnCost, candidate.scene, candidate.branches);
      const base = pictureScore(signals, { ...costs, churn: 0 }, config.returnCost, candidate.scene, candidate.branches);
      const gain = state.shown - score;
      const judged = judgeAlignment(state, score, base);
      state = judged.state;
      trials.push({ kind: "cycle", seed: null, start: candidate.start, alignments: candidate.alignments, signals, score, base, adopted: judged.adopt, gain });
      if (judged.adopt) {
        cycleAdopted++;
        shown = candidate;
        standingExploration = trialExploration;
        alignments = alignmentEnabled ? alignmentCandidates(shown.scene) : [];
        alignmentIndex = 0;
      }
      continue;
    }
    preferAlignment = kind === "seed";
    const seed = state.next;
    const candidate = kind === "alignment"
      ? placeBranches(shown, capture, run, shown.branches, shown.start, alignments[alignmentIndex++])
      : placeBranches(shown, capture, run, orderExploration(standingExploration, { sweeps: config.orderSweeps, seed }), `seed ${seed}`);
    if (kind === "alignment") alignmentTried++;
    const signals = signalsOf(candidate.branches, candidate.scene, shown.scene.tops);
    const score = pictureScore(signals, costs, config.returnCost, candidate.scene, candidate.branches);
    const base = pictureScore(signals, { ...costs, churn: 0 }, config.returnCost, candidate.scene, candidate.branches);
    const gain = state.shown - score;
    const judged = (kind === "alignment" ? judgeAlignment : judgeStart)(state, score, base);
    state = judged.state;
    trials.push({ kind, seed: kind === "seed" ? seed : null, start: candidate.start, alignments: candidate.alignments, signals, score, base, adopted: judged.adopt, gain });
    if (judged.adopt) {
      if (kind === "alignment") alignmentAdopted++;
      shown = candidate;
      alignments = alignmentEnabled ? alignmentCandidates(shown.scene) : [];
      alignmentIndex = 0;
    }
  }
  // Route and measure wire signals only once on the winning picture (matching the page, which scores trials from
  // `signalsOf` alone and never routes discarded candidates).
  const final = shown === initial ? initial : finalizeEvaluation(shown, capture);
  return { initial, final, costs, settings, state, trials, cycleTried, cycleAdopted, alignmentTried, alignmentAdopted };
}

/** Serializable metrics and geometry of a picture, with enough ownership and column context to inspect its shape. */
function pictureOf(evaluation: Evaluation): object {
  return {
    start: evaluation.start, alignments: evaluation.alignments, signals: evaluation.signals,
    columns: evaluation.branches.columns.map(column => column.map(node => node.id)), tops: Object.fromEntries(evaluation.scene.tops),
    membranes: evaluation.scene.boxes.filter(box => box.kind === "directory").map(box => ({ key: box.key, directory: box.directory, items: box.items, segments: box.segments }))
  };
}

/** A complete command result without the internal maps and cyclic scene ownership links. */
export function refinementJson(result: Refinement, run: ScopeRun, capture: Capture): string {
  return JSON.stringify({
    run: { bundle: run.bundle, scopeName: run.scopeName, subject: run.subject, files: run.scope }, capturedAt: capture.capturedAt,
    config: result.initial.config, settings: result.settings, costs: result.costs, initial: pictureOf(result.initial), final: pictureOf(result.final),
    state: result.state, cycleTried: result.cycleTried, cycleAdopted: result.cycleAdopted, alignmentTried: result.alignmentTried, alignmentAdopted: result.alignmentAdopted, trials: result.trials
  });
}

/** A readable companion to the complete trial and geometry JSON. */
export function renderRefinement(result: Refinement, run: ScopeRun, capture: Capture): string {
  const lines = [
    `# Layout lab, continuing refinement: ${run.bundle}, ${run.scopeName}`, "",
    `Capture: ${capture.capturedAt}. The capture supplies measurements; the page's shared scheduler, candidates and score decide each trial.`, "",
    `Costs in wire pixels: ${Object.entries(result.costs).map(([name, value]) => `${name} ${value}`).join(", ")}.`, "",
    "| Signal | First paint | Final |", "| --- | ---: | ---: |"
  ];
  for (const key of ["placementCost", "unevenness", "steps", "unlevel", "pictureHeight", "lengthPx"] as const) {
    lines.push(`| ${key} | ${result.initial.signals[key]} | ${result.final.signals[key]} |`);
  }
  lines.push("", `${result.state.tried} ordering seeds tried (${result.state.status}); ${result.alignmentTried} alignment trials, ${result.alignmentAdopted} adopted. Final price ${result.state.shown}.`, "",
    "| Trial | Kind | Start | Price | Gain | Steps | Unevenness px | Unlevel px | Adopted |",
    "| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | --- |");
  result.trials.forEach((trial, index) => lines.push(`| ${index + 1} | ${trial.kind} | ${trial.start} | ${trial.score} | ${trial.gain} | ${trial.signals.steps} | ${trial.signals.unevenness} | ${trial.signals.unlevel} | ${trial.adopted ? "yes" : "no"} |`));
  return lines.join("\n") + "\n";
}
