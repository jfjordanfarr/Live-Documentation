import { describe, expect, it } from "vitest";

import { DEFAULT_LIVE_DOCUMENTATION_CONFIG } from "../../config/liveDocumentationConfig";
import { reachability } from "../pathfind";
import type { CommitInfo } from "./format";
import { changesBetween, entryMarked, fileOfShape, followChanges, graphOfShape, linksBetween, rowAtMoment, stepsMatching } from "./queries";
import { emptyFileRows, type FileRows, type Rows, type RowSymbol } from "./rows";
import { seek, SequenceBuilder } from "./sequence";
import { edgeKey, emptyChange, type Shape } from "./shape";
import type { VersionChanges } from "./versionControl";

const HEAD = {
  lens: { key: "k", generator: { version: "0.0.0", code: null, commit: null, modified: null }, configuration: DEFAULT_LIVE_DOCUMENTATION_CONFIG },
  source: { system: "git" as const, root: ".", branch: "main", head: "", shallow: false, knowledgeBegins: "", sampling: { rule: "every-commit" as const }, authors: true }
};

function shape(files: Record<string, [archetype: string, symbols: number, entry?: boolean]>, edges: Array<[string, string, number]> = [], docLinks: Array<[string, string]> = []): Shape {
  return {
    files: new Map(Object.entries(files).map(([path, [archetype, symbols, entry]]) => [path, { archetype, symbols, entry: entry ?? false }])),
    edges: new Map(edges.map(([from, to, count]) => [edgeKey(from, to), count])),
    docLinks: new Set(docLinks.map(([from, doc]) => edgeKey(from, doc)))
  };
}

function commit(id: string): CommitInfo {
  return { id, parents: [], date: "2026-01-01T00:00:00Z", subject: id };
}

/** a.ts is renamed twice, b.ts grows, tmp.ts is born and dies between the ends, old.ts dies, new.ts is born. */
function sequence(): ReturnType<SequenceBuilder["finish"]> {
  const changes: Array<[string, Shape, VersionChanges]> = [
    ["bbbb1111", shape({ "b.ts": ["implementation", 1], "c.ts": ["implementation", 1], "old.ts": ["implementation", 0], "tmp.ts": ["implementation", 0] }, [["c.ts", "b.ts", 1], ["c.ts", "old.ts", 1]]), { renamed: [["a.ts", "c.ts"]], modified: [] }],
    ["bbbb2222", shape({ "b.ts": ["implementation", 4], "d.ts": ["implementation", 1], "new.ts": ["test", 0] }, [["d.ts", "b.ts", 1], ["new.ts", "d.ts", 1]]), { renamed: [["c.ts", "d.ts"]], modified: [] }]
  ];
  const builder = new SequenceBuilder(HEAD, commit("aaaa0000"), shape({ "a.ts": ["implementation", 1, true], "b.ts": ["implementation", 1], "old.ts": ["implementation", 0] }, [["a.ts", "b.ts", 1], ["a.ts", "old.ts", 1]]));
  for (const [id, next, version] of changes) {
    builder.add(commit(id), next, version);
  }
  return builder.finish();
}

describe("stepsMatching", () => {
  it("finds a step by a prefix of its commit's id, ignoring case, and every step a short prefix names", () => {
    expect(stepsMatching(sequence(), "AAAA")).toEqual([0]);
    expect(stepsMatching(sequence(), "bbbb2")).toEqual([2]);
    expect(stepsMatching(sequence(), "bbbb")).toEqual([1, 2]);
    expect(stepsMatching(sequence(), "")).toEqual([]);
  });
});

