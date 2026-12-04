import { describe, expect, it } from "vitest";

import { explorerGraphOf } from "../../shared/graph";
import { leftOutWords, scanLeftOutWords, sourcesFacts as factsWithTotal, symbolCount, unreadReason, type SourcesFactsOptions } from "./sources-facts";

type LiveDocGraph = Parameters<typeof factsWithTotal>[0];
type GraphFile = LiveDocGraph["files"][string];

/** A graph file with only what the facts read; everything else empty. */
function file(codePath: string, archetype: string, edges: { to: string; toSymbol?: string }[], symbols: string[], generatedAt?: string): GraphFile {
  return {
    codePath,
    docPath: `.mdmd/layer-4/${codePath}.mdmd.md`,
    layer: 4,
    archetype,
    entries: [],
    generatedAt,
    authored: "",
    symbols: symbols.map(name => ({ name, slug: `symbol-${name.toLowerCase()}`, kind: "function", flags: [], references: [], sections: [] })),
    dependencies: [],
    edges: edges.map(edge => ({ kind: "import" as const, label: edge.toSymbol ?? edge.to, to: edge.to, toSymbol: edge.toSymbol })),
    outbound: [],
    inbound: []
  };
}

/** A graph whose inbound and outbound lists follow from its edges, as the generator writes them. */
function graph(files: GraphFile[]): LiveDocGraph {
  const byPath = Object.fromEntries(files.map(entry => [entry.codePath, entry]));
  for (const entry of files) {
    entry.outbound = [...new Set(entry.edges.map(edge => edge.to!).filter(to => to !== entry.codePath && to in byPath))].sort();
  }
  for (const entry of files) {
    entry.inbound = files.filter(other => other !== entry && other.outbound.includes(entry.codePath)).map(other => other.codePath).sort();
  }
  return { root: ".docs", baseLayer: "base", extension: ".md", files: byPath };
}

/** The facts as the client asks for them: with the references the bundle's stats count, the sidebar's number. */
const sourcesFacts = (of: LiveDocGraph, options: Omit<SourcesFactsOptions, "references"> = {}) =>
  factsWithTotal(of, { references: explorerGraphOf(of).stats.references, ...options });

const SAMPLE = graph([
  // core offers three symbols: app uses two of them, the test uses the third, nobody names `spare`'s... (see below)
  file("src/core.ts", "implementation", [], ["Alpha", "Beta", "Gamma", "Delta"], "2026-10-01T00:00:00.000Z"),
  file("src/app.ts", "implementation", [{ to: "src/core.ts", toSymbol: "symbol-alpha" }, { to: "src/core.ts", toSymbol: "symbol-beta" }, { to: "src/util.ts", toSymbol: "symbol-help" }], ["main"], "2026-10-03T00:00:00.000Z"),
  file("src/util.ts", "implementation", [{ to: "src/core.ts", toSymbol: "symbol-alpha" }], ["help", "unused"], "2026-10-02T00:00:00.000Z"),
  file("src/core.test.ts", "test", [{ to: "src/core.ts", toSymbol: "symbol-gamma" }, { to: "src/helper.ts", toSymbol: "symbol-fixture" }], ["spec"]),
  file("src/helper.ts", "implementation", [], ["fixture"]),
  file("assets/data.json", "asset", [], []),
  file("deploy.sh", "implementation", [], []),
  file("samples/demo/main.py", "implementation", [{ to: "src/core.ts", toSymbol: "symbol-alpha" }], [])
]);
// app is what a script runs; the sample's main is a program; nothing starts the deploy script, the data file or util, and no reader handles the script.
SAMPLE.files["src/app.ts"].entries = [{ reason: "command", command: "start", declarer: { label: "package.json", link: "../package.json.md" } }];
SAMPLE.files["samples/demo/main.py"].entries = [{ reason: "program" }];

