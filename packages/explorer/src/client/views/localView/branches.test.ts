import { describe, expect, it } from "vitest";

import { parseLiveDoc, renderLiveDoc, type LiveDoc } from "@live-documentation/engine/live-docs/document";
import { deriveLiveDocGraph } from "@live-documentation/engine/live-docs/graph";


import { explorerGraphOf } from "../../../shared/graph";
import type { ExplorerGraphPayload, ExplorerNodePayload } from "../../../shared/types";
import { withRelatedDocuments } from "../../graph-helpers";
import { fileAllowedByFilters } from "../../types";
import { addPin, EMPTY_PIN_SET, removePin, getVisibleConnections, retainFile } from "../pin-state";
import { arrangeExploration, buildBranches, commonDirectory, directoryIndex, edgeKey, exploreBranches, isClosedDirectory, isRootUnsupported, membraneDirectory, orderExploration, packStructureColumns, placeMembers, rankBranches, repackExploration, UNSUPPORTED_KIND } from "./branches";
import type { LocalEdge } from "./types";
import { referencesOf } from "./wire-gathering";

function node(id: string, archetype = "implementation"): ExplorerNodePayload {
  return { id, name: id, codePath: id, codeRelativePath: id,
    archetype, dependencies: [], dependents: [], missingDependencies: [], publicSymbols: ["value"] };
}

const dependency = ([sourceId, targetId]: [string, string]): LocalEdge => ({ sourceId, targetId, direction: "outbound", kind: "dependency" });

describe("independent Local Map branches", () => {
  it("keeps an unpinned reading card without acquiring its neighborhood, and leaves an explicit path's scope intact", () => {
    const files = [node("src/caller"), node("src/provider"), node("src/private-neighbor")];
    const graph: ExplorerGraphPayload = {
      nodes: files,
      links: [
        { source: files[0].id, target: files[1].id, kind: "dependency" },
        { source: files[1].id, target: files[2].id, kind: "dependency" }
      ],
      stats: { nodes: 3, links: 2, references: 2, dependenciesOutsideScan: 0 }
    };
    const reading = [{ nodeId: files[1].id, open: true }];
    const readingOnly = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, { reading });
    expect(readingOnly.subgraph.nodes.map(file => file.id)).toEqual([files[1].id]);
    expect(readingOnly.subgraph.links).toEqual([]);
    expect(readingOnly.hiddenConnections.get(files[1].id)).toBe(2);
    expect(readingOnly.order.rows.get(files[1].id)).toEqual(["value", "__internals__"]);
    expect(readingOnly.relevantSymbols.has(files[1].id)).toBe(false);
    const oneRow = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, {
      reading: [{ nodeId: files[1].id, symbol: "value", open: true }]
    });
    expect(oneRow.order.rows.get(files[1].id)).toEqual(["value"]);
    const pins = addPin(EMPTY_PIN_SET, files[0].id, "*");
    const alongside = exploreBranches(null, graph, pins, () => true, { reading });
    expect(alongside.subgraph.nodes.map(file => file.id)).toEqual([files[0].id, files[1].id]);
    expect(alongside.subgraph.links).toHaveLength(1);
    expect(pins.entries).toEqual([{ nodeId: files[0].id, symbol: "*" }]);
    const path = exploreBranches(null, graph, pins, () => true, {
      reading: [{ nodeId: files[2].id, open: true }], path: { nodeIds: [files[1].id, files[0].id] }
    });
    expect(path.subgraph.nodes.map(file => file.id)).toEqual([files[1].id, files[0].id]);
  });
  it("opens a file's filtered neighborhood through the common layout without storing pins", () => {
    const files = ["lib/provider", "app/start", "app/user", "other/remote", "tests/check"].map(id => node(id));
    const wires = [
      { source: files[1].id, target: files[0].id, sourceSymbol: "value", targetSymbol: "value", kind: "import" as const },
      { source: files[2].id, target: files[1].id, kind: "dependency" as const },
      { source: files[0].id, target: files[1].id, kind: "dependency" as const },
      { source: files[3].id, target: files[2].id, kind: "dependency" as const },
      { source: files[4].id, target: files[1].id, kind: "dependency" as const }
    ];
    const graph = { nodes: files, links: wires, stats: { nodes: 5, links: 5, references: 5, dependenciesOutsideScan: 0 } };
    const pins = { entries: [] };
    const result = exploreBranches(files[1], graph, pins, file => !file.id.startsWith("tests/"));
    expect(result.subgraph.nodes.map(file => file.id).sort()).toEqual(["app/start", "app/user", "lib/provider"]);
    expect(result.subgraph.links).toHaveLength(3);
    expect(result.subgraph.links).toContainEqual(expect.objectContaining({ kind: "import", sourceSymbol: "value", targetSymbol: "value" }));
    expect(result.directories.has("app")).toBe(true);
    expect(result.directories.has("lib")).toBe(true);
    expect(result.hiddenConnections.get("app/user")).toBe(1);
    expect(result.ranking.back.size).toBe(1);
    expect(pins.entries).toEqual([]);
    const isolated = exploreBranches(files[1], { ...graph, links: [] }, pins, () => false);
    expect(isolated.subgraph.nodes).toEqual([files[1]]);
    expect(isolated.subgraph.links).toEqual([]);
  });

  it("lays out only a path's forward adjacent hops while preserving endpoint symbols and unrelated pins", () => {
    const files = ["api/model", "service/handler", "ui/view", "outside/file"].map(id => node(id));
    const links = [
      { source: files[1].id, target: files[0].id, targetSymbol: "value", kind: "dependency" as const },
      { source: files[2].id, target: files[1].id, targetSymbol: "value", kind: "dependency" as const },
      { source: files[0].id, target: files[1].id, kind: "dependency" as const },
      { source: files[2].id, target: files[0].id, kind: "dependency" as const },
      { source: files[3].id, target: files[2].id, kind: "dependency" as const }
    ];
    const graph = { nodes: files, links, stats: { nodes: 4, links: 5, references: 5, dependenciesOutsideScan: 0 } };
    const pins = addPin(EMPTY_PIN_SET, files[3].id, "*");
    files[2].publicSymbols.push("unrelated");
    const result = exploreBranches(files[2], graph, pins, () => false, {
      path: { nodeIds: files.slice(0, 3).map(file => file.id), fromSymbol: "value", toSymbol: "value" },
      openDirectories: new Set(["outside"])
    });
    expect(result.subgraph.nodes).toEqual(files.slice(0, 3));
    expect(result.subgraph.links).toHaveLength(2);
    expect(result.subgraph.links.every(edge => edge.direction === "inbound")).toBe(true);
    expect(result.ranking.columns.map(column => column.map(file => file.id))).toEqual(files.slice(0, 3).map(file => [file.id]));
    expect(result.ranking.back.size).toBe(0);
    expect([...result.directories.keys()].sort()).toEqual(["api", "service", "ui"]);
    expect(result.relevantSymbols.get(files[2].id)).toEqual(new Set(["__internals__", "value"]));
    expect(result.order.rows.get(files[2].id)).toEqual(["value", "__internals__"]);
    expect(pins.entries).toEqual([{ nodeId: files[3].id, symbol: "*" }]);
  });

  it("places an independent provider beside its consumer instead of skipping an unrelated column", () => {
    const files = ["markdown", "symbols", "config", "check"].map(id => node(id));
    const edges: LocalEdge[] = ([["symbols", "markdown"], ["check", "symbols"], ["check", "config"]] as Array<[string, string]>).map(dependency);
    const ranking = rankBranches(files, edges);
    expect(ranking.columns.map(column => column.map(file => file.id))).toEqual([["markdown"], ["config", "symbols"], ["check"]]);
    expect(ranking.back.size).toBe(0);
  });

  it("keeps only externally needed rows relevant after a neighboring file's pins are released", () => {
    const files = [node("a"), node("b"), node("c")];
    const links = [
      { source: "a", target: "b", sourceSymbol: "value", targetSymbol: "used", kind: "dependency" as const },
      { source: "b", target: "c", sourceSymbol: "unrelated", targetSymbol: "value", kind: "dependency" as const }
    ];
    const graph = { nodes: files, links, stats: { nodes: 3, links: 2, references: 2, dependenciesOutsideScan: 0 } };
    const pins = addPin(EMPTY_PIN_SET, "a", "value");
    const result = buildBranches(files[0], graph, pins, () => true);
    expect([...result.relevantSymbols.get("b")!]).toEqual(["used"]);
    expect(result.subgraph.nodes.map(file => file.id)).toEqual(["a", "b"]);
    expect(result.hiddenConnections.get("b")).toBe(1);
  });

  it("explores once and orders from any start, as building in one go does", () => {
    const files = ["p", "q", "r", "s"].map(id => node(id));
    const wires = ([["q", "p"], ["r", "p"], ["s", "q"], ["s", "r"]] as Array<[string, string]>)
      .map(([source, target]) => ({ source, target, sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const }));
    const small: ExplorerGraphPayload = { nodes: files, links: wires, stats: { nodes: 4, links: 4, references: 4, dependenciesOutsideScan: 0 } };
    const pins = files.reduce((set, file) => addPin(set, file.id, "*"), EMPTY_PIN_SET);
    const exploration = exploreBranches(files[0], small, pins, () => true);
    expect(exploration.ranking.columns.map(column => column.map(file => file.id))).toEqual([["p"], ["q", "r"], ["s"]]);
    const ids = (graphed: ReturnType<typeof buildBranches>): string[][] => graphed.columns.map(column => column.map(file => file.id));
    for (const seed of [undefined, 1, 2]) {
      const once = buildBranches(files[0], small, pins, () => true, { order: { seed } });
      const again = orderExploration(exploration, { seed });
      expect(ids(again)).toEqual(ids(once));
      expect(again.order.crossings).toBe(once.order.crossings);
      expect([...again.rows]).toEqual([...once.rows]);
    }
    // A start of the previous picture's making: the second column the other way round, kept with no sweeps.
    const started = orderExploration(exploration, { sweeps: 0, start: [["p"], ["r", "q"], ["s"]] });
    expect(ids(started)).toEqual([["p"], ["r", "q"], ["s"]]);
  });

  const nodes = [node("base"), node("left"), node("right"), node("join"), node("outside"), node("catalog", "asset")];
  const links = [
    { source: "left", target: "base", targetSymbol: "value" },
    { source: "right", target: "base", targetSymbol: "value" },
    { source: "join", target: "left", targetSymbol: "value" },
    { source: "join", target: "right", targetSymbol: "value" },
    { source: "right", target: "left", targetSymbol: "other" },
    { source: "outside", target: "join", targetSymbol: "value" },
    { source: "catalog", target: "base" }
  ].map(link => ({ ...link, kind: "dependency" as const }));
  const graph: ExplorerGraphPayload = { nodes, links, stats: { nodes: nodes.length, links: links.length, references: links.length, dependenciesOutsideScan: 0 } };

  it("retains two branches and their unrequested cross-connection, without exposing the entire graph", () => {
    let pins = addPin(EMPTY_PIN_SET, "base", "value");
    pins = addPin(pins, "left", "value");
    pins = addPin(pins, "right", "value");
    const result = buildBranches(nodes[0], graph, pins, n => n.archetype !== "asset");
    expect(result.subgraph.nodes.map(n => n.id).sort()).toEqual(["base", "join", "left", "right"]);
    expect(result.subgraph.links).toHaveLength(5);
    expect(result.subgraph.links).toContainEqual(expect.objectContaining({ sourceId: "right", targetId: "left", targetSymbol: "other" }));
    expect(result.hiddenConnections.get("join")).toBe(1);
    expect(result.hiddenConnections.get("base")).toBe(1);
    expect(result.columns.map(c => c.map(n => n.id))).toEqual([["base"], ["left"], ["right"], ["join"]]);
    expect(result.back.size).toBe(0);
    expect(result.order.crossings).toBe(0);
    const reduced = buildBranches(nodes[0], graph, removePin(pins, "left", "value"), n => n.archetype !== "asset");
    expect(reduced.subgraph.nodes.map(n => n.id).sort()).toEqual(["base", "join", "left", "right"]);
  });

  it("keeps explicit asset pins despite filtering and keeps disconnected pins independently removable", () => {
    const pins = addPin(addPin(EMPTY_PIN_SET, "catalog", "*"), "outside", "value");
    const result = buildBranches(nodes[0], graph, pins, n => n.archetype !== "asset");
    // base, the center, holds no pin, so its own rows stay disclosed beside the pins: left and right are its dependents
    expect(result.subgraph.nodes.map(n => n.id).sort()).toEqual(["base", "catalog", "join", "left", "outside", "right"]);
    expect(removePin(pins, "catalog", "*").entries.map(p => p.nodeId)).toEqual(["outside"]);
  });

  it("keeps the center's own rows disclosed while it holds no pin, and only its pins once it does", () => {
    // outside#value pinned, base the center without a pin: pinning elsewhere expands the picture, base's dependents stay
    const elsewhere = addPin(EMPTY_PIN_SET, "outside", "value");
    expect(buildBranches(nodes[0], graph, elsewhere, () => true).subgraph.nodes.map(n => n.id).sort())
      .toEqual(["base", "catalog", "join", "left", "outside", "right"]);
    // base narrowed to a symbol nothing references: left and right, which use base's value, go; catalog stays, since
    // its reference to base names no symbol and so counts for any pin on base
    const narrowed = addPin(elsewhere, "base", "other");
    expect(buildBranches(nodes[0], graph, narrowed, () => true).subgraph.nodes.map(n => n.id).sort()).toEqual(["base", "catalog", "join", "outside"]);
  });

  it("breaks a cycle at one reference, ranks the rest forward, and loses no self-reference", () => {
    const cyclic: LocalEdge[] = ([["left", "right"], ["right", "left"], ["join", "right"], ["left", "left"]] as Array<[string, string]>).map(dependency);
    const ranking = rankBranches(nodes.slice(1, 4), cyclic);
    expect(ranking.columns.map(c => c.map(n => n.id))).toEqual([["left"], ["right"], ["join"]]);
    expect([...ranking.back]).toEqual([edgeKey(cyclic[0])]);
    const columnOf = new Map(ranking.columns.flatMap((column, i) => column.map(n => [n.id, i] as const)));
    for (const edge of cyclic) {
      if (edge.sourceId === edge.targetId || ranking.back.has(edgeKey(edge))) continue;
      expect(columnOf.get(edge.targetId)!, `${edge.targetId} offers to ${edge.sourceId}`).toBeLessThan(columnOf.get(edge.sourceId)!);
    }
    expect(cyclic).toHaveLength(4);
  });

  const columnsOf = (ranking: { columns: ExplorerNodePayload[][] }): string[][] => ranking.columns.map(column => column.map(file => file.id));
  const reference = (sourceId: string, targetId: string, targetSymbol?: string): LocalEdge => ({ sourceId, targetId, targetSymbol, direction: "outbound", kind: "dependency" });
  // base, m1, m2, m3, end: a chain of five, one file to a column.
  const chain = [reference("m1", "base"), reference("m2", "m1"), reference("m3", "m2"), reference("end", "m3")];

  it("ranks by the fewest column spans: a file that uses only the root and serves nothing stands beside the root", () => {
    // The longest-chain rule stood leaf in the last column, four columns from base, since nothing it serves held it back.
    const files = ["base", "m1", "m2", "m3", "end", "leaf"].map(id => node(id));
    const ranking = rankBranches(files, [...chain, reference("leaf", "base")]);
    expect(columnsOf(ranking)).toEqual([["base"], ["leaf", "m1"], ["m2"], ["m3"], ["end"]]);
    expect(ranking.back.size).toBe(0);
  });

  it("weighs a pair by its references, and gives a file that costs the same anywhere the column with the fewest cards, the rightmost among equals", () => {
    // two uses base through two symbols and end uses it once: its cost grows with every column it stands from base, so it stands beside base.
    // one uses base once and end uses it once: any column between costs the same; column 1 holds m1 and two, columns 2 and 3 one card each.
    const files = ["base", "m1", "m2", "m3", "end", "two", "one"].map(id => node(id));
    const edges = [...chain, reference("two", "base", "x"), reference("two", "base", "y"), reference("end", "two"), reference("one", "base"), reference("end", "one")];
    const ranking = rankBranches(files, edges);
    expect(columnsOf(ranking)).toEqual([["base"], ["m1", "two"], ["m2"], ["m3", "one"], ["end"]]);
  });

  it("pulls every file toward the last column by the pull's weight, up to the longest-chain ranking", () => {
    const files = ["base", "m1", "m2", "m3", "end", "leaf"].map(id => node(id));
    const edges = [...chain, reference("leaf", "base")];
    // A pull lighter than the one reference leaf has leaves the spans in charge; a heavier one stands leaf at the far right, as before 2026-10-06.
    expect(columnsOf(rankBranches(files, edges, { pull: 0.5 }))).toEqual([["base"], ["leaf", "m1"], ["m2"], ["m3"], ["end"]]);
    expect(columnsOf(rankBranches(files, edges, { pull: 2 }))).toEqual([["base"], ["m1"], ["m2"], ["m3"], ["end", "leaf"]]);
  });

  it("settles a tie by the rule asked: the fewest cards, the rightmost, or the leftmost column", () => {
    const files = ["base", "m1", "m2", "m3", "end", "two", "one"].map(id => node(id));
    const edges = [...chain, reference("two", "base", "x"), reference("two", "base", "y"), reference("end", "two"), reference("one", "base"), reference("end", "one")];
    expect(columnsOf(rankBranches(files, edges, { tie: "right" }))).toEqual([["base"], ["m1", "two"], ["m2"], ["m3", "one"], ["end"]]);
    expect(columnsOf(rankBranches(files, edges, { tie: "left" }))).toEqual([["base"], ["m1", "one", "two"], ["m2"], ["m3"], ["end"]]);
  });

  it("ends every unconnected group at the last column, where a file nothing uses stands", () => {
    const files = ["base", "mid", "end", "p", "q", "alone"].map(id => node(id));
    const ranking = rankBranches(files, [reference("mid", "base"), reference("end", "mid"), reference("q", "p")]);
    expect(columnsOf(ranking)).toEqual([["base"], ["mid", "p"], ["alone", "end", "q"]]);
  });

  it("breaks a longer cycle at the fewest references the provider-first order allows", () => {
    // a uses b uses c uses a, and d uses c: one reference must read backward, the other three flow.
    const files = ["a", "b", "c", "d"].map(id => node(id));
    const edges: LocalEdge[] = ([["a", "b"], ["b", "c"], ["c", "a"], ["d", "c"]] as Array<[string, string]>).map(dependency);
    const ranking = rankBranches(files, edges);
    expect(ranking.back.size).toBe(1);
    expect(ranking.columns.flat()).toHaveLength(4);
    const columnOf = new Map(ranking.columns.flatMap((column, i) => column.map(n => [n.id, i] as const)));
    for (const edge of edges) {
      if (ranking.back.has(edgeKey(edge))) continue;
      expect(columnOf.get(edge.targetId)!, `${edge.targetId} offers to ${edge.sourceId}`).toBeLessThan(columnOf.get(edge.sourceId)!);
    }
  });

  // The references that return, as "user uses provider", sorted.
  const returns = (ranking: { back: Set<string> }, edges: readonly LocalEdge[]): string[] =>
    edges.filter(edge => ranking.back.has(edgeKey(edge))).map(edge => `${edge.sourceId} uses ${edge.targetId}#${edge.targetSymbol}`).sort();
  const uses = (user: string, provider: string, symbols: string[]): LocalEdge[] => symbols.map(symbol => reference(user, provider, symbol));

  /** The ranking with every cycle standing in the last order it offers, the fewest-returns order. */
  const fewest = (files: ExplorerNodePayload[], edges: LocalEdge[]): ReturnType<typeof rankBranches> => {
    const offered = rankBranches(files, edges);
    return rankBranches(files, edges, { orders: new Map(offered.cycles.map(cycle => [cycle.key, cycle.candidates[cycle.candidates.length - 1]])) });
  };

  it("stands two files that use each other in the greedy order, and offers the order that returns the lighter direction", () => {
    // a uses three of b's symbols, b one of a's: the greedy order counts files, stands a first and returns all three.
    const files = ["a", "b"].map(id => node(id));
    const edges = [...uses("a", "b", ["x", "y", "z"]), ...uses("b", "a", ["w"])];
    const ranking = rankBranches(files, edges);
    expect(returns(ranking, edges)).toEqual(["a uses b#x", "a uses b#y", "a uses b#z"]);
    expect(ranking.cycles.map(cycle => cycle.candidates)).toEqual([[["a", "b"], ["b", "a"]]]);
    expect(ranking.cycles[0].order).toEqual(["a", "b"]);
    // Given the other order, the lighter direction returns; the offer is the same whichever order stands.
    const turned = fewest(files, edges);
    expect(returns(turned, edges)).toEqual(["b uses a#w"]);
    expect(turned.cycles[0]).toEqual({ ...ranking.cycles[0], order: ["b", "a"] });
    // A pair line counts the links it stands for.
    const lines: LocalEdge[] = [{ ...reference("a", "b"), gathered: 4 }, { ...reference("b", "a"), gathered: 3 }];
    expect(returns(fewest(files, lines), lines)).toEqual(["b uses a#undefined"]);
  });

  it("offers a ring of three the orders between the greedy one and the one returning its lightest reference", () => {
    // a uses b three times, b uses c twice, c uses a once: the greedy order stands a, c, b and returns a's three uses of b;
    // the fewest-returns order stands c, b, a and returns c's one use of a; one order lies between.
    const files = ["a", "b", "c"].map(id => node(id));
    const edges = [...uses("a", "b", ["x", "y", "z"]), ...uses("b", "c", ["x", "y"]), ...uses("c", "a", ["x"])];
    const ranking = rankBranches(files, edges);
    expect(ranking.cycles[0].candidates).toEqual([["a", "c", "b"], ["c", "a", "b"], ["c", "b", "a"]]);
    expect(returns(ranking, edges)).toEqual(["a uses b#x", "a uses b#y", "a uses b#z"]);
    const turned = fewest(files, edges);
    expect(returns(turned, edges)).toEqual(["c uses a#x"]);
    expect(columnsOf(turned)).toEqual([["c"], ["b"], ["a"]]);
  });

  it("stands a cycle in the greedy order when the order given is not one of its files'", () => {
    const files = ["a", "b"].map(id => node(id));
    const edges = [...uses("a", "b", ["x", "y", "z"]), ...uses("b", "a", ["w"])];
    const key = rankBranches(files, edges).cycles[0].key;
    expect(rankBranches(files, edges, { orders: new Map([[key, ["a", "q"]]]) }).cycles[0].order).toEqual(["a", "b"]);
    expect(rankBranches(files, edges, { orders: new Map([["another cycle", ["b", "a"]]]) }).cycles[0].order).toEqual(["a", "b"]);
  });

  it("keeps the greedy order in a tie, and a reference that tips a pair's balance changes its fewest-returns order", () => {
    // a and b use two of each other's symbols: either order returns two, and the greedy order is the only one offered.
    const files = ["a", "b"].map(id => node(id));
    const tied = [...uses("a", "b", ["x", "y"]), ...uses("b", "a", ["x", "y"])];
    expect(rankBranches(files, tied).cycles[0].candidates).toEqual([["a", "b"]]);
    // One more of a's uses of b makes that direction the heavier: the order returning b's two uses of a is offered.
    const tipped = [...tied, reference("a", "b", "z")];
    expect(returns(fewest(files, tipped), tipped)).toEqual(["b uses a#x", "b uses a#y"]);
  });

  it("offers and stands the same whatever order the files and references arrive in, and a reference elsewhere leaves a cycle as it was", () => {
    const files = ["a", "b", "c", "d", "e"].map(id => node(id));
    const edges = [...uses("a", "b", ["x", "y"]), ...uses("b", "c", ["x"]), ...uses("c", "a", ["x", "y", "z"]), ...uses("d", "a", ["x"]), ...uses("e", "d", ["x"]), ...uses("d", "e", ["y", "z"])];
    const ranking = fewest(files, edges);
    expect(returns(ranking, edges)).toEqual(["b uses c#x", "e uses d#x"]);
    const next = (() => { let state = 5; return () => (state = (state * 48271) % 2147483647) / 2147483647; })();
    const shuffle = <T,>(list: readonly T[]): T[] => list.map(item => [next(), item] as const).sort(([x], [y]) => x - y).map(([, item]) => item);
    for (let trial = 0; trial < 6; trial++) {
      const again = fewest(shuffle(files), shuffle(edges));
      expect(returns(again, edges)).toEqual(returns(ranking, edges));
      expect(columnsOf(again)).toEqual(columnsOf(ranking));
      expect(again.cycles).toEqual(ranking.cycles);
    }
    // Two more files and references inside no cycle, one of them between the two new files: both cycles keep their keys and offers.
    const more = [...edges, ...uses("f", "a", ["x", "y"]), reference("g", "f", "value"), reference("g", "e", "x")];
    expect(rankBranches([...files, node("f"), node("g")], more).cycles).toEqual(rankBranches(files, edges).cycles);
  });
});

