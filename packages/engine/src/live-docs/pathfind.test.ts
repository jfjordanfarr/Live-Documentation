import { describe, expect, it } from "vitest";

import type { GraphEdge, GraphFile, LiveDocGraph } from "./graph";
import { components, fileGroups, getNeighbors, isEntry, notReadOn, pathTo, reachFrom, reachability, routeBetween, searchGraph, searchSymbolPath, symbolReach, under, walk, walkBetween } from "./pathfind";

/** A graph from the files each file depends on, and the dependencies of each that resolved to no file. */
function graphOf(dependencies: Record<string, string[]>, unresolved: Record<string, string[]> = {}): LiveDocGraph {
  const files: Record<string, GraphFile> = {};
  const fileOf = (codePath: string): GraphFile => {
    files[codePath] ??= { codePath, archetype: "implementation", entries: [], authored: "", dependencies: [], edges: [], outbound: [], inbound: [], symbols: [] };
    return files[codePath];
  };
  for (const [from, targets] of Object.entries(dependencies)) {
    const file = fileOf(from);
    for (const to of targets) {
      fileOf(to).inbound.push(from);
      file.edges.push({ kind: "import", label: to, to } as GraphEdge);
      file.outbound.push(to);
    }
  }
  for (const [from, labels] of Object.entries(unresolved)) {
    for (const label of labels) {
      fileOf(from).edges.push({ kind: "import", label } as GraphEdge);
    }
  }
  return { root: ".live-documentation", files };
}

// a depends on b, b on c; d depends on c too; e stands alone.
const graph = graphOf({ a: ["b"], b: ["c"], d: ["c"], e: [] }, { c: ["fs"] });
const outbound = (id: string): readonly string[] => getNeighbors(graph, id, "outbound");
const inbound = (id: string): readonly string[] => getNeighbors(graph, id, "inbound");

describe("walk", () => {
  it("reaches every file by the fewest hops, remembers how, and stops where nothing new lies beyond", () => {
    const found = walk(["a"], outbound);
    expect([...found.hops]).toEqual([["a", 0], ["b", 1], ["c", 2]]);
    expect([...found.parents]).toEqual([["b", "a"], ["c", "b"]]);
    expect(found.reached).toBeUndefined();
    expect(found.stops).toEqual([{ id: "c", reason: "terminal" }]);
    expect(pathTo(found, "c")).toEqual(["a", "b", "c"]);
  });

  it("ends at the first target met, a start among the targets at once", () => {
    const found = walk(["a"], outbound, Infinity, new Set(["c"]));
    expect(found.reached).toBe("c");
    expect(pathTo(found, found.reached!)).toEqual(["a", "b", "c"]);
    const self = walk(["a"], outbound, Infinity, new Set(["a"]));
    expect(self.reached).toBe("a");
    expect(pathTo(self, "a")).toEqual(["a"]);
  });

  it("walks from every start at depth 0 and does not expand a file at the depth limit", () => {
    const found = walk(["a", "d"], outbound, 1);
    expect([...found.hops]).toEqual([["a", 0], ["d", 0], ["b", 1], ["c", 1]]);
    expect(found.parents.get("c")).toBe("d");
    expect(found.stops).toEqual([{ id: "b", reason: "max-depth" }, { id: "c", reason: "max-depth" }]);
  });

  it("walks the other way along dependents", () => {
    expect([...walk(["c"], inbound).hops]).toEqual([["c", 0], ["b", 1], ["d", 1], ["a", 2]]);
  });
});

describe("reachFrom", () => {
  it("lists what a path reaches with its hops, never the starts themselves", () => {
    expect([...reachFrom(["c"], inbound)]).toEqual([["b", 1], ["d", 1], ["a", 2]]);
    expect([...reachFrom(["a", "b"], outbound)]).toEqual([["c", 1]]);
    expect(reachFrom(["e"], outbound).size).toBe(0);
    expect([...reachFrom(["c"], inbound, 1)]).toEqual([["b", 1], ["d", 1]]);
  });
});

