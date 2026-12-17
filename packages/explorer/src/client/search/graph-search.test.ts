import { describe, expect, it } from "vitest";

import type { ExplorerNodePayload, ExplorerPublicSymbol } from "../../shared/types";
import { destinationScope, directoriesOf, directoryOf, fileNameScore, namedMatches, searchGraph, searchIndexOf, searchRows, stemOf, termsOf, wholePathScore, type SearchIndex } from "./graph-search";

const file = (id: string, symbols: string[] = []): ExplorerNodePayload =>
  ({ id, name: id.split("/").pop()!, codeRelativePath: id, archetype: "code", publicSymbols: symbols }) as ExplorerNodePayload;

const nodes = [
  file("src/map/projection.ts", ["project", "projectPoint", "unproject", "Projection", "projectAll", "projectMany", "projectOne"]),
  file("src/map/camera.ts", ["Camera", "projectCamera"]),
  file("src/util/strings.ts", ["slug"]),
  file("README.md")
];
const index = searchIndexOf(nodes);
/** The groups a search returns; the count is tested on its own. */
const groupsOf = (query: string, over: SearchIndex = index, options?: Parameters<typeof searchGraph>[2]) => searchGraph(query, over, options).groups;

describe("directoriesOf", () => {
  it("lists the root and every directory above the files, once each, sorted", () => {
    expect(directoriesOf(nodes)).toEqual(["", "src", "src/map", "src/util"]);
    expect(directoryOf("src/map/projection.ts")).toBe("src/map");
    expect(directoryOf("README.md")).toBe("");
  });
});

describe("searchGraph", () => {
  it("finds nothing for an empty query and splits words", () => {
    expect(searchGraph("   ", index)).toEqual({ groups: [], files: 0, elsewhere: 0, moreDirectories: 0 });
    expect(termsOf("  Map  Camera ")).toEqual(["map", "camera"]);
  });

  it("groups the files by directory, the file's own name scoring above a symbol match", () => {
    const groups = groupsOf("project", index);
    expect(groups.map(group => group.directory)).toEqual(["src/map"]);
    const [map] = groups;
    expect(map.matched).toBe(false);
    expect(map.files.map(entry => entry.node.id)).toEqual(["src/map/projection.ts", "src/map/camera.ts"]);
    expect(map.files[0].matched).toBe(true);
    expect(map.files[1].matched).toBe(false);
    expect(map.files[1].symbols).toEqual(["projectCamera"]);
  });

  it("caps a file's matched symbols at five with the rest counted, and lists them all once expanded", () => {
    const [capped] = groupsOf("project", index)[0].files;
    expect(capped.symbols).toHaveLength(5);
    expect(capped.moreSymbols).toBe(2);
    const [open] = groupsOf("project", index, { expanded: new Set(["src/map/projection.ts"]) })[0].files;
    expect(open.symbols).toHaveLength(7);
    expect(open.moreSymbols).toBe(0);
  });

  it("offers a directory by its own name, with the files found in it", () => {
    const groups = groupsOf("map", index);
    expect(groups.map(group => [group.directory, group.matched])).toEqual([["src/map", true]]);
    expect(groups[0].files.map(entry => entry.node.id).sort()).toEqual(["src/map/camera.ts", "src/map/projection.ts"]);
  });

  it("finds the root by no name, and a word that is only in a path matches the file", () => {
    expect(groupsOf("util", index).map(group => [group.directory, group.matched, group.files.length])).toEqual([["src/util", true, 1]]);
    const strings = groupsOf("util", index)[0].files[0];
    expect(strings.matched).toBe(true);
    expect(groupsOf("zzz", index)).toEqual([]);
  });

  it("keeps the best-scored files within the limit, and counts every file matched", () => {
    const many = searchIndexOf(Array.from({ length: 30 }, (_, i) => file(`a/thing${i}.ts`)));
    const result = searchGraph("thing", many, { fileLimit: 4 });
    expect(result.groups[0].files).toHaveLength(4);
    expect(result.groups[0].files[0].node.id).toBe("a/thing0.ts");
    expect(result.files).toBe(30);
    expect(searchGraph("project", index).files).toBe(2);
  });
});