describe("the membrane depth", () => {
  it("finds the directory every file shares, and cuts each file's directory to the levels below it", () => {
    expect(commonDirectory(["a/x", "a/x", "a/y", "a/y/z"])).toBe("a");
    expect(commonDirectory(["a/x", "b/x"])).toBe("");
    expect(commonDirectory(["a/x/y", "a/x/y"])).toBe("a/x/y");
    expect(commonDirectory([])).toBe("");
    expect(membraneDirectory("a/y/z", "a", null)).toBe("a/y/z");
    // A kept directory between the cut and the file is the file's membrane, the deepest such; deeper ones still cut.
    expect(membraneDirectory("a/y/z/w", "a", 0, new Set(["a/y"]))).toBe("a/y");
    expect(membraneDirectory("a/y/z/w", "a", 0, new Set(["a/y", "a/y/z"]))).toBe("a/y/z");
    expect(membraneDirectory("a/q/r", "a", 0, new Set(["a/y"]))).toBe("a");
    expect(membraneDirectory("a/y/z", "a", 2, new Set(["a/y"]))).toBe("a/y/z");
    expect(membraneDirectory("a/y/z", "a", 0)).toBe("a");
    expect(membraneDirectory("a/y/z", "a", 1)).toBe("a/y");
    expect(membraneDirectory("a/y/z", "a", 5)).toBe("a/y/z");
    expect(membraneDirectory("a", "a", 2)).toBe("a");
    expect(membraneDirectory("b/x", "", 1)).toBe("b");
    expect(membraneDirectory("b/x", "", 0)).toBe("");
    // A directory not under the root, which cannot happen for a retained file, keeps the root.
    expect(membraneDirectory("c/d", "a", 1)).toBe("a");
  });

  it("gives the order step the directories of the chosen depth, every file in one at zero", () => {
    const files = ["a/x/f1", "a/x/f2", "a/y/g1", "a/y/z/h1"].map(id => node(id));
    const wires = ([["a/x/f2", "a/x/f1"], ["a/y/g1", "a/x/f1"], ["a/y/z/h1", "a/y/g1"]] as Array<[string, string]>)
      .map(([source, target]) => ({ source, target, sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const }));
    const graph: ExplorerGraphPayload = { nodes: files, links: wires, stats: { nodes: 4, links: 3, references: 3, dependenciesOutsideScan: 0 } };
    const pins = files.reduce((set, file) => addPin(set, file.id, "*"), EMPTY_PIN_SET);
    const directories = (depth: number | null): string[] => files.map(file => exploreBranches(files[0], graph, pins, () => true, { membraneDepth: depth }).order.directoryOf(file.id));
    expect(directories(null)).toEqual(["a/x", "a/x", "a/y", "a/y/z"]);
    expect(directories(1)).toEqual(["a/x", "a/x", "a/y", "a/y"]);
    expect(directories(0)).toEqual(["a", "a", "a", "a"]);
  });
});

