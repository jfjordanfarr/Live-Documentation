import { describe, expect, it } from "vitest";

import type { GraphEdge, GraphFile, GraphSymbol, LiveDocGraph } from "./graph";
import { beyondByThing, heldAnswer, holdsEnd, type HeldReference, type HeldThing } from "./held";

/**
 * A small scan. Each reference is `user#row -> provider#row`, a row left off where the reference names none.
 * Every file has the rows `one` and `two`.
 */
function scan(paths: readonly string[], ...references: string[]): LiveDocGraph {
  const files: Record<string, GraphFile> = Object.create(null) as Record<string, GraphFile>;
  for (const codePath of paths) {
    const symbols: GraphSymbol[] = ["one", "two"].map((name) => ({ name, slug: `symbol-${name}`, kind: "function", flags: [], references: [], sections: [] }));
    files[codePath] = { codePath, archetype: "implementation", entries: [], authored: "", dependencies: [], edges: [], outbound: [], inbound: [], symbols };
  }
  for (const text of references) {
    const [left, right, parameter] = text.split(" -> ");
    const [user, from] = left.split("#");
    const [provider, to] = right.split("#");
    const edge: GraphEdge = { kind: parameter ? "parameter" : "import", label: provider, to: provider,
      ...(from ? { from: `symbol-${from}` } : {}), ...(to ? { toSymbol: `symbol-${to}` } : {}), ...(parameter ? { parameter } : {}) };
    files[user].edges.push(edge);
    if (user !== provider) {
      if (!files[user].outbound.includes(provider)) files[user].outbound.push(provider);
      if (!files[provider].inbound.includes(user)) files[provider].inbound.push(user);
    }
  }
  return { root: "", files };
}

const whole = (path: string): HeldThing => ({ kind: "file", path });
const internals = (path: string): HeldThing => ({ kind: "internals", path });
const rowOf = (graph: LiveDocGraph, path: string, name: string): HeldThing => ({ kind: "row", path, row: graph.files[path].symbols.find((row) => row.name === name)! });
const folder = (graph: LiveDocGraph, path: string): HeldThing => ({ kind: "folder", path, files: Object.keys(graph.files).filter((file) => file.startsWith(`${path}/`)).sort() });

/** A reference as text, its ends as the answer holds them: a row by its name, an end with no row as its file. */
const said = (reference: HeldReference): string => {
  const end = (at: HeldReference["from"]): string => `${at.path}${at.row ? `#${at.row.name}` : at.anchor ? `#?${at.anchor}` : ""}`;
  return `${end(reference.from)} -> ${end(reference.to)}${reference.parameter ? ` (${reference.parameter})` : ""}`;
};

const PATHS = ["app/a.ts", "app/b.ts", "lib/c.ts", "lib/d.ts", "x.ts"];
const graphOf = (): LiveDocGraph => scan(PATHS,
  "app/a.ts -> app/b.ts",                 // a file import: no row at either end
  "app/a.ts#one -> app/b.ts#two",         // row to row
  "app/a.ts#one -> lib/c.ts#one -> left", // two references between the same rows, told apart by the parameter
  "app/a.ts#one -> lib/c.ts#one -> right",
  "app/b.ts -> lib/c.ts#two",             // from no row to a row
  "lib/c.ts#two -> lib/d.ts",             // from a row to no row
  "lib/d.ts -> x.ts",
  "x.ts -> app/a.ts#two",
  "app/a.ts#one -> app/a.ts#two"          // a file to itself is no reference between files
);