describe("a directory named by its path", () => {
  // Shaped like the folder six blind testers were asked about on 2026-11-21: each typed its name or path first, and a
  // path offered no row for the folder, only twelve of its 32 files under a heading
  const history = "packages/engine/src/live-docs/history";
  const pathIndex = searchIndexOf([
    ...Array.from({ length: 32 }, (_, i) => file(`${history}/part${String(i).padStart(2, "0")}.ts`)),
    file("packages/generator/src/history/generatorIdentity.ts"),
    file("packages/engine/src/live-docs/historyless/other.ts"),
    file("tests/integration/live-docs/expected/repository-entries.json", ["entries:scripts/live-docs/history.ts"])
  ]);
  const offered = (query: string, over: SearchIndex = pathIndex): string[] =>
    searchGraph(query, over).groups.filter(group => group.matched).map(group => group.directory);

  const historyless = "packages/engine/src/live-docs/historyless";

  it("offers the directory whose last segments the words' segments are, by the end of its path or the whole", () => {
    expect(offered("live-docs/history")).toEqual([history, historyless]);
    expect(offered(history)).toEqual([history, historyless]);
    expect(offered("src/live-docs/history")).toEqual([history, historyless]);
    expect(offered("Live-Docs/History"), "without regard to case").toEqual([history, historyless]);
  });

  it("matches the last segment, still being typed, by its start, and every other segment whole", () => {
    expect(offered("live-docs/hist")).toEqual([history, historyless]);
    expect(offered("docs/history"), "a segment before the last is never matched by a part of it").toEqual([]);
    expect(offered("engine/history"), "segments are consecutive").toEqual([]);
    expect(offered("history/"), "a closing slash ends the last segment").toEqual([history, "packages/generator/src/history"]);
    expect(offered("live-docs/history/")).toEqual([history]);
  });

  it("puts the directory named most exactly first: a whole segment before a begun one, the whole path before its end", () => {
    expect(offered("live-docs/history")[0], "history whole, before historyless begun").toBe(history);
    const nested = searchIndexOf([file("a/b/one.ts"), file("x/a/b/two.ts")]);
    expect(offered("a/b", nested)).toEqual(["a/b", "x/a/b"]);
    expect(searchGraph("a/b", nested).groups[0].directory).toBe("a/b");
  });

  it("stands the directory named by its path first, ahead of a file that only exposes a symbol of those words", () => {
    const [first] = searchRows(searchGraph("live-docs/history", pathIndex));
    expect(first).toEqual({ kind: "directory", directory: history });
  });

  it("still offers a directory by its bare name as before", () => {
    expect(offered("history")).toEqual([history, "packages/generator/src/history", historyless]);
  });
});