describe("directories opening in the Local Map (2026-10-08)", () => {
  // A tree: a/x.ts and a/y.ts, a/sub/s.ts and a/sub/deep/d.ts, b/z.ts and b/w.ts; z uses x; y uses x.
  const tree = ["a/x.ts", "a/y.ts", "a/sub/s.ts", "a/sub/deep/d.ts", "b/z.ts", "b/w.ts"].map(id => node(id));
  const treeLinks = [
    { source: "b/z.ts", target: "a/x.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const },
    { source: "a/y.ts", target: "a/x.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const }
  ];
  const graph: ExplorerGraphPayload = { nodes: tree, links: treeLinks, stats: { nodes: 6, links: 2, references: 2, dependenciesOutsideScan: 0 } };
  const byId = new Map(tree.map(file => [file.id, file]));

  it("indexes every directory's own files and immediate subdirectories", () => {
    const index = directoryIndex(tree);
    expect(index.get("")!.subdirectories).toEqual(["a", "b"]);
    expect(index.get("a")).toEqual({ files: ["a/x.ts", "a/y.ts"], subdirectories: ["a/sub"] });
    expect(index.get("a/sub")).toEqual({ files: ["a/sub/s.ts"], subdirectories: ["a/sub/deep"] });
  });

  it("joins an opened directory's files as compact unwired members and its closed subdirectories as boxes, and counts what a membrane hides", () => {
    // z pinned whole retains x, its provider; y, which uses x, is not party: x is retained, not pinned.
    const pins = addPin(EMPTY_PIN_SET, "b/z.ts", "*");
    const plain = exploreBranches(byId.get("b/z.ts")!, graph, pins, () => true);
    expect(plain.subgraph.nodes.map(file => file.id).sort()).toEqual(["a/x.ts", "b/z.ts"]);
    expect(plain.directories.get("a")).toMatchObject({ state: "encasing", hiddenFiles: 1, hiddenDirectories: 1 });
    // What the handle's cells draw in place of the count (2026-11-17): the same files and directories, by path, and as a
    // closed skin draws them, so that the count is their number.
    expect(plain.directories.get("a")!.hidden).toEqual({ files: ["a/y.ts"], directories: ["a/sub"], contents: { files: [{ name: "y.ts", kind: "implementation", marble: { offers: 0, uses: expect.closeTo(0.2, 6) } }],
      subdirectories: [{ name: "sub", total: 2, files: [{ name: "s.ts", kind: "implementation" }], subdirectories: [{ name: "deep", total: 1, files: [{ name: "d.ts", kind: "implementation" }], subdirectories: [] }] }] } });
    expect(plain.directories.get("b")).toMatchObject({ state: "encasing", hiddenFiles: 1, hiddenDirectories: 0, hidden: { files: ["b/w.ts"], directories: [] } });

    const opened = exploreBranches(byId.get("b/z.ts")!, graph, pins, () => true, { openDirectories: new Set(["a"]) });
    expect(opened.subgraph.nodes.map(file => file.id).sort()).toEqual(["a/sub", "a/x.ts", "a/y.ts", "b/z.ts"]);
    expect([...opened.members]).toEqual(["a/y.ts"]);
    // The box counts the files under it at any depth; the skin with cells draws its own file by its kind and names it,
    // and the directory inside it by name, with that one's own file and the count of files under it (2026-11-15 and 16).
    expect(opened.closed.get("a/sub")).toEqual({ path: "a/sub", name: "sub", files: 2, directories: 1,
      contents: { files: [{ name: "s.ts", kind: "implementation" }], subdirectories: [{ name: "deep", files: [{ name: "d.ts", kind: "implementation" }], subdirectories: [], total: 1 }] } });
    const box = opened.subgraph.nodes.find(file => file.id === "a/sub")!;
    expect(isClosedDirectory(box)).toBe(true);
    expect(opened.order.rows.get("a/sub")).toEqual([]);
    // The member's reference to x is not drawn: it is a hidden connection of the member, and y shows no row.
    expect(opened.subgraph.links.filter(edge => edge.sourceId === "a/y.ts")).toEqual([]);
    expect(opened.hiddenConnections.get("a/y.ts")).toBe(1);
    expect(opened.order.rows.get("a/y.ts")).toEqual([]);
    expect(opened.directories.get("a")).toMatchObject({ state: "open", hiddenFiles: 0, hiddenDirectories: 0, hidden: { files: [], directories: [] } });
    // The party's columns stand as ranked, x before z; a's two unwired items fill two columns from x's.
    expect(opened.ranking.columns.map(column => column.map(file => file.id))).toEqual([["a/x.ts", "a/sub"], ["b/z.ts", "a/y.ts"]]);
    expect(opened.order.directoryOf("a/sub")).toBe("a");
  });

  it("opens a subdirectory in place: its box becomes a membrane with its files compact and its own subdirectories closed", () => {
    const pins = addPin(EMPTY_PIN_SET, "b/z.ts", "*");
    const twice = exploreBranches(byId.get("b/z.ts")!, graph, pins, () => true, { openDirectories: new Set(["a", "a/sub"]) });
    expect(twice.subgraph.nodes.map(file => file.id).sort()).toEqual(["a/sub/deep", "a/sub/s.ts", "a/x.ts", "a/y.ts", "b/z.ts"]);
    expect(twice.closed.has("a/sub")).toBe(false);
    expect(twice.directories.get("a/sub")).toMatchObject({ state: "open", hiddenFiles: 0, hiddenDirectories: 0, hidden: { files: [], directories: [] } });
    expect(twice.directories.get("a")).toMatchObject({ state: "open", hiddenFiles: 0, hiddenDirectories: 0, hidden: { files: [], directories: [] } });
  });

  it("enters a directory with nothing pinned and no file in focus: a grid about as wide as tall, no wire", () => {
    const entry = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["a"]) });
    expect(entry.subgraph.center).toBeNull();
    expect(entry.subgraph.links).toEqual([]);
    expect(entry.ranking.columns.map(column => column.map(file => file.id))).toEqual([["a/sub", "a/y.ts"], ["a/x.ts"]]);
    const ordered = orderExploration(entry);
    expect(ordered.columns.flat().map(file => file.id).sort()).toEqual(["a/sub", "a/x.ts", "a/y.ts"]);
    expect(ordered.order.bands.map(band => band.directory)).toEqual(["a"]);
  });

  describe("under the directory flow trial (2026-11-12)", () => {
    const ids = (columns: readonly (readonly ExplorerNodePayload[])[]): string[][] => columns.map(column => column.map(file => file.id));
    /** The references a card's lines stand for. */
    const drawnAt = (links: readonly LocalEdge[], card: string): number =>
      links.filter(edge => edge.sourceId === card || edge.targetId === card).reduce((sum, edge) => sum + referencesOf(edge), 0);

    it("counts repeated references on both ends of a pair and on the link leaving the folder", () => {
      const repeated = { ...graph, links: [{ ...treeLinks[0], referenceCount: 4 }, { ...treeLinks[1], referenceCount: 3 }],
        stats: { ...graph.stats, references: 7 } };
      const openDirectories = new Set(["a"]);
      const grid = exploreBranches(null, repeated, EMPTY_PIN_SET, () => true, { openDirectories, structure: true });
      const flow = exploreBranches(null, repeated, EMPTY_PIN_SET, () => true, { openDirectories, directoryFlow: true });
      expect(grid.hiddenConnections.get("a/x.ts")).toBe(7);
      expect(grid.hiddenConnections.get("a/y.ts")).toBe(3);
      expect(flow.hiddenConnections.get("a/x.ts")).toBe(4);
      expect(flow.subgraph.links[0].gathered).toBe(1);
      for (const card of ["a/x.ts", "a/y.ts"]) {
        expect(drawnAt(flow.subgraph.links, card)).toBe(3);
        expect((flow.hiddenConnections.get(card) ?? 0) + drawnAt(flow.subgraph.links, card)).toBe(grid.hiddenConnections.get(card));
      }
    });

    it("joins each pair of cards by one line between their hubs, stands a file left of its users, and counts only what is not drawn", () => {
      const grid = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["a"]) });
      const flow = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["a"]), directoryFlow: true });
      // The same cards, still compact: no row is opened by a line.
      expect(flow.subgraph.nodes.map(file => file.id).sort()).toEqual(grid.subgraph.nodes.map(file => file.id).sort());
      expect([...flow.members].sort()).toEqual(["a/x.ts", "a/y.ts"]);
      expect(flow.order.rows.get("a/x.ts")).toEqual([]);
      expect(flow.order.rows.get("a/y.ts")).toEqual([]);
      expect(flow.relevantSymbols.size).toBe(0);
      // y uses x: one line, from x's hub to y's, keeping the symbols at its link's ends for a row's hover (2026-11-19).
      expect(flow.subgraph.links).toEqual([
        { sourceId: "a/y.ts", targetId: "a/x.ts", sourceSymbol: "#hub", targetSymbol: "#hub", kind: "dependency", direction: "inbound", gathered: 1,
          standsFor: [{ sourceSymbol: "value", targetSymbol: "value" }] }
      ]);
      // x stands left of y; the closed box heads the directory's first column and is told to keep it.
      expect(ids(flow.ranking.columns)).toEqual([["a/sub", "a/x.ts"], ["a/y.ts"]]);
      expect(flow.order.leading).toEqual(new Set(["a/sub"]));
      const ordered = orderExploration(flow);
      expect(ids(ordered.columns)).toEqual([["a/sub", "a/x.ts"], ["a/y.ts"]]);
      expect(ordered.back.size).toBe(0);
      // A card's count and its lines add up to the grid's count: y's one connection is drawn, x keeps z's, off screen.
      for (const card of ["a/x.ts", "a/y.ts"]) {
        expect((flow.hiddenConnections.get(card) ?? 0) + drawnAt(flow.subgraph.links, card), card).toBe(grid.hiddenConnections.get(card));
      }
      expect(flow.hiddenConnections.has("a/y.ts")).toBe(false);
      expect(flow.hiddenConnections.get("a/x.ts")).toBe(1);
    });

    it("joins a compact file to a retained one by a line, beside the retained files' wires between symbols", () => {
      // z pinned whole retains x, its provider, and their wire joins symbols; y, compact in the opened a, uses x.
      const pins = addPin(EMPTY_PIN_SET, "b/z.ts", "*");
      const flow = exploreBranches(byId.get("b/z.ts")!, graph, pins, () => true, { openDirectories: new Set(["a"]), directoryFlow: true });
      expect(flow.subgraph.links.filter(edge => edge.gathered === undefined && edge.sourceId !== edge.targetId))
        .toEqual([expect.objectContaining({ sourceId: "b/z.ts", targetId: "a/x.ts", sourceSymbol: "value", targetSymbol: "value" })]);
      expect(flow.subgraph.links.filter(edge => edge.gathered !== undefined))
        .toEqual([expect.objectContaining({ sourceId: "a/y.ts", targetId: "a/x.ts", gathered: 1 })]);
      expect(ids(flow.ranking.columns)).toEqual([["a/sub", "a/x.ts"], ["a/y.ts", "b/z.ts"]]);
      expect(flow.hiddenConnections.has("a/y.ts")).toBe(false);
    });

    it("stands the files no line joins after the directory's last column", () => {
      // b holds z, which uses a file not on screen, and w, which uses nothing: neither is joined, so b is the grid's b.
      const b = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["b"]), directoryFlow: true });
      expect(b.subgraph.links).toEqual([]);
      expect(ids(b.ranking.columns)).toEqual(ids(exploreBranches(null, graph, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["b"]) }).ranking.columns));
      // With a and b both open, z's use of x is drawn across the two directories; b has no intra-directory lines so w stays local at col 0.
      const both = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["a", "b"]), directoryFlow: true });
      expect(both.subgraph.links.map(edge => [edge.targetId, edge.sourceId, edge.gathered]).sort()).toEqual([["a/x.ts", "a/y.ts", 1], ["a/x.ts", "b/z.ts", 1]]);
      expect(ids(both.ranking.columns)).toEqual([["a/sub", "a/x.ts", "b/w.ts"], ["a/y.ts", "b/z.ts"]]);
      expect(both.hiddenConnections.size).toBe(0);
    });

    it("changes nothing where no directory is open: a pinned neighbourhood stands as it did", () => {
      const pins = addPin(EMPTY_PIN_SET, "b/z.ts", "*");
      const plain = exploreBranches(byId.get("b/z.ts")!, graph, pins, () => true);
      const trial = exploreBranches(byId.get("b/z.ts")!, graph, pins, () => true, { directoryFlow: true });
      expect(trial.subgraph).toEqual(plain.subgraph);
      expect(ids(trial.ranking.columns)).toEqual(ids(plain.ranking.columns));
      expect(trial.hiddenConnections).toEqual(plain.hiddenConnections);
      expect(trial.order.leading).toBeUndefined();
    });

    it("holds an opened directory's own columns on a pin within reach, inserts a column when needed, and detaches only minimal conflicts (Option C)", () => {
      const colOf = (cols: readonly (readonly string[])[]): Record<string, number> =>
        Object.fromEntries(cols.flatMap((col, index) => col.map(id => [id, index] as const)));
      const expectAllForward = (result: ReturnType<typeof exploreBranches>): void => {
        const at = colOf(result.arrangement!.ranked);
        for (const edge of result.subgraph.links) {
          if (edge.sourceId === edge.targetId || result.ranking.back.has(edgeKey(edge))) continue;
          expect(at[edge.targetId], `${edge.targetId} -> ${edge.sourceId}`).toBeLessThan(at[edge.sourceId]);
        }
      };

      // 1. Within-reach tipping-balance case (like localView + directory-flow.ts):
      // Own chain d/a(0) -> d/b(1) -> d/c(2) -> d/d(3), plus d/u(2) using d/a once and serving d/d twice.
      // Pinning d/b brings external ext/types which d/b uses and d/u also uses twice; unanchored simplex would pull d/u left.
      const files1 = ["d/a", "d/b", "d/c", "d/d", "d/u", "d/loose", "ext/types"].map(id => node(id));
      const graph1: ExplorerGraphPayload = {
        nodes: files1,
        links: [
          { source: "d/b", target: "d/a", kind: "dependency" },
          { source: "d/c", target: "d/b", kind: "dependency" },
          { source: "d/d", target: "d/c", kind: "dependency" },
          { source: "d/u", target: "d/a", kind: "dependency" },
          { source: "d/d", target: "d/u", targetSymbol: "s1", kind: "dependency" },
          { source: "d/d", target: "d/u", targetSymbol: "s2", kind: "dependency" },
          { source: "d/b", target: "ext/types", kind: "dependency" },
          { source: "d/u", target: "ext/types", targetSymbol: "t1", kind: "dependency" },
          { source: "d/u", target: "ext/types", targetSymbol: "t2", kind: "dependency" },
          { source: "ext/types", target: "d/a", kind: "dependency" }
        ],
        stats: { nodes: files1.length, links: 10, references: 10, dependenciesOutsideScan: 0 }
      };
      const opts = { openDirectories: new Set(["d"]), directoryFlow: true };
      const base1 = exploreBranches(null, graph1, EMPTY_PIN_SET, () => true, opts);
      const baseCols1 = colOf(base1.arrangement!.ranked);
      expect(baseCols1).toEqual({ "d/a": 0, "d/b": 1, "d/c": 2, "d/u": 2, "d/d": 3 });
      // Pinning d/b brings ext/types strictly between d/a(0) and d/b(1): column 1 is inserted, every own column stays grouped!
      const pinnedInsert = exploreBranches(null, graph1, retainFile(EMPTY_PIN_SET, "d/b"), () => true, opts);
      expectAllForward(pinnedInsert);
      expect(colOf(pinnedInsert.arrangement!.ranked)).toEqual({ "d/a": 0, "ext/types": 1, "d/b": 2, "d/c": 3, "d/u": 3, "d/d": 4 });
      // Pinning d/d with an incoming card ext/mid between d/a(0) and d/u(2) fits within reach in col 1 with ZERO own shift!
      const graphReach: ExplorerGraphPayload = {
        nodes: files1,
        links: [
          { source: "d/b", target: "d/a", kind: "dependency" },
          { source: "d/c", target: "d/b", kind: "dependency" },
          { source: "d/d", target: "d/c", kind: "dependency" },
          { source: "d/u", target: "d/a", kind: "dependency" },
          { source: "d/d", target: "d/u", targetSymbol: "s1", kind: "dependency" },
          { source: "d/d", target: "d/u", targetSymbol: "s2", kind: "dependency" },
          { source: "d/u", target: "ext/types", targetSymbol: "t1", kind: "dependency" },
          { source: "d/u", target: "ext/types", targetSymbol: "t2", kind: "dependency" },
          { source: "d/loose", target: "ext/types", kind: "dependency" },
          { source: "ext/types", target: "d/a", kind: "dependency" }
        ],
        stats: { nodes: files1.length, links: 10, references: 10, dependenciesOutsideScan: 0 }
      };
      const pinnedReach = exploreBranches(null, graphReach, retainFile(EMPTY_PIN_SET, "d/u"), () => true, opts);
      expectAllForward(pinnedReach);
      const reachCols = colOf(pinnedReach.arrangement!.ranked);
      for (const [id, col] of Object.entries(baseCols1)) expect(reachCols[id], id).toBe(col);
      expect(reachCols["ext/types"]).toBe(1);
      // Newly joined loose own file leaves looseOf and sits strictly right of ext/types without moving any base own card.
      expect(reachCols["d/loose"]).toBeGreaterThan(reachCols["ext/types"]);
      // Wrapped shapes remain deterministic and preserve forward ordering.
      const wrapped = arrangeExploration(pinnedReach, { rows: 1, boxRows: new Map(), looseColumns: new Map() });
      expect(wrapped.ranking.columns.flat().map(f => f.id).sort()).toEqual(pinnedReach.subgraph.nodes.map(f => f.id).sort());

      // 2. Real conflict + mixed cycle + multiple opened directories:
      const files2 = ["a/r", "a/u1", "a/u2", "a/u3", "a/mid", "a/tail", "b/lone", "ext/bridge"].map(id => node(id));
      const graph2: ExplorerGraphPayload = {
        nodes: files2,
        links: [
          { source: "a/u1", target: "a/r", kind: "dependency" },
          { source: "a/u2", target: "a/r", kind: "dependency" },
          { source: "a/u3", target: "a/r", kind: "dependency" },
          { source: "a/mid", target: "a/u1", kind: "dependency" },
          { source: "a/tail", target: "a/mid", kind: "dependency" },
          { source: "b/lone", target: "a/mid", kind: "dependency" },
          // Pinning b/lone brings ext/bridge which uses b/lone(3) and provides to a/u1..u3(1) -> conflict!
          { source: "ext/bridge", target: "b/lone", kind: "dependency" },
          { source: "a/u1", target: "ext/bridge", kind: "dependency" },
          { source: "a/u2", target: "ext/bridge", kind: "dependency" },
          { source: "a/u3", target: "ext/bridge", kind: "dependency" }
        ],
        stats: { nodes: files2.length, links: 10, references: 10, dependenciesOutsideScan: 0 }
      };
      const multiOpts = { openDirectories: new Set(["a", "b"]), directoryFlow: true };
      const multiPinned = exploreBranches(null, graph2, retainFile(EMPTY_PIN_SET, "b/lone"), () => true, multiOpts);
      expectAllForward(multiPinned);
      // Cycle formed (a/u1 -> a/mid -> b/lone -> ext/bridge -> a/u1): offered in cycles, every non-cycle edge strictly forward.
      expect(multiPinned.ranking.cycles.length).toBe(1);
      // Link-vs-hand determinism: calling again with same pin produces byte-identical column arrangement.
      const again = exploreBranches(null, graph2, retainFile(EMPTY_PIN_SET, "b/lone"), () => true, multiOpts);
      expect(again.arrangement!.ranked).toEqual(multiPinned.arrangement!.ranked);
    });

    it("computes unshownConnections and unshownPairs in 2D grid without drawing wires, excluding drawn pinned wires and self-links (2026-11-24)", () => {
      const files = ["d/a", "d/b", "d/c", "d/lone"].map(id => node(id));
      const g: ExplorerGraphPayload = {
        nodes: files,
        links: [
          { source: "d/b", target: "d/a", sourceSymbol: "s1", targetSymbol: "v1", kind: "dependency" },
          { source: "d/b", target: "d/a", sourceSymbol: "s2", targetSymbol: "v2", kind: "dependency" },
          { source: "d/c", target: "d/b", kind: "dependency" },
          { source: "d/c", target: "d/c", kind: "dependency" }
        ],
        stats: { nodes: 4, links: 4, references: 4, dependenciesOutsideScan: 0 }
      };
      // Grid (directoryFlow: false): 0 drawn links, 2 distinct inter-file pairs (d/b->d/a and d/c->d/b), self-link excluded.
      const grid = exploreBranches(null, g, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["d"]), directoryFlow: false });
      expect(grid.subgraph.links).toEqual([]);
      expect(grid.unshownConnections).toBe(2);
      expect(grid.unshownPairs.map(e => [e.sourceId, e.targetId, e.gathered])).toEqual([["d/b", "d/a", 2], ["d/c", "d/b", 1]]);
      // Ordered BranchGraph carries the same unshown count & pairs for calm hover highlighting.
      const orderedGrid = orderExploration(grid);
      expect(orderedGrid.unshownConnections).toBe(2);
      expect(orderedGrid.unshownPairs).toEqual(grid.unshownPairs);
      // Legacy directoryFlow: false without `structure: true` still preserves pinned wires; explicit `structure: true` suppresses them.
      const pinnedGrid = exploreBranches(null, g, retainFile(EMPTY_PIN_SET, "d/a"), () => true, { openDirectories: new Set(["d"]), directoryFlow: false });
      expect(pinnedGrid.subgraph.links.some(e => e.sourceId === "d/b" && e.targetId === "d/a")).toBe(true);
      expect(pinnedGrid.unshownConnections).toBe(1);
      expect(pinnedGrid.unshownPairs.map(e => [e.sourceId, e.targetId])).toEqual([["d/c", "d/b"]]);
      // Flow draws all pairs directly, so unshownConnections is 0.
      const inFlow = exploreBranches(null, g, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["d"]), directoryFlow: true });
      expect(inFlow.unshownConnections).toBe(0);
      expect(inFlow.unshownPairs).toEqual([]);
    });

    it("at rest draws only the pins' own wires, and counts those among the files a pin brought in", () => {
      const files = ["app/cli.ts", "lib/a.ts", "lib/b.ts", "far/c.ts"].map(id => node(id));
      const g: ExplorerGraphPayload = {
        nodes: files,
        links: [
          { source: "app/cli.ts", target: "lib/a.ts", sourceSymbol: "value", kind: "dependency" },
          { source: "app/cli.ts", target: "lib/b.ts", sourceSymbol: "other", kind: "dependency" },
          { source: "lib/b.ts", target: "lib/a.ts", kind: "dependency" },
          { source: "lib/a.ts", target: "far/c.ts", kind: "dependency" }
        ],
        stats: { nodes: 4, links: 4, references: 4, dependenciesOutsideScan: 0 }
      };
      const shown = (pins: ReturnType<typeof addPin>, options: Parameters<typeof exploreBranches>[4]) => {
        const { subgraph, unshownPairs, unshownConnections, hiddenConnections } = exploreBranches(null, g, pins, () => true, options);
        const names = (edges: readonly LocalEdge[]): string[] => edges.map(edge => `${edge.sourceId}->${edge.targetId}`).sort();
        return { cards: subgraph.nodes.map(file => file.id).sort(), wires: names(subgraph.links), counted: names(unshownPairs), unshownConnections, hiddenAtB: hiddenConnections.get("lib/b.ts") };
      };
      const cli = retainFile(EMPTY_PIN_SET, "app/cli.ts");
      const cards = ["app/cli.ts", "lib/a.ts", "lib/b.ts"];
      expect(shown(cli, { onlyPinned: true })).toEqual({
        cards, wires: ["app/cli.ts->lib/a.ts", "app/cli.ts->lib/b.ts"], counted: ["lib/b.ts->lib/a.ts"], unshownConnections: 1, hiddenAtB: undefined
      });
      expect(shown(cli, {}), "everything is drawn once it is asked for").toMatchObject({ cards, wires: ["app/cli.ts->lib/a.ts", "app/cli.ts->lib/b.ts", "lib/b.ts->lib/a.ts"], counted: [] });
      expect(shown(retainFile(cli, "lib/b.ts"), { onlyPinned: true }).wires, "a second pin adds its own").toContain("lib/b.ts->lib/a.ts");
      expect(shown(addPin(EMPTY_PIN_SET, "app/cli.ts", "value"), { onlyPinned: true }), "a row asks about itself, and not about another row's").toMatchObject({ cards: ["app/cli.ts", "lib/a.ts"], wires: ["app/cli.ts->lib/a.ts"] });
    });

    it("with nothing asked (structure: true), drops permanent wires on pinned files, regroups shown cards into folder grids without adding unasked siblings, and keeps hiddenConnections honest (2026-12-05)", () => {
      const files = [
        "app/cli.ts", "app/unasked.ts",
        "lib/a.ts", "lib/b.ts", "lib/unasked-lib.ts",
        "cfg/settings.ts", "tests/cli.test.ts"
      ].map(id => node(id));
      files[6] = { ...files[6], archetype: "test" };
      const g: ExplorerGraphPayload = {
        nodes: files,
        links: [
          { source: "app/cli.ts", target: "lib/a.ts", kind: "dependency" },
          { source: "app/cli.ts", target: "lib/b.ts", kind: "dependency" },
          { source: "lib/b.ts", target: "lib/a.ts", kind: "dependency" },
          { source: "app/cli.ts", target: "cfg/settings.ts", kind: "dependency" },
          { source: "tests/cli.test.ts", target: "app/cli.ts", kind: "dependency" },
          { source: "app/cli.ts", target: "app/cli.ts", kind: "dependency" }
        ],
        stats: { nodes: files.length, links: 6, references: 6, dependenciesOutsideScan: 0 }
      };
      const noTests = (n: ExplorerNodePayload): boolean => n.archetype !== "test";
      const center = files[0];
      const pins = retainFile(EMPTY_PIN_SET, "app/cli.ts");
      const inFlow = exploreBranches(center, g, pins, noTests, { directoryFlow: true });
      const inStructure = exploreBranches(center, g, pins, noTests, { structure: true });

      // Option 2: exact same shown cards — no unasked sibling files (`app/unasked.ts`, `lib/unasked-lib.ts`) pulled in.
      expect(inStructure.subgraph.nodes.map(n => n.id).sort()).toEqual(inFlow.subgraph.nodes.map(n => n.id).sort());
      expect(inStructure.subgraph.nodes.map(n => n.id)).not.toContain("app/unasked.ts");
      expect(inStructure.subgraph.nodes.map(n => n.id)).not.toContain("lib/unasked-lib.ts");
      // Calm Structure: zero permanent wires (including self-loops) and zero cycle back-edges.
      expect(inStructure.structure).toBe(true);
      expect(inStructure.flow).toBe(false);
      expect(inStructure.subgraph.links).toEqual([]);
      expect(inStructure.ranking.back.size).toBe(0);
      expect(inStructure.ranking.cycles).toEqual([]);
      // Every inter-file pair among shown cards is recorded in unshownPairs for Show connections and on-demand hover wires.
      expect(inStructure.unshownConnections).toBe(4);
      expect(inStructure.unshownPairs.map(e => `${e.sourceId}->${e.targetId}`).sort()).toEqual([
        "app/cli.ts->cfg/settings.ts",
        "app/cli.ts->lib/a.ts",
        "app/cli.ts->lib/b.ts",
        "lib/b.ts->lib/a.ts"
      ]);
      // hiddenConnections counts ONLY what display filters actually hide (the filtered test file), never on-screen retained links!
      expect(inStructure.hiddenConnections.get("app/cli.ts")).toBe(1);
      expect(inStructure.hiddenConnections.get("lib/a.ts")).toBeUndefined();
      // Folder grouping: lib/a.ts and lib/b.ts stand side-by-side in a contiguous 2-col grid, not stacked in a single column.
      const libCols = inStructure.ranking.columns.flatMap((col, idx) => col.filter(n => n.id.startsWith("lib/")).map(() => idx));
      expect(new Set(libCols).size).toBe(2);
      expect(Math.max(...libCols) - Math.min(...libCols)).toBe(1);

      // Journey 2: a pin inside an opened directory's grid keeps 0 permanent wires and preserves calm folder grids.
      const openedBefore = exploreBranches(null, g, EMPTY_PIN_SET, noTests, { openDirectories: new Set(["app"]), structure: true });
      const openedPinned = exploreBranches(null, g, pins, noTests, { openDirectories: new Set(["app"]), structure: true });
      expect(openedBefore.subgraph.links).toEqual([]);
      expect(openedPinned.subgraph.links).toEqual([]);
      expect(openedPinned.unshownConnections).toBe(4);
      // Both app files keep their exact relative grid order (app/cli.ts in col 0, app/unasked.ts in col 1).
      const colOf = (res: ReturnType<typeof exploreBranches>, id: string): number =>
        res.ranking.columns.findIndex(col => col.some(n => n.id === id));
      expect(colOf(openedPinned, "app/cli.ts")).toBe(colOf(openedBefore, "app/cli.ts"));
      expect(colOf(openedPinned, "app/unasked.ts")).toBe(colOf(openedBefore, "app/unasked.ts"));
      // And `orderExploration` preserves `structure: true`.
      expect(orderExploration(openedPinned).structure).toBe(true);
    });

    it("left-aligns disconnected ancestor components locally and prevents deep child chains and cross-directory outliers from flinging ancestor loose files (2026-11-24)", () => {
      const files = ["r0", "r1", "rl1", "rl2", "r_cross", "pkg/sub/c0", "pkg/sub/c1", "pkg/sub/c2", "pkg/sub/c3", "pkg/sub/lone"].map(id => node(id));
      const g: ExplorerGraphPayload = {
        nodes: files,
        links: [
          { source: "r1", target: "r0", kind: "dependency" },
          { source: "pkg/sub/c1", target: "pkg/sub/c0", kind: "dependency" },
          { source: "pkg/sub/c2", target: "pkg/sub/c1", kind: "dependency" },
          { source: "pkg/sub/c3", target: "pkg/sub/c2", kind: "dependency" },
          // Cross-directory reference from deep chain tail to a root config file (like client/index.ts -> .live-docs.config.json).
          { source: "pkg/sub/c3", target: "r_cross", kind: "dependency" }
        ],
        stats: { nodes: files.length, links: 5, references: 5, dependenciesOutsideScan: 0 }
      };
      const opened = new Set(["", "pkg", "pkg/sub"]);
      const local = exploreBranches(null, g, EMPTY_PIN_SET, () => true, { openDirectories: opened, directoryFlow: true });
      const colOf = (res: ReturnType<typeof exploreBranches>): Record<string, number> =>
        Object.fromEntries(res.ranking.columns.flatMap((col, i) => col.map(f => [f.id, i] as const)));
      const localCols = colOf(local);
      // r0->r1 stays left-aligned at cols 0..1 and root loose rl1/rl2 stay right behind r1 at col 2,
      // even though r_cross sits beside its consumer pkg/sub/c3 at col 2.
      expect(localCols["r0"]).toBe(0);
      expect(localCols["r1"]).toBe(1);
      expect(localCols["rl1"]).toBe(2);
      expect(localCols["rl2"]).toBe(2);
      expect(localCols["r_cross"]).toBeLessThan(localCols["pkg/sub/c3"]);
      // Deep child chain preserves strict left-to-right ordering.
      expect(localCols["pkg/sub/c0"]).toBeLessThan(localCols["pkg/sub/c1"]);
      expect(localCols["pkg/sub/c1"]).toBeLessThan(localCols["pkg/sub/c2"]);
      expect(localCols["pkg/sub/c2"]).toBeLessThan(localCols["pkg/sub/c3"]);
      expect(localCols["pkg/sub/lone"]).toBe(4);
    });
  });

  it("lays an opened directory's items from its party's first column, as wide as its span or the square root of their count, appending columns", () => {
    const directoryOf = (id: string): string => id.slice(0, id.lastIndexOf("/"));
    const items = (directory: string): string[] => directory === "p" ? ["p/1", "p/2", "p/3", "p/4", "p/5"] : directory === "p/q" ? ["p/q/1", "p/q/2"] : [];
    // p's party stands in columns 1 and 2: five items over a width of three, from column 1, so column 3 is appended.
    expect(placeMembers([["o/a"], ["p/a"], ["p/b"]], new Set(["p"]), items, directoryOf)).toEqual([["o/a"], ["p/a", "p/1", "p/4"], ["p/b", "p/2", "p/5"], ["p/3"]]);
    // p/q has no party: its items start where p's do, and p's own start where its party does.
    expect(placeMembers([["o/a"], ["p/a"]], new Set(["p", "p/q"]), items, directoryOf)).toEqual([["o/a"], ["p/a", "p/1", "p/4", "p/q/1"], ["p/2", "p/5", "p/q/2"], ["p/3"]]);
    // Nothing pinned: from the first column.
    expect(placeMembers([], new Set(["p/q"]), items, directoryOf)).toEqual([["p/q/1"], ["p/q/2"]]);
  });

  it("packs single-item sibling directories across multiple columns in Structure instead of a 1-column tower", () => {
    const dirs = Array.from({ length: 10 }, (_, i) => `pkg${String(i).padStart(2, "0")}`);
    const columns = packStructureColumns(new Set(dirs), dir => [`${dir}/index.ts`]);
    expect(columns.length).toBeGreaterThanOrEqual(3);
    expect(columns.length).toBeLessThanOrEqual(5);
    expect(columns.every(col => col.length > 0)).toBe(true);
    expect(columns.flat().sort()).toEqual(dirs.map(dir => `${dir}/index.ts`).sort());
  });

  it("sizes Structure leaf widths from measured heights and avoids sprawling around one giant card", () => {
    const four = ["a/1.ts", "a/2.ts", "a/3.ts", "a/4.ts"];
    const tiny = packStructureColumns(new Set(["a"]), () => four, { sizeOf: () => ({ width: 240, height: 100 }) });
    const huge = packStructureColumns(new Set(["a"]), () => four, { sizeOf: () => ({ width: 240, height: 600 }) });
    expect(tiny.length).toBe(2);
    expect(huge.length).toBe(4);
    const mixed = packStructureColumns(new Set(["a"]), () => four, {
      sizeOf: id => ({ width: 240, height: id === "a/1.ts" ? 900 : 120 })
    });
    expect(mixed.length).toBe(2);
    expect(mixed[0]).toEqual(["a/1.ts"]);
    expect(mixed[1]).toEqual(["a/2.ts", "a/3.ts", "a/4.ts"]);
  });

  it("packs nested Structure subtrees into contiguous spans and stays deterministic across directory order", () => {
    const map: Record<string, string[]> = {
      "packages/engine/src": ["packages/engine/src/a.ts", "packages/engine/src/b.ts", "packages/engine/src/c.ts", "packages/engine/src/d.ts"],
      "packages/explorer/src": ["packages/explorer/src/a.ts", "packages/explorer/src/b.ts", "packages/explorer/src/c.ts"],
      "packages/stored-form/src": ["packages/stored-form/src/a.ts", "packages/stored-form/src/b.ts"],
      "scripts/tools": ["scripts/tools/run.ts", "scripts/tools/check.ts"]
    };
    const dirs = Object.keys(map);
    const forward = packStructureColumns(new Set(dirs), d => map[d] ?? []);
    const reversed = packStructureColumns(new Set([...dirs].reverse()), d => map[d] ?? []);
    expect(forward).toEqual(reversed);
    expect(forward.length).toBeGreaterThanOrEqual(4);
    const colsOfPrefix = (prefix: string): number[] =>
      forward.flatMap((col, idx) => col.filter(id => id.startsWith(prefix)).map(() => idx));
    const sfCols = colsOfPrefix("packages/stored-form/src/");
    expect(new Set(sfCols).size).toBe(2);
    expect(Math.max(...sfCols) - Math.min(...sfCols)).toBe(1);
    const pkgCols = colsOfPrefix("packages/");
    const pkgUnique = new Set(pkgCols);
    expect(pkgUnique.size).toBeGreaterThanOrEqual(3);
    // All `packages/*` items stay inside one contiguous column span (no gap column splitting the parent membrane).
    expect(Math.max(...pkgCols) - Math.min(...pkgCols) + 1).toBe(pkgUnique.size);
    // Single-child chains (packages/stored-form -> src) expand using measured heights without artificial capping.
    const tallSf = packStructureColumns(new Set(dirs), d => map[d] ?? [], {
      sizeOf: id => ({ width: 240, height: id.startsWith("packages/stored-form/") ? 600 : 140 })
    });
    expect(tallSf.flat().sort()).toEqual(Object.values(map).flat().sort());
  });

  it("repacks Structure explorations with measured DOM heights and leaves Flow explorations untouched", () => {
    const g: ExplorerGraphPayload = {
      nodes: [node("a/1.ts"), node("a/2.ts"), node("a/3.ts"), node("a/4.ts")],
      links: [{ source: "a/1.ts", target: "a/2.ts", kind: "dependency" }],
      stats: { nodes: 4, links: 1, references: 1, dependenciesOutsideScan: 0 }
    };
    const structureExp = exploreBranches(g.nodes[0], g, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["a"]), structure: true });
    expect(structureExp.ranking.columns.length).toBe(2);
    const measured = new Map(g.nodes.map(n => [n.id, { width: 240, height: 650 }]));
    const repacked = repackExploration(structureExp, measured);
    expect(repacked.ranking.columns.length).toBe(4);
    expect(repacked.order.columns).toEqual(repacked.ranking.columns.map(col => col.map(n => n.id)));

    const flowExp = exploreBranches(g.nodes[0], g, EMPTY_PIN_SET, () => true, { openDirectories: new Set(["a"]), directoryFlow: true });
    expect(repackExploration(flowExp, measured)).toBe(flowExp);
  });

  it("wraps the many files a pin touches by their measured sizes, and leaves a few, and a path, as ranked", () => {
    const users = Array.from({ length: 30 }, (_, i) => `u/${String(i).padStart(2, "0")}.ts`);
    const g: ExplorerGraphPayload = {
      nodes: [node("a/pin.ts"), ...users.map(id => node(id))],
      links: users.map(source => ({ source, target: "a/pin.ts", kind: "dependency" as const })),
      stats: { nodes: 31, links: 30, references: 30, dependenciesOutsideScan: 0 }
    };
    const pins = addPin(EMPTY_PIN_SET, "a/pin.ts", "*");
    const measured = new Map(g.nodes.map(n => [n.id, { width: 300, height: 200 }]));
    const many = exploreBranches(null, g, pins, () => true, { onlyPinned: true });
    expect(many.order.columns.map(column => column.length)).toEqual([1, 30]);
    const repacked = repackExploration(many, measured);
    expect(repacked.order.columns[0]).toEqual(["a/pin.ts"]);
    expect(repacked.order.columns.length).toBeGreaterThan(4);
    expect(repacked.order.columns.slice(1).flat()).toEqual(users);
    expect(repacked.order.columns).toEqual(repacked.ranking.columns.map(column => column.map(n => n.id)));

    const few = exploreBranches(null, g, pins, n => !users.includes(n.id) || users.indexOf(n.id) < 3, { onlyPinned: true });
    expect(repackExploration(few, measured)).toBe(few);
  });
});