describe("reachability", () => {
  // cli.ts (a command) depends on core.ts, which depends on util.ts; a test depends on core.ts and on a helper; a manifest
  // (tooling) stands alone; spare.ts depends on util.ts and nothing names it; orphan.ts and an unused image depend on
  // nothing; and nothing names a deploy script, whose doc says no reader read it.
  const entries = graphOf({ "cli.ts": ["core.ts"], "core.ts": ["util.ts"], "core.test.ts": ["core.ts", "helper.ts"], "package.json": [], "spare.ts": ["util.ts"], "orphan.ts": [], "logo.png": [], "deploy.sh": [] });
  entries.files["cli.ts"].entries = [{ reason: "command", command: "run", declarer: "package.json" }];
  entries.files["core.test.ts"].archetype = "test";
  entries.files["deploy.sh"].archetype = "unsupported";
  entries.files["package.json"].entries = [{ reason: "tooling" }];

  it("knows an entry by its lines or by the test archetype", () => {
    expect(isEntry(entries.files["cli.ts"])).toBe(true);
    expect(isEntry(entries.files["core.test.ts"])).toBe(true);
    expect(isEntry(entries.files["package.json"])).toBe(true);
    expect(isEntry(entries.files["core.ts"])).toBe(false);
  });

  it("walks from every entry, lists what is reached nearest first, what nothing reaches, what no reader handles, and what only a test reaches", () => {
    const result = reachability(entries);
    expect(result.from).toBe("entries");
    expect(result.starts).toEqual([
      { codePath: "cli.ts", entries: entries.files["cli.ts"].entries, test: false },
      { codePath: "core.test.ts", entries: [], test: true },
      { codePath: "package.json", entries: [{ reason: "tooling" }], test: false }
    ]);
    expect(result.reached).toEqual([{ codePath: "core.ts", hops: 1 }, { codePath: "helper.ts", hops: 1 }, { codePath: "util.ts", hops: 2 }]);
    expect(result.unreachable).toEqual(["logo.png", "orphan.ts", "spare.ts"]);
    expect(result.unsupported).toEqual(["deploy.sh"]);
    expect(result.testsOnly).toEqual(["helper.ts"]);
  });

  it("walks from the files asked for instead, in path order, with no test reading and no unknown file", () => {
    const result = reachability(entries, ["spare.ts", "missing.ts", "cli.ts", "spare.ts"]);
    expect(result.from).toBe("asked");
    expect(result.starts.map((start) => start.codePath)).toEqual(["cli.ts", "spare.ts"]);
    expect(result.reached).toEqual([{ codePath: "core.ts", hops: 1 }, { codePath: "util.ts", hops: 1 }]);
    expect(result.unreachable).toEqual(["core.test.ts", "helper.ts", "logo.png", "orphan.ts", "package.json"]);
    expect(result.unsupported).toEqual(["deploy.sh"]);
    expect(result.testsOnly).toEqual([]);
  });

  it("takes a file no reader read from its doc's archetype, never from its path", () => {
    // A plain XML schema whose reader found no DataSet in it, and a shell script a configuration's override calls working code.
    const said = graphOf({ "main.ts": [], "Schema.xsd": [], "deploy.sh": [] });
    said.files["main.ts"].entries = [{ reason: "program" }];
    said.files["Schema.xsd"].archetype = "unsupported";
    said.files["deploy.sh"].archetype = "implementation";
    const result = reachability(said);
    expect(result.unsupported).toEqual(["Schema.xsd"]);
    expect(result.unreachable).toEqual(["deploy.sh"]);
  });

  it("counts a file no reader handles as reached when a path leads to it, and as a start when it is an entry", () => {
    const wired = graphOf({ "main.ts": ["Estate.sln"], "ci.yml": [] });
    wired.files["main.ts"].entries = [{ reason: "program" }];
    wired.files["ci.yml"].entries = [{ reason: "declared" }];
    wired.files["ci.yml"].archetype = "unsupported";
    const result = reachability(wired);
    expect(result.starts.map((start) => start.codePath)).toEqual(["ci.yml", "main.ts"]);
    expect(result.reached).toEqual([{ codePath: "Estate.sln", hops: 1 }]);
    expect([result.unreachable, result.unsupported]).toEqual([[], []]);
  });

  it("counts a file whose reader could not read some of its lines as partly read where nothing reaches it, and as reached where a path does", () => {
    // Proxy.cs declares what the lines its grammar could not read hold, so that what uses it is unknown: not dead code.
    const partly = graphOf({ "main.ts": ["Used.cs"], "Proxy.cs": [], "Used.cs": [], "Dead.cs": [] });
    partly.files["main.ts"].entries = [{ reason: "program" }];
    partly.files["Proxy.cs"].unreadLines = [{ from: 1, to: 350 }];
    partly.files["Used.cs"].unreadLines = [{ from: 12, to: 12 }];
    const result = reachability(partly);
    expect(result.reached).toEqual([{ codePath: "Used.cs", hops: 1 }]);
    expect(result.unreachable).toEqual(["Dead.cs"]);
    expect(result.unsupported).toEqual([]);
    expect(result.partlyRead).toEqual(["Proxy.cs"]);
    expect(result.notRead).toEqual([]);
  });

  it("lists a file its reader read none of apart, as not read, neither partly read nor unsupported (2026-12-04)", () => {
    // Covers both legacy graphs (implementation archetype) and current graphs (unsupported archetype + unreadLines).
    for (const unreadArchetype of ["implementation", "unsupported"] as const) {
      const whole = graphOf({ "main.ts": [], "broken.json": [], "Proxy.cs": [], "deploy.sh": [], "dead.ts": [] });
      whole.files["main.ts"].entries = [{ reason: "program" }];
      whole.files["broken.json"].archetype = unreadArchetype;
      whole.files["broken.json"].unreadLines = [{ from: 1, to: 3 }];
      whole.files["broken.json"].unreadWhole = true;
      whole.files["Proxy.cs"].archetype = unreadArchetype;
      whole.files["Proxy.cs"].unreadLines = [{ from: 4, to: 9 }];
      whole.files["deploy.sh"].archetype = "unsupported";
      const result = reachability(whole);
      expect([result.notRead, result.partlyRead, result.unsupported, result.unreachable], unreadArchetype)
        .toEqual([["broken.json"], ["Proxy.cs"], ["deploy.sh"], ["dead.ts"]]);
    }
  });

  it("holds the walk at the depth limit", () => {
    expect(reachability(entries, ["cli.ts"], 1).reached).toEqual([{ codePath: "core.ts", hops: 1 }]);
    expect(reachability(entries, ["cli.ts"], 1).unreachable).toContain("util.ts");
  });

  it("never reports unreferenced documents as dead code and never lets document mentions make unreachable code reachable", () => {
    // cli.ts (entry) links to core.ts and docs/guide.md; docs/guide.md mentions dead.ts; README.md mentions dead.ts and nothing links to README.md.
    const documented = graphOf({
      "cli.ts": ["core.ts", "docs/guide.md"],
      "core.ts": [],
      "docs/guide.md": ["dead.ts"],
      "README.md": ["dead.ts"],
      "dead.ts": []
    });
    documented.files["cli.ts"].entries = [{ reason: "program" }];
    documented.files["docs/guide.md"].archetype = "document";
    documented.files["README.md"].archetype = "document";

    const fromEntries = reachability(documented);
    expect(fromEntries.reached).toEqual([
      { codePath: "core.ts", hops: 1 },
      { codePath: "docs/guide.md", hops: 1 }
    ]);
    // dead.ts stays unreachable despite both docs linking to it; README.md is never flagged as unreachable or unsupported.
    expect(fromEntries.unreachable).toEqual(["dead.ts"]);
    expect(fromEntries.unsupported).toEqual([]);
    expect(fromEntries.partlyRead).toEqual([]);
    expect(fromEntries.notRead).toEqual([]);

    // Explicit --from on a document still walks outbound normally.
    const fromDoc = reachability(documented, ["docs/guide.md"]);
    expect(fromDoc.from).toBe("asked");
    expect(fromDoc.reached).toEqual([{ codePath: "dead.ts", hops: 1 }]);
    expect(fromDoc.unreachable).toEqual(["cli.ts", "core.ts"]);
  });
});