describe("the cut said", () => {
  const history = "packages/engine/src/live-docs/history";
  const pathIndex = searchIndexOf([
    ...Array.from({ length: 32 }, (_, i) => file(`${history}/part${String(i).padStart(2, "0")}.ts`)),
    ...Array.from({ length: 5 }, (_, i) => file(`elsewhere/d${i}/history-note${i}.md`))
  ]);

  it("counts under a group the files of its directory that matched but are not listed, and lists them all once expanded", () => {
    const capped = searchGraph("live-docs/history", pathIndex);
    const [group] = capped.groups;
    expect(group.directory).toBe(history);
    expect(group.files).toHaveLength(12);
    expect(group.moreFiles).toBe(20);
    const open = searchGraph("live-docs/history", pathIndex, { expandedDirectories: new Set([history]) });
    expect(open.groups[0].files).toHaveLength(32);
    expect(open.groups[0].moreFiles).toBe(0);
  });

  it("counts the matched files of directories no group stands for, and lists the next of them when asked", () => {
    // "history" names the five notes by their name and the 32 by their path; no directory is offered by name here
    const result = searchGraph("history", pathIndex, { fileLimit: 3, directoryLimit: 0 });
    expect(result.groups.flatMap(group => group.files).map(entry => entry.node.name)).toEqual(["history-note0.md", "history-note1.md", "history-note2.md"]);
    expect(result.elsewhere, "two notes and the folder's 32, none of whose directories stands").toBe(34);
    const further = searchGraph("history", pathIndex, { fileLimit: 3, directoryLimit: 0, elsewhere: 3 });
    expect(further.groups.flatMap(group => group.files).map(entry => entry.node.name)).toEqual([
      "history-note0.md", "history-note1.md", "history-note2.md", "history-note3.md", "history-note4.md", "part00.ts"
    ]);
    // The folder's group now stands, so the rest of its files are counted under it, not elsewhere
    expect(further.groups.find(group => group.directory === history)?.moreFiles).toBe(31);
    expect(further.elsewhere).toBe(0);
  });

  it("counts the directories named beyond the limit, and offers them when the limit is raised", () => {
    const libs = searchIndexOf(Array.from({ length: 8 }, (_, i) => file(`p${i}/lib/x.ts`)));
    const capped = searchGraph("lib", libs);
    expect(capped.groups.filter(group => group.matched)).toHaveLength(6);
    expect(capped.moreDirectories).toBe(2);
    const all = searchGraph("lib", libs, { directoryLimit: 12 });
    expect(all.groups.filter(group => group.matched)).toHaveLength(8);
    expect(all.moreDirectories).toBe(0);
  });

  it("walks each fold where what it counts would stand: a group's files under them, the rest at the end", () => {
    const rows = searchRows(searchGraph("live-docs/history", pathIndex, { fileLimit: 2 }));
    expect(rows.map(row => row.kind)).toEqual(["directory", "file", "file", "more-files"]);
    expect(rows[3]).toEqual({ kind: "more-files", directory: history, count: 30 });
    const ends = searchRows(searchGraph("history", pathIndex, { fileLimit: 1, directoryLimit: 0 }));
    expect(ends.slice(-2)).toEqual([{ kind: "elsewhere", count: 36 }, { kind: "more-directories", count: 1 }]);
  });
});

