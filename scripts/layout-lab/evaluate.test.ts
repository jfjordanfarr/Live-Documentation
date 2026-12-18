import { describe, expect, it, vi } from "vitest";

import { alignmentCandidates } from "../../packages/explorer/src/client/views/localView/branch-alignments";
import type { SceneMeasurer } from "../../packages/explorer/src/client/views/localView/branch-scene";
import { horizontalWire, returningLinks } from "../../packages/explorer/src/client/views/localView/cycle-trials";
import { addPin, EMPTY_PIN_SET } from "../../packages/explorer/src/client/views/pin-state";
import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../packages/explorer/src/shared/types";
import type { Capture } from "./capture";
import type { CardMetrics } from "./card-model";
import { baselineConfig, evaluate, evaluateAlignment, finalizeEvaluation, includeNode, placeBranches } from "./evaluate";
import { refine, refinementJson } from "./refine";
import type { ScopeRun } from "./scopes";

// Measurements stand in for a capture's text; ranking, ordering, placement and shape scoring remain the product's.
vi.mock("./measurer", () => ({ capturedMeasurer: (): SceneMeasurer & { metrics: Map<string, CardMetrics> } => ({
  metrics: new Map<string, CardMetrics>(),
  widths: () => new Map([["a/x.ts", 200], ["a/y.ts", 200]]),
  measure: () => ({ heights: new Map([["a/x.ts", 100], ["a/y.ts", 100]]), pin: id => id === "a/x.ts" ? 80 : 10, labelHeights: new Map() })
}) }));
// Routed-wire diagnostics do not participate in choosing a placement.
const { mockRouteScene } = vi.hoisted(() => ({ mockRouteScene: vi.fn(() => []) }));
vi.mock("./routes", () => ({ routeScene: mockRouteScene }));

function node(id: string): ExplorerNodePayload {
  return { id, name: id, codePath: id, codeRelativePath: id,
    archetype: "implementation", dependencies: [], dependents: [], missingDependencies: [], publicSymbols: ["value"] };
}

