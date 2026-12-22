import { describe, expect, it } from "vitest";

import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../shared/types";
import { addPin, EMPTY_PIN_SET } from "../pin-state";
import { placementCost } from "./branch-placement";
import { BAND_BORDER, DEFAULT_SCENE_TUNING, hostOf, layoutScene, planBranches, rowItemsOf, sceneDifferences, SLOT_LINE, type SceneMeasurer } from "./branch-scene";
import { shapeSignalsOf } from "./branch-shape";
import { buildBranches } from "./branches";

function node(id: string, symbols: string[] = ["value"], archetype = "implementation"): ExplorerNodePayload {
  return { id, name: id.slice(id.lastIndexOf("/") + 1), codePath: id, codeRelativePath: id,
    archetype, dependencies: [], dependents: [], missingDependencies: [], publicSymbols: symbols };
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

/** What the measurer was asked, call by call. */
interface Seen { widths: Map<string, number>[]; cards: Map<string, number>[]; labels: Map<string, number>[] }

/** A page that answers with fixed sizes: every card 100 tall, its pins at 40 and its internals at 80, every label 14 tall. */
function measurer(natural: Record<string, number>, seen: Seen): SceneMeasurer {
  return {
    widths(cap) {
      const widths = new Map(Object.entries(natural).map(([id, width]) => [id, cap === null ? width : Math.min(width, cap)]));
      seen.widths.push(widths);
      return widths;
    },
    measure(cardWidths, labelWidths) {
      seen.cards.push(new Map(cardWidths));
      seen.labels.push(new Map(labelWidths));
      return {
        heights: new Map([...cardWidths.keys()].map(id => [id, 100])),
        pin: (_id, direction, symbol) => (symbol === "value" ? 40 : direction === "inbound" ? 80 : 50),
        labelHeights: new Map([...labelWidths.keys()].map(key => [key, 14]))
      };
    }
  };
}

describe("the Local Map's scene", () => {
  it("plans a box per directory with its cards, and a lane where a reference skips a column", () => {
    const plan = planBranches(branches);
    expect(plan.root.kind).toBe("root");
    expect(plan.columnCount).toBe(3);
    const directories = plan.boxes.filter(box => box.kind === "directory").map(box => box.directory).sort();
    expect(directories).toEqual(["a", "b"]);
    expect([...plan.items.values()].map(item => [item.id, item.column])).toEqual([["a/x.ts", 0], ["a/y.ts", 1], ["b/z.ts", 2]]);
    // Every card stands inside a drawn directory, so its inset is the padding and the border.
    for (const item of plan.items.values()) expect(item.inset).toBe(DEFAULT_SCENE_TUNING.bandPadding + BAND_BORDER);
    expect(plan.lanes.size).toBe(1);
    const [lane] = plan.lanes.values();
    expect(lane.kind).toBe("lane");
    expect(lane.minColumn).toBe(1);
    expect(lane.slots).toHaveLength(1);
    expect(lane.directory).toBe("a");
    // The column's stack holds the card and the lane; the lane's element sits in its directory's, and so do the cards'.
    expect(plan.columns[1]).toHaveLength(2);
    expect(hostOf(lane)).toBe(lane);
    expect(lane.anchor?.kind).toBe("directory");
    expect(hostOf(plan.items.get("a/x.ts")!.box).directory).toBe("a");
  });

  it("stands the scan root's folded-files line above everything, at the left edge, a band's room below it", () => {
    // A pinned file in lib/ with two root-level users folded by the hub limit: root has no handle of its own so its folded cells stand at plan.head.
    const top = [node("lib/hub.ts"), node("lib/a.ts"), node("lib/b.ts"), node("top1.ts"), node("top2.ts")];
    const topGraph: ExplorerGraphPayload = {
      nodes: top,
      links: ["lib/a.ts", "lib/b.ts", "top1.ts", "top2.ts"].map(source => ({
        source, target: "lib/hub.ts", sourceSymbol: "value", targetSymbol: "value", kind: "import"
      })),
      stats: { nodes: 5, links: 4, references: 4, dependenciesOutsideScan: 0 }
    };
    const folded = buildBranches(null, topGraph, addPin(EMPTY_PIN_SET, "lib/hub.ts", "*"), () => true, { hub: { limit: 2 } });
    const plan = planBranches(folded);
    expect(plan.head).toBe("⁣unsupported");
    const head = plan.items.get(plan.head!)!;
    expect(head.column).toBe(0);
    expect(head.box).toBe(plan.root);
    expect(plan.columns[0].at(-1)).toBe(plan.head);
    const scene = layoutScene(plan, folded, measurer(Object.fromEntries([...plan.items.keys()].map(id => [id, 200])), { widths: [], cards: [], labels: [] }), DEFAULT_SCENE_TUNING);
    expect(scene.tops.get(plan.head!)).toBe(0);
    expect(scene.lefts[head.column] + head.inset).toBe(0);
    const below = Math.min(...[...scene.tops].filter(([id]) => id !== plan.head).map(([, top]) => top),
      ...scene.boxes.filter(box => box.kind === "directory").map(box => box.top));
    expect(below).toBe(100 + DEFAULT_SCENE_TUNING.bandGap);
    // Without hub folding, there is no head line.
    expect(planBranches(buildBranches(null, topGraph, addPin(EMPTY_PIN_SET, "lib/hub.ts", "*"), () => true)).head).toBeNull();
  });

  it("lays the columns across by the widest card with its insets, asks the page at those widths, and places down", () => {
    const plan = planBranches(branches);
    const seen: Seen = { widths: [], cards: [], labels: [] };
    const scene = layoutScene(plan, branches, measurer({ "a/x.ts": 300, "a/y.ts": 260, "b/z.ts": 280 }, seen), DEFAULT_SCENE_TUNING);
    const inset = DEFAULT_SCENE_TUNING.bandPadding + BAND_BORDER;
    expect(scene.widths).toEqual([300 + 2 * inset, 260 + 2 * inset, 280 + 2 * inset]);
    expect(scene.lefts).toEqual([0, 326 + 100, 326 + 100 + 286 + 100]);
    expect(scene.pictureWidth).toBe(326 + 100 + 286 + 100 + 306);
    // The page was asked once for widths with no cap, and once for heights at each card's column width less its insets.
    expect(seen.widths).toHaveLength(1);
    expect(seen.cards).toHaveLength(1);
    expect([...seen.cards[0]]).toEqual([["a/x.ts", 300], ["a/y.ts", 260], ["b/z.ts", 280]]);
    // Each drawn directory's label was asked at its leftmost segment's width less the insets.
    const a = plan.boxes.find(box => box.directory === "a")!;
    expect(seen.labels[0].get(a.key)).toBe(326 - 2 * inset);
    expect(a.insetTop).toBe(inset + 14);
    // The segments hug the column; the cards stand inside them by the inset, below the label's room.
    expect(a.segments.map(segment => [segment.left, segment.right])).toEqual([[0, 326], [426, 426 + 286]]);
    const x = scene.tops.get("a/x.ts")!;
    expect(x).toBeGreaterThanOrEqual(a.segments[0].top + a.insetTop);
    expect(a.segments[0].bottom).toBeGreaterThanOrEqual(x + 100 + inset);
    // Four wires: y from x, z from y, and z from x in two pieces through the lane's slot at its middle line.
    expect(scene.wires).toHaveLength(4);
    expect(scene.wires.filter(wire => wire.to.offset === SLOT_LINE || wire.from.offset === SLOT_LINE)).toHaveLength(2);
    const [laneKey, lines] = [...scene.slotLines][0];
    expect(plan.lanes.has(laneKey)).toBe(true);
    expect(lines).toEqual([6 + SLOT_LINE]);
    // The positions the scene publishes, the cards' tops and the lanes' slot lines alike, give back the placement's own
    // cost: the slot wires carry cost here, since the lane stands above y in its column while its slot wants x's pin.
    const published = new Map(scene.tops);
    for (const [key, lines] of scene.slotLines) {
      const box = plan.lanes.get(key)!;
      lines.forEach((line, i) => published.set(box.slots![i], box.top + line - SLOT_LINE));
    }
    expect(placementCost(scene.wires, published)).toBe(scene.placement.cost);
    expect(scene.placement.optimal).toBe(true);
    let lowest = 0;
    for (const [id, top] of scene.tops) lowest = Math.max(lowest, top + scene.heights.get(id)!);
    expect(scene.pictureHeight).toBeGreaterThanOrEqual(lowest);
  });

  it("caps the cards' widths through the measurer and takes its gaps and padding from the tuning", () => {
    const plan = planBranches(branches, 20);
    const seen: Seen = { widths: [], cards: [], labels: [] };
    const scene = layoutScene(plan, branches, measurer({ "a/x.ts": 300, "a/y.ts": 260, "b/z.ts": 280 }, seen), { ...DEFAULT_SCENE_TUNING, columnGap: 50, bandPadding: 20, cardMaxWidth: 270 });
    expect([...seen.widths[0].values()]).toEqual([270, 260, 270]);
    expect(scene.widths).toEqual([270 + 42, 260 + 42, 270 + 42]);
    expect(scene.lefts[1]).toBe(312 + 50);
  });

  it("levels a mixed directory's own files without flattening their bucket or claiming its subdirectory's cards", () => {
    const mixedFiles = [node("dir/a.ts"), node("dir/b.ts"), node("dir/sub/c.ts")];
    const mixedGraph: ExplorerGraphPayload = {
      nodes: mixedFiles,
      links: [{ source: "dir/b.ts", target: "dir/a.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" }],
      stats: { nodes: 3, links: 1, references: 1, dependenciesOutsideScan: 0 }
    };
    const mixedPins = mixedFiles.reduce((set, file) => addPin(set, file.id, "*"), EMPTY_PIN_SET);
    const mixed = buildBranches(mixedFiles[0], mixedGraph, mixedPins, () => true);
    const measure: SceneMeasurer = {
      widths: () => new Map(mixedFiles.map(file => [file.id, 200])),
      measure: (cardWidths, labelWidths) => ({
        heights: new Map([...cardWidths.keys()].map(id => [id, 100])),
        pin: (_id, direction) => direction === "outbound" ? 80 : 10,
        labelHeights: new Map([...labelWidths.keys()].map(key => [key, 14]))
      })
    };
    const layout = (levelness: number) => layoutScene(planBranches(mixed), mixed, measure, { ...DEFAULT_SCENE_TUNING, evenness: 0, levelness });
    const free = layout(0), level = layout(100);
    expect(free.tops.get("dir/b.ts")! - free.tops.get("dir/a.ts")!).toBe(70);
    expect(shapeSignalsOf(free, mixed).unlevel).toBe(70);
    expect(free.placement.cost).toBe(0);
    expect(level.tops.get("dir/a.ts")).toBe(level.tops.get("dir/b.ts"));
    expect(shapeSignalsOf(level, mixed).unlevel).toBe(0);
    expect(level.placement.cost).toBe(70);
    expect(level.placement.optimal).toBe(true);
    for (const scene of [free, level]) {
      const directory = scene.boxes.find(box => box.kind === "directory" && box.directory === "dir")!;
      const bucket = scene.items.get("dir/a.ts")!.box;
      const nested = scene.items.get("dir/sub/c.ts")!.box;
      expect(directory.items).toEqual([]);
      expect(bucket.kind).toBe("files");
      expect(bucket.parent).toBe(directory);
      expect(bucket.items).toEqual(["dir/a.ts", "dir/b.ts"]);
      expect(rowItemsOf(directory)).toEqual(["dir/a.ts", "dir/b.ts"]);
      expect(rowItemsOf(nested)).toEqual(["dir/sub/c.ts"]);
      expect(rowItemsOf(bucket)).toEqual([]);
      expect(rowItemsOf(scene.root)).toEqual([]);
    }
  });

  it("finds no difference between two layouts of one start from the same answers, and names every answer that moved", () => {
    const natural = { "a/x.ts": 300, "a/y.ts": 260, "b/z.ts": 280 };
    const fresh = (): Seen => ({ widths: [], cards: [], labels: [] });
    const once = layoutScene(planBranches(branches), branches, measurer(natural, fresh()), DEFAULT_SCENE_TUNING);
    const again = layoutScene(planBranches(branches), branches, measurer(natural, fresh()), DEFAULT_SCENE_TUNING);
    expect(sceneDifferences(once, again)).toEqual([]);
    // One card a pixel taller and one pin a pixel lower: the card's height and the wire at that pin are named.
    const page = measurer(natural, fresh());
    const moved: SceneMeasurer = {
      widths: page.widths,
      measure(cards, labels) {
        const answers = page.measure(cards, labels);
        return {
          ...answers,
          heights: new Map([...answers.heights].map(([id, height]) => [id, id === "b/z.ts" ? height + 1 : height])),
          pin: (id, direction, symbol) => (answers.pin(id, direction, symbol) ?? 0) + (id === "a/y.ts" && direction === "inbound" ? 1 : 0)
        };
      }
    };
    const found = sceneDifferences(once, layoutScene(planBranches(branches), branches, moved, DEFAULT_SCENE_TUNING));
    expect(found.some(line => line.startsWith("height of b/z.ts: 100 against 101"))).toBe(true);
    expect(found.some(line => line.startsWith("wires:") && line.includes("a/y.ts@41"))).toBe(true);
  });

  it("weighs a closed folder's line as the lines around it: once beside a pin's wires, by its count beside pair lines", () => {
    // big/ holds three files that use the pin, closed beside one open user; each of its three connections is in one line.
    const many = ["big/1.ts", "big/2.ts", "big/3.ts"];
    const nodes = [node("p.ts"), node("user.ts"), ...many.map(id => node(id))];
    const uses = [...many, "user.ts"].map(source => ({ source, target: "p.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const }));
    const joined: ExplorerGraphPayload = { nodes, links: uses, stats: { nodes: 5, links: 4, references: 4, dependenciesOutsideScan: 0 } };
    const weights = (options: Parameters<typeof buildBranches>[4]): Map<string, number> => {
      const built = buildBranches(null, joined, addPin(EMPTY_PIN_SET, "p.ts", "*"), () => true, { openDirectories: new Set([""]), hub: { limit: 1 }, ...options });
      const plan = planBranches(built);
      const scene = layoutScene(plan, built, measurer(Object.fromEntries([...plan.items.keys()].map(id => [id, 200])), { widths: [], cards: [], labels: [] }), DEFAULT_SCENE_TUNING);
      return new Map(scene.wires.map(wire => [wire.to.item, wire.weight]));
    };
    expect(weights({ onlyPinned: true })).toEqual(new Map([["user.ts", 1], ["big", 1]]));
    expect(weights({ directoryFlow: true }).get("big")).toBe(3);
  });
});