describe("ranking", () => {
  // Shaped like this repository's own: typing "generator" once listed generator.ts in the ninth row, behind a symbol of
  // tsconfig.base.json and the file exposing GeneratorIdentity, because the name was scored with its extension and the
  // groups were then sorted by directory
  const generatorIndex = searchIndexOf([
    file("packages/generator/src/generator.ts", ["generateLiveDocs"]),
    file("packages/generator/src/generator-cli.ts", ["main"]),
    file("packages/generator/src/run-generator.ts", ["run"]),
    file("packages/generator/src/a-generator.ts", ["a"]),
    file("packages/generator/src/history/generatorIdentity.ts", ["GeneratorIdentity", "generatorIdentityOf"]),
    file("packages/engine/src/live-docs/history/lens.ts", ["GeneratorIdentity"]),
    file("packages/engine/src/index.ts", ["engine"]),
    file("tsconfig.base.json", ["compilerOptions:paths:@live-documentation/generator/*"])
  ]);

  it("scores a file's name with and without its extension, the better taken", () => {
    expect(fileNameScore("generator.ts", ["generator"])).toBe(100);
    expect(fileNameScore("generator.ts", ["generator.ts"])).toBe(100);
    expect(fileNameScore("generator.ts", ["generator", "ts"]), "each word takes its own better").toBe(125);
    expect(fileNameScore("generatoridentity.ts", ["generator"])).toBe(50);
    expect(fileNameScore("tsconfig.base.json", ["generator"])).toBe(0);
    expect(stemOf("tsconfig.base.json")).toBe("tsconfig.base");
    expect(stemOf(".eslintrc")).toBe(".eslintrc");
    expect(stemOf("Makefile")).toBe("Makefile");
  });

  it("puts the file named by the words first, whether or not its extension was typed", () => {
    for (const typed of ["generator", "generator.ts", "Generator"]) {
      const [first] = searchRows(searchGraph(typed, generatorIndex)).filter(row => row.kind === "file");
      expect(first.kind === "file" && first.node.id, typed).toBe("packages/generator/src/generator.ts");
    }
  });

  it("orders the groups by their best score, a matched directory's own score among them, ties by directory", () => {
    expect(groupsOf("generator", generatorIndex).map(group => [group.directory, group.matched])).toEqual([
      ["packages/generator/src", false], // generator.ts, an exact name: 100 and 10 for the path
      ["packages/generator", true], // the directory's own exact name: 100
      ["packages/generator/src/history", false], // generatorIdentity.ts, a prefix: 50, the path and a symbol
      ["", false], // tsconfig.base.json by its symbol alone: 15
      ["packages/engine/src/live-docs/history", false] // lens.ts by its symbol alone, the tie broken by directory
    ]);
  });

  it("orders the files inside a group by score, then name", () => {
    const [src] = groupsOf("generator", generatorIndex);
    expect(src.files.map(entry => entry.node.name)).toEqual(["generator.ts", "generator-cli.ts", "a-generator.ts", "run-generator.ts"]);
  });

  it("still cuts at the best-scored files, whatever their directory", () => {
    const result = searchGraph("generator", generatorIndex, { fileLimit: 2 });
    expect(result.groups.flatMap(group => group.files.map(entry => entry.node.name))).toEqual(["generator.ts", "generatorIdentity.ts"]);
    expect(result.files).toBe(7);
  });
});

describe("searchRows", () => {
  it("walks a matched directory, then each file, its symbols and its fold, in reading order", () => {
    const rows = searchRows(searchGraph("project", index));
    expect(rows.map(row => row.kind)).toEqual(["file", "symbol", "symbol", "symbol", "symbol", "symbol", "more", "file", "symbol"]);
    const more = rows[6];
    expect(more.kind === "more" && more.count).toBe(2);
    const named = searchRows(searchGraph("map", index));
    expect(named[0]).toEqual({ kind: "directory", directory: "src/map" });
  });
});