describe("a symbol pin's partners in its own file (2026-11-03)", () => {
  // lib/shapes: Shape extends Point, draw takes a Shape, Colour stands alone. Each is a reference within the file,
  // unresolved because it names no other doc, so it is a self-loop, not a link. app/paint's brush calls draw.
  const shapes: ExplorerNodePayload = { ...node("lib/shapes"), publicSymbols: ["Point", "Shape", "draw", "Colour"], publicSymbolsExtended: [
    { name: "Point" },
    { name: "Shape", typeReferences: [{ typeName: "Point", role: "extends", isResolved: false }] },
    { name: "draw", typeReferences: [{ typeName: "Shape", role: "parameter", parameterName: "shape", isResolved: false }] },
    { name: "Colour" }
  ] };
  const paint: ExplorerNodePayload = { ...node("app/paint"), publicSymbols: ["brush"] };
  const links = [{ source: "app/paint", target: "lib/shapes", sourceSymbol: "brush", targetSymbol: "draw", kind: "dependency" as const }];
  const graph: ExplorerGraphPayload = { nodes: [shapes, paint], links, stats: { nodes: 2, links: 1, references: 1, dependenciesOutsideScan: 0 } };
  // The rows the shapes card shows, sorted, with no file in focus, so that only the one pin decides them.
  const rows = (nodeId: string, symbol: string): string[] =>
    [...buildBranches(null, graph, addPin(EMPTY_PIN_SET, nodeId, symbol), () => true).rows.get("lib/shapes")!].sort();

  it("discloses, one hop either way, what the pinned symbol uses in its file and what there uses it", () => {
    const result = buildBranches(null, graph, addPin(EMPTY_PIN_SET, "lib/shapes", "Shape"), () => true);
    expect(result.relevantSymbols.get("lib/shapes")).toEqual(new Set(["Shape", "Point", "draw"]));
    expect([...result.rows.get("lib/shapes")!].sort(), "Colour stays folded").toEqual(["Point", "Shape", "draw"]);
    // Both self-references join rows the card shows, so both laces are drawn.
    expect(result.subgraph.links).toContainEqual(expect.objectContaining({ sourceId: "lib/shapes", targetId: "lib/shapes", sourceSymbol: "Shape", targetSymbol: "Point" }));
    expect(result.subgraph.links).toContainEqual(expect.objectContaining({ sourceId: "lib/shapes", targetId: "lib/shapes", sourceSymbol: "draw", targetSymbol: "Shape" }));
  });

  it("pinning the user discloses what it uses, pinning the used discloses its user, and neither goes a second hop", () => {
    expect(rows("lib/shapes", "draw"), "draw's Shape, not Shape's Point").toEqual(["Shape", "draw"]);
    expect(rows("lib/shapes", "Point"), "Point's user Shape, not Shape's user draw").toEqual(["Point", "Shape"]);
  });

  it("discloses nothing of a file's own from a row that a link between files lands on", () => {
    // brush pinned: its link discloses shapes' draw, and draw's own Shape stays folded, as draw's links elsewhere would.
    expect(rows("app/paint", "brush")).toEqual(["draw"]);
  });

  it("names the partners of the subject's own symbol pin, so that its card shows them connected rather than muted", () => {
    // The subject shows every row; once it holds a pin of its own, the rows that pin needs are the ones not muted.
    const subject = exploreBranches(shapes, graph, addPin(EMPTY_PIN_SET, "lib/shapes", "draw"), () => true);
    expect(subject.relevantSymbols.get("lib/shapes")).toEqual(new Set(["draw", "Shape"]));
    expect([...subject.order.rows.get("lib/shapes")!].sort()).toEqual(["Colour", "Point", "Shape", "__internals__", "draw"]);
  });
});