describe("the references among held things, and beyond them", () => {
  it("holds every end of a whole file, and lists what joins two held files apart from what joins them to others", () => {
    const graph = graphOf();
    const answer = heldAnswer(graph, [whole("app/a.ts"), whole("app/b.ts")]);
    expect(answer.files).toEqual(["app/a.ts", "app/b.ts"]);
    expect(answer.among.map(said)).toEqual(["app/a.ts -> app/b.ts", "app/a.ts#one -> app/b.ts#two"]);
    expect(answer.beyond.map((reference) => `${said(reference)} [${reference.held}]`)).toEqual([
      "app/a.ts#one -> lib/c.ts#one (left) [from]",
      "app/a.ts#one -> lib/c.ts#one (right) [from]",
      "app/b.ts -> lib/c.ts#two [from]",
      "x.ts -> app/a.ts#two [to]"
    ]);
    // The file's reference to itself is in neither list.
    expect([...answer.among, ...answer.beyond].some((reference) => reference.from.path === reference.to.path)).toBe(false);
  });

  it("holds, for a row, that row's ends and its file's ends that name no row, and never another row's", () => {
    const graph = graphOf();
    const one = heldAnswer(graph, [rowOf(graph, "app/a.ts", "one")]);
    expect(one.among).toEqual([]);
    expect(one.beyond.map(said)).toEqual([
      "app/a.ts -> app/b.ts",
      "app/a.ts#one -> app/b.ts#two",
      "app/a.ts#one -> lib/c.ts#one (left)",
      "app/a.ts#one -> lib/c.ts#one (right)"
    ]);
    // x.ts uses a.ts#two, another row: the held row one does not hold it.
    expect(one.beyond.some((reference) => reference.from.path === "x.ts")).toBe(false);
    // An end that names no row stays an end with no row: it is never moved onto the held row.
    expect(one.beyond[0].from).toEqual({ path: "app/a.ts" });
    // Two held rows of two files: what joins them is among, the file import between their files too.
    const pair = heldAnswer(graph, [rowOf(graph, "app/a.ts", "one"), rowOf(graph, "app/b.ts", "two")]);
    expect(pair.among.map(said)).toEqual(["app/a.ts -> app/b.ts", "app/a.ts#one -> app/b.ts#two"]);
  });

  it("holds, for a file's internals, only the ends that name no row", () => {
    const graph = graphOf();
    const answer = heldAnswer(graph, [internals("app/a.ts"), internals("app/b.ts")]);
    expect(answer.among.map(said)).toEqual(["app/a.ts -> app/b.ts"]);
    expect(answer.beyond.map(said)).toEqual(["app/b.ts -> lib/c.ts#two"]);
    expect(heldAnswer(graph, [internals("lib/d.ts")]).beyond.map((reference) => `${said(reference)} [${reference.held}]`)).toEqual([
      "lib/c.ts#two -> lib/d.ts [to]",
      "lib/d.ts -> x.ts [from]"
    ]);
  });

  it("holds, for a folder, every end in a file under it: inside is among, crossing its edge is beyond", () => {
    const graph = graphOf();
    const answer = heldAnswer(graph, [folder(graph, "app")]);
    expect(answer.files).toEqual(["app/a.ts", "app/b.ts"]);
    expect(answer.among.map(said)).toEqual(["app/a.ts -> app/b.ts", "app/a.ts#one -> app/b.ts#two"]);
    expect(answer.beyond).toHaveLength(4);
    // The whole scan held: every reference between two files is among, and nothing is beyond.
    const all = heldAnswer(graph, [{ kind: "folder", path: "", files: [...PATHS] }]);
    expect(all.among).toHaveLength(8);
    expect(all.beyond).toEqual([]);
  });

  it("counts, for each held thing, the outside files it uses and the outside files that use it", () => {
    const graph = graphOf();
    const answer = heldAnswer(graph, [folder(graph, "app"), rowOf(graph, "lib/d.ts", "one")]);
    const [app, row] = beyondByThing(answer);
    expect([...app.uses]).toEqual([["lib/c.ts", 3]]);
    expect([...app.usedBy]).toEqual([["x.ts", 1]]);
    // d.ts#one is named by no reference: the held row shows what its file does at no row.
    expect([...row.uses]).toEqual([["x.ts", 1]]);
    expect([...row.usedBy]).toEqual([["lib/c.ts", 1]]);
  });

  it("lets only the whole file hold an end that names a row the scan does not hold", () => {
    const graph = graphOf();
    graph.files["x.ts"].edges.push({ kind: "import", label: "gone", to: "lib/d.ts", toSymbol: "symbol-gone" });
    graph.files["x.ts"].outbound.push("lib/d.ts");
    graph.files["lib/d.ts"].inbound.push("x.ts");
    const end = { path: "lib/d.ts", anchor: "symbol-gone" };
    expect(holdsEnd(whole("lib/d.ts"), end)).toBe(true);
    expect(holdsEnd(internals("lib/d.ts"), end)).toBe(false);
    expect(holdsEnd(rowOf(graph, "lib/d.ts", "one"), end)).toBe(false);
    expect(heldAnswer(graph, [whole("lib/d.ts")]).beyond.map(said)).toContain("x.ts -> lib/d.ts#?symbol-gone");
    expect(heldAnswer(graph, [internals("lib/d.ts")]).beyond.map(said)).not.toContain("x.ts -> lib/d.ts#?symbol-gone");
  });

  it("stands a thing whose file the scan does not hold on nothing, and says what was not read on the held files", () => {
    const graph = graphOf();
    graph.files["app/b.ts"].unreadLines = [{ from: 2, to: 4 }];
    const answer = heldAnswer(graph, [whole("app/b.ts"), whole("not/here.ts")]);
    expect(answer.files).toEqual(["app/b.ts"]);
    expect(answer.notRead).toMatchObject({ examined: 1, partlyRead: ["app/b.ts"] });
    expect(heldAnswer(graph, []).among).toEqual([]);
  });

  it("gives the same answer whatever order the things are held in", () => {
    const graph = graphOf();
    const things = [whole("lib/c.ts"), rowOf(graph, "app/a.ts", "one"), internals("x.ts"), folder(graph, "lib")];
    const forward = heldAnswer(graph, things);
    const backward = heldAnswer(graph, [...things].reverse());
    expect(backward.among.map(said)).toEqual(forward.among.map(said));
    expect(backward.beyond.map(said)).toEqual(forward.beyond.map(said));
  });
});