describe("the bundle's shape", () => {
  it("counts files by archetype, first directory and extension, references between files, and the generation span", () => {
    const { shape } = sourcesFacts(SAMPLE);
    expect(shape.root).toBe(".docs");
    expect(shape.files).toBe(8);
    expect(shape.byArchetype).toEqual([{ name: "implementation", count: 6 }, { name: "asset", count: 1 }, { name: "test", count: 1 }]);
    expect(shape.byDirectory).toEqual([{ name: "src", count: 5 }, { name: "", count: 1 }, { name: "assets", count: 1 }, { name: "samples", count: 1 }]);
    expect(shape.byExtension).toEqual([{ name: ".ts", count: 5 }, { name: ".json", count: 1 }, { name: ".py", count: 1 }, { name: ".sh", count: 1 }]);
    expect(shape.references).toBe(7);
    expect(shape.generatedFrom).toBe("2026-10-01T00:00:00.000Z");
    expect(shape.generatedTo).toBe("2026-10-03T00:00:00.000Z");
  });

  it("leaves the generation span out when no doc carries a date", () => {
    const { shape } = sourcesFacts(graph([file("a.ts", "implementation", [], [])]));
    expect(shape.generatedFrom).toBeUndefined();
    expect(shape.references).toBe(0);
  });

  it("counts the connections that lead to files left out, and the files they come from, by the lines that name nothing", () => {
    const leftOut = { label: "a file left out", qualifiers: ["left out"] };
    const a = file("a.ts", "implementation", [], []);
    a.dependencies = [leftOut, { label: "a file left out", qualifiers: ["re-export", "left out"] }, { label: "react", qualifiers: [] }];
    const b = file("b.ts", "implementation", [], []);
    b.dependencies = [leftOut, { label: "b", link: "./c.ts.md", qualifiers: ["left out"] }];
    expect(sourcesFacts(graph([a, b, file("c.ts", "implementation", [], [])])).shape.leftOut).toEqual({ connections: 3, files: 2 });
    expect(sourcesFacts(SAMPLE).shape.leftOut).toEqual({ connections: 0, files: 0 });
    expect(leftOutWords(1)).toBe("1 connection to a file left out");
    expect(leftOutWords(1200)).toBe("1,200 connections to files left out");
  });

  it("says a scan's own record of what it left out in counts, files or folders never listed, and never a name", () => {
    expect(scanLeftOutWords({ reason: "leave-out list", count: 92606 })).toEqual({ row: "left-out-by-list", label: "Left out by the list", value: "92,606 files left out" });
    expect(scanLeftOutWords({ reason: "leave-out list, folders not looked inside", count: 3 }))
      .toEqual({ row: "left-out-by-list-folders", label: "Left out by the list", value: "3 folders left out whole, not looked inside" });
    expect(scanLeftOutWords({ reason: "version control", count: 1 }).value).toBe("1 file left out");
    expect(scanLeftOutWords({ reason: "own output, folders not looked inside", count: 1 }).value).toBe("1 folder left out whole, not looked inside");
  });
});

describe("what the files left unlinked (2026-12-04)", () => {
  it("counts the names by reason from the docs, the reason holding most first, opening to the files, and walks none of them", () => {
    const a = file("a.cs", "implementation", [], []);
    a.leftUnlinked = [{ reason: "names several scripts create, left unlinked", names: ["dbo.A", "dbo.B"] }];
    const b = file("b.cs", "implementation", [], []);
    b.leftUnlinked = [{ reason: "names several scripts create, left unlinked", names: ["dbo.C"] }, { reason: "paths from the site's root, left unlinked", names: ["/x.aspx"] }];
    const facts = sourcesFacts(graph([b, a]));
    expect(facts.leftUnlinked).toEqual([
      { reason: "names several scripts create, left unlinked", names: 3, files: [{ path: "a.cs", names: ["dbo.A", "dbo.B"] }, { path: "b.cs", names: ["dbo.C"] }] },
      { reason: "paths from the site's root, left unlinked", names: 1, files: [{ path: "b.cs", names: ["/x.aspx"] }] }
    ]);
    expect(facts.reach.reached).toEqual([]);
    expect(sourcesFacts(SAMPLE).leftUnlinked).toEqual([]);
  });
});