describe("destinationScope", () => {
  // From a pin that camera.ts depends on and that depends on strings.ts: projection.ts stands apart
  const reach = { forward: new Map([["src/map/camera.ts", 2]]), reverse: new Map([["src/util/strings.ts", 3]]) };
  const scope = destinationScope(index, reach);

  // Until 2026-11-22 a file or directory reached only against the drawing said "3 files, the other way", foretelling
  // the refusal; a path is answered whichever way it runs now, so the words are its length alone.
  it("offers the connected files with their distance, whichever way the path runs, and a directory by the file a path would end at", () => {
    expect(scope.index.nodes.map(node => node.id)).toEqual(["src/map/camera.ts", "src/util/strings.ts"]);
    expect(scope.index.directories).toEqual(["", "src", "src/map", "src/util"]);
    expect(scope.badge!({ kind: "file", node: nodes[1] })).toBe("2 files");
    expect(scope.badge!({ kind: "file", node: nodes[2] })).toBe("3 files");
    expect(scope.badge!({ kind: "symbol", node: nodes[1], symbol: "Camera" })).toBeUndefined();
    // As in inspect, the file the start uses takes precedence even if it is further away.
    expect(scope.badge!({ kind: "directory", directory: "src" })).toBe("3 files");
    expect(scope.badge!({ kind: "directory", directory: "src/util" })).toBe("3 files");
  });

  it("shows the count of a proved chain before a shorter file route and admits a nested end without a guessed count", () => {
    const named = destinationScope(index, {
      ...reach,
      named: () => ({ forward: new Map([["src/map/camera.ts", 4]]), reverse: new Map() }),
      within: new Set(["README.md", "src/map/projection.ts"])
    });
    expect(named.badge!({ kind: "directory", directory: "src" })).toBe("4 files");
    expect(named.badge!({ kind: "file", node: nodes[1] })).toBe("4 files");
    expect(named.index.nodes).toContain(nodes[0]);
    expect(named.badge!({ kind: "file", node: nodes[0] })).toBeUndefined();
  });

  it("offers a return to another row by name or file without offering a zero-hop file destination", () => {
    const returning = destinationScope(index, {
      ...reach,
      named: () => ({ forward: new Map(), reverse: new Map(),
        returning: { nodeId: nodes[0].id, symbols: new Set(["projectPoint"]) } })
    });
    for (const query of ["projection.ts", "projectPoint"]) {
      const rows = searchRows(searchGraph(query, returning.index));
      expect(rows).toEqual([{ kind: "symbol", node: nodes[0], symbol: "projectPoint" }]);
    }
    expect(returning.badge!({ kind: "file", node: nodes[0] })).toBeUndefined();
  });

  it("keeps the rest apart under a fold whose words count them", () => {
    expect(scope.apart!.index.nodes.map(node => node.id)).toEqual(["src/map/projection.ts", "README.md"]);
    expect(scope.apart!.index.directories, "a directory with a connected file inside is offered, never apart").toEqual([]);
    const alone = destinationScope(index, { forward: new Map([["src/util/strings.ts", 2]]), reverse: new Map() });
    expect(alone.apart!.index.directories).toEqual(["src/map"]);
    expect(scope.apart!.badge).toBe("no path");
    expect(scope.apart!.fold(1, false)).toBe("1 file matches, but no path connects it");
    expect(scope.apart!.fold(3, true)).toBe("3 more files match, but no path connects them");
    expect(searchGraph("project", scope.index).files).toBe(1);
    expect(searchGraph("project", scope.apart!.index).files).toBe(1);
  });
});

describe("namedMatches", () => {
  // The estate's things by their board names, which are not always their folders' names.
  const things = [
    { name: "portal", directory: "Portal" },
    { name: "payments", directory: "PaymentService" },
    { name: "sqlserver", directory: "Database/SqlServer" },
    { name: "oracle", directory: "Database/Oracle" }
  ];

  it("offers a thing by its board name, whole or begun, whatever its folder is called", () => {
    expect(namedMatches("payments", things)).toEqual([things[1]]);
    expect(namedMatches("Pay", things)).toEqual([things[1]]);
    // The folder's name is the index's to find, not the board's: "PaymentService" names no thing.
    expect(namedMatches("PaymentService", things)).toEqual([]);
  });

  it("puts the best answered name first, then keeps the order given", () => {
    expect(namedMatches("p", things).map(thing => thing.name)).toEqual(["portal", "payments"]);
    expect(namedMatches("o", things).map(thing => thing.name)).toEqual(["oracle", "portal"]);
  });

  it("wants every word, and offers nothing for no words", () => {
    expect(namedMatches("sql portal", things)).toEqual([]);
    expect(namedMatches("  ", things)).toEqual([]);
  });
});

