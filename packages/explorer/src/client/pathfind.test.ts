import { describe, expect, it } from "vitest";

import type { Held } from "@live-documentation/engine/live-docs/address";
import { graphOfShape } from "@live-documentation/engine/live-docs/history/queries";
import { edgeKey } from "@live-documentation/engine/live-docs/history/shape";

import type { ExplorerLinkPayload, ExplorerNodePayload } from "../shared/types";
import { todayGround } from "./history/moment-paths";
import { findPath, reachOf, referencesAgainstPath } from "./pathfind";

/** A link from the file that depends to the file it depends on, as the bundle stores them. */
const link = (dependent: string, dependency: string): ExplorerLinkPayload =>
  ({ source: dependent, target: dependency, kind: "dependency" }) as ExplorerLinkPayload;

const node = (id: string): ExplorerNodePayload => ({ id, name: id, codeRelativePath: id, archetype: "code" }) as ExplorerNodePayload;

const pin = (path: string, row?: string): Held => (row === undefined ? { kind: "file", path } : { kind: "row", path, row });
const dir = (path: string): Held => ({ kind: "folder", path });

function groundOf(ids: string[], wires: ExplorerLinkPayload[]) {
  const graph = graphOfShape({
    files: new Map(ids.map(id => [id, { symbols: 0, entry: false, archetype: "implementation" }])),
    edges: new Map(wires.map(wire => [edgeKey(wire.source as string, wire.target as string), 1])),
    docLinks: new Set()
  });
  return todayGround(new Map(ids.map(id => [id, node(id)])), wires, graph);
}

// b uses a, c uses b: a offers to b, b offers to c. d stands alone.
const links = [link("b", "a"), link("c", "b")];

const ids = (hops: ReadonlyArray<{ nodeId: string }>): string[] => hops.map(hop => hop.nodeId);

const ground = groundOf(["a", "b", "c", "d"], links);
const nested = groundOf(["src/a", "src/b", "c", "d"], [link("src/b", "src/a"), link("c", "src/b")]);

