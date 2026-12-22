import { describe, expect, it } from "vitest";

import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../shared/types";
import { addPin, EMPTY_PIN_SET } from "../pin-state";
import { boxKeyOf, easeInOutCubic, gapBetween, scenePose, tweenPose, type Pose, type PosedItem } from "./branch-motion";
import { DEFAULT_SCENE_TUNING, hostOf, layoutScene, planBranches, type SceneMeasurer } from "./branch-scene";
import { buildBranches } from "./branches";

function node(id: string, symbols: string[] = ["value"]): ExplorerNodePayload {
  return { id, name: id.slice(id.lastIndexOf("/") + 1), codePath: id, codeRelativePath: id,
    archetype: "implementation", dependencies: [], dependents: [], missingDependencies: [], publicSymbols: symbols };
}

// Three files in two directories: y uses x beside it, z uses y, and z uses x two columns away, so a lane threads column 1.
const files = [node("a/x.ts"), node("a/y.ts"), node("b/z.ts")];
const links = [
  { source: "a/y.ts", target: "a/x.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const },
  { source: "b/z.ts", target: "a/y.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const },
  { source: "b/z.ts", target: "a/x.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const }
];
const graph: ExplorerGraphPayload = { nodes: files, links, stats: { nodes: 3, links: 3, references: 3, dependenciesOutsideScan: 0 } };
const pins = files.reduce((set, file) => addPin(set, file.id, "*"), EMPTY_PIN_SET);
const branches = buildBranches(files[0], graph, pins, () => true);

/** A page that answers with fixed sizes: every card 100 tall with its pin at 40, every label 14 tall. */
const measurer: SceneMeasurer = {
  widths: () => new Map(files.map(file => [file.id, 200])),
  measure: (cardWidths, labelWidths) => ({
    heights: new Map([...cardWidths.keys()].map(id => [id, 100])),
    pin: () => 40,
    labelHeights: new Map([...labelWidths.keys()].map(key => [key, 14]))
  })
};

const scene = layoutScene(planBranches(branches), branches, measurer, DEFAULT_SCENE_TUNING);

describe("the picture's pose", () => {
  it("names every element by what it is, and places each where the scene stands it", () => {
    const pose = scenePose(scene);
    expect([...pose.boxes.keys()].sort()).toEqual(["directory\0a", "directory\0b", `lane\0${[...scene.lanes.keys()][0]}`, "root"].sort());
    expect([...pose.items.keys()].sort()).toEqual(["a/x.ts", "a/y.ts", "b/z.ts"]);
    for (const item of scene.items.values()) {
      const posed = pose.items.get(item.id)!;
      expect(posed.left).toBe(scene.lefts[item.column] + item.inset);
      expect(posed.top).toBe(scene.tops.get(item.id));
      expect(posed.width).toBe(scene.widths[item.column] - 2 * item.inset);
      expect(posed.host).toBe(boxKeyOf(hostOf(item.box)));
    }
    const a = pose.boxes.get("directory\0a")!;
    expect(a.host).toBe("root");
    expect(a.segments.map(segment => segment.column)).toEqual([0, 1]);
    expect(pose.boxes.get("root")!.host).toBeNull();
    expect(pose.pictureWidth).toBe(scene.pictureWidth);
    expect(pose.pictureHeight).toBe(scene.pictureHeight);
    // A directory's loose files are their directory's element, so their key is its.
    for (const box of scene.boxes) if (box.kind === "files") expect(boxKeyOf(box)).toBe(boxKeyOf(box.parent!));
  });

  const from: Pose = {
    items: new Map([
      ["kept", { id: "kept", host: "root", left: 0, top: 100, width: 200, height: 60 }],
      ["gone", { id: "gone", host: "root", left: 0, top: 300, width: 200, height: 60 }]
    ]),
    boxes: new Map([
      ["root", { key: "root", kind: "root", directory: "", host: null, inset: 0, stripColumns: 1, left: 0, top: 0, right: 500, bottom: 400, segments: [{ column: 0, left: 0, right: 500, top: 0, bottom: 400 }] }],
      ["directory\0a", { key: "directory\0a", kind: "directory", directory: "a", host: "root", inset: 13, stripColumns: 1, left: 0, top: 80, right: 220, bottom: 220, segments: [{ column: 0, left: 0, right: 220, top: 80, bottom: 220 }] }]
    ]),
    pictureWidth: 500, pictureHeight: 400
  };
  const to: Pose = {
    items: new Map([
      ["kept", { id: "kept", host: "directory\0a", left: 20, top: 200, width: 240, height: 60 }],
      ["new", { id: "new", host: "root", left: 300, top: 50, width: 200, height: 60 }]
    ]),
    boxes: new Map([
      ["root", { key: "root", kind: "root", directory: "", host: null, inset: 0, stripColumns: 1, left: 0, top: 0, right: 700, bottom: 600, segments: [{ column: 0, left: 0, right: 700, top: 0, bottom: 600 }] }],
      ["directory\0a", { key: "directory\0a", kind: "directory", directory: "a", host: "root", inset: 13, stripColumns: 1, left: 0, top: 180, right: 280, bottom: 340, segments: [{ column: 0, left: 0, right: 280, top: 180, bottom: 340 }] }],
      ["directory\0b", { key: "directory\0b", kind: "directory", directory: "b", host: "root", inset: 13, stripColumns: 1, left: 300, top: 0, right: 520, bottom: 120, segments: [{ column: 1, left: 300, right: 520, top: 0, bottom: 120 }] }]
    ]),
    pictureWidth: 700, pictureHeight: 600
  };

  it("moves a kept element along the line between its places, stands a new one at its place, and leaves out what is gone", () => {
    const half = tweenPose(from, to, 0.5);
    expect([...half.items.keys()].sort()).toEqual(["kept", "new"]);
    expect(half.items.get("kept")).toEqual({ id: "kept", host: "directory\0a", left: 10, top: 150, width: 220, height: 60 });
    expect(half.items.get("new")).toEqual(to.items.get("new"));
    const a = half.boxes.get("directory\0a")!;
    expect([a.left, a.top, a.right, a.bottom]).toEqual([0, 130, 250, 280]);
    expect(a.segments).toEqual([{ column: 0, left: 0, right: 250, top: 130, bottom: 280 }]);
    expect(half.boxes.get("directory\0b")).toEqual(to.boxes.get("directory\0b"));
    expect(half.pictureWidth).toBe(600);
    expect(half.pictureHeight).toBe(500);
  });

  it("is the previous pose's places at the start and the next pose itself at the end, or with no previous pose", () => {
    const start = tweenPose(from, to, 0);
    expect(start.items.get("kept")).toMatchObject({ left: 0, top: 100, width: 200, host: "directory\0a" });
    expect(start.boxes.get("directory\0a")).toMatchObject({ top: 80, bottom: 220 });
    expect(tweenPose(from, to, 1)).toBe(to);
    expect(tweenPose(from, to, 1.5)).toBe(to);
    expect(tweenPose(null, to, 0.3)).toBe(to);
  });

  it("keeps the leading corner with its card as a folder gains or loses columns and changes rank", () => {
    const grown: Pose = { ...to, boxes: new Map(to.boxes) };
    const key = "directory\0a";
    grown.boxes.set(key, { ...to.boxes.get(key)!, right: 520, top: 20, segments: [
      { column: 2, left: 0, right: 280, top: 180, bottom: 340 },
      { column: 3, left: 300, right: 520, top: 20, bottom: 230 }
    ] });
    // The camera takes its anchor from the first frame. A jump there persists after the move finishes.
    for (const [start, end] of [[from, grown], [grown, from]]) {
      expect(tweenPose(start, end, 0).boxes.get(key)!.segments).toEqual(start.boxes.get(key)!.segments);
      for (const t of [0.01, 0.25, 0.5, 0.75, 0.99]) {
        const pose = tweenPose(start, end, t);
        const box = pose.boxes.get(key)!;
        const [first, second] = box.segments;
        expect(first.top).toBeCloseTo(pose.items.get("kept")!.top - 20);
        expect(first.right).toBeLessThan(second.left);
        expect(second.right).toBeCloseTo(box.right);
        expect(second.bottom).toBeGreaterThan(first.top);
        expect(second.top).toBeLessThan(first.bottom);
      }
    }
  });

  it("moves a folder with its contents when the same columns shift to a different rank", () => {
    const shifted: Pose = { ...to, boxes: new Map(to.boxes) };
    const key = "directory\0a";
    const box = to.boxes.get(key)!;
    shifted.boxes.set(key, { ...box, segments: [{ ...box.segments[0], column: 4 }] });
    expect(tweenPose(from, shifted, 0.5).boxes.get(key)!.segments[0].top).toBe(130);
  });

  it("keeps a new first card beneath its folder name as a single column grows into several", () => {
    const key = "directory\0a";
    const grown: Pose = { ...to, boxes: new Map(to.boxes), items: new Map(to.items) };
    grown.boxes.set(key, { ...to.boxes.get(key)!, left: 50, right: 520, segments: [
      { column: 1, left: 50, right: 280, top: 180, bottom: 340 },
      { column: 2, left: 300, right: 520, top: 180, bottom: 340 }
    ] });
    grown.items.set("new", { id: "new", host: key, left: 65, top: 240, width: 200, height: 60 });
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const pose = tweenPose(from, grown, t);
      const first = pose.boxes.get(key)!.segments[0];
      expect(pose.items.get("new")!).toMatchObject({ left: first.left + 15, top: first.top + 60 });
    }
  });

  it("measures the clear distance between two items, along an axis or across a corner", () => {
    const item = (left: number, top: number): PosedItem => ({ id: `${left} ${top}`, host: "root", left, top, width: 100, height: 50 });
    expect(gapBetween(item(0, 0), item(60, 20))).toBe(0);
    expect(gapBetween(item(0, 0), item(140, 10))).toBe(40);
    expect(gapBetween(item(140, 10), item(0, 0))).toBe(40);
    expect(gapBetween(item(0, 0), item(130, 90))).toBe(50);
  });

  it("eases in and out: still at both ends, fastest in the middle, symmetric", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(0.25) + easeInOutCubic(0.75)).toBeCloseTo(1, 10);
    expect(easeInOutCubic(0.1)).toBeLessThan(0.1);
    expect(easeInOutCubic(0.9)).toBeGreaterThan(0.9);
    expect(easeInOutCubic(-1)).toBe(0);
    expect(easeInOutCubic(2)).toBe(1);
  });
});

