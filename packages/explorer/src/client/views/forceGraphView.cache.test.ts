/**
 * Unit tests for 3D Local Map packed-shape cache keys (`bodyPackingInputs`),
 * ensuring collision gap and internal Flow edge weights invalidate stale shells.
 */
import { describe, expect, it } from "vitest";

import { getDefaultTuning } from "../persistence/local-storage";
import type { SpatialGraphData, SpatialGraphNode } from "./forceGraphData";
import { bodyShape } from "./forceGraphShells";
import { bodyPackingInputs } from "./forceGraphView";

const tuning = getDefaultTuning().forceGraph;
const byId = new Map<string, SpatialGraphNode>(["a", "b", "c", "d"].map(id => [id, {
  id, name: id, codePath: id, codeRelativePath: id, archetype: "implementation",
  publicSymbols: [], dependencies: [], dependents: [], missingDependencies: []
}]));
const bond = (source: string, target: string, count: number): SpatialGraphData["links"][number] =>
  ({ source, target, count, kind: "dependency", forward: count, backward: 0 });
const level = () => 0;

describe("packed shape reuse", () => {
  const plans = [{ id: "left", files: ["a", "b"] }, { id: "right", files: ["c", "d"] }];
  it.each([true, false])("rebuilds the same balls at the new collision gap (Flow %s)", flow => {
    const cache = new Map<string, ReturnType<typeof bodyShape>>();
    const load = (collisionGap: number) => {
      const settings = { ...tuning, collisionGap };
      const [body] = bodyPackingInputs(plans, byId, [], settings, flow ? level : undefined);
      if (!cache.has(body.key)) cache.set(body.key, bodyShape(body.id, body.files, settings));
      return cache.get(body.key)!;
    };
    const initial = load(8);
    expect(initial.radius).toBeCloseTo(16);
    expect(load(20).radius).toBeCloseTo(28);
    expect(load(8)).toBe(initial);
  });

  it("updates the bond actually used by the skin and keeps unrelated bodies", () => {
    const load = (n: number) => bodyPackingInputs(plans, byId, [bond("a", "b", n), bond("c", "d", 3)], tuning, level);
    const [first, other] = load(1);
    const [changed, same] = load(7);
    expect(changed.key).not.toBe(first.key);
    expect(other.key).toBe(same.key);
    expect(bodyShape(changed.id, changed.files, tuning, undefined, undefined, level, changed.edges)
      .outlineEdges?.map(edge => edge.refCount)).toEqual([7]);
  });

  it("distinguishes a rewire with unchanged total weight and identical members", () => {
    const key = (to: string) => bodyPackingInputs([{ id: "one", files: ["a", "b", "c"] }],
      byId, [bond("a", to, 4)], tuning, level)[0].key;
    expect(key("b")).not.toBe(key("c"));
  });

  it("ignores external links, citations and Structure references", () => {
    const links = [bond("b", "c", 2), { ...bond("a", "b", 5), kind: "related-doc" as const }];
    expect(bodyPackingInputs(plans, byId, links, tuning, level)).toEqual(bodyPackingInputs(plans, byId, [], tuning, level));
    expect(bodyPackingInputs(plans, byId, [bond("a", "b", 2)], tuning)).toEqual(bodyPackingInputs(plans, byId, [], tuning));
  });
});