describe("the lab's alignment evaluation", () => {
  it("keeps the captured filters, including assets admitted by the retained URL's defaults", () => {
    const asset = { ...node("data.json"), archetype: "asset" };
    const test = { ...node("unit.test.ts"), archetype: "test" };
    expect(includeNode(EMPTY_PIN_SET, "subject")(asset)).toBe(true);
    const hidden = { showAssets: false, showTests: false };
    expect(includeNode(EMPTY_PIN_SET, "subject", hidden)(asset)).toBe(false);
    expect(includeNode(EMPTY_PIN_SET, "subject", hidden)(test)).toBe(false);
    expect(includeNode(addPin(EMPTY_PIN_SET, asset.id, "*"), "subject", hidden)(asset)).toBe(true);
    expect(includeNode(EMPTY_PIN_SET, test.id, hidden)(test)).toBe(true);
  });

  it("re-solves the same ordered branches from a fresh scene and prices all three shape signals", () => {
    const nodes = [node("a/x.ts"), node("a/y.ts")];
    const graph: ExplorerGraphPayload = { nodes, links: [{ source: "a/y.ts", target: "a/x.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" }], stats: { nodes: 2, links: 1, references: 1, dependenciesOutsideScan: 0 } };
    const run: ScopeRun = { bundle: "repository", base: "/", scopeName: "pair", subject: nodes[0].id, scope: nodes.map(file => file.id) };
    const capture = {} as Capture;
    const config = { ...baselineConfig(), orderStarts: 0, membraneEvenness: 0, membraneSimplicity: 50, rowLevelness: 0, crossingCost: 0, heightCost: 0, widthCost: 0 };
    const initial = evaluate(capture, graph, run, config);
    expect(initial.signals.steps).toBeGreaterThan(0);
    // The page's price: the placement, the shape's costs, and the ranking's two terms, here y's wire to x across the gap.
    const ranking = horizontalWire(initial.scene, initial.branches) + config.returnCost * returningLinks(initial.branches);
    expect(ranking).toBeGreaterThan(0);
    expect(initial.starts[0].score).toBe(initial.signals.placementCost + 50 * initial.signals.steps + ranking);
    expect(initial.alignments).toEqual([]);
    const before = initial.scene.boxes.map(box => box.segments.map(segment => ({ ...segment })));
    const candidates = alignmentCandidates(initial.scene);
    const trial = evaluateAlignment(initial, capture, run, candidates[0]);
    expect(trial.branches).toBe(initial.branches);
    expect(trial.scene).not.toBe(initial.scene);
    expect(initial.scene.boxes.map(box => box.segments)).toEqual(before);
    expect(trial.alignments).toEqual(candidates[0]);
    expect(trial.signals.steps).toBeLessThan(initial.signals.steps);
    expect(trial.scene.placement.optimal).toBe(true);
    expect(trial.starts[0].signals).toMatchObject({ churn: 0, unevenness: trial.signals.unevenness, steps: trial.signals.steps, unlevel: trial.signals.unlevel });
    expect(trial.starts[0].score).toBe(trial.signals.placementCost + 50 * trial.signals.steps + ranking);
    const priced = { ...initial, config: { ...config, membraneEvenness: 2, rowLevelness: 3 } };
    const repriced = evaluateAlignment(priced, capture, run, candidates[0]);
    expect(repriced.starts[0].score).toBe(repriced.signals.placementCost + 50 * repriced.signals.steps + 2 * repriced.signals.unevenness + 3 * repriced.signals.unlevel + ranking);
  });

  it("interleaves seed and alignment trials and exports the final geometry and every decision", () => {
    const nodes = [node("a/x.ts"), node("a/y.ts")];
    const graph: ExplorerGraphPayload = { nodes, links: [{ source: "a/y.ts", target: "a/x.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" }], stats: { nodes: 2, links: 1, references: 1, dependenciesOutsideScan: 0 } };
    const run: ScopeRun = { bundle: "repository", base: "/", scopeName: "pair", subject: nodes[0].id, scope: nodes.map(file => file.id) };
    const capture = { capturedAt: "2026-10-13" } as Capture;
    const config = { ...baselineConfig(), orderStarts: 0, membraneEvenness: 0, membraneSimplicity: 50, rowLevelness: 0, crossingCost: 0, heightCost: 0, widthCost: 0 };
    const settings = { searchStarts: 3, searchPatience: 2, churnCost: 0 };
    mockRouteScene.mockClear();
    const result = refine(capture, graph, run, config, settings);
    expect(result.trials.slice(0, 3).map(trial => trial.kind)).toEqual(["alignment", "seed", "alignment"]);
    expect(result.alignmentAdopted).toBeGreaterThan(0);
    // Only `initial` and the winning `final` picture are routed; discarded intermediate trials are not.
    expect(mockRouteScene).toHaveBeenCalledTimes(2);
    const finalizedFromScratch = finalizeEvaluation(
      placeBranches(result.initial, capture, run, result.final.branches, result.final.start, result.final.alignments),
      capture
    );
    expect({ ...result.final, ms: 0 }).toEqual({ ...finalizedFromScratch, ms: 0 });
    expect(result.state.status).toBe("settled");
    expect(result.state.tried).toBe(2);
    expect(result.final.signals.steps).toBe(0);
    expect(result.final.scene.placement.optimal).toBe(true);
    expect(result.final.branches.columns.map(column => column.map(file => file.id))).toEqual([["a/x.ts"], ["a/y.ts"]]);
    // The command reports the price the page reports of the picture it leaves, the ranking's two terms included
    // (2026-11-16): no steps are left, so it is the vertical placement and y's wire to x across the gap.
    expect(result.state.shown).toBe(result.final.signals.placementCost + horizontalWire(result.final.scene, result.final.branches));
    expect(JSON.parse(refinementJson(result, run, capture))).toMatchObject({
      settings, trials: result.trials, state: result.state,
      final: { start: result.final.start, signals: { steps: 0 }, tops: Object.fromEntries(result.final.scene.tops) }
    });
    expect(refine(capture, graph, run, config, settings).trials).toEqual(result.trials);

    for (const stopped of [{ ...settings, searchStarts: 0 }, { ...settings, searchPatience: 0 }]) {
      mockRouteScene.mockClear();
      const unchanged = refine(capture, graph, run, config, stopped);
      expect(unchanged.trials).toEqual([]);
      expect(unchanged.final).toBe(unchanged.initial);
      expect(mockRouteScene).toHaveBeenCalledTimes(1);
    }
    expect(refine(capture, graph, run, { ...config, orderSeed: 2 }, settings).trials).toEqual([]);
    // Least Gain judged as the page judges it (2026-11-30): none is the search as above, and a share refuses a better
    // picture that gains less than it, and adopts only what gains at least as much.
    expect(refine(capture, graph, run, config, { ...settings, searchLeastGain: 0 }).trials).toEqual(result.trials);
    // Just above the smallest share any adoption above gained, so that at least that adoption is refused.
    const least = 100 * Math.min(...result.trials.filter(trial => trial.adopted).map(trial => trial.gain / (trial.score + trial.gain))) * 1.001;
    mockRouteScene.mockClear();
    const strict = refine(capture, graph, run, config, { ...settings, searchLeastGain: least });
    expect(strict.final).toBe(strict.initial);
    expect(mockRouteScene).toHaveBeenCalledTimes(1);
    expect(strict.trials.some(trial => trial.gain > 0 && !trial.adopted), "a better picture gaining less than the least is refused").toBe(true);
    expect(strict.trials.filter(trial => trial.adopted).every(trial => trial.gain >= (least / 100) * (trial.score + trial.gain))).toBe(true);
    const free = refine(capture, graph, run, { ...config, membraneSimplicity: 0 }, settings);
    expect(free.trials.every(trial => trial.kind === "seed")).toBe(true);
    expect(free.alignmentTried).toBe(0);
  });
});