describe("components", () => {
  // A chain m - n - o - p with q hanging off n, so n has three neighbours; an island x - y; two lone files, k and z.
  const links: Record<string, string[]> = { m: ["n"], n: ["o", "q"], o: ["p"], x: ["y"] };
  const ids = ["k", "m", "n", "o", "p", "q", "x", "y", "z"];
  const oneWay = (id: string): string[] => links[id] ?? [];

  it("partitions the files into groups, largest first, each with its most connected member as its seed, and a lone file as a group of one", () => {
    expect(components(ids, oneWay)).toEqual([
      { seed: "n", members: ["m", "n", "o", "p", "q"] },
      { seed: "x", members: ["x", "y"] },
      { seed: "k", members: ["k"] },
      { seed: "z", members: ["z"] }
    ]);
  });

  it("breaks a tie for the seed by id ascending, whichever member the walk meets first", () => {
    // In the chain e - d - c - b - a, the inner three tie at two neighbours; b is the least id among them.
    const chain: Record<string, string[]> = { e: ["d"], d: ["c"], c: ["b"], b: ["a"] };
    expect(components(["e", "d", "c", "b", "a"], (id) => chain[id] ?? [])).toEqual([{ seed: "b", members: ["a", "b", "c", "d", "e"] }]);
    // Two groups of one size are ordered by their seeds, not by where their members stand in the input.
    expect(components(["w", "v", "b", "a"], (id) => ({ w: ["v"], b: ["a"] })[id] ?? []).map((group) => group.seed)).toEqual(["a", "v"]);
  });

  it("joins a link's two ends whichever end names it, and gives the same answer for the ids in any order", () => {
    const reversed = (id: string): string[] => Object.entries(links).filter(([, targets]) => targets.includes(id)).map(([from]) => from);
    const expected = components(ids, oneWay);
    expect(components([...ids].reverse(), oneWay)).toEqual(expected);
    expect(components(ids, reversed)).toEqual(expected);
    expect(components([...ids].reverse(), (id) => [...oneWay(id), ...reversed(id)])).toEqual(expected);
  });

  it("ignores a neighbour outside the ids and a file named as its own neighbour", () => {
    expect(components(["a", "b"], (id) => (id === "a" ? ["a", "outside", "b"] : ["b"]))).toEqual([{ seed: "a", members: ["a", "b"] }]);
  });

  it("finds no group in no files", () => {
    expect(components([], oneWay)).toEqual([]);
  });

  it("groups a graph's files over their dependencies", () => {
    // a - b - c - d hang together, a's dependency on b and d's on c both counting; b and c tie at two neighbours, and b is the lesser id. e stands alone.
    expect(fileGroups(graph)).toEqual({ groups: [{ seed: "b", size: 4, members: ["a", "b", "c", "d"] }], alone: ["e"] });
  });
});