describe("a file's whole path typed", () => {
  // Found 2026-12-03 on DNN Platform: "DNN Platform/Library/Common/Globals.cs" typed whole and Enter pressed opened the
  // folder `DNN Platform` instead. The space split the path into the words "dnn" and "platform/library/common/globals.cs";
  // the folder's name begins with the first (50), and the file, named by neither, scored only for its path (20).
  const dnn = searchIndexOf([
    file("DNN Platform/Library/Common/Globals.cs", ["Globals"]),
    file("DNN Platform/Library/Common/Utilities/DnnLog.cs", ["DnnLog"]),
    file("DNN Platform/Library/DnnModule.cs"),
    file("DNN Platform/Website/Default.aspx"),
    file("Dnn.AdminExperience/Globals.cs")
  ]);
  const firstRow = (query: string) => searchRows(searchGraph(query, dnn))[0];
  const globals = { kind: "file", node: expect.objectContaining({ id: "DNN Platform/Library/Common/Globals.cs" }) };

  it("puts the file whose path is exactly what was typed in the first row, where Enter chooses it", () => {
    expect(firstRow("DNN Platform/Library/Common/Globals.cs")).toEqual(globals);
    expect(firstRow("dnn platform/library/common/globals.cs")).toEqual(globals);
  });

  it("puts the file whose last whole segments were typed first too", () => {
    expect(firstRow("Library/Common/Globals.cs")).toEqual(globals);
    expect(firstRow("Common/Globals.cs")).toEqual(globals);
  });

  it("puts a folder whose path was typed whole first, and changes nothing for a name typed alone", () => {
    expect(firstRow("DNN Platform/Library")).toEqual({ kind: "directory", directory: "DNN Platform/Library" });
    // Two files named Globals.cs: a name typed alone holds no slash or space and is read word by word as before, the
    // groups in their directories' order.
    expect(searchGraph("Globals.cs", dnn).groups.flatMap(group => group.files.map(entry => entry.node.id)))
      .toEqual(["DNN Platform/Library/Common/Globals.cs", "Dnn.AdminExperience/Globals.cs"]);
  });

  it("ranks exact and trailing file paths without extensions ahead of fixture symbols naming that path", () => {
    const withFixtures = searchIndexOf([
      file("expected/compiler-edges.json", ["declared:Gateway/Controllers/PaymentsController.cs"]),
      file("expected/csharp-compiler.json", ["declared:Gateway/Controllers/PaymentsController.cs", "sources:Gateway/Controllers/PaymentsController.cs"]),
      file("Gateway/Controllers/PaymentsController.cs", ["PaymentsController", "Post", "Get"]),
      file("Portal/Controllers/PaymentsController.cs", ["PaymentsController", "Post", "Get"]),
      file("packages/v1.0/index.ts")
    ]);
    const fileIds = (query: string) => searchRows(searchGraph(query, withFixtures))
      .filter(row => row.kind === "file")
      .map(row => row.node.id);

    expect(fileIds("Gateway/Controllers/PaymentsController")[0]).toBe("Gateway/Controllers/PaymentsController.cs");
    expect(fileIds("Gateway/Controllers/PaymentsController.cs")[0]).toBe("Gateway/Controllers/PaymentsController.cs");
    expect(fileIds("Gateway/Controllers/Payments")[0]).toBe("Gateway/Controllers/PaymentsController.cs");
    expect(fileIds("Controllers/PaymentsController").slice(0, 2)).toEqual([
      "Gateway/Controllers/PaymentsController.cs",
      "Portal/Controllers/PaymentsController.cs"
    ]);
    // Directory paths do not strip extensions, and a trailing slash never matches a file by stem.
    expect(wholePathScore("packages/v1.0", "packages/v1")).toBe(0);
    expect(wholePathScore("gateway/controllers/paymentscontroller.cs", "Gateway/Controllers/PaymentsController/", true)).toBe(0);
    expect(wholePathScore("gateway/controllers/paymentscontroller.cs", "Gateway/Controllers/PaymentsController.cs", true))
      .toBeGreaterThan(wholePathScore("gateway/controllers/paymentscontroller.cs", "Gateway/Controllers/PaymentsController", true));
  });
});