describe("documented symbol identities through projection and disclosure", () => {
  it("keeps kinds, overloads and exact local anchors distinct in pins and one-hop rows", () => {
    const location = { root: "docs", extension: ".md" };
    const symbol = (name: string, slug: string, references: LiveDoc["symbols"][number]["references"] = []) =>
      ({ name, slug, kind: "function", flags: [], sections: [], references });
    const doc = (codePath: string, symbols: LiveDoc["symbols"], dependencies: LiveDoc["dependencies"] = []) => ({
      docPath: `docs/${codePath}.md`,
      doc: parseLiveDoc(renderLiveDoc({ codePath, layer: 4, archetype: "implementation", entries: [], authored: "### Purpose\nTest.", symbols, dependencies }))
    });
    const projected = explorerGraphOf(deriveLiveDocGraph([
      doc("walk.ts", [
        symbol("Neighbours", "symbol-neighbours"),
        symbol("Walk (interface)", "an-explicit-interface-anchor"),
        symbol("walk (function)", "symbol-walk-function", [
          { role: "Returns", types: [{ name: "Walk", link: "#an-explicit-interface-anchor" }] },
          { role: "Parameters", parameters: [{ name: "next", types: [{ name: "Neighbours", link: "#symbol-neighbours" }] }] }
        ]),
        symbol("read (method overload 1)", "symbol-read-method-overload-1"),
        symbol("read (method overload 2)", "symbol-read-method-overload-2")
      ]),
      doc("consumer.ts", [], [
        { label: "walk", link: "./walk.ts.md#symbol-walk-function", qualifiers: [] },
        { label: "read", link: "./walk.ts.md#symbol-read-method-overload-2", qualifiers: [] }
      ])
    ], location));
    const node = projected.nodes.find(n => n.id === "walk.ts")!;
    expect(node.publicSymbols).toEqual(["Neighbours", "Walk (interface)", "walk (function)", "read (method overload 1)", "read (method overload 2)"]);
    expect(projected.links.map(link => link.targetSymbol)).toEqual(["walk (function)", "read (method overload 2)"]);
    const pins = (symbol: string) => ({ entries: [{ nodeId: "walk.ts", symbol }] });
    expect(getVisibleConnections(pins("Walk (interface)"), projected.links)).toEqual([]);
    expect(getVisibleConnections(pins("walk (function)"), projected.links)).toHaveLength(1);
    expect(getVisibleConnections(pins("read (method overload 1)"), projected.links)).toEqual([]);
    expect(getVisibleConnections(pins("read (method overload 2)"), projected.links)).toHaveLength(1);
    const neighbours = buildBranches(node, projected, pins("Neighbours"), () => true);
    expect([...neighbours.relevantSymbols.get(node.id)!].sort()).toEqual(["Neighbours", "walk (function)"].sort());
    const walk = buildBranches(node, projected, pins("walk (function)"), () => true);
    expect([...walk.relevantSymbols.get(node.id)!].sort()).toEqual(["Neighbours", "Walk (interface)", "walk (function)"].sort());
    expect(walk.subgraph.links).toContainEqual(expect.objectContaining({sourceSymbol:"walk (function)",targetSymbol:"Walk (interface)"}));
  });
});

