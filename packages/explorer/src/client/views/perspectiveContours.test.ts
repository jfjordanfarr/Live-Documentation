/** Check the reversible change of shape independently of the canvas and WebGL renderers. */
import { describe, expect, it } from "vitest";

import type { MembraneGroup } from "./forceGraphMembraneSdf";
import { contourPhases, movingContours, planContours } from "./perspectiveContours";
import { perspectivePhases, type TransitionPoint } from "./perspectiveGeometry";

const frame = { left: 0, top: 0, right: 320, bottom: 240 };
const sphere = (id: string, x: number, y: number) => ({ id, x, y, radius: 9, z: 0, corners: [] });
const nodes = [sphere("a", 60, 80), sphere("b", 60, 170), sphere("c", 252, 125)];
const cards = new Map(nodes.map(file => [file.id, { file, directory: file.id === "c" ? "right" : "left" }]));
const two: MembraneGroup = { id: "two", nodes: nodes.slice(0, 2), edges: [{ a: 0, b: 1, refCount: 3 }], alphaMemberIds: [] };
const three: MembraneGroup = { ...two, nodes, edges: [...two.edges, { a: 1, b: 2, refCount: 2 }] };
const rectangle = (left: number, right: number) => [
  { x: left, y: 38 }, { x: right, y: 38 }, { x: right, y: 196 }, { x: left, y: 196 }
];
const targets = new Map([
  ["left", { outline: rectangle(18, 116), opacity: 0 }],
  ["right", { outline: rectangle(186, 294).reverse(), opacity: 0 }]
]);

function draw(plan: ReturnType<typeof planContours>, t: number, folders = targets) {
  const layers: Array<{ loops: TransitionPoint[][]; opacity: number }> = [];
  movingContours(plan, new Map(nodes.map(file => [file.id, file])), folders, frame, t,
    perspectivePhases(1 - t).fold, (loops, opacity) => layers.push({ loops, opacity }));
  return layers;
}

describe("Flow Tunnels unfolding into Directory Contours", () => {
  it("keeps a rim through the split, leaves siblings together and hands over both exact outlines", () => {
    const plan = planContours([three], cards);
    expect([...plan.bridges.values()]).toEqual([2]);
    expect(draw(plan, .2)[0].loops).toHaveLength(1);
    expect(draw(plan, .5).map(layer => layer.loops.length)).toEqual([1, 1]);
    expect(draw(plan, .85).flatMap(layer => layer.loops)).toEqual([...targets.values()].map(t => t.outline));
    for (let i = 0; i <= 84; i++) {
      const layers = draw(plan, i / 84);
      const loops = layers.filter(layer => layer.opacity > .45).flatMap(layer => layer.loops);
      expect(loops.length).toBeGreaterThan(0);
      expect(loops.flat().every(p => Number.isFinite(p.x + p.y))).toBe(true);
    }
    expect(draw(plan, 1, new Map([...targets].map(([id, folder]) => [id, { ...folder, opacity: 1 }])))).toEqual([]);
    expect(contourPhases(.45).wash).toBeGreaterThan(.9);
    for (const t of [0, .96, 1]) expect(contourPhases(t).wash).toBe(0);
  });

  it("does not connect two components that happen to share the same folder, then draws that folder once", () => {
    const a = { ...two, nodes: [nodes[0], sphere("missing", 98, 123)] };
    const b = { ...two, nodes: [nodes[1], sphere("unmatched", 95, 177)] };
    const plan = planContours([a, b], cards);
    expect(plan.bridges.size).toBe(0);
    expect(draw(plan, .2)).toHaveLength(2);
    expect(draw(plan, .5)[0].loops).toHaveLength(2);
    expect(draw(plan, .85)).toEqual([{ loops: [rectangle(18, 116)], opacity: 1 }]);
  });

  it("fades loose files with the unfolding cards and never invents a folder, seam or tunnel", () => {
    const loose = new Map([...cards].map(([id, card]) => [id, { ...card, directory: "" }] as const));
    const root = planContours([two], loose);
    expect(root.bridges.size).toBe(0);
    expect(draw(root, .5)[0].loops).toHaveLength(2);
    expect(draw(root, .8)).toHaveLength(0);
    expect(draw(planContours([], cards), .5)).toHaveLength(0);
    expect(draw(planContours([three], new Map()), .5)).toHaveLength(0);
  });
});
