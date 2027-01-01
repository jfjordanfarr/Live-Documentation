import { describe, expect, it } from "vitest";

import { explorerGraphOf } from "../../shared/graph";
import {
  leftOutWords,
  NOT_READ,
  parseErrorCardLabel,
  parseErrorDetailText,
  PARTLY_READ,
  scanLeftOutRows,
  scanLeftOutWords,
  sourcesFacts as factsWithTotal,
  symbolCount,
  unsupportedReason,
  type SourcesFactsOptions
} from "./sources-facts";

type LiveDocGraph = Parameters<typeof factsWithTotal>[0];
type GraphFile = LiveDocGraph["files"][string];

/** A graph file with only what the facts read; everything else empty. */
function file(codePath: string, archetype: string, edges: { to: string; toSymbol?: string }[], symbols: string[], generatedAt?: string): GraphFile {
  return {
    codePath,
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
  return { root: ".docs", files: byPath };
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
  file("deploy.sh", "unsupported", [], []),
  file("samples/demo/main.py", "implementation", [{ to: "src/core.ts", toSymbol: "symbol-alpha" }], [])
]);
// app is what a script runs; the sample's main is a program; nothing starts the deploy script, the data file or util, and no reader handles the script.
SAMPLE.files["src/app.ts"].entries = [{ reason: "command", command: "start", declarer: "package.json" }];
SAMPLE.files["samples/demo/main.py"].entries = [{ reason: "program" }];