describe("doc links", () => {
  it("lists a file's documents at a change, and the links between two changes with the file followed through its renames", () => {
    const builder = new SequenceBuilder(HEAD, commit("c0"), shape({ "a.ts": ["implementation", 1], "b.ts": ["implementation", 1] }, [], [["a.ts", "docs/plan.md"], ["b.ts", "docs/old.md"]]));
    builder.add(commit("c1"), shape({ "c.ts": ["implementation", 1], "b.ts": ["implementation", 1] }, [], [["c.ts", "docs/plan.md"], ["b.ts", "docs/old.md"]]), { renamed: [["a.ts", "c.ts"]], modified: [] });
    builder.add(commit("c2"), shape({ "d.ts": ["implementation", 1], "b.ts": ["implementation", 1] }, [], [["d.ts", "docs/plan.md"], ["d.ts", "docs/new.md"]]), { renamed: [["c.ts", "d.ts"]], modified: [] });
    const history = builder.finish();
    const between = changesBetween(history, 0, 2);
    // The plan stayed linked from the file renamed twice: neither added nor removed.
    expect(between.docLinksAdded).toEqual([{ from: "d.ts", doc: "docs/new.md" }]);
    expect(between.docLinksRemoved).toEqual([{ from: "b.ts", doc: "docs/old.md" }]);
    expect(fileOfShape(seek(history, 0), "a.ts").documents).toEqual(["docs/plan.md"]);
    expect(fileOfShape(seek(history, 2), "d.ts").documents).toEqual(["docs/new.md", "docs/plan.md"]);
    expect(fileOfShape(seek(history, 2), "b.ts").documents).toEqual([]);
  });
});

describe("changesBetween", () => {
  it("follows a file through every rename between, and counts neither a file born and dead between nor a wire that followed its rename", () => {
    const changes = changesBetween(sequence(), 0, 2);
    expect(changes.from.id).toBe("aaaa0000");
    expect(changes.to.id).toBe("bbbb2222");
    expect(changes.renamed).toEqual([{ from: "a.ts", to: "d.ts" }]);
    expect(changes.born).toEqual(["new.ts"]);
    expect(changes.dead).toEqual(["old.ts"]);
    expect(changes.resized).toEqual([{ codePath: "b.ts", before: 1, after: 4 }]);
    expect(changes.edgesAdded).toEqual([{ from: "new.ts", to: "d.ts" }]);
    expect(changes.edgesRemoved).toEqual([{ from: "a.ts", to: "old.ts" }]);
    expect(changes.directoriesRenamed).toEqual([]);
  });

  it("names a directory renamed whole across the span, by the rule each step is read by, where no one step renamed it whole", () => {
    // `core` moves to `engine` one file per change; after the span nothing stands under `core`, so the span renames it whole.
    const builder = new SequenceBuilder(HEAD, commit("c0"), shape({ "core/a.ts": ["implementation", 1], "core/b.ts": ["implementation", 1], "main.ts": ["implementation", 1, true] }));
    builder.add(commit("c1"), shape({ "engine/a.ts": ["implementation", 1], "core/b.ts": ["implementation", 1], "main.ts": ["implementation", 1, true] }), { renamed: [["core/a.ts", "engine/a.ts"]], modified: [] });
    builder.add(commit("c2"), shape({ "engine/a.ts": ["implementation", 1], "engine/b.ts": ["implementation", 1], "main.ts": ["implementation", 1, true] }), { renamed: [["core/b.ts", "engine/b.ts"]], modified: [] });
    const whole = builder.finish();
    expect(changesBetween(whole, 0, 1).directoriesRenamed).toEqual([]);
    expect(changesBetween(whole, 0, 2).directoriesRenamed).toEqual([{ from: "core", to: "engine" }]);
    expect(changesBetween(whole, 0, 2).renamed).toEqual([{ from: "core/a.ts", to: "engine/a.ts" }, { from: "core/b.ts", to: "engine/b.ts" }]);
  });

  it("finds nothing between a step and itself, and refuses the later step first", () => {
    const same = changesBetween(sequence(), 1, 1);
    expect([
      same.born,
      same.dead,
      same.renamed,
      same.resized,
      same.rekinded,
      same.entries,
      same.edited,
      same.edgesAdded,
      same.edgesRemoved,
      same.edgesChanged,
      same.affectedNeighbours
    ]).toEqual([[], [], [], [], [], [], [], [], [], [], []]);
    expect(() => changesBetween(sequence(), 2, 1)).toThrow(RangeError);
  });

  it("reports rekinded, entry changes, wire count changes, edited files, and affected neighbours across a span", () => {
    const builder = new SequenceBuilder(
      HEAD,
      commit("c0"),
      shape(
        {
          "a.ts": ["implementation", 1, false],
          "b.ts": ["implementation", 1, false],
          "c.ts": ["implementation", 1, false],
          "d.ts": ["implementation", 1, false],
          "gone.ts": ["implementation", 1, false]
        },
        [["a.ts", "b.ts", 1], ["c.ts", "gone.ts", 1]]
      )
    );
    builder.add(
      commit("c1"),
      shape(
        {
          "a.ts": ["implementation", 1, true],
          "b.ts": ["test", 1, false],
          "c.ts": ["implementation", 1, false],
          "d.ts": ["implementation", 1, false]
        },
        [["a.ts", "b.ts", 3]]
      ),
      { renamed: [], modified: ["a.ts", "d.ts"] }
    );
    const between = changesBetween(builder.finish(), 0, 1);
    expect(between.rekinded).toEqual([{ codePath: "b.ts", before: "implementation", after: "test" }]);
    expect(between.entries).toEqual([{ codePath: "a.ts", before: false, after: true }]);
    expect(between.edgesChanged).toEqual([{ from: "a.ts", to: "b.ts", before: 1, after: 3 }]);
    // a.ts is already listed under entries, so only d.ts appears in edited.
    expect(between.edited).toEqual(["d.ts"]);
    expect(between.affectedNeighbours).toEqual(["c.ts"]);
  });
});