describe("searchGraph", () => {
  it("finds the shortest path and the files it visited", () => {
    const result = searchGraph(graph, "a", "c", "outbound", 10);
    expect(result.path).toEqual(["a", "b", "c"]);
    expect([...result.visited]).toEqual(["a", "b", "c"]);
    expect(result.frontier).toEqual([]);
    // A file is not its own path, as on the page (since 2026-11-22, when the two surfaces came to walk through walkBetween).
    expect(searchGraph(graph, "a", "a", "outbound", 10).path).toBeUndefined();
  });

  it("reports the frontier when there is no path: the stops, then an outbound search's unresolved dependencies", () => {
    const result = searchGraph(graph, "a", "d", "outbound", 10);
    expect(result.path).toBeUndefined();
    expect(result.frontier).toEqual([
      { node: "c", reason: "terminal" },
      { node: "c", reason: "missing-doc", missingDependency: "fs" }
    ]);
    expect(searchGraph(graph, "c", "e", "inbound", 10).frontier.map((entry) => entry.reason)).toEqual(["terminal", "terminal"]);
  });

  it("marks the files held at the depth limit", () => {
    const result = searchGraph(graph, "a", "c", "outbound", 1);
    expect(result.path).toBeUndefined();
    expect(result.frontier).toEqual([{ node: "b", reason: "max-depth" }]);
  });
});

describe("under", () => {
  it("tells a path under a directory from one beside it, and puts everything under the scan root", () => {
    expect(under("a/b/c.ts", "a/b")).toBe(true);
    expect(under("a/b", "a/b")).toBe(true);
    expect(under("a/bc/d.ts", "a/b")).toBe(false);
    expect(under("x.ts", "")).toBe(true);
  });
});