describe("the bundle's shape", () => {
  it("counts files by archetype, first directory and extension, references between files, and the generation span", () => {
    const { shape } = sourcesFacts(SAMPLE);
    expect(shape.root).toBe(".docs");
    expect(shape.files).toBe(8);
    expect(shape.byArchetype).toEqual([{ name: "implementation", count: 5 }, { name: "asset", count: 1 }, { name: "test", count: 1 }, { name: "unsupported", count: 1 }]);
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
    b.dependencies = [leftOut, { label: "b", to: "c.ts", qualifiers: ["left out"] }];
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
    expect(scanLeftOutWords({ reason: "lock files", count: 2 })).toEqual({ row: "left-out-lock-files", label: "Left out: lock files", value: "2 files left out" });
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
    expect(reach.unsupported).toEqual([{ path: "deploy.sh", archetype: "unsupported" }]);
    expect(reach.testsOnly).toEqual([{ path: "src/helper.ts", archetype: "implementation" }]);
  });

  it("walks from the files asked about instead, with no sample root and no test reading", () => {
    const { reach } = sourcesFacts(SAMPLE, { from: ["src/util.ts"] });
    expect(reach.from).toBe("asked");
    expect(reach.starts.map(start => [start.path, start.reasons, start.sample])).toEqual([["src/util.ts", [], undefined]]);
    expect(reach.reached).toEqual([{ path: "src/core.ts", hops: 1 }]);
    expect(reach.unreachable.map(file => file.path)).toEqual(["assets/data.json", "samples/demo/main.py", "src/app.ts", "src/core.test.ts", "src/helper.ts"]);
    expect(reach.unsupported.map(file => file.path)).toEqual(["deploy.sh"]);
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

  it("excludes document headings from dead-symbol lists and prevents document citations from marking test-only symbols as production-used", () => {
    const readme = file(
      "README.md",
      "document",
      [
        { to: "src/core.ts", toSymbol: "symbol-gamma" },
        { to: "src/core.ts", toSymbol: "symbol-delta" }
      ],
      ["Overview"]
    );
    const withDoc = { ...SAMPLE, files: { ...SAMPLE.files, [readme.codePath]: readme } };
    const { symbolsUnreferenced, symbolsTestsOnly } = sourcesFacts(withDoc);
    expect(symbolsUnreferenced.map(entry => entry.path)).not.toContain("README.md");
    expect(symbolsUnreferenced.find(entry => entry.path === "src/core.ts")?.symbols.map(s => s.name)).toEqual(["Delta"]);
    expect(symbolsTestsOnly.find(entry => entry.path === "src/core.ts")?.symbols.map(s => s.name)).toEqual(["Gamma"]);
  });
});

describe("a file its reader read none of", () => {
  it("is listed apart, as not read, with its lines, mutually exclusive with partly read, unsupported, and unreachable", () => {
    const broken = { ...file("settings/broken.json", "unsupported", [], []), unreadLines: [{ from: 1, to: 3 }], unreadWhole: true as const };
    const proxy = { ...file("Proxy.cs", "unsupported", [], []), unreadLines: [{ from: 4, to: 9 }] };
    const graph = { ...SAMPLE, files: { ...SAMPLE.files, [broken.codePath]: broken, [proxy.codePath]: proxy } };
    const { reach } = factsWithTotal(graph, { references: 0 });
    expect(reach.notRead).toEqual([{ path: "settings/broken.json", archetype: "unsupported", lines: "1-3" }]);
    expect(reach.partlyRead).toEqual([{ path: "Proxy.cs", archetype: "unsupported", lines: "4-9" }]);
    expect(reach.unsupported).toEqual([{ path: "deploy.sh", archetype: "unsupported" }]);
    expect(reach.unreachable.map(entry => entry.path)).not.toContain("settings/broken.json");
    expect(reach.unreachable.map(entry => entry.path)).not.toContain("Proxy.cs");
    expect([NOT_READ, PARTLY_READ]).toEqual(["Not read", "Partly read"]);
  });
});

describe("whether a file was read", () => {
  const said = (codePath: string, archetype: string): { codePath: string; archetype: string } => ({ codePath, archetype });

  it("is the doc's archetype: no answer for a file a reader read or an image, the kind no reader reads for the rest", () => {
    expect(unsupportedReason(said("src/core.ts", "implementation"))).toBeNull();
    expect(unsupportedReason(said("Cargo.toml", "implementation"))).toBeNull();
    expect(unsupportedReason(said("assets/logo.png", "asset"))).toBeNull();
    expect(unsupportedReason(said(".github/workflows/ci.yml", "unsupported"))).toBe("Live Documentation cannot read .yml files yet.");
    expect(unsupportedReason(said("Install/Reports/01.00.00.Rdlc", "unsupported"))).toBe("Live Documentation cannot read .rdlc files yet.");
    expect(unsupportedReason(said(".gitattributes", "unsupported"))).toBe("Live Documentation cannot read files named .gitattributes yet.");
    expect(unsupportedReason(said("LICENSE", "unsupported"))).toBe("Live Documentation cannot read files named LICENSE yet.");
    expect(unsupportedReason(undefined)).toBeNull();
  });

  it("never asks the path: a kind a reader reads is unsupported where the doc says so, and a kind none reads is read where the doc says that", () => {
    // A plain XML schema, which the reader of typed DataSets read and found none in; a YAML file a person's override calls a test.
    expect(unsupportedReason(said("Service/Contracts.xsd", "unsupported"))).toBe("Live Documentation cannot read this kind of .xsd file yet.");
    expect(unsupportedReason(said("Web/Data/help.config", "unsupported"))).toBe("Live Documentation cannot read this kind of .config file yet.");
    expect(unsupportedReason(said("tests/fixture.yml", "test"))).toBeNull();
  });

  it("reports parse errors honestly with singular/plural lines for partly-read and whole-file unread files", () => {
    expect(unsupportedReason({ codePath: "App/LineSeparatorDirective.cs", archetype: "unsupported", unreadLines: "12" }))
      .toBe("Live Documentation could not read line 12: names and connections there may be missing.");
    expect(unsupportedReason({ codePath: "App/Proxy.cs", archetype: "unsupported", unreadLines: [{ from: 3, to: 40 }, { from: 52, to: 52 }] }))
      .toBe("Live Documentation could not read lines 3-40, 52: names and connections there may be missing.");
    expect(unsupportedReason({ codePath: "settings/broken.json", archetype: "unsupported", unreadLines: "1-3 (the whole file)" }))
      .toBe("Live Documentation could not read lines 1-3 (the whole file).");
    expect(unsupportedReason({ codePath: "settings/one.json", archetype: "unsupported", unreadLines: [{ from: 1, to: 1 }], unreadWhole: true }))
      .toBe("Live Documentation could not read line 1 (the whole file).");

    expect(parseErrorCardLabel("12")).toBe("Not read · line 12");
    expect(parseErrorCardLabel("4-9")).toBe("Not read · lines 4-9");
    expect(parseErrorCardLabel("1 (the whole file)")).toBe("Not read · line 1 (the whole file)");
    expect(parseErrorCardLabel("1-3 (the whole file)")).toBe("Not read · lines 1-3 (the whole file)");
    expect(parseErrorCardLabel([{ from: 2, to: 2 }])).toBe("Not read · line 2");
    expect(parseErrorCardLabel(undefined)).toBeNull();
    expect(parseErrorDetailText(undefined)).toBeNull();
  });

  it("answers as the walk of the panel lists a file no reader read", () => {
    const files = [file("src/core.ts", "implementation", [], []), file("ci.yml", "unsupported", [], []), file("LICENSE", "unsupported", [], []), file("logo.png", "asset", [], []), file("Schema.xsd", "unsupported", [], [])];
    const graph = { ...SAMPLE, files: Object.fromEntries(files.map(each => [each.codePath, each])) };
    const { reach } = factsWithTotal(graph, { references: 0 });
    expect(reach.unsupported.map(entry => entry.path).sort()).toEqual(files.filter(each => unsupportedReason(each) !== null).map(each => each.codePath).sort());
    expect(reach.unsupported.map(entry => entry.path).sort()).toEqual(["LICENSE", "Schema.xsd", "ci.yml"]);
    expect(factsWithTotal(graph, { references: 0 }).stops.groups).toEqual([
      expect.objectContaining({
        reason: "unsupported",
        label: "Unsupported",
        count: 3
      })
    ]);
  });

  it("formats no-list CLI scan left-out reasons for Git ignore rules and configuration exclude", () => {
    expect(scanLeftOutWords({ reason: "git ignore", count: 14 })).toEqual({
      row: "left-out-git-ignore",
      label: "Left out by Git ignore rules",
      value: "14 files left out"
    });
    expect(scanLeftOutWords({ reason: "git ignore, folders not looked inside", count: 2 })).toEqual({
      row: "left-out-git-ignore-folders",
      label: "Left out by Git ignore rules",
      value: "2 folders left out whole, not looked inside"
    });
    expect(scanLeftOutWords({ reason: "configuration exclude", count: 1 })).toEqual({
      row: "left-out-config-exclude",
      label: "Left out by configuration exclude",
      value: "1 file left out"
    });
    expect(scanLeftOutWords({ reason: "configuration exclude, folders not looked inside", count: 3 })).toEqual({
      row: "left-out-config-exclude-folders",
      label: "Left out by configuration exclude",
      value: "3 folders left out whole, not looked inside"
    });
  });

  it("disambiguates paired file and folder left-out labels in scanLeftOutRows while keeping single rows un-suffixed", () => {
    expect(scanLeftOutRows([
      { reason: "git ignore", count: 14 },
      { reason: "git ignore, folders not looked inside", count: 2 },
      { reason: "version control, folders not looked inside", count: 1 }
    ])).toEqual([
      { row: "left-out-git-ignore", label: "Left out by Git ignore rules (files)", value: "14 files left out" },
      { row: "left-out-git-ignore-folders", label: "Left out by Git ignore rules (folders)", value: "2 folders left out whole, not looked inside" },
      { row: "left-out-version-control-folders", label: "Left out: version control's own folder", value: "1 folder left out whole, not looked inside" }
    ]);
  });
});
