/** Check that a folder's skin and its outline are one shape all the way, independently of the canvas and WebGL renderers. */
import { describe, expect, it } from "vitest";

import { groupFieldParams, type MembraneGroup } from "./forceGraphMembraneSdf";
import { flattened, folderShapes, movingContours, type FolderShape } from "./perspectiveContours";
import { perspectivePhases, type TransitionPoint } from "./perspectiveGeometry";

const frame = { left: 0, top: 0, right: 320, bottom: 240 };
const ball = (id: string, x: number, y: number) => ({ id, x, y, z: 0, radius: 9 });
const nodes = [ball("left/a", 60, 80), ball("left/b", 60, 170), ball("right/c", 252, 125), ball("shell:left", 90, 120)];
const left: MembraneGroup = { id: "folder:left", directoryPath: "left", nodes: nodes.slice(0, 2), edges: [{ a: 0, b: 1 }], alphaMemberIds: [] };
const outline = [{ x: 18, y: 38 }, { x: 116, y: 38 }, { x: 116, y: 196 }, { x: 18, y: 196 }];
const targets = new Map([["left", { outline, opacity: 0 }]]);
const things = new Map(nodes.map(node => [node.id, { x: node.x, y: node.y, corners: [] }]));
const drawnAsWide = (): number => 9;

function draw(shapes: readonly FolderShape[], t: number, folders: ReadonlyMap<string, { outline: TransitionPoint[]; opacity: number }> = targets) {
  const layers: Array<{ loops: TransitionPoint[][]; opacity: number }> = [];
  const { fold, move } = perspectivePhases(1 - t);
  movingContours(shapes, things, folders, frame, t, fold, move, (loops, opacity) => layers.push({ loops, opacity }));
  return layers;
}
const across = (loops: TransitionPoint[][]): number => Math.max(...loops.flat().map(({ x }) => x)) - Math.min(...loops.flat().map(({ x }) => x));

describe("a folder's skin becoming its outline", () => {
  it("is one shape at every moment, from the skin round the balls to the very outline", () => {
    const shapes = folderShapes([left], drawnAsWide);
    for (let i = 0; i <= 60; i++) {
      const layers = draw(shapes, i / 60);
      expect(layers).toHaveLength(1);
      expect(layers[0].loops, `at ${i / 60}`).toHaveLength(1);
      expect(layers[0].loops.flat().every(({ x, y }) => Number.isFinite(x + y))).toBe(true);
    }
    // In the room it stands off each ball as far as the skin there does.
    const { padOf, k } = groupFieldParams(left.nodes), stands = 9 + padOf({ radius: 9 }), drawn = across(draw(shapes, 0)[0].loops) / 2;
    expect(drawn).toBeGreaterThan(stands - 1);
    expect(drawn).toBeLessThan(stands + .25 * k);
    expect(flattened(.84)).toBe(1);
    expect(draw(shapes, .84)).toEqual([{ loops: [outline], opacity: 1 }]);
    // Where the plan draws the outline itself, nothing is drawn over it.
    expect(draw(shapes, 1, new Map([["left", { outline, opacity: 1 }]]))).toEqual([]);
  });

  it("goes as the cards open where the plan has no outline for it", () => {
    const shapes = folderShapes([left], drawnAsWide);
    expect(draw(shapes, .2, new Map())[0].opacity).toBe(1);
    expect(draw(shapes, .8, new Map())).toEqual([]);
  });

  it("makes the closed rest of a folder on the way, of the files that have cards", () => {
    const whole: MembraneGroup = { ...left, nodes: [nodes[0], nodes[3]] };
    const [shape] = folderShapes([whole], drawnAsWide, id => id === "shell:left" ? ["left/b"] : []);
    expect(shape.members.map(({ id, gathers }) => [id, gathers])).toEqual([["left/a", undefined], ["shell:left", true], ["left/b", undefined]]);
    expect(shape.ties).toEqual([["left/a", "shell:left"], ["shell:left", "left/b"]]);
    // Its file stays inside the one skin before the closed folder is there.
    const [{ loops }] = draw([shape], .5);
    expect(loops).toHaveLength(1);
    expect(Math.max(...loops.flat().map(({ y }) => y))).toBeGreaterThan(170);
  });

  it("draws only what the room was seen to hold", () => {
    expect(folderShapes([left], () => undefined)).toEqual([]);
    expect(folderShapes([left], id => id === "left/a" ? 9 : undefined)[0]).toMatchObject({ members: [{ id: "left/a" }], ties: [] });
    expect(folderShapes([{ ...left, directoryPath: undefined }], drawnAsWide)).toEqual([]);
  });
});