describe("walkBetween", () => {
  const next: Record<string, string[]> = { a: ["b"], b: ["c"], d: [] };
  const neighbours = (id: string): string[] => next[id] ?? [];
  it("walks from any start to the nearest target, and a file in both sets is not its own path", () => {
    expect(pathTo(walkBetween(["a", "d"], ["c"], neighbours), "c")).toEqual(["a", "b", "c"]);
    expect(walkBetween(["a"], ["a", "c"], neighbours).reached).toBe("c");
    expect(walkBetween(["a"], ["a"], neighbours).reached).toBeUndefined();
  });
});

/** Each edge is one scanned reference. An absent anchor cannot connect two rows through that file. */
function connectedBy(...edges: [string, string | undefined, string, string | undefined][]): LiveDocGraph {
  const graph = graphOf({});
  for (const codePath of new Set(edges.flatMap(([from, , to]) => [from, to]))) {
    const symbols = ["one", "two", "three"].map(name =>
      ({ name, slug: "symbol-" + name, kind: "function", flags: [], references: [], sections: [] }));
    graph.files[codePath] = { ...graphOf({ [codePath]: [] }).files[codePath], symbols };
  }
  for (const [user, from, provider, to] of edges) {
    graph.files[user].edges.push({ kind: "returns", label: provider, to: provider,
      from: from && "symbol-" + from, toSymbol: to && "symbol-" + to });
    graph.files[user].outbound.push(provider);
    graph.files[provider].inbound.push(user);
  }
  return graph;
}

describe("continuous evidence between named rows", () => {
  const a = { codePath: "a", symbol: "one" };
  const c = { codePath: "c", symbol: "two" };

  it("finds a longer chain through the correct intermediate row, forwards and backwards", () => {
    const graph = connectedBy(
      ["a", "one", "b", "two"], ["b", "one", "c", "two"],
      ["a", "one", "d", "one"], ["d", "one", "b", "one"]
    );
    const expected = [a, { codePath: "d", symbol: "one" }, { codePath: "b", symbol: "one" }, c];
    expect(routeBetween(graph, a, c)).toMatchObject({ match: "symbols", verdict: "found-rows", direction: "outbound", steps: expected });
    expect(routeBetween(graph, c, a)).toMatchObject({ match: "symbols", verdict: "found-rows", direction: "inbound", steps: expected.slice().reverse() });
    expect(routeBetween(graph, a, c, "outbound", 2)).toMatchObject({
      match: "files", verdict: "found-files", unproved: ["through"], steps: [a, { codePath: "b" }, c]
    });
    expect(symbolReach(graph, a, "outbound").files.get("c")).toBe(3);
  });

  it("does not join competing references on a single file pair", () => {
    const graph = connectedBy(["a", "one", "c", "one"], ["a", "two", "c", "two"]);
    const result = routeBetween(graph, a, c);
    expect(result.match).toBe("files");
    expect(result.unproved).toEqual(["from", "to"]);
    expect(result.steps).toEqual([{ codePath: "a" }, { codePath: "c" }]);
    expect(routeBetween(graph, a, { codePath: "c" }).match).toBe("symbols");
    expect(routeBetween(graph, c, { files: ["c", "a"] }).match).toBe("symbols");
  });

  it("does not let a missing intermediate anchor carry a named walk even if only one end names a row", () => {
    for (const [left, right] of [[undefined, "one"], ["one", undefined], [undefined, undefined]]) {
      const graph = connectedBy(["a", "one", "b", left], ["b", right, "c", "two"]);
      for (const [start, end] of [[a, c], [a, { codePath: "c" }], [{ codePath: "a" }, c]]) {
        expect(routeBetween(graph, start, end)).toMatchObject({ match: "files", unproved: ["through"] });
        expect(routeBetween(graph, end, start)).toMatchObject({ match: "files", unproved: ["through"] });
      }
      expect(symbolReach(graph, a, "outbound").files.has("c")).toBe(false);
    }
  });

  it("takes a proved inbound step over a file-only outbound step unless the direction is binding", () => {
    const graph = connectedBy(["a", undefined, "c", "two"], ["c", "two", "a", "one"]);
    expect(routeBetween(graph, a, c)).toMatchObject({ match: "symbols", direction: "inbound" });
    expect(routeBetween(graph, a, c, "outbound")).toMatchObject({ match: "files", unproved: ["from"], steps: [{ codePath: "a" }, c] });
    expect(routeBetween(graph, c, a, "inbound")).toMatchObject({ match: "files", unproved: ["to"], steps: [c, { codePath: "a" }] });
  });

  it("keeps evidence through a second file back to a different row of the first, never to the same row", () => {
    const graph = connectedBy(["a", "one", "b", "one"], ["b", "one", "a", "two"], ["b", "one", "a", "one"]);
    const end = { codePath: "a", symbol: "two" };
    expect(routeBetween(graph, a, end)).toMatchObject({ match: "symbols", steps: [a, { codePath: "b", symbol: "one" }, end] });
    expect(symbolReach(graph, a, "outbound").returns).toEqual(new Set(["two"]));
    expect(symbolReach(graph, end, "inbound").returns).toEqual(new Set(["one"]));
    expect(routeBetween(graph, a, a).match).toBe("none");
    expect(routeBetween(graph, a, { codePath: "a" }).match).toBe("none");
  });

  it("keeps equal-distance ties stable after visiting one user first", () => {
    const graph = connectedBy(["a", "one", "c", "two"], ["b", "one", "c", "two"]);
    expect(routeBetween(graph, { codePath: "b", symbol: "one" }, c).match).toBe("symbols");
    expect(routeBetween(graph, c, { files: ["a", "b"] }).steps).toEqual([c, { codePath: "a" }]);
  });

  it("accepts aliases in a typed question, without reassigning a saved heading to a different row", () => {
    const graph = connectedBy(["a", "one", "c", "two"]);
    for (const symbol of ["ONE", "symbol-one"]) {
      const changed = { ...a, symbol };
      expect(searchSymbolPath(graph, changed, c, "outbound").found).toBe(true);
      expect(routeBetween(graph, changed, c)).toMatchObject({ match: "files", unproved: ["from"] });
      expect(symbolReach(graph, changed, "outbound").files.size).toBe(0);
    }
  });
});