describe("the files most used and most using", () => {
  it("ranks a file by the files referencing it and says how many of its symbols they name", () => {
    const { mostUsed, mostUsing } = sourcesFacts(SAMPLE);
    expect(mostUsed[0]).toEqual({ path: "src/core.ts", archetype: "implementation", users: 4, symbolsUsed: 3, symbols: 4 });
    expect(mostUsed.map(entry => entry.path)).toEqual(["src/core.ts", "src/helper.ts", "src/util.ts"]);
    expect(mostUsing[0]).toEqual({ path: "src/app.ts", archetype: "implementation", uses: 2 });
    expect(mostUsing.map(entry => entry.path)).toEqual(["src/app.ts", "src/core.test.ts", "samples/demo/main.py", "src/util.ts"]);
  });

  it("caps both lists at the limit", () => {
    const facts = sourcesFacts(SAMPLE, { limit: 1 });
    expect(facts.mostUsed).toHaveLength(1);
    expect(facts.mostUsing).toHaveLength(1);
  });
});

describe("the entry points and what they reach", () => {
  it("starts at every entry with its reasons, a sample program's apart, and lists what is reached, what nothing reaches and what only a test reaches", () => {
    const { reach } = sourcesFacts(SAMPLE, { sampleRoots: ["samples"] });
    expect(reach.from).toBe("entries");
    expect(reach.starts).toEqual([
      { path: "samples/demo/main.py", archetype: "implementation", reasons: ["program"], entries: [{ reason: "program" }], test: false, sample: "samples" },
      { path: "src/app.ts", archetype: "implementation", reasons: ["command start of package.json"], entries: SAMPLE.files["src/app.ts"].entries, test: false },
      { path: "src/core.test.ts", archetype: "test", reasons: ["test"], entries: [], test: true }
    ]);
    expect(reach.reached).toEqual([{ path: "src/core.ts", hops: 1 }, { path: "src/helper.ts", hops: 1 }, { path: "src/util.ts", hops: 1 }]);
    expect(reach.unreachable).toEqual([{ path: "assets/data.json", archetype: "asset" }]);
    expect(reach.unread).toEqual([{ path: "deploy.sh", archetype: "implementation" }]);
    expect(reach.testsOnly).toEqual([{ path: "src/helper.ts", archetype: "implementation" }]);
  });

  it("walks from the files asked about instead, with no sample root and no test reading", () => {
    const { reach } = sourcesFacts(SAMPLE, { from: ["src/util.ts"] });
    expect(reach.from).toBe("asked");
    expect(reach.starts.map(start => [start.path, start.reasons, start.sample])).toEqual([["src/util.ts", [], undefined]]);
    expect(reach.reached).toEqual([{ path: "src/core.ts", hops: 1 }]);
    expect(reach.unreachable.map(file => file.path)).toEqual(["assets/data.json", "samples/demo/main.py", "src/app.ts", "src/core.test.ts", "src/helper.ts"]);
    expect(reach.unread.map(file => file.path)).toEqual(["deploy.sh"]);
    expect(reach.testsOnly).toEqual([]);
  });
});