describe("filter honesty on closed directories (2026-12-01)", () => {
  it("excludes filtered-out asset and test files from closed directory contents, counts, nested boxes and encasing handles", () => {
    const graph: ExplorerGraphPayload = {
      nodes: [
        { ...node("src/app.ts"), archetype: "implementation" },
        { ...node("pkg/core/engine.ts"), archetype: "implementation" },
        { ...node("pkg/core/engine.test.ts"), archetype: "test" },
        { ...node("pkg/core/logo.svg"), archetype: "asset" },
        { ...node("pkg/media/banner.png"), archetype: "asset" },
        { ...node("pkg/specs/smoke.spec.ts"), archetype: "test" },
        { ...node("src/sub/extra.ts"), archetype: "implementation" },
        { ...node("src/sub/icon.png"), archetype: "asset" }
      ],
      links: [],
      stats: { nodes: 8, links: 0, references: 0, dependenciesOutsideScan: 0 }
    };
    const hideAssetsAndTests = (item: ExplorerNodePayload): boolean => {
      const kind = (item.archetype ?? "").toLowerCase();
      return kind !== "asset" && kind !== "test";
    };

    // Root landing with assets & tests unchecked: `pkg` is a closed directory box.
    const rootView = exploreBranches(null, graph, EMPTY_PIN_SET, hideAssetsAndTests, { openDirectories: new Set([""]) });
    const pkgClosed = rootView.closed.get("pkg");
    expect(pkgClosed, "pkg stays visible because it holds engine.ts").toBeDefined();
    expect(pkgClosed!.files, "only non-filtered implementation files are counted").toBe(1);
    expect(pkgClosed!.directories, "asset-only and test-only subdirectories are excluded").toBe(1);
    expect(pkgClosed!.contents!.subdirectories.map(sub => sub.name)).toEqual(["core"]);
    expect(pkgClosed!.contents!.subdirectories[0]!.files.map(file => [file.name, file.kind])).toEqual([["engine.ts", "implementation"]]);

    // When `pkg` itself is opened, only `pkg/core` appears as a closed box; `pkg/media` (assets only) and `pkg/specs` (tests only) do not.
    const pkgOpen = exploreBranches(null, graph, EMPTY_PIN_SET, hideAssetsAndTests, { openDirectories: new Set(["pkg"]) });
    expect([...pkgOpen.closed.keys()]).toEqual(["pkg/core"]);
    expect(pkgOpen.closed.get("pkg/core")!.files).toBe(1);
    expect(pkgOpen.closed.get("pkg/core")!.contents!.files.map(file => file.kind)).toEqual(["implementation"]);

    // With `src/app.ts` as subject (encasing `src`), `src`'s hidden summary excludes filtered-out `src/sub/icon.png`.
    const subjectView = exploreBranches(graph.nodes[0], graph, EMPTY_PIN_SET, hideAssetsAndTests);
    const srcDir = subjectView.directories.get("src");
    expect(srcDir?.hiddenDirectories).toBe(1);
    expect(srcDir?.hidden.directories).toEqual(["src/sub"]);
    expect(srcDir?.hidden.contents.subdirectories.flatMap(sub => sub.files.map(file => [file.name, file.kind]))).toEqual([["extra.ts", "implementation"]]);
  });

  it("excludes filtered-out working code files when Show Code is unticked, leaving honest test-only folder counts and empty state when all filters are off (2026-12-05)", () => {
    const graph: ExplorerGraphPayload = {
      nodes: [
        { ...node("pkg/core/engine.ts"), archetype: "implementation" },
        { ...node("pkg/core/widget.tsx"), archetype: "component" },
        { ...node("pkg/core/engine.test.ts"), archetype: "test" },
        { ...node("pkg/code-only/helper.ts"), archetype: "implementation" },
        { ...node("pkg/misc/notes.yml"), archetype: "unsupported" }
      ],
      links: [],
      stats: { nodes: 5, links: 0, references: 0, dependenciesOutsideScan: 0 }
    };
    const testsOnly = (item: ExplorerNodePayload): boolean =>
      fileAllowedByFilters(item.archetype, { showCode: false, showTests: true, showAssets: false, showUnsupported: false });

    const pkgOpen = exploreBranches(null, graph, EMPTY_PIN_SET, testsOnly, { openDirectories: new Set(["pkg"]) });
    expect([...pkgOpen.closed.keys()]).toEqual(["pkg/core"]);
    expect(pkgOpen.closed.get("pkg/core")!.files).toBe(1);
    expect(pkgOpen.closed.get("pkg/core")!.contents!.files.map(file => [file.name, file.kind])).toEqual([["engine.test.ts", "test"]]);

    const allOff = (item: ExplorerNodePayload): boolean =>
      fileAllowedByFilters(item.archetype, { showCode: false, showTests: false, showAssets: false, showDocs: false, showUnsupported: false });
    const empty = exploreBranches(null, graph, EMPTY_PIN_SET, allOff, { openDirectories: new Set([""]) });
    expect(empty.subgraph.nodes).toEqual([]);
    expect(empty.closed.size).toBe(0);
  });

  it("places projected related-doc nodes into their real directories and cells without related: prefixes, and hides them when Show Docs is off", () => {
    const base: ExplorerGraphPayload = {
      nodes: [node("src/app.ts", "implementation")],
      links: [],
      stats: { nodes: 1, links: 0, references: 0, dependenciesOutsideScan: 0 }
    };
    const withDocs = withRelatedDocuments(base, [
      { sourceId: "src/app.ts", targetPath: "README.md", direction: "cited-by" },
      { sourceId: "src/app.ts", targetPath: "docs/guides/architecture.md", direction: "cites" }
    ]);

    const allOn = (item: ExplorerNodePayload): boolean =>
      fileAllowedByFilters(item.archetype, { showCode: true, showTests: true, showAssets: true, showDocs: true, showUnsupported: true });
    // Root open: README.md stands as a Document card at scan root, and `docs` is a closed folder with a document cell.
    const rootOpen = exploreBranches(null, withDocs, EMPTY_PIN_SET, allOn, { openDirectories: new Set([""]) });
    expect(rootOpen.subgraph.nodes.filter(n => !isClosedDirectory(n)).map(n => n.id)).toContain("related:README.md");
    const docsFolder = rootOpen.closed.get("docs");
    expect(docsFolder).toBeDefined();
    expect(docsFolder!.files).toBe(1);
    expect(docsFolder!.contents!.subdirectories[0]!.files).toEqual([
      expect.objectContaining({ name: "architecture.md", kind: "document" })
    ]);

    // Pinning src/app.ts pulls in both linked Document cards with their directed citation edges.
    const pinned = exploreBranches(withDocs.nodes[0], withDocs, addPin(EMPTY_PIN_SET, "src/app.ts", "*"), allOn);
    expect(pinned.subgraph.nodes.map(n => n.id).sort()).toEqual([
      "related:README.md",
      "related:docs/guides/architecture.md",
      "src/app.ts"
    ]);
    expect(pinned.subgraph.links).toContainEqual(expect.objectContaining({ sourceId: "related:README.md", targetId: "src/app.ts", kind: "cited-by" }));
    expect(pinned.subgraph.links).toContainEqual(expect.objectContaining({ sourceId: "src/app.ts", targetId: "related:docs/guides/architecture.md", kind: "related-doc" }));

    // Unchecking Show Docs omits Document cards and docs-only closed folders cleanly.
    const docsOff = (item: ExplorerNodePayload): boolean =>
      fileAllowedByFilters(item.archetype, { showCode: true, showTests: true, showAssets: true, showDocs: false, showUnsupported: true });
    const rootNoDocs = exploreBranches(null, withDocs, EMPTY_PIN_SET, docsOff, { openDirectories: new Set([""]) });
    expect(rootNoDocs.subgraph.nodes.some(n => n.archetype === "related-doc")).toBe(false);
    expect(rootNoDocs.closed.has("docs")).toBe(false);
  });

  it("keeps code columns and real code cycles intact when documents mutually cite multiple code files", () => {
    const a = node("src/a.ts", "implementation");
    const b = node("src/b.ts", "implementation");
    const c = node("src/c.ts", "implementation");
    const base: ExplorerGraphPayload = {
      nodes: [a, b, c],
      links: [
        { source: "src/b.ts", target: "src/a.ts", kind: "dependency" },
        { source: "src/c.ts", target: "src/b.ts", kind: "dependency" }
      ],
      stats: { nodes: 3, links: 2, references: 2, dependenciesOutsideScan: 0 }
    };
    // An ADR mutually cites both a.ts and c.ts (creating code <-> doc cycles if ranked flatly).
    const withAdr = withRelatedDocuments(base, [
      { sourceId: "src/a.ts", targetPath: "docs/adr.md", direction: "cited-by" },
      { sourceId: "src/a.ts", targetPath: "docs/adr.md", direction: "cites" },
      { sourceId: "src/c.ts", targetPath: "docs/adr.md", direction: "cited-by" },
      { sourceId: "src/c.ts", targetPath: "docs/adr.md", direction: "cites" }
    ]);
    const allOn = (item: ExplorerNodePayload): boolean =>
      fileAllowedByFilters(item.archetype, { showCode: true, showTests: true, showAssets: true, showDocs: true, showUnsupported: true });
    const result = exploreBranches(b, withAdr, addPin(addPin(EMPTY_PIN_SET, "src/b.ts", "*"), "src/a.ts", "*"), allOn, { directoryFlow: true });
    // Pure code DAG stays cycle-free and strictly ordered left-to-right (a < b < c).
    expect(result.ranking.cycles).toEqual([]);
    const colOf = new Map<string, number>();
    result.ranking.columns.forEach((col, i) => col.forEach(item => colOf.set(item.id, i)));
    expect(colOf.get("src/a.ts")!).toBeLessThan(colOf.get("src/b.ts")!);
    expect(colOf.get("src/b.ts")!).toBeLessThan(colOf.get("src/c.ts")!);
    // Every non-back edge strictly respects column order.
    for (const edge of result.subgraph.links) {
      if (edge.sourceId === edge.targetId) continue;
      if (!result.ranking.back.has(edgeKey(edge))) {
        expect(colOf.get(edge.targetId)!).toBeLessThan(colOf.get(edge.sourceId)!);
      }
    }
  });

  it("keeps ancestor root columns and loose blocks anchored when closed doc folders and root docs cite an opened child directory (2026-12-06)", () => {
    const baseFiles = [
      node("tsconfig.base.json", "asset"),
      node("tsconfig.json", "asset"),
      node("slopcop.config.json", "asset"),
      node(".nvmrc", "unsupported"),
      node("packages/stored/index.ts", "implementation"),
      node("packages/engine/core.ts", "implementation"),
      node("packages/explorer/src/client/c0.ts", "implementation"),
      node("packages/explorer/src/client/c1.ts", "implementation"),
      node("packages/explorer/src/client/c2.ts", "implementation"),
      node("packages/explorer/src/client/c3.ts", "implementation"),
      node("packages/explorer/src/client/tsconfig.json", "asset"),
      node(".devcontainer/dev.json", "asset")
    ];
    const base: ExplorerGraphPayload = {
      nodes: baseFiles,
      links: [
        // Root internal config chain and sibling package dependency (stored -> tsconfig.base -> tsconfig, engine, client/tsconfig).
        { source: "tsconfig.base.json", target: "packages/stored/index.ts", kind: "dependency" },
        { source: "tsconfig.json", target: "tsconfig.base.json", kind: "dependency" },
        { source: "packages/engine/core.ts", target: "tsconfig.base.json", kind: "dependency" },
        { source: "packages/explorer/src/client/tsconfig.json", target: "tsconfig.base.json", kind: "dependency" },
        // Deep opened child chain (c0 -> c1 -> c2 -> c3).
        { source: "packages/explorer/src/client/c1.ts", target: "packages/explorer/src/client/c0.ts", kind: "dependency" },
        { source: "packages/explorer/src/client/c2.ts", target: "packages/explorer/src/client/c1.ts", kind: "dependency" },
        { source: "packages/explorer/src/client/c3.ts", target: "packages/explorer/src/client/c2.ts", kind: "dependency" }
      ],
      stats: { nodes: baseFiles.length, links: 7, references: 7, dependenciesOutsideScan: 0 }
    };
    // Closed doc-only folder (.mdmd) and root doc (AGENTS.md) mutually cite both root configs and deep client files,
    // plus a doc inside mixed closed folder .devcontainer cites tsconfig.base.json.
    const withDocs = withRelatedDocuments(base, [
      { sourceId: "tsconfig.base.json", targetPath: ".mdmd/adr.md", direction: "cites" },
      { sourceId: "packages/explorer/src/client/c2.ts", targetPath: ".mdmd/adr.md", direction: "cited-by" },
      { sourceId: "packages/explorer/src/client/c3.ts", targetPath: ".mdmd/adr.md", direction: "cited-by" },
      { sourceId: "packages/engine/core.ts", targetPath: ".mdmd/adr.md", direction: "cited-by" },
      { sourceId: ".nvmrc", targetPath: "AGENTS.md", direction: "cited-by" },
      { sourceId: "packages/explorer/src/client/c3.ts", targetPath: "AGENTS.md", direction: "cited-by" },
      { sourceId: "tsconfig.base.json", targetPath: ".devcontainer/README.md", direction: "cites" }
    ]);
    const allOn = (item: ExplorerNodePayload): boolean =>
      fileAllowedByFilters(item.archetype, { showCode: true, showTests: true, showAssets: true, showDocs: true, showUnsupported: true });
    const colOf = (res: ReturnType<typeof exploreBranches>): Map<string, number> =>
      new Map(res.ranking.columns.flatMap((col, i) => col.map(item => [item.id, i] as const)));

    const ancestors = ["", "packages", "packages/explorer", "packages/explorer/src"];
    const before = exploreBranches(null, withDocs, EMPTY_PIN_SET, allOn, { openDirectories: new Set(ancestors), directoryFlow: true });
    const after = exploreBranches(null, withDocs, EMPTY_PIN_SET, allOn, { openDirectories: new Set([...ancestors, "packages/explorer/src/client"]), directoryFlow: true });
    const colsBefore = colOf(before);
    const colsAfter = colOf(after);

    // Root's config chain and loose file stay anchored locally rather than getting dragged past client by .mdmd or AGENTS.md.
    expect(colsAfter.get("tsconfig.base.json")).toBe(colsBefore.get("tsconfig.base.json"));
    expect(colsAfter.get("tsconfig.json")).toBe(colsBefore.get("tsconfig.json"));
    expect(colsAfter.get("slopcop.config.json")!).toBeLessThanOrEqual(colsBefore.get("slopcop.config.json")!);
    // Root's real code conduit into packages/engine stays strictly forward (never flipped into a false back-edge by .mdmd).
    expect(colsAfter.get("tsconfig.base.json")!).toBeLessThan(colsAfter.get("packages/engine")!);
    // Deep client chain keeps its strict left-to-right order and root's loose file stays before client's tail.
    expect(colsAfter.get("packages/explorer/src/client/c0.ts")!).toBeLessThan(colsAfter.get("packages/explorer/src/client/c3.ts")!);
    expect(colsAfter.get("slopcop.config.json")!).toBeLessThanOrEqual(colsAfter.get("packages/explorer/src/client/c3.ts")!);
  });
});

describe("unified Show Assets and Show Unsupported Files filter logic in 2D (2026-12-06)", () => {
  // Mirror-image fixture: identical directory structure with an asset and an unsupported file in each location so we can
  // assert that unticking Show Assets and unticking Show Unsupported Files follow the exact same exclusion rule.
  const graph: ExplorerGraphPayload = {
    nodes: [
      node("index.ts", "implementation"),
      node("logo.png", "asset"),
      node(".gitattributes", "unsupported"),
      node("src/app.ts", "implementation"),
      node("src/banner.svg", "asset"),
      node("src/ci.yml", "unsupported"),
      node("src/sub/deep.ts", "implementation"),
      node("src/sub/icon.png", "asset"),
      node("src/sub/schema.xsd", "unsupported"),
      node("assets-only/sprite.png", "asset"),
      node("unsupported-only/config.yml", "unsupported")
    ],
    links: [
      { source: "src/app.ts", target: "src/banner.svg", sourceSymbol: "value", targetSymbol: "*", kind: "dependency" as const },
      { source: "src/app.ts", target: "src/ci.yml", sourceSymbol: "value", targetSymbol: "*", kind: "dependency" as const }
    ],
    stats: { nodes: 11, links: 2, references: 2, dependenciesOutsideScan: 0 }
  };
  const openDirectories = new Set(["", "src"]);
  const drawn = (result: ReturnType<typeof exploreBranches>) => result.subgraph.nodes.filter(item => !isClosedDirectory(item)).map(item => item.id).sort();
  const predicateFor = (filters: { showCode: boolean; showTests: boolean; showAssets: boolean; showUnsupported: boolean }, pins = EMPTY_PIN_SET) =>
    (item: ExplorerNodePayload): boolean =>
      pins.entries.some(pin => pin.nodeId === item.id) || fileAllowedByFilters(item.archetype, filters);

  it("draws both assets and unsupported files when both checkboxes are ticked", () => {
    const allOn = predicateFor({ showCode: true, showTests: true, showAssets: true, showUnsupported: true });
    const result = exploreBranches(null, graph, EMPTY_PIN_SET, allOn, { openDirectories });
    expect(drawn(result)).toEqual([".gitattributes", "index.ts", "logo.png", "src/app.ts", "src/banner.svg", "src/ci.yml"]);
    expect([...result.closed.keys()].sort()).toEqual(["assets-only", "src/sub", "unsupported-only"]);
    expect(result.closed.get("src/sub")!.files).toBe(3);
    expect(result.rootUnsupported).toBeNull();
  });

  it("excludes unsupported files cleanly with zero ghost cells or root line, matching Show Assets identically", () => {
    const hideAssets = exploreBranches(null, graph, EMPTY_PIN_SET,
      predicateFor({ showCode: true, showTests: true, showAssets: false, showUnsupported: true }), { openDirectories });
    const hideUnsupported = exploreBranches(null, graph, EMPTY_PIN_SET,
      predicateFor({ showCode: true, showTests: true, showAssets: true, showUnsupported: false }), { openDirectories });

    // Neither leaves hidden ghost cells in opened directories or a root-unsupported line.
    expect(hideAssets.rootUnsupported).toBeNull();
    expect(hideUnsupported.rootUnsupported).toBeNull();
    expect(hideAssets.directories.get("src")!.hidden.files).toEqual([]);
    expect(hideUnsupported.directories.get("src")!.hidden.files).toEqual([]);

    // Unticking Show Assets drops asset cards, drops asset-only closed dirs, and removes assets from mixed closed dirs.
    expect(drawn(hideAssets)).toEqual([".gitattributes", "index.ts", "src/app.ts", "src/ci.yml"]);
    expect([...hideAssets.closed.keys()].sort()).toEqual(["src/sub", "unsupported-only"]);
    expect(hideAssets.closed.get("src/sub")!.files).toBe(2);
    expect(hideAssets.closed.get("src/sub")!.contents!.files.map(file => file.kind)).toEqual(["implementation", UNSUPPORTED_KIND]);

    // Unticking Show Unsupported Files does the exact symmetric thing for unsupported files.
    expect(drawn(hideUnsupported)).toEqual(["index.ts", "logo.png", "src/app.ts", "src/banner.svg"]);
    expect([...hideUnsupported.closed.keys()].sort()).toEqual(["assets-only", "src/sub"]);
    expect(hideUnsupported.closed.get("src/sub")!.files).toBe(2);
    expect(hideUnsupported.closed.get("src/sub")!.contents!.files.map(file => file.kind)).toEqual(["implementation", "asset"]);
  });

  it("keeps an explicitly pinned asset or unsupported file visible even when its checkbox is unticked", () => {
    const pinAsset = addPin(EMPTY_PIN_SET, "logo.png", "*");
    const assetResult = exploreBranches(null, graph, pinAsset,
      predicateFor({ showCode: true, showTests: true, showAssets: false, showUnsupported: true }, pinAsset), { openDirectories });
    expect(drawn(assetResult)).toContain("logo.png");
    expect(drawn(assetResult)).not.toContain("src/banner.svg");

    const pinUnsupported = addPin(EMPTY_PIN_SET, ".gitattributes", "*");
    const unsupportedResult = exploreBranches(null, graph, pinUnsupported,
      predicateFor({ showCode: true, showTests: true, showAssets: true, showUnsupported: false }, pinUnsupported), { openDirectories });
    expect(drawn(unsupportedResult)).toContain(".gitattributes");
    expect(drawn(unsupportedResult)).not.toContain("src/ci.yml");
    expect(unsupportedResult.rootUnsupported).toBeNull();
  });
});