describe("a shape for the pathfinder", () => {
  const at = shape({ "main.ts": ["implementation", 1, true], "lib.ts": ["implementation", 2], "lib.test.ts": ["test", 0], "orphan.ts": ["implementation", 0] }, [
    ["main.ts", "lib.ts", 3],
    ["lib.test.ts", "lib.ts", 1]
  ]);

  it("walks from the entries the shape marks, and the tests", () => {
    const graph = graphOfShape(at, { root: ".live-documentation" });
    expect(graph.files["lib.ts"].inbound).toEqual(["lib.test.ts", "main.ts"]);
    expect(graph.root).toBe(".live-documentation");
    const walk = reachability(graph, undefined, Infinity, entryMarked(at));
    expect(walk.starts.map((start) => start.codePath)).toEqual(["lib.test.ts", "main.ts"]);
    expect(walk.reached).toEqual([{ codePath: "lib.ts", hops: 1 }]);
    expect(walk.unreachable).toEqual(["orphan.ts"]);
    // Without the shape's marks, the pathfinder reads Entry lines the shape does not carry, and finds only the test.
    expect(reachability(graph).starts.map((start) => start.codePath)).toEqual(["lib.test.ts"]);
  });

  it("says what a file was, with its wires' counts, or that it did not exist", () => {
    expect(fileOfShape(at, "lib.ts")).toEqual({
      codePath: "lib.ts",
      exists: true,
      archetype: "implementation",
      symbols: 2,
      entry: false,
      outbound: [],
      inbound: [{ codePath: "lib.test.ts", count: 1 }, { codePath: "main.ts", count: 3 }],
      documents: []
    });
    expect(fileOfShape(at, "gone.ts")).toEqual({ codePath: "gone.ts", exists: false });
  });
});

describe("followChanges", () => {
  it("composes a run of changes over the files that stood before it: moves chained, deaths kept, births carried through their renames", () => {
    const file = { archetype: "implementation", symbols: 0, entry: false };
    const changes = [
      { ...emptyChange(), renamed: [["a.ts", "b.ts"]] as Array<[string, string]>, born: [["t.ts", file]] as Array<[string, typeof file]> },
      { ...emptyChange(), renamed: [["b.ts", "c.ts"], ["t.ts", "u.ts"]] as Array<[string, string]>, dead: ["old.ts"] },
      { ...emptyChange(), dead: ["u.ts"], born: [["old.ts", file]] as Array<[string, typeof file]> }
    ];
    const followed = followChanges(changes, ["a.ts", "old.ts", "same.ts"]);
    expect([...followed.origins]).toEqual([["same.ts", "same.ts"], ["c.ts", "a.ts"]]);
    expect(followed.dead).toEqual(["old.ts"]);
    // The file born at the old path after its death is another file, born since.
    expect([...followed.born]).toEqual(["old.ts"]);
  });
});

