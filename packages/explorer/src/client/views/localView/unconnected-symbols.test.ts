import { describe, expect, it } from "vitest";

import type { ExplorerLinkPayload, ExplorerNodePayload } from "../../../shared/types";
import { normalizeSymbolIdentifier } from "../symbolAnchors";
import { buildSelfLoopEdges } from "./subgraph-builder";
import { symbolDisclosurePlan, unconnectedRow, unconnectedSymbols, type CardExpansionLevel } from "./unconnected-symbols";

const node = (id: string, publicSymbols: string[], extended?: ExplorerNodePayload["publicSymbolsExtended"]): ExplorerNodePayload => ({
  id, name: id, codePath: id, codeRelativePath: id, docPath: `${id}.md`, docRelativePath: `${id}.md`, archetype: "implementation",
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

describe("unconnectedRow", () => {
  const row = { unconnected: true, wholeCard: true, asked: false, revealed: false };

  it("leaves every row as it is under Shown", () => {
    expect(unconnectedRow("shown", row)).toBe("shown");
  });

  it("fades or folds only an unconnected row of a card that draws every row", () => {
    expect(unconnectedRow("dimmed", row)).toBe("dimmed");
    expect(unconnectedRow("folded", row)).toBe("folded");
    expect(unconnectedRow("folded", { ...row, unconnected: false })).toBe("shown");
    expect(unconnectedRow("dimmed", { ...row, wholeCard: false })).toBe("shown");
    expect(unconnectedRow("folded", { ...row, wholeCard: false })).toBe("shown");
  });

  it("never touches a row the person asked for, and shows the folded rows once the count is pressed", () => {
    expect(unconnectedRow("folded", { ...row, asked: true })).toBe("shown");
    expect(unconnectedRow("dimmed", { ...row, asked: true })).toBe("shown");
    expect(unconnectedRow("folded", { ...row, revealed: true })).toBe("shown");
    // Faded rows stay faded when the count's press has shown a card's other rows: nothing was hidden to show.
    expect(unconnectedRow("dimmed", { ...row, revealed: true })).toBe("dimmed");
  });
});

describe("symbolDisclosurePlan (4-case card footer disclosure state machine)", () => {
  const countsFor = (c: number, u: number, level: CardExpansionLevel) => ({
    hiddenConnected: level === "collapsed" ? c : 0,
    expandedConnected: level === "collapsed" ? 0 : c,
    hiddenUnconnected: level === "all" ? 0 : u,
    expandedUnconnected: level === "all" ? u : 0,
    level
  });

  it("Case 1 (C = 0, U = 0): emits no pills at any level", () => {
    for (const level of ["collapsed", "connected", "all"] as const) {
      expect(symbolDisclosurePlan(countsFor(0, 0, level))).toEqual({ pills: [], placement: "none" });
    }
  });

  it("Case 2 (C > 0, U = 0): toggles connected rows only with one footer pill", () => {
    const l0 = symbolDisclosurePlan(countsFor(4, 0, "collapsed"));
    expect(l0.placement).toBe("footer");
    expect(l0.pills).toEqual([{
      label: "+4\u00a0connected",
      ariaLabel: "Show +4\u00a0connected symbols",
      title: "Show 4\u00a0connected symbols hidden on this card",
      target: "connected",
      kind: "expand",
      delta: 4
    }]);

    const l1 = symbolDisclosurePlan(countsFor(4, 0, "connected"));
    expect(l1.placement).toBe("footer");
    expect(l1.pills).toEqual([{
      label: "\u22124\u00a0connected",
      ariaLabel: "Fold \u22124\u00a0connected symbols",
      title: "Fold 4\u00a0connected symbols",
      target: "collapsed",
      kind: "fold",
      delta: -4
    }]);

    // Defensive normalization: stale "all" level when U drops to 0 still offers the clean connected refold.
    expect(symbolDisclosurePlan(countsFor(1, 0, "all"))).toEqual({
      placement: "footer",
      pills: [{
        label: "\u22121\u00a0connected",
        ariaLabel: "Fold \u22121\u00a0connected symbol",
        title: "Fold 1\u00a0connected symbol",
        target: "collapsed",
        kind: "fold",
        delta: -1
      }]
    });
  });

  it("Case 3 (C = 0, U > 0): expands unconnected rows from footer and refolds from the seam", () => {
    const l0 = symbolDisclosurePlan(countsFor(0, 138, "collapsed"));
    expect(l0.placement).toBe("footer");
    expect(l0.pills).toEqual([{
      label: "+138\u00a0unconnected",
      ariaLabel: "Show +138\u00a0unconnected symbols",
      title: "Show 138\u00a0symbols with no connections in this graph",
      target: "all",
      kind: "expand",
      delta: 138
    }]);
    expect(l0.pills[0].label.length).toBeLessThanOrEqual(16);

    const l2 = symbolDisclosurePlan(countsFor(0, 138, "all"));
    expect(l2.placement).toBe("seam");
    expect(l2.pills).toEqual([{
      label: "\u2212138\u00a0unconnected",
      ariaLabel: "Fold \u2212138\u00a0unconnected symbols",
      title: "Fold 138\u00a0unconnected symbols",
      target: "collapsed",
      kind: "fold",
      delta: -138
    }]);
    expect(l2.pills[0].label.length).toBeLessThanOrEqual(16);

    // Defensive normalization: stale "connected" level when C drops to 0 (e.g. after pinning whole) offers +U unconnected.
    expect(symbolDisclosurePlan(countsFor(0, 1, "connected"))).toEqual({
      placement: "footer",
      pills: [{
        label: "+1\u00a0unconnected",
        ariaLabel: "Show +1\u00a0unconnected symbol",
        title: "Show 1\u00a0symbol with no connections in this graph",
        target: "all",
        kind: "expand",
        delta: 1
      }]
    });
  });

  it("Case 4 (C > 0, U > 0): leads with scope noun at L0, separates connected and unconnected at L1, and refolds at the seam at L2", () => {
    const l0 = symbolDisclosurePlan(countsFor(3, 5, "collapsed"));
    expect(l0.placement).toBe("footer");
    expect(l0.pills.map(p => [p.label, p.target, p.kind, p.delta])).toEqual([
      ["Connected\u00a0+3", "connected", "expand", 3],
      ["All\u00a0+8", "all", "expand", 8]
    ]);

    const l1 = symbolDisclosurePlan(countsFor(3, 5, "connected"));
    expect(l1.placement).toBe("footer");
    expect(l1.pills.map(p => [p.label, p.target, p.kind, p.delta])).toEqual([
      ["+5\u00a0unconnected", "all", "expand", 5],
      ["\u22123\u00a0connected", "collapsed", "fold", -3]
    ]);

    const l2 = symbolDisclosurePlan(countsFor(3, 5, "all"));
    expect(l2.placement).toBe("seam");
    expect(l2.pills.map(p => [p.label, p.target, p.kind, p.delta])).toEqual([
      ["\u22125\u00a0unconnected", "connected", "fold", -5],
      ["\u22128\u00a0all", "collapsed", "fold", -8]
    ]);
  });

  it("satisfies exact row-delta and no-inert-pill invariants across every reachable transition", () => {
    const shownCount = (c: number, u: number, level: CardExpansionLevel): number =>
      level === "collapsed" ? 0 : level === "connected" ? c : c + u;

    for (const [c, u] of [[2, 0], [0, 7], [1, 1], [12, 138]] as const) {
      for (const level of ["collapsed", "connected", "all"] as const) {
        const plan = symbolDisclosurePlan(countsFor(c, u, level));
        const before = shownCount(c, u, level);
        for (const pill of plan.pills) {
          expect(pill.label.length, pill.label).toBeLessThanOrEqual(16);
          expect(pill.ariaLabel, `WCAG 2.5.3 Label in Name for ${pill.label}`).toContain(pill.label);
          expect(pill.target, `${c},${u} @ ${level}: ${pill.label}`).not.toBe(level);
          const after = shownCount(c, u, pill.target);
          expect(after - before, `${c},${u} @ ${level} -> ${pill.target}: ${pill.label}`).toBe(pill.delta);
          expect(pill.delta).not.toBe(0);
          expect(pill.kind).toBe(pill.delta > 0 ? "expand" : "fold");
        }
      }
    }
  });
});