describe("a pin on a file that many use (the hub trial, 2026-12-03)", () => {
  const N = 4;
  /** A graph of files, each using the hub, or used by it where named so. */
  function hubGraph(hub: string, users: string[], usedByHub: string[] = [], others: string[] = [], archetypes: Record<string, string> = {}): ExplorerGraphPayload {
    const ids = [hub, ...users, ...usedByHub, ...others];
    const links = [
      ...users.map(user => ({ source: user, target: hub, sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const })),
      ...usedByHub.map(file => ({ source: hub, target: file, sourceSymbol: "value", targetSymbol: "value", kind: "dependency" as const }))
    ];
    return { nodes: ids.map(file => node(file, archetypes[file])), links, stats: { nodes: ids.length, links: links.length, references: links.length, dependenciesOutsideScan: 0 } };
  }
  const range = (prefix: string, count: number): string[] => Array.from({ length: count }, (_, at) => `${prefix}${String(at).padStart(2, "0")}.ts`);
  const cardsOf = (result: ReturnType<typeof exploreBranches>): string[] => result.subgraph.nodes.filter(item => !isClosedDirectory(item) && !isRootUnsupported(item)).map(item => item.id).sort();
  /**
   * The oracle: every file joined to a pinned file is a card, a compact member, or counted in exactly one drawn
   * directory's count (a closed box over it, or a drawn directory's hidden files or hidden subdirectory over it);
   * never two of these and never none. Every closed box drawn is a real directory that holds a file, and a box that the
   * trial drew holds a joined file.
   */
  function holdsTheOracle(graph: ExplorerGraphPayload, result: ReturnType<typeof exploreBranches>, pinned: string[], include: (file: string) => boolean = () => true): void {
    const joined = new Set<string>();
    for (const link of graph.links) {
      const source = link.source as string, target = link.target as string;
      if (pinned.includes(target) && !pinned.includes(source)) joined.add(source);
      if (pinned.includes(source) && !pinned.includes(target)) joined.add(target);
    }
    const cards = new Set(cardsOf(result));
    const files = new Set(graph.nodes.map(item => item.id));
    // Everything drawn has a place in the columns: a closed box the layout does not place would stand over the cards.
    const placed = result.ranking.columns.flat().map(item => item.id);
    for (const item of result.subgraph.nodes) if (!isRootUnsupported(item)) expect(placed.filter(id => id === item.id), `${item.id} has one place`).toHaveLength(1);
    for (const box of result.closed.keys()) expect([...files].some(file => file.startsWith(`${box}/`)), `${box} holds a file`).toBe(true);
    for (const [box, closed] of result.closed) if (closed.joined) expect([...joined].some(file => file.startsWith(`${box}/`)), `${box} holds a joined file`).toBe(true);
    for (const file of joined) {
      if (!include(file)) continue;
      const places = [
        ...(cards.has(file) ? ["card"] : []),
        ...[...result.closed.keys()].filter(box => file.startsWith(`${box}/`)).map(box => `box ${box}`),
        ...[...result.directories].filter(([, disclosure]) => disclosure.hidden.files.includes(file) || disclosure.hidden.directories.some(sub => file.startsWith(`${sub}/`)))
          .map(([directory]) => `cells of ${directory || "the root"}`),
        // The scan root has no handle: its own undrawn files stand at the picture's foot.
        ...(result.rootUnsupported?.files.includes(file) ? ["the root's place"] : [])
      ];
      expect(places, `${file} is drawn or counted once`).toHaveLength(1);
    }
    // Every joined file the trial folded and the picture does not draw is counted, by its side, on exactly one drawn
    // folder: a closed box, a drawn directory's handle (the pin's own among them), or the scan root's place.
    const expected = { users: 0, used: 0 };
    for (const file of result.joinedUndrawn) {
      if (cards.has(file) || result.members.has(file) || !include(file)) continue;
      if (graph.links.some(link => link.source === file && pinned.includes(link.target as string))) expected.users += 1;
      if (graph.links.some(link => link.target === file && pinned.includes(link.source as string))) expected.used += 1;
    }
    const counted = { users: 0, used: 0 };
    const add = (joined?: { users: number; used: number }): void => { if (joined) { counted.users += joined.users; counted.used += joined.used; } };
    for (const closed of result.closed.values()) add(closed.joined);
    for (const disclosure of result.directories.values()) add(disclosure.hidden.joined);
    add(result.rootUnsupported?.joined);
    expect(counted, "the folded joined files counted on the folders").toEqual(expected);
    // A drawn directory's count stands on its band's handle: every directory counting joined files, or folding back
    // those asked for, is a band of the ordered picture (2026-12-04: one collapsed into its only child said them nowhere).
    const bands: string[] = [];
    const walk = (list: ReturnType<typeof orderExploration>["order"]["bands"][number]["children"]): void => { for (const band of list) { bands.push(band.directory); walk(band.children); } };
    walk(orderExploration(result).order.bands);
    for (const [directory, disclosure] of result.directories) {
      if (disclosure.hidden.joined || disclosure.asked) expect(bands, `${directory}, which counts joined files, is drawn`).toContain(directory);
    }
  }

  it("changes nothing while the joined files number at most N", () => {
    const graph = hubGraph("lib/hub.ts", ["lib/a.ts", "app/b.ts", "app/deep/c.ts"]);
    const pins = addPin(EMPTY_PIN_SET, "lib/hub.ts", "*");
    const today = exploreBranches(null, graph, pins, () => true);
    const trial = exploreBranches(null, graph, pins, () => true, { hub: { limit: N } });
    expect(cardsOf(trial)).toEqual(cardsOf(today));
    expect([...trial.closed.keys()]).toEqual([]);
    expect(trial.joinedUndrawn.size).toBe(0);
  });

  it("folds a hub whose users share its folder: none of them a card unasked, and pressing discloses them directly", () => {
    const graph = hubGraph("public/hub.ps1", range("public/use", 9), [], ["public/alone.ps1"]);
    const result = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "public/hub.ps1", "*"), () => true, { hub: { limit: N } });
    expect(cardsOf(result)).toEqual(["public/hub.ps1"]);
    expect(result.directories.get("public")!.hidden.files).toEqual(expect.arrayContaining(range("public/use", 9)));
    expect(result.joinedUndrawn.size).toBe(9);
    // The pin's own folder counts them on its handle with its direct folded files list, and the pinned card says none is hidden by a filter.
    expect(result.directories.get("public")!.hidden.joined).toEqual({ users: 9, used: 0 });
    expect(result.directories.get("public")!.hidden.directJoined).toBe(9);
    expect(result.directories.get("public")!.hidden.joinedFiles).toHaveLength(9);
    expect(result.hiddenConnections.get("public/hub.ps1")).toBeUndefined();
    // Explicitly asking for this directory discloses all 9 direct connected files as cards and records `asked` to fold them back (no dead `opensNothing` trap).
    const pressed = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "public/hub.ps1", "*"), () => true, { hub: { limit: N, openConnected: new Set(["public"]) } });
    expect(cardsOf(pressed)).toEqual(expect.arrayContaining(["public/hub.ps1", ...range("public/use", 9)]));
    expect(pressed.directories.get("public")!.asked).toEqual({ users: 9, used: 0 });
    expect(pressed.directories.get("public")!.hidden.joined).toBeUndefined();
    holdsTheOracle(graph, result, ["public/hub.ps1"]);
    holdsTheOracle(graph, pressed, ["public/hub.ps1"]);
  });

  it("stands each folder beside the pin's path closed, at the highest level holding no pin, counted by side", () => {
    const users = ["src/app/a.ts", "src/app/b.ts", "src/app/deep/c.ts", "src/other/d.ts", "tools/e.ts", "tools/x/f.ts"];
    const graph = hubGraph("src/core/hub.ts", users, ["src/other/g.ts"], ["src/core/sibling.ts", "quiet/q.ts"]);
    const result = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*"), () => true, { hub: { limit: N } });
    expect(cardsOf(result)).toEqual(["src/core/hub.ts"]);
    expect([...result.closed.keys()].sort()).toEqual(["src/app", "src/other", "tools"]);
    expect(result.closed.get("src/app")!.joined).toEqual({ users: 3, used: 0 });
    expect(result.closed.get("src/other")!.joined).toEqual({ users: 1, used: 1 });
    expect(result.closed.get("tools")!.joined).toEqual({ users: 2, used: 0 });
    // Even a box holding more than N direct connected files records directJoined/joinedFiles and opens all of them when asked (never opens nothing).
    const crowd = hubGraph("src/core/hub.ts", [...range("tools/t", N + 2), ...range("app/u", N + 1), "app/deep/v.ts"]);
    const crowded = exploreBranches(null, crowd, addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*"), () => true, { hub: { limit: N } });
    expect(crowded.closed.get("tools")!.directJoined).toBe(N + 2);
    expect(crowded.closed.get("tools")!.joinedFiles).toHaveLength(N + 2);
    const unfoldedTools = exploreBranches(null, crowd, addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*"), () => true, { hub: { limit: N, openConnected: new Set(["tools"]) } });
    expect(cardsOf(unfoldedTools)).toEqual(expect.arrayContaining(["src/core/hub.ts", ...range("tools/t", N + 2)]));
    expect(unfoldedTools.directories.get("tools")!.asked).toEqual({ users: N + 2, used: 0 });
    // A folder holding no joined file is no box: it stays counted among its parent's cells.
    expect(result.closed.has("quiet")).toBe(false);
    expect(result.directories.get("src/core")!.hidden.files).toEqual(["src/core/sibling.ts"]);
    holdsTheOracle(graph, result, ["src/core/hub.ts"]);
    holdsTheOracle(crowd, unfoldedTools, ["src/core/hub.ts"]);
  });

  it("spends one budget nearest the pin first, a directory all or none", () => {
    // Three in the pin's own folder fit N = 4; the root's two would make five, so neither of the root's is a card.
    const graph = hubGraph("lib/hub.ts", ["lib/a.ts", "lib/b.ts", "lib/c.ts", "top1.ts", "top2.ts", "far/x.ts"]);
    const result = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "lib/hub.ts", "*"), () => true, { hub: { limit: N } });
    expect(cardsOf(result)).toEqual(["lib/a.ts", "lib/b.ts", "lib/c.ts", "lib/hub.ts"]);
    expect([...result.closed.keys()]).toEqual(["far"]);
    // The root has no handle for its cells: its two stand at the picture's foot.
    expect(result.rootUnsupported?.files).toEqual(["top1.ts", "top2.ts"]);
    holdsTheOracle(graph, result, ["lib/hub.ts"]);
  });

  // The shelf sample's shape (2026-12-04): the pin's folder's own few are cards; the folder above it has more than the
  // budget left and draws none of its own, only the pin's folder, so its count is its handle's alone.
  it("draws the folder above the pin's whose connected files go to its cells, though it holds the pin's folder alone", () => {
    const graph = hubGraph("src/commands/core/registry.ts", ["src/commands/core/help.ts", ...range("src/commands/c", N + 1), "src/cli/main.ts"]);
    const result = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "src/commands/core/registry.ts", "*"), () => true, { hub: { limit: N } });
    expect(cardsOf(result)).toEqual(["src/commands/core/help.ts", "src/commands/core/registry.ts"]);
    expect(result.directories.get("src/commands")!.hidden.joined).toEqual({ users: N + 1, used: 0 });
    holdsTheOracle(graph, result, ["src/commands/core/registry.ts"]);
    expect(result.order.kept).toEqual(new Set(["src/commands"]));
    // What the picture folded around, whose conduits to the closed folders stand at rest: the pin; a landing the same.
    expect(result.foldedAround).toEqual(new Set(["src/commands/core/registry.ts"]));
    const landed = exploreBranches(graph.nodes.find(item => item.id === "src/commands/core/registry.ts")!, graph, EMPTY_PIN_SET, () => true, { hub: { limit: N } });
    expect(landed.foldedAround).toEqual(new Set(["src/commands/core/registry.ts"]));
    expect(exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "src/commands/core/registry.ts", "*"), () => true).foldedAround, "the trial off, nothing").toBeUndefined();
    expect(exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "src/commands/core/registry.ts", "*"), () => true, { hub: { limit: 100 } }).foldedAround, "nothing folded, nothing").toBeUndefined();
  });

  // Tuning's membrane depth draws membranes no deeper than so many folders below the picture's common folder: shallower
  // than a folder that counts joined files, it cut that folder away again, and its count with it (2026-12-04).
  it("keeps a folder that counts joined files under a membrane depth shallower than it, and still cuts what is deeper", () => {
    const graph = hubGraph("src/commands/core/registry.ts", ["src/commands/core/help.ts", ...range("src/commands/c", N + 1), "src/cli/main.ts"]);
    for (const membraneDepth of [0, 1, 2, null]) {
      const result = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "src/commands/core/registry.ts", "*"), () => true, { hub: { limit: N }, membraneDepth });
      holdsTheOracle(graph, result, ["src/commands/core/registry.ts"]);
      const bands: string[] = [];
      const walk = (list: ReturnType<typeof orderExploration>["order"]["bands"][number]["children"]): void => { for (const band of list) { bands.push(band.directory); walk(band.children); } };
      walk(orderExploration(result).order.bands);
      // The pin's own folder, two below the common folder `src`, is a membrane only where the depth reaches it: the depth
      // still cuts what is not kept.
      expect(bands.includes("src/commands/core"), `depth ${membraneDepth}: core drawn`).toBe(membraneDepth === null || membraneDepth >= 2);
    }
  });

  it("draws the connected files of a folder opened whole as cards, wired to the pin, beside its other files as members", () => {
    const graph = hubGraph("src/core/hub.ts", [...range("src/app/u", N + 2), ...range("tools/t", 3)], [], ["src/app/quiet.ts"]);
    const opened = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*"), () => true, { openDirectories: new Set(["src/app"]), hub: { limit: N } });
    expect(cardsOf(opened)).toEqual(expect.arrayContaining(range("src/app/u", N + 2)));
    expect([...opened.members]).toEqual(["src/app/quiet.ts"]);
    expect(opened.subgraph.links.some(link => link.sourceId.startsWith("src/app/u") && link.targetId === "src/core/hub.ts")).toBe(true);
    // The folder not opened stands closed and counted as before.
    expect(opened.closed.get("tools")!.joined).toEqual({ users: 3, used: 0 });
    holdsTheOracle(graph, opened, ["src/core/hub.ts"]);
  });

  it("folds a hub at the scan's root", () => {
    const graph = hubGraph("hub.ts", [...range("a/u", 3), ...range("b/c/u", 3), "top.ts"]);
    const result = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "hub.ts", "*"), () => true, { hub: { limit: N } });
    expect(cardsOf(result)).toEqual(["hub.ts", "top.ts"]);
    expect([...result.closed.keys()].sort()).toEqual(["a", "b"]);
    expect(result.closed.get("b")!.joined).toEqual({ users: 3, used: 0 });
    holdsTheOracle(graph, result, ["hub.ts"]);
  });

  it("discloses a pressed folder one level down with a budget of its own", () => {
    const graph = hubGraph("src/core/hub.ts", ["src/app/a.ts", "src/app/b.ts", "src/app/deep/c.ts", ...range("tools/t", 5)]);
    const result = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*"), () => true, { hub: { limit: N, openConnected: new Set(["src/app"]) } });
    expect(cardsOf(result)).toEqual(["src/app/a.ts", "src/app/b.ts", "src/core/hub.ts"]);
    expect([...result.closed.keys()].sort()).toEqual(["src/app/deep", "tools"]);
    holdsTheOracle(graph, result, ["src/core/hub.ts"]);
    // Its handle counts what the press opened, drawn or not, the press that folds it back; no other directory's does.
    expect(result.directories.get("src/app")!.asked).toEqual({ users: 3, used: 0 });
    expect([...result.directories].filter(([, disclosure]) => disclosure.asked).map(([directory]) => directory)).toEqual(["src/app"]);
  });

  it("holds the oracle with two pins, one a hub", () => {
    const graph = hubGraph("src/core/hub.ts", [...range("src/app/u", 6), "lone/l.ts"], [], ["solo/p.ts", "solo/q.ts"]);
    graph.links.push({ source: "solo/q.ts", target: "solo/p.ts", sourceSymbol: "value", targetSymbol: "value", kind: "dependency" });
    const pins = addPin(addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*"), "solo/p.ts", "*");
    const result = exploreBranches(null, graph, pins, () => true, { hub: { limit: N } });
    expect(cardsOf(result)).toEqual(expect.arrayContaining(["solo/p.ts", "src/core/hub.ts"]));
    holdsTheOracle(graph, result, ["src/core/hub.ts", "solo/p.ts"]);
  });

  it("holds the oracle with tests hidden and with unsupported files hidden", () => {
    const users = [...range("src/app/u", 3), ...range("tests/t", 3), "src/app/notes.yml", "conf/c.yml"];
    const archetypes = {
      ...Object.fromEntries(range("tests/t", 3).map(file => [file, "test"])),
      "src/app/notes.yml": "unsupported",
      "conf/c.yml": "unsupported"
    };
    const graph = hubGraph("src/core/hub.ts", users, [], [], archetypes);
    const allowed = (item: ExplorerNodePayload): boolean =>
      fileAllowedByFilters(item.archetype, { showCode: true, showTests: false, showAssets: true, showUnsupported: false });
    const result = exploreBranches(null, graph, addPin(EMPTY_PIN_SET, "src/core/hub.ts", "*"), allowed, { hub: { limit: N } });
    expect([...result.closed.keys()].sort()).toEqual([]);
    // Both tests (3) and unsupported files (2) are hidden by filters uniformly, totaling 5 hidden connections.
    expect(result.hiddenConnections.get("src/core/hub.ts")).toBe(5);
    holdsTheOracle(graph, result, ["src/core/hub.ts"], file => !file.startsWith("tests/") && !file.endsWith(".yml"));
  });
});