describe("a row's address at a past moment", () => {
  // What a moment keeps of a row: its heading, its anchor and its kind, and, for a row that shares its name, the type
  // that holds it and its reduced parameter types, as a scan does.
  const row = (name: string, slug: string, kind: string, more: Pick<RowSymbol, "owner" | "reducedParameters"> = {}): RowSymbol => ({ name, slug, kind, flags: [], references: [], ...more });
  const rows: FileRows = {
    ...emptyFileRows(),
    symbols: [
      row("Widget (interface)", "symbol-widget-interface", "interface"),
      row("Widget (function)", "symbol-widget-function", "function"),
      row("Get (method overload 1)", "symbol-get-method-overload-1", "method", { owner: "Orders", reducedParameters: "(int)" }),
      row("Get (method overload 2)", "symbol-get-method-overload-2", "method", { owner: "Orders", reducedParameters: "(string)" }),
      row("Get (method overload 3)", "symbol-get-method-overload-3", "method", { owner: "Lines", reducedParameters: "(int)" }),
      row("Total", "symbol-total", "property"),
      row("Sum (function overload 1)", "symbol-sum-function-overload-1", "function"),
      row("Sum (function overload 2)", "symbol-sum-function-overload-2", "function")
    ]
  };
  const at = (address: string) => rowAtMoment("src/Orders.cs", rows, address);

  it("is the one row an address names, by its parameter types or its holder as in today's scan", () => {
    expect(at("Total")).toEqual({ outcome: "one", row: rows.symbols[5] });
    expect(at("Widget~function")).toEqual({ outcome: "one", row: rows.symbols[1] });
    expect(at("Get(string)")).toEqual({ outcome: "one", row: rows.symbols[3] });
    expect(at("Lines.Get")).toEqual({ outcome: "one", row: rows.symbols[4] });
    expect(at("Orders.Get(int)")).toEqual({ outcome: "one", row: rows.symbols[2] });
  });

  it("still takes the heading or the anchor that moment gave a row, when typed", () => {
    expect(at("Get (method overload 2)")).toEqual({ outcome: "one", row: rows.symbols[3] });
    expect(at("symbol-widget-interface")).toEqual({ outcome: "one", row: rows.symbols[0] });
  });

  it("is several where the address names several rows of that moment, never the first", () => {
    expect(at("Widget")).toEqual({ outcome: "several", candidates: [rows.symbols[0], rows.symbols[1]] });
    expect(at("Get")).toEqual({ outcome: "several", candidates: [rows.symbols[2], rows.symbols[3], rows.symbols[4]] });
    expect(at("Get(int)")).toEqual({ outcome: "several", candidates: [rows.symbols[2], rows.symbols[4]] });
    // Two rows nothing kept tells apart have no address of their own, at a past moment as today.
    expect(at("Sum")).toEqual({ outcome: "several", candidates: [rows.symbols[6], rows.symbols[7]] });
  });

  it("is not at this moment where no row answers", () => {
    expect(at("Missing")).toEqual({ outcome: "not at this moment" });
    expect(at("Get(bool)")).toEqual({ outcome: "not at this moment" });
    expect(at("total")).toEqual({ outcome: "not at this moment" });
  });

  it("finds the links between two resolved ends by their anchors at that moment", () => {
    const moment: Rows = new Map([
      ["src/Orders.cs", { ...rows, dependencies: [{ label: "./Money", to: "src/Money.cs", from: "symbol-get-method-overload-2", kind: "import" as const }] }],
      ["src/Money.cs", emptyFileRows()]
    ]);
    const second = at("Get(string)");
    const slug = second.outcome === "one" ? second.row.slug : undefined;
    expect(slug).toBe("symbol-get-method-overload-2");
    expect(linksBetween(moment, { codePath: "src/Orders.cs", symbol: slug }, { codePath: "src/Money.cs" })).toHaveLength(1);
    expect(linksBetween(moment, { codePath: "src/Orders.cs", symbol: "symbol-get-method-overload-1" }, { codePath: "src/Money.cs" })).toEqual([]);
  });
});