describe("the disconnected groups", () => {
  it("groups the files joined by dependencies either way around their most connected file, and lists the files joined to none", () => {
    const { groups } = sourcesFacts(SAMPLE);
    // core is named by app, util, the test and the sample's main: four neighbours, the most of its group.
    expect(groups.groups).toEqual([
      { seed: "src/core.ts", size: 6, members: ["samples/demo/main.py", "src/app.ts", "src/core.test.ts", "src/core.ts", "src/helper.ts", "src/util.ts"] }
    ]);
    expect(groups.alone).toEqual(["assets/data.json", "deploy.sh"]);
  });

  it("orders the groups largest first, breaks a tie for the seed by path, and does not walk from a chosen start", () => {
    const islands = graph([
      file("a.ts", "implementation", [{ to: "b.ts" }], []),
      file("b.ts", "implementation", [], []),
      file("c.ts", "implementation", [{ to: "d.ts" }], []),
      file("d.ts", "implementation", [{ to: "e.ts" }], []),
      file("e.ts", "implementation", [], []),
      file("f.ts", "implementation", [], [])
    ]);
    const expected = {
      groups: [{ seed: "d.ts", size: 3, members: ["c.ts", "d.ts", "e.ts"] }, { seed: "a.ts", size: 2, members: ["a.ts", "b.ts"] }],
      alone: ["f.ts"]
    };
    expect(sourcesFacts(islands).groups).toEqual(expected);
    expect(sourcesFacts(islands, { from: ["c.ts"] }).groups).toEqual(expected);
  });
});

describe("what nothing references", () => {

  it("lists the public symbols of non-test files that no other file names, and those only tests name, by file", () => {
    const { symbolsUnreferenced, symbolsTestsOnly } = sourcesFacts(SAMPLE);
    expect(symbolsUnreferenced.map(entry => [entry.path, entry.symbols.map(symbol => symbol.name)])).toEqual([
      ["src/app.ts", ["main"]],
      ["src/core.ts", ["Delta"]],
      ["src/util.ts", ["unused"]]
    ]);
    expect(symbolsTestsOnly.map(entry => [entry.path, entry.symbols.map(symbol => symbol.name)])).toEqual([
      ["src/core.ts", ["Gamma"]],
      ["src/helper.ts", ["fixture"]]
    ]);
    expect(symbolCount(symbolsUnreferenced)).toBe(3);
    // A symbol a test names beside another file is not tests-only: Alpha is named by app and util, Gamma by the test alone.
    expect(symbolsTestsOnly.flatMap(entry => entry.symbols.map(symbol => symbol.name))).not.toContain("Alpha");
  });

  it("does not count a test file's own symbols as unreferenced, nor a file without symbols", () => {
    const { symbolsUnreferenced } = sourcesFacts(SAMPLE);
    expect(symbolsUnreferenced.map(entry => entry.path)).not.toContain("src/core.test.ts");
    expect(symbolsUnreferenced.map(entry => entry.path)).not.toContain("assets/data.json");
  });
});

describe("whether a file was read", () => {
  it("is the engine's rule: no answer for a file a reader reads or an image, the kind no reader handles for the rest", () => {
    expect(unreadReason("src/core.ts")).toBeNull();
    expect(unreadReason("Cargo.toml")).toBeNull();
    expect(unreadReason("assets/logo.png")).toBeNull();
    expect(unreadReason(".github/workflows/ci.yml")).toBe("Live Documentation cannot read .yml files yet.");
    expect(unreadReason("Install/Scripts/01.00.00.SqlDataProvider")).toBe("Live Documentation cannot read .sqldataprovider files yet.");
    expect(unreadReason(".gitattributes")).toBe("Live Documentation cannot read files named .gitattributes yet.");
    expect(unreadReason("LICENSE")).toBe("Live Documentation cannot read files named LICENSE yet.");
  });

  it("answers as the walk of the panel lists a file not read", () => {
    const paths = ["src/core.ts", "ci.yml", "LICENSE", "logo.png"];
    const graph = { ...SAMPLE, files: Object.fromEntries(paths.map(path => [path, file(path, "implementation", [], [])])) };
    const { reach } = factsWithTotal(graph, { references: 0 });
    expect(reach.unread.map(entry => entry.path).sort()).toEqual(paths.filter(path => unreadReason(path) !== null).sort());
  });
});