describe("mixed code-and-document Flow ranking (2026-12-11)", () => {
  const docEdge = (consumer: string, provider: string, kind: "related-doc" | "cited-by" = "related-doc"): LocalEdge => ({
    sourceId: consumer,
    targetId: provider,
    direction: "inbound",
    kind
  });
  const colMap = (ranking: ReturnType<typeof rankBranches>): Map<string, number> =>
    new Map(ranking.columns.flatMap((col, idx) => col.map(item => [item.id, idx] as const)));
  const expectConsistentClassification = (ranking: ReturnType<typeof rankBranches>, edges: readonly LocalEdge[]): void => {
    const at = colMap(ranking);
    for (const edge of edges) {
      if (edge.sourceId === edge.targetId) continue;
      const isBack = ranking.back.has(edgeKey(edge));
      const forward = at.get(edge.targetId)! < at.get(edge.sourceId)!;
      expect(isBack, `${edge.targetId} -> ${edge.sourceId}`).toBe(!forward);
    }
  };

  it("hits the exact 9-wire lower bound on the Turn 8 AGENTS.md 1-pin topology and keeps all acyclic leaf consumers forward", () => {
    const files: ExplorerNodePayload[] = [
      node("AGENTS.md", "document"),
      node(".github/copilot-instructions.md", "document"),
      node("CLAUDE.md", "document"),
      node("GEMINI.md", "document"),
      node("docs/architecture/architectural-decisions.md", "document"),
      node("docs/architecture/explorer-2d-local-map.md", "document"),
      node("docs/architecture/explorer-3d-local-map.md", "document"),
      node("docs/architecture/explorer-shell.md", "document"),
      node("docs/design-philosophy.md", "document"),
      node("docs/design-system/design-system.md", "document"),
      node("docs/guides/cli-reference.md", "document"),
      node("docs/internal-tooling.md", "document"),
      node("docs/vision.md", "document"),
      node(".nvmrc", "unsupported"),
      node("package.json", "implementation")
    ];
    // Exact 45 directed edges (consumer, provider) from AGENTS.md's 1-hop neighborhood, containing 9 mutual pairs.
    const rawEdges: Array<[string, string, "related-doc" | "cited-by"]> = [
      [".github/copilot-instructions.md", "AGENTS.md", "related-doc"],
      ["CLAUDE.md", "AGENTS.md", "related-doc"],
      ["GEMINI.md", "AGENTS.md", "related-doc"],
      ["AGENTS.md", ".nvmrc", "cited-by"],
      ["AGENTS.md", "package.json", "cited-by"],
      ["AGENTS.md", "docs/architecture/architectural-decisions.md", "related-doc"],
      ["AGENTS.md", "docs/architecture/explorer-2d-local-map.md", "related-doc"],
      ["AGENTS.md", "docs/architecture/explorer-3d-local-map.md", "related-doc"],
      ["AGENTS.md", "docs/architecture/explorer-shell.md", "related-doc"],
      ["AGENTS.md", "docs/design-philosophy.md", "related-doc"],
      ["AGENTS.md", "docs/design-system/design-system.md", "related-doc"],
      ["AGENTS.md", "docs/guides/cli-reference.md", "related-doc"],
      ["AGENTS.md", "docs/internal-tooling.md", "related-doc"],
      ["AGENTS.md", "docs/vision.md", "related-doc"],
      ["docs/architecture/architectural-decisions.md", "docs/architecture/explorer-2d-local-map.md", "related-doc"],
      ["docs/architecture/architectural-decisions.md", "docs/architecture/explorer-3d-local-map.md", "related-doc"],
      ["docs/architecture/architectural-decisions.md", "docs/architecture/explorer-shell.md", "related-doc"],
      ["docs/architecture/architectural-decisions.md", "docs/design-system/design-system.md", "related-doc"],
      ["docs/architecture/explorer-2d-local-map.md", "docs/architecture/explorer-3d-local-map.md", "related-doc"],
      ["docs/architecture/explorer-2d-local-map.md", "docs/architecture/explorer-shell.md", "related-doc"],
      ["docs/architecture/explorer-3d-local-map.md", "docs/architecture/explorer-2d-local-map.md", "related-doc"],
      ["docs/architecture/explorer-3d-local-map.md", "docs/architecture/explorer-shell.md", "related-doc"],
      ["docs/architecture/explorer-shell.md", "docs/architecture/explorer-2d-local-map.md", "related-doc"],
      ["docs/architecture/explorer-shell.md", "docs/architecture/explorer-3d-local-map.md", "related-doc"],
      ["docs/architecture/explorer-shell.md", "docs/design-system/design-system.md", "related-doc"],
      ["docs/design-philosophy.md", "AGENTS.md", "related-doc"],
      ["docs/design-philosophy.md", "docs/architecture/explorer-2d-local-map.md", "related-doc"],
      ["docs/design-philosophy.md", "docs/architecture/explorer-3d-local-map.md", "related-doc"],
      ["docs/design-philosophy.md", "docs/architecture/explorer-shell.md", "related-doc"],
      ["docs/design-philosophy.md", "docs/design-system/design-system.md", "related-doc"],
      ["docs/design-philosophy.md", "docs/internal-tooling.md", "related-doc"],
      ["docs/design-philosophy.md", "docs/vision.md", "related-doc"],
      ["docs/design-system/design-system.md", "docs/architecture/architectural-decisions.md", "related-doc"],
      ["docs/design-system/design-system.md", "docs/architecture/explorer-2d-local-map.md", "related-doc"],
      ["docs/design-system/design-system.md", "docs/architecture/explorer-3d-local-map.md", "related-doc"],
      ["docs/design-system/design-system.md", "docs/architecture/explorer-shell.md", "related-doc"],
      ["docs/guides/cli-reference.md", "docs/internal-tooling.md", "related-doc"],
      ["docs/internal-tooling.md", "AGENTS.md", "related-doc"],
      ["docs/internal-tooling.md", "docs/guides/cli-reference.md", "related-doc"],
      ["docs/internal-tooling.md", "docs/vision.md", "related-doc"],
      ["docs/vision.md", "docs/architecture/explorer-2d-local-map.md", "related-doc"],
      ["docs/vision.md", "docs/architecture/explorer-3d-local-map.md", "related-doc"],
      ["docs/vision.md", "docs/architecture/explorer-shell.md", "related-doc"],
      ["docs/vision.md", "docs/guides/cli-reference.md", "related-doc"],
      ["docs/vision.md", "docs/internal-tooling.md", "related-doc"]
    ];
    const edges = rawEdges.map(([consumer, provider, kind]) => docEdge(consumer, provider, kind));
    const ranking = rankBranches(files, edges);
    expect(ranking.back.size).toBe(9);
    expect(ranking.cycles).toEqual([]);
    expectConsistentClassification(ranking, edges);

    const at = colMap(ranking);
    // All three leaf vendor instruction files sit strictly right of AGENTS.md (in the same leaf column) with forward wires.
    expect(at.get(".github/copilot-instructions.md")).toBeGreaterThan(at.get("AGENTS.md")!);
    expect(at.get("CLAUDE.md")).toBe(at.get(".github/copilot-instructions.md"));
    expect(at.get("GEMINI.md")).toBe(at.get(".github/copilot-instructions.md"));
    expect(at.get(".nvmrc")).toBeLessThan(at.get("AGENTS.md")!);
    expect(at.get("package.json")).toBeLessThan(at.get("AGENTS.md")!);
  });

  it("places acyclic doc consumers identically regardless of filename sorting or input shuffling", () => {
    const build = (leafNames: readonly string[]): ReturnType<typeof rankBranches> => {
      const files = [
        node(".nvmrc", "unsupported"),
        node("AGENTS.md", "document"),
        ...leafNames.map(name => node(name, "document"))
      ];
      const edges = [
        docEdge("AGENTS.md", ".nvmrc", "cited-by"),
        ...leafNames.map(name => docEdge(name, "AGENTS.md", "related-doc"))
      ];
      return rankBranches(files, edges);
    };

    const canonical = build([".github/copilot-instructions.md", "CLAUDE.md", "GEMINI.md"]);
    const renamed = build(["00-alpha.md", "MM-middle.md", "ZZ-omega.md"]);
    for (const [ranking, leaves] of [
      [canonical, [".github/copilot-instructions.md", "CLAUDE.md", "GEMINI.md"]],
      [renamed, ["00-alpha.md", "MM-middle.md", "ZZ-omega.md"]]
    ] as const) {
      expect(ranking.back.size).toBe(0);
      const at = colMap(ranking);
      expect(at.get(".nvmrc")).toBe(0);
      expect(at.get("AGENTS.md")).toBe(1);
      for (const leaf of leaves) expect(at.get(leaf)).toBe(2);
    }

    // Reversed input array order produces the exact same columns.
    const reversedFiles = [node("GEMINI.md", "document"), node("CLAUDE.md", "document"), node("AGENTS.md", "document"), node(".nvmrc", "unsupported")];
    const reversedEdges = [docEdge("GEMINI.md", "AGENTS.md"), docEdge("CLAUDE.md", "AGENTS.md"), docEdge("AGENTS.md", ".nvmrc", "cited-by")];
    const reversed = rankBranches(reversedFiles, reversedEdges);
    expect(reversed.back.size).toBe(0);
    expect(reversed.columns.map(col => col.map(f => f.id))).toEqual([[".nvmrc"], ["AGENTS.md"], ["CLAUDE.md", "GEMINI.md"]]);
  });

  it("lets code-isolated non-doc files on opposite sides of a document float without fabricating a false cycle (README.md pattern)", () => {
    // oracle.test.ts provides to README.md (cited-by); devcontainer.json consumes README.md (related-doc); 0 code links between them.
    const files = [
      node("tests/oracle.test.ts", "test"),
      node("README.md", "document"),
      node(".devcontainer/devcontainer.json", "asset")
    ];
    const edges = [
      docEdge("README.md", "tests/oracle.test.ts", "cited-by"),
      docEdge(".devcontainer/devcontainer.json", "README.md", "related-doc")
    ];
    const ranking = rankBranches(files, edges);
    expect(ranking.back.size).toBe(0);
    expect(ranking.cycles).toEqual([]);
    expectConsistentClassification(ranking, edges);
    expect(ranking.columns.map(col => col.map(f => f.id))).toEqual([
      ["tests/oracle.test.ts"],
      ["README.md"],
      [".devcontainer/devcontainer.json"]
    ]);
  });

  it("solves multi-hop doc chains off and between anchored code columns while holding the code spine strict", () => {
    const files = [
      node("src/a.ts"),
      node("src/b.ts"),
      node("src/c.ts"),
      node("docs/step1.md", "document"),
      node("docs/step2.md", "document"),
      node("docs/tail1.md", "document"),
      node("docs/tail2.md", "document")
    ];
    const edges: LocalEdge[] = [
      dependency(["src/b.ts", "src/a.ts"]),
      dependency(["src/c.ts", "src/b.ts"]),
      // 2-hop doc chain strictly between a.ts and c.ts + 2-hop doc chain downstream of c.ts.
      docEdge("docs/step1.md", "src/a.ts", "cited-by"),
      docEdge("docs/step2.md", "docs/step1.md", "related-doc"),
      docEdge("src/c.ts", "docs/step2.md", "related-doc"),
      docEdge("docs/tail1.md", "src/c.ts", "cited-by"),
      docEdge("docs/tail2.md", "docs/tail1.md", "related-doc")
    ];
    const ranking = rankBranches(files, edges);
    expect(ranking.back.size).toBe(0);
    expect(ranking.cycles).toEqual([]);
    expectConsistentClassification(ranking, edges);
    const at = colMap(ranking);
    expect(at.get("src/a.ts")!).toBeLessThan(at.get("src/b.ts")!);
    expect(at.get("src/b.ts")!).toBeLessThan(at.get("src/c.ts")!);
    expect(at.get("src/a.ts")!).toBeLessThan(at.get("docs/step1.md")!);
    expect(at.get("docs/step1.md")!).toBeLessThan(at.get("docs/step2.md")!);
    expect(at.get("docs/step2.md")!).toBeLessThan(at.get("src/c.ts")!);
    expect(at.get("src/c.ts")!).toBeLessThan(at.get("docs/tail1.md")!);
    expect(at.get("docs/tail1.md")!).toBeLessThan(at.get("docs/tail2.md")!);
  });

  it("places a mutual code<->doc ADR right of code without splitting adjacent code columns or emitting code cycles", () => {
    const files = [node("src/a.ts"), node("src/b.ts"), node("src/c.ts"), node("docs/adr.md", "document")];
    const edges: LocalEdge[] = [
      dependency(["src/b.ts", "src/a.ts"]),
      dependency(["src/c.ts", "src/b.ts"]),
      docEdge("docs/adr.md", "src/a.ts", "cited-by"),
      docEdge("src/a.ts", "docs/adr.md", "related-doc"),
      docEdge("docs/adr.md", "src/c.ts", "cited-by"),
      docEdge("src/c.ts", "docs/adr.md", "related-doc")
    ];
    const ranking = rankBranches(files, edges);
    expect(ranking.cycles).toEqual([]);
    expect(ranking.back.size).toBe(2);
    expectConsistentClassification(ranking, edges);
    expect(ranking.columns.map(col => col.map(f => f.id))).toEqual([
      ["src/a.ts"],
      ["src/b.ts"],
      ["src/c.ts"],
      ["docs/adr.md"]
    ]);
  });

  it("ranks pure-document graphs with fewest-returns immediately, matching mixed graphs when non-doc filters toggle", () => {
    // Asymmetric weighted doc cycle: d1->d2 (wt 3), d2->d3 (wt 2), d3->d1 (wt 1); fewest returns breaks only d3->d1 (wt 1).
    const docs = [node("docs/d1.md", "document"), node("docs/d2.md", "document"), node("docs/d3.md", "document")];
    const docEdges: LocalEdge[] = [
      { ...docEdge("docs/d2.md", "docs/d1.md"), gathered: 3 },
      { ...docEdge("docs/d3.md", "docs/d2.md"), gathered: 2 },
      { ...docEdge("docs/d1.md", "docs/d3.md"), gathered: 1 }
    ];
    const pure = rankBranches(docs, docEdges);
    expect(pure.cycles).toEqual([]);
    expect(pure.back.size).toBe(1);
    expect(pure.columns.map(col => col.map(f => f.id))).toEqual([["docs/d1.md"], ["docs/d2.md"], ["docs/d3.md"]]);

    // Adding an isolated non-doc node keeps the exact same document ordering and back-edge set.
    const mixed = rankBranches([...docs, node(".nvmrc", "unsupported")], [...docEdges, docEdge("docs/d1.md", ".nvmrc", "cited-by")]);
    expect(mixed.cycles).toEqual([]);
    expect(mixed.back.size).toBe(1);
    expect(mixed.columns.map(col => col.map(f => f.id))).toEqual([[".nvmrc"], ["docs/d1.md"], ["docs/d2.md"], ["docs/d3.md"]]);
  });

  it("preserves Option C anchors when an opened pure-doc folder in Flow pins a doc linked to an external code file", () => {
    const graph: ExplorerGraphPayload = {
      nodes: [
        node("docs/a.md", "document"),
        node("docs/b.md", "document"),
        node("docs/c.md", "document"),
        node("docs/d.md", "document"),
        node("src/helper.ts", "implementation")
      ],
      links: [
        { source: "docs/b.md", target: "docs/a.md", kind: "related-doc" },
        { source: "docs/c.md", target: "docs/b.md", kind: "related-doc" },
        { source: "docs/d.md", target: "docs/c.md", kind: "related-doc" },
        // Pinning docs/c.md pulls in external src/helper.ts sitting strictly between docs/a.md (0) and docs/c.md (2).
        { source: "src/helper.ts", target: "docs/a.md", kind: "related-doc" },
        { source: "docs/c.md", target: "src/helper.ts", kind: "cited-by" }
      ],
      stats: { nodes: 5, links: 5, references: 5, dependenciesOutsideScan: 0 }
    };
    const opts = { openDirectories: new Set(["docs"]), directoryFlow: true };
    const before = exploreBranches(null, graph, EMPTY_PIN_SET, () => true, opts);
    const after = exploreBranches(null, graph, retainFile(EMPTY_PIN_SET, "docs/c.md"), () => true, opts);
    const beforeCols = colMap(before.ranking);
    const afterCols = colMap(after.ranking);
    expect(after.ranking.back.size).toBe(0);
    // Every opened doc file holds its exact base column while src/helper.ts fits into column 1 beside docs/b.md.
    for (const id of ["docs/a.md", "docs/b.md", "docs/c.md", "docs/d.md"]) {
      expect(afterCols.get(id), id).toBe(beforeCols.get(id));
    }
    expect(afterCols.get("src/helper.ts")).toBe(1);
  });
});