describe("findPath", () => {
  it("draws the same path provider first and says which end started the question", () => {
    const forward = findPath(pin("a"), pin("c"), ground);
    const reverse = findPath(pin("c"), pin("a"), ground);
    expect(ids(forward.drawn)).toEqual(["a", "b", "c"]);
    expect(forward.against).toBe(false);
    expect(reverse.drawn).toEqual(forward.drawn);
    expect(reverse.against).toBe(true);
  });

  it("finds nothing when the files are disconnected and says how far it looked", () => {
    const result = findPath(pin("a"), pin("d"), ground);
    expect(result.match).toBe("none");
    expect(result.drawn).toEqual([]);
    expect(result.searchedNodes).toBeGreaterThan(0);
    expect(result.maxDepthReached).toBe(false);
  });

  it("finds a long route through a cyclic graph without a fixed ten-hop cutoff", () => {
    const names = Array.from({ length: 24 }, (_, i) => `file${i}`);
    const chain = names.slice(1).map((id, i) => link(id, names[i]));
    chain.push(link("file3", "file5"));
    const files = groundOf([...names, "island"], chain);
    expect(ids(findPath(pin("file0"), pin("file23"), files).drawn)).toEqual(names);
    const missing = findPath(pin("file0"), pin("island"), files);
    expect(missing.drawn).toEqual([]);
    expect(missing.maxDepthReached).toBe(false);
    expect(missing.searchedNodes).toBeLessThanOrEqual(files.nodesById.size);
  });

  it("stops at the hop limit in both directions and says so", () => {
    const result = findPath(pin("a"), pin("c"), ground, 1);
    expect(result.drawn).toEqual([]);
    expect(result.maxDepthReached).toBe(true);
  });

  it("prefers what the first file uses even when what uses it is closer", () => {
    const mutual = groundOf(["a", "b", "c"], [...links, link("a", "c")]);
    expect(ids(findPath(pin("a"), pin("c"), mutual).drawn)).toEqual(["c", "a"]);
    expect(ids(findPath(pin("c"), pin("a"), mutual).drawn)).toEqual(["a", "b", "c"]);
  });

  it("counts the paths as short as the one it draws, for the report to say", () => {
    const two = groundOf(["a", "b", "c", "d"], [...links, link("d", "a"), link("c", "d")]);
    expect(findPath(pin("a"), pin("c"), ground).shortestPaths).toBe(1);
    expect(findPath(pin("a"), pin("c"), two).shortestPaths).toBe(2);
    expect(findPath(pin("c"), pin("a"), two)).toMatchObject({ against: true, shortestPaths: 2 });
    expect(findPath(pin("a"), pin("d"), ground).shortestPaths).toBe(0);
  });

  it("finds nothing for a file that is not in the bundle", () => {
    const result = findPath(pin("a"), pin("zz"), ground);
    expect(result.drawn).toEqual([]);
    expect(result.searchedNodes).toBe(0);
  });

  it("separates a directory and a file under it, never answering with a start itself", () => {
    expect(ids(findPath(dir("src"), pin("c"), nested).drawn)).toEqual(["src/b", "c"]);
    expect(ids(findPath(pin("src/a"), dir("src"), nested).drawn)).toEqual(["src/a", "src/b"]);
    expect(findPath(pin("a"), pin("a"), ground).drawn).toEqual([]);
  });

  it("never reads rows on an ordinary file path or while preparing the destination field", () => {
    const pair = groundOf(["a", "b"], [link("a", "b")]);
    Object.defineProperty(pair.graph!.files.a, "symbols", { get() { throw new Error("unexpected symbol lookup"); } });
    expect(findPath(pin("a"), pin("b"), pair).match).toBe("files");
    expect(reachOf(pin("a"), pair).reverse.get("b")).toBe(2);
    expect(reachOf(pin("a", "one"), pair).reverse.get("b")).toBe(2);
  });

  it("flags the same file used twice at different rows without losing a proved route", () => {
    const repeated = groundOf(["a", "b", "c"], [link("a", "b"), link("b", "a"), link("a", "c")]);
    const files = repeated.graph!.files;
    for (const file of Object.values(files)) {
      file.symbols = ["first", "second"].map(name => ({ name, slug: name, kind: "function", flags: [], references: [], sections: [] }));
    }
    files.a.edges.push({ kind: "import", label: "b", from: "first", to: "b", toSymbol: "first" },
      { kind: "import", label: "c", from: "second", to: "c", toSymbol: "first" });
    files.b.edges.push({ kind: "import", label: "a", from: "first", to: "a", toSymbol: "second" });
    const route = findPath(pin("a", "first"), pin("c"), repeated);
    expect(route.match).toBe("symbols");
    expect(route.repeatedFile).toBe(true);
    expect(ids(route.drawn)).toEqual(["c", "a", "b", "a"]);
    expect(route.drawn.map(hop => hop.symbol)).toEqual([undefined, "second", "first", "first"]);
    const reach = reachOf(pin("a", "first"), repeated);
    expect(reach.reverse.get("c")).toBe(2);
    expect(reach.named?.().reverse.get("c")).toBe(4);
  });

  it("resolves overloaded row addresses strictly and never silently picks the first candidate of an ambiguous bare name", () => {
    const overloaded = groundOf(["a", "b"], [link("a", "b")]);
    overloaded.graph!.files.a.symbols = [
      { name: "Get (method overload 1)", slug: "get-1", kind: "method", owner: "Store", reducedParameters: "(int)", flags: [], references: [], sections: [] },
      { name: "Get (method overload 2)", slug: "get-2", kind: "method", owner: "Store", reducedParameters: "(string)", flags: [], references: [], sections: [] }
    ];
    overloaded.graph!.files.b.symbols = [
      { name: "Item", slug: "item", kind: "type", flags: [], references: [], sections: [] }
    ];
    overloaded.graph!.files.a.edges.push({ kind: "returns", label: "Item", from: "get-2", to: "b", toSymbol: "item" });

    // Exact parameter-qualified address proves the symbol path.
    const exact = findPath(pin("a", "Get(string)"), pin("b", "Item"), overloaded);
    expect(exact.match).toBe("symbols");
    expect(exact.unproved).toEqual([]);
    expect(exact.drawn.map(hop => hop.symbol)).toEqual(["Item", "Get (method overload 2)"]);

    // Ambiguous bare name falls back to file-level with `from` unproved rather than guessing overload 1.
    const ambiguous = findPath(pin("a", "Get"), pin("b", "Item"), overloaded);
    expect(ambiguous.match).toBe("files");
    expect(ambiguous.unproved).toContain("from");

    // Link-strict resolution refuses positional headings too.
    const byHeading = findPath(pin("a", "Get (method overload 2)"), pin("b", "Item"), overloaded);
    expect(byHeading.match).toBe("files");
    expect(byHeading.unproved).toContain("from");
  });
});

describe("referencesAgainstPath", () => {
  it("counts nothing when every reference runs with the path", () => {
    expect(referencesAgainstPath(["a", "b", "c"], links)).toBe(0);
  });

  it("counts an earlier file depending on a later one, adjacent or not", () => {
    expect(referencesAgainstPath(["a", "b", "c"], [...links, { ...link("a", "b"), referenceCount: 3 }])).toBe(3);
    expect(referencesAgainstPath(["a", "b", "c"], [...links, link("a", "c"), link("b", "c")])).toBe(2);
  });

  it("ignores references to files outside the path", () => {
    expect(referencesAgainstPath(["a", "b"], [...links, link("a", "d")])).toBe(0);
  });
});

describe("reachOf", () => {
  it("lists what a path reaches from a file, forward along dependents and in reverse along dependencies, by files on the path", () => {
    const reach = reachOf(pin("a"), ground);
    expect([...reach.forward]).toEqual([["b", 2], ["c", 3]]);
    expect(reach.reverse.size).toBe(0);
    const fromC = reachOf(pin("c"), ground);
    expect(fromC.forward.size).toBe(0);
    expect([...fromC.reverse]).toEqual([["b", 2], ["a", 3]]);
  });

  it("reaches from every file of a set, never listing the set's own files, and ignores files outside the bundle", () => {
    const reach = reachOf(dir("src"), nested);
    expect([...reach.forward]).toEqual([["c", 2]]);
    expect(reach.reverse.size).toBe(0);
    expect(reachOf(pin("zz"), ground).forward.size).toBe(0);
    expect(reachOf(pin("d"), ground).forward.size + reachOf(pin("d"), ground).reverse.size).toBe(0);
  });
});