describe("a directory opening and closing in place", () => {
  const box: Pose = {
    items: new Map([["a/b", { id: "a/b", host: "directory\0a", left: 40, top: 100, width: 160, height: 50 }]]),
    boxes: new Map([
      ["root", { key: "root", kind: "root", directory: "", host: null, inset: 0, stripColumns: 1, left: 0, top: 0, right: 500, bottom: 400, segments: [{ column: 0, left: 0, right: 500, top: 0, bottom: 400 }] }],
      ["directory\0a", { key: "directory\0a", kind: "directory", directory: "a", host: "root", inset: 13, stripColumns: 1, left: 0, top: 80, right: 220, bottom: 220, segments: [{ column: 0, left: 0, right: 220, top: 80, bottom: 220 }] }]
    ]),
    pictureWidth: 500, pictureHeight: 400
  };
  const membrane: Pose = {
    items: new Map([["a/b/x.ts", { id: "a/b/x.ts", host: "directory\0a/b", left: 60, top: 140, width: 300, height: 80 }]]),
    boxes: new Map([
      ...box.boxes,
      ["directory\0a/b", { key: "directory\0a/b", kind: "directory", directory: "a/b", host: "directory\0a", inset: 13, stripColumns: 1, left: 40, top: 100, right: 400, bottom: 300, segments: [{ column: 0, left: 40, right: 200, top: 100, bottom: 300 }, { column: 1, left: 240, right: 400, top: 120, bottom: 280 }] }]
    ]),
    pictureWidth: 500, pictureHeight: 400
  };

  it("grows the membrane from the rectangle of the closed box that stood for it", () => {
    const start = tweenPose(box, membrane, 0);
    expect(start.boxes.get("directory\0a/b")).toMatchObject({ left: 40, top: 100, right: 200, bottom: 150 });
    expect(start.boxes.get("directory\0a/b")!.segments).toEqual([
      { column: 0, left: 40, right: 200, top: 100, bottom: 150 }, { column: 1, left: 40, right: 200, top: 100, bottom: 150 }
    ]);
    const half = tweenPose(box, membrane, 0.5);
    expect(half.boxes.get("directory\0a/b")).toMatchObject({ left: 40, top: 100, right: 300, bottom: 225 });
    expect(half.boxes.get("directory\0a/b")!.segments[1]).toEqual({ column: 1, left: 140, right: 300, top: 110, bottom: 215 });
    // The card inside is new to the picture and stands at its place throughout.
    expect(half.items.get("a/b/x.ts")).toEqual(membrane.items.get("a/b/x.ts"));
  });

  it("shrinks the box from the rectangle of the membrane it closes", () => {
    const start = tweenPose(membrane, box, 0);
    expect(start.items.get("a/b")).toMatchObject({ left: 40, top: 100, width: 360 });
    const half = tweenPose(membrane, box, 0.5);
    expect(half.items.get("a/b")).toMatchObject({ left: 40, top: 100, width: 260 });
    expect(half.boxes.has("directory\0a/b")).toBe(false);
  });
});