describe("external openings, contracts, and multi-term queries", () => {
  const withSymbols = (id: string, extended: ExplorerPublicSymbol[]): ExplorerNodePayload => ({
    ...file(id, extended.map(entry => entry.name)),
    publicSymbolsExtended: extended
  });

  const estate = searchIndexOf([
    withSymbols("Gateway/Controllers/PaymentsController.cs", [
      { name: "PaymentsController", kind: "class" },
      { name: "Post", kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] },
      { name: "Get", kind: "method", openings: [{ name: "GET api/payments/{paymentId}", kind: "route" }] }
    ]),
    withSymbols("Portal/Controllers/PaymentsController.cs", [
      { name: "PaymentsController", kind: "class" },
      { name: "Post", kind: "method", openings: [{ name: "POST api/payments", kind: "route" }] },
      { name: "Get", kind: "method", openings: [{ name: "GET api/payments/{paymentId}", kind: "route" }] }
    ]),
    withSymbols("Hub/PaymentHub.cs", [
      { name: "PaymentHub", kind: "class", openings: [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }] }
    ]),
    withSymbols("Contracts/IPaymentHub.cs", [
      { name: "IPaymentHub", kind: "interface", contracts: [{ name: "{http://estate.example/payments/hub}IPaymentHub", kind: "service-contract" }] }
    ]),
    file("PaymentService/Data/PostPaymentRow.cs", ["PostPaymentRow"]),
    file("PaymentService/Data/Payment.cs", ["Payment", "PostedAt"])
  ]);

  it("finds routes by path with or without a leading slash and ranks exact route matches ahead of prefix matches", () => {
    for (const query of ["api/payments", "/api/payments"]) {
      const result = searchGraph(query, estate);
      expect(result.files, query).toBe(2);
      const files = result.groups.flatMap(group => group.files);
      expect(files.map(entry => entry.node.id)).toEqual([
        "Gateway/Controllers/PaymentsController.cs",
        "Portal/Controllers/PaymentsController.cs"
      ]);
      expect(files[0].symbols).toEqual(["Post", "Get"]);
      expect(files[0].symbolContexts).toEqual({ Post: "POST api/payments", Get: "GET api/payments/{paymentId}" });
    }
  });

  it("narrows multi-word route queries to the declaring symbols serving that route instead of dumping unrelated verb matches", () => {
    for (const query of ["POST api/payments", "POST /api/payments", "POST api/pay"]) {
      const result = searchGraph(query, estate);
      expect(result.files, query).toBe(2);
      const files = result.groups.flatMap(group => group.files);
      expect(files.map(entry => [entry.node.id, entry.symbols])).toEqual([
        ["Gateway/Controllers/PaymentsController.cs", ["Post"]],
        ["Portal/Controllers/PaymentsController.cs", ["Post"]]
      ]);
      expect(files[0].symbolContexts).toEqual({ Post: "POST api/payments" });
    }
    const getResult = searchGraph("GET api/payments/{paymentId}", estate);
    expect(getResult.groups.flatMap(group => group.files.map(entry => [entry.node.id, entry.symbols]))).toEqual([
      ["Gateway/Controllers/PaymentsController.cs", ["Get"]],
      ["Portal/Controllers/PaymentsController.cs", ["Get"]]
    ]);
    expect(searchGraph("POST nonexistent", estate).files).toBe(0);
  });

  it("ranks served openings ahead of declared contracts and keeps exact filenames ahead of substring route matches", () => {
    const hubFiles = searchGraph("payments/hub", estate).groups.flatMap(group => group.files.map(entry => entry.node.id));
    expect(hubFiles).toEqual(["Hub/PaymentHub.cs", "Contracts/IPaymentHub.cs"]);

    const [firstPayment] = searchRows(searchGraph("Payment", estate)).filter(row => row.kind === "file");
    expect(firstPayment.kind === "file" && firstPayment.node.id).toBe("PaymentService/Data/Payment.cs");

    // Multi-term query pairing a directory and a symbol requires both terms without dumping the other controller.
    const gatewayPost = searchGraph("Gateway Post", estate).groups.flatMap(group => group.files.map(entry => [entry.node.id, entry.symbols]));
    expect(gatewayPost).toEqual([["Gateway/Controllers/PaymentsController.cs", ["Post"]]]);
  });
});