describe("what a walk could not see", () => {
  // a uses b, b uses c and d; e uses f; g stands apart. Nothing joins a's side to e's.
  const gapped = (): LiveDocGraph => {
    const graph = graphOf({ a: ["b"], b: ["c", "d"], e: ["f"], g: [] }, { a: ["node:fs"] });
    graph.files.b.edges.push(
      { kind: "import", label: "POST api/nothing", basis: "contract", opening: "route" } as GraphEdge,
      { kind: "import", label: "POST api/nothing", basis: "contract", opening: "route" } as GraphEdge,
      { kind: "import", label: "./gone", unresolved: true } as GraphEdge,
      { kind: "import", label: "a file left out", leftOut: true } as GraphEdge,
      { kind: "import", label: "a file left out", leftOut: true } as GraphEdge
    );
    graph.files.b.leftUnlinked = [{ reason: "names several scripts create, left unlinked", names: ["dbo.One", "dbo.Two"] }];
    graph.files.c.unreadLines = [{ from: 3, to: 9 }];
    graph.files.d.unreadLines = [{ from: 1, to: 40 }];
    graph.files.d.unreadWhole = true;
    graph.files.d.archetype = "unsupported";
    graph.files.f.archetype = "unsupported";
    return graph;
  };

  it("lists what was partly read, not read, unsupported, unanswered, left unlinked and left out, and never a package", () => {
    const graph = gapped();
    expect(notReadOn(graph, ["d", "c", "b", "a", "f", "b", "no such file"])).toEqual({
      examined: 5,
      partlyRead: ["c"],
      notRead: ["d"],
      unsupported: ["f"],
      unanswered: [
        { file: "b", label: "./gone" },
        { file: "b", label: "POST api/nothing", basis: "contract", opening: "route" }
      ],
      leftUnlinked: [{ file: "b", reason: "names several scripts create, left unlinked", names: 2 }],
      leftOut: [{ file: "b", connections: 2 }]
    });
    // The package import on a is outside every scan, so it marks no gap within this one.
    expect(notReadOn(graph, ["a"])).toMatchObject({ examined: 1, unanswered: [] });
  });

  it("says nothing when the path is found at the precision asked", () => {
    expect(routeBetween(gapped(), { codePath: "a" }, { codePath: "d" }).notRead).toBeUndefined();
    const rows = connectedBy(["a", "one", "b", "two"]);
    expect(routeBetween(rows, { codePath: "a", symbol: "one" }, { codePath: "b", symbol: "two" }).notRead).toBeUndefined();
  });

  it("says nothing when the two ends are the same files, which is no walk", () => {
    const graph = gapped();
    // c is partly read, and a path from c would have c to pass through; asked of itself, nothing was walked.
    expect(routeBetween(graph, { codePath: "c" }, { codePath: "c" })).toMatchObject({ match: "none" });
    expect(routeBetween(graph, { codePath: "c" }, { codePath: "c" }).notRead).toBeUndefined();
    expect(routeBetween(graph, { codePath: "c", symbol: "row" }, { codePath: "c" }).notRead).toBeUndefined();
    // The same file against another is a walk, and says what it could not see.
    expect(routeBetween(graph, { codePath: "c" }, { codePath: "g" }).notRead).toMatchObject({ partlyRead: ["c"] });
  });

  it("covers every file a path could have passed through when none is found: all that the using end of each way uses", () => {
    const graph = gapped();
    // Outbound alone: a path from a follows what a uses, so a, b, c and d are examined, never e's side.
    expect(routeBetween(graph, { codePath: "a" }, { codePath: "g" }, "outbound")).toMatchObject({
      match: "none", notRead: { examined: 4, partlyRead: ["c"], notRead: ["d"], unsupported: [], leftOut: [{ file: "b", connections: 2 }] }
    });
    // Inbound alone: a path would run from the destination's uses toward a, so e's side is examined.
    expect(routeBetween(graph, { codePath: "g" }, { codePath: "e" }, "inbound")).toMatchObject({
      match: "none", notRead: { examined: 2, partlyRead: [], notRead: [], unsupported: ["f"] }
    });
    // Either way: both using ends, each file once.
    expect(routeBetween(graph, { codePath: "a" }, { codePath: "e" })).toMatchObject({
      match: "none", notRead: { examined: 6, partlyRead: ["c"], notRead: ["d"], unsupported: ["f"] }
    });
    // The depth limits the files a path could pass through as it limits the walk.
    expect(routeBetween(graph, { codePath: "a" }, { codePath: "g" }, "outbound", 1).notRead).toMatchObject({ examined: 2, partlyRead: [], notRead: [] });
  });

  it("covers the files of the route shown when files answer a question about rows", () => {
    const graph = connectedBy(["a", undefined, "b", "two"], ["b", "one", "c", "two"]);
    graph.files.b.unreadLines = [{ from: 2, to: 4 }];
    graph.files.c.unreadLines = [{ from: 1, to: 2 }];
    expect(routeBetween(graph, { codePath: "a", symbol: "one" }, { codePath: "b", symbol: "two" }, "outbound")).toMatchObject({
      match: "files", unproved: ["from"], notRead: { examined: 2, partlyRead: ["b"] }
    });
  });

  it("gives no report on a past moment's picture, which holds neighbours alone", () => {
    const none = (): string[] => [];
    expect(routeBetween({ outbound: none, inbound: none }, { codePath: "a" }, { codePath: "b" })).toEqual({
      direction: "outbound", match: "none", verdict: "no-path", steps: [], unproved: [], search: expect.anything()
    });
  });

  it("sets structured verdict across found-rows, found-files, and no-path outcomes", () => {
    const g = gapped();
    expect(routeBetween(g, { codePath: "a" }, { codePath: "d" }).verdict).toBe("found-files");
    expect(routeBetween(g, { codePath: "a" }, { codePath: "g" }).verdict).toBe("no-path");
    const rows = connectedBy(["a", "one", "b", "two"]);
    expect(routeBetween(rows, { codePath: "a", symbol: "one" }, { codePath: "b", symbol: "two" }).verdict).toBe("found-rows");
    expect(routeBetween(rows, { codePath: "a", symbol: "two" }, { codePath: "b", symbol: "two" }).verdict).toBe("found-files");
  });

  it("keeps one partition of how a file was read for the entry walk and for a path", () => {
    const graph = gapped();
    const walked = reachability(graph, ["g"]);
    const seen = notReadOn(graph, Object.keys(graph.files));
    expect(walked.partlyRead).toEqual(seen.partlyRead);
    expect(walked.notRead).toEqual(seen.notRead);
    expect(walked.unsupported).toEqual(seen.unsupported);
  });
});
