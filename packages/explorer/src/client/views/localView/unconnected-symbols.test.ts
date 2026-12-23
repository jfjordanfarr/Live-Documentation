import { describe, expect, it } from "vitest";

import type { ExplorerLinkPayload, ExplorerNodePayload } from "../../../shared/types";
import { normalizeSymbolIdentifier } from "../symbolAnchors";
import { buildSelfLoopEdges } from "./subgraph-builder";
import { unconnectedSymbols } from "./unconnected-symbols";

const node = (id: string, publicSymbols: string[], extended?: ExplorerNodePayload["publicSymbolsExtended"]): ExplorerNodePayload => ({
  id, name: id, codePath: id, codeRelativePath: id, archetype: "implementation",
  dependencies: [], dependents: [], missingDependencies: [], publicSymbols, ...(extended ? { publicSymbolsExtended: extended } : null)
});

const link = (source: string, target: string, sourceSymbol?: string, targetSymbol?: string): ExplorerLinkPayload =>
  ({ source, target, kind: "dependency", sourceSymbol, targetSymbol, referenceCount: 1 });

describe("unconnectedSymbols", () => {
  // One file with a symbol of each kind, beside the files it is tied to.
  const subject = node("a.ts", ["usedElsewhere", "usesElsewhere", "Inside", "usesInside", "alone"], [
    { name: "usedElsewhere" },
    { name: "usesElsewhere", typeReferences: [{ typeName: "Thing", role: "return", isResolved: true, targetId: "b.ts", targetAnchor: "thing" }] },
    { name: "Inside" },
    // A type of its own file is not resolved to another file: the card draws it as a lace.
    { name: "usesInside", typeReferences: [{ typeName: "Inside", role: "parameter", parameterName: "value", isResolved: false }] },
    { name: "alone" }
  ]);
  const graph = {
    nodes: [subject, node("b.ts", ["Thing"]), node("c.ts", ["user"]), node("empty.ts", [])],
    links: [
      link("c.ts", "a.ts", "user", "usedElsewhere"),
      link("a.ts", "b.ts", "usesElsewhere", "Thing")
    ]
  };

  it("leaves out a symbol another file uses, one that uses another file, and both ends of a tie within the file", () => {
    expect([...unconnectedSymbols(graph).get("a.ts") ?? []]).toEqual(["alone"]);
  });

  it("names a file only when it has a symbol nothing touches, so a file with no symbols is absent", () => {
    const found = unconnectedSymbols(graph);
    expect(found.has("b.ts")).toBe(false);
    expect(found.has("c.ts")).toBe(false);
    expect(found.has("empty.ts")).toBe(false);
  });

  it("does not count a file-level link, which names no symbol, as touching any symbol", () => {
    const found = unconnectedSymbols({ nodes: [node("x.ts", ["one", "two"]), node("y.ts", [])], links: [link("y.ts", "x.ts")] });
    expect([...found.get("x.ts") ?? []]).toEqual(["one", "two"]);
  });

  it("works out a file only when it is asked for, from the links that touch it", () => {
    // A file whose symbols cannot be read: asking for another file must not read them.
    const unreadable = node("z.ts", []);
    Object.defineProperty(unreadable, "publicSymbols", { get: () => { throw new Error("z.ts was read"); } });
    const found = unconnectedSymbols({ nodes: [...graph.nodes, unreadable], links: [...graph.links, link("z.ts", "a.ts", "zed", "alone")] });
    expect([...found.get("a.ts") ?? []]).toEqual([]);
    expect(found.has("a.ts")).toBe(false);
    expect(() => found.get("z.ts")).toThrow("z.ts was read");
  });

  it("gives what working out every file of the graph at once gave, on graphs with self-loops, whitespace symbols, object endpoints, and duplicate IDs", () => {
    // Exact eager whole-graph oracle as it stood until 2026-12-04 (including self-loops, normalization, and Set order).
    const endpoint = (e: string | { id: string }): string => typeof e === "string" ? e : e.id;
    const whole = (g: { nodes: ExplorerNodePayload[]; links: ExplorerLinkPayload[] }): Map<string, ReadonlySet<string>> => {
      const touched = new Set<string>();
      const touch = (file: string, symbol: string | undefined): void => {
        const name = normalizeSymbolIdentifier(symbol);
        if (name) touched.add(`${file}\0${name}`);
      };
      for (const l of g.links) {
        touch(endpoint(l.source), l.sourceSymbol);
        touch(endpoint(l.target), l.targetSymbol);
      }
      for (const n of g.nodes) {
        for (const edge of buildSelfLoopEdges(n)) {
          touch(n.id, edge.sourceSymbol);
          touch(n.id, edge.targetSymbol);
        }
      }
      const out = new Map<string, ReadonlySet<string>>();
      for (const n of g.nodes) {
        let alone: Set<string> | undefined;
        for (const symbol of n.publicSymbols ?? []) {
          const name = normalizeSymbolIdentifier(symbol);
          if (name && !touched.has(`${n.id}\0${name}`)) (alone ??= new Set()).add(name);
        }
        if (alone) out.set(n.id, alone);
      }
      return out;
    };

    // Duplicate node IDs (independent review reproducers A & B)
    const dupA = { nodes: [node("a.ts", ["alpha"]), node("a.ts", [])], links: [] };
    expect([...unconnectedSymbols(dupA).get("a.ts") ?? []]).toEqual([...whole(dupA).get("a.ts") ?? []]);
    expect(unconnectedSymbols(dupA).has("a.ts")).toBe(whole(dupA).has("a.ts"));

    const dupBNode1 = node("a.ts", ["alpha"], [
      { name: "alpha", typeReferences: [{ typeName: "beta", role: "return", targetId: "a.ts", targetAnchor: "symbol-beta", isResolved: true }] }
    ]);
    const dupB = { nodes: [dupBNode1, node("a.ts", ["beta"])], links: [] };
    expect(unconnectedSymbols(dupB).get("a.ts")).toEqual(whole(dupB).get("a.ts"));
    expect(unconnectedSymbols(dupB).has("a.ts")).toBe(whole(dupB).has("a.ts"));

    let seed = 7;
    const random = (n: number): number => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
    for (let round = 0; round < 100; round += 1) {
      const files = Array.from({ length: 2 + random(6) }, (_, i) => {
        const syms = Array.from({ length: random(6) }, (_, j) => (j === 0 && random(3) === 0 ? "   " : ` s${random(4)}${j % 2 ? "x" : ""} `));
        const extended: ExplorerNodePayload["publicSymbolsExtended"] = syms.length >= 2 && random(2) === 0
          ? [{
              name: syms[0],
              typeReferences: [{ typeName: syms[1], role: "return", targetId: `f${i}.ts`, targetAnchor: `symbol-${syms[1].trim().toLowerCase()}`, isResolved: true }]
            }]
          : undefined;
        return node(`f${i}.ts`, syms, extended);
      });
      const links = Array.from({ length: random(12) }, () => {
        const [from, to] = [files[random(files.length)], files[random(files.length)]];
        const raw = link(from.id, to.id, random(3) ? from.publicSymbols[random(from.publicSymbols.length + 1)] : undefined, random(3) ? to.publicSymbols[random(to.publicSymbols.length + 1)] : undefined);
        return random(2) === 0 ? { ...raw, source: { id: from.id }, target: { id: to.id } } : raw;
      });
      const found = unconnectedSymbols({ nodes: files, links });
      const expected = whole({ nodes: files, links });
      for (const file of files) {
        expect(found.has(file.id)).toBe(expected.has(file.id));
        expect([...found.get(file.id) ?? []]).toEqual([...expected.get(file.id) ?? []]);
      }
      expect(found.has("missing.ts")).toBe(false);
      expect(found.get("missing.ts")).toBeUndefined();
    }
  });

  it("reads endpoints that a force simulation has replaced with objects", () => {
    const found = unconnectedSymbols({ nodes: [node("x.ts", ["one", "two"])], links: [{ ...link("y.ts", "x.ts", "u", "one"), target: { id: "x.ts" } }] });
    expect([...found.get("x.ts") ?? []]).toEqual(["two"]);
  });
});
