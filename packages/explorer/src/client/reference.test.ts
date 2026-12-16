/** A wire may carry several distinct pieces of evidence even when the scan has no board. */
import { describe, expect, it } from "vitest";

import { formatHeld, parseReference } from "@live-documentation/engine/live-docs/address";
import type { GraphEdge, GraphFile } from "@live-documentation/engine/live-docs/graph";

import { referenceIndex, referenceKey, referenceOfLine, resolveReferenceLine } from "./reference";

function file(codePath: string, name: string, edges: GraphEdge[] = []): GraphFile {
  return {
    codePath, edges, entries: [], dependencies: [], inbound: [], outbound: [], authored: "",
    symbols: [{ name, slug: name.toLowerCase(), kind: "type", flags: [], references: [], sections: [] }]
  };
}

const pair = { sourceId: "use", targetId: "type", sourceSymbol: "Combine", targetSymbol: "Item" };
const edge = { to: "type", label: "Item", from: "combine", toSymbol: "item" };
const base = { ...edge, kind: "parameter", parameter: "base" } as const;
const extra = { ...base, parameter: "extra" };
const returns = { ...edge, kind: "returns" } as const;
const index = (...edges: GraphEdge[]) => referenceIndex({ files: {
  use: file("use", "Combine", edges),
  type: file("type", "Item"),
  notes: { ...file("notes", "Notes", [base]), archetype: "document" }
} });

describe("references carried on a line", () => {
  it("finds one exact choice after reordering and never substitutes another after an edit", () => {
    const lines = index(base, extra, returns).forLink(pair);
    expect(lines.map(line => line.parameter ?? line.kind)).toEqual(["base", "extra", "returns"]);
    const key = referenceKey(lines[1]);
    const reordered = index(returns, extra, base);
    expect(reordered.forLink(pair, key)).toEqual([lines[1]]);
    expect(reordered.find("use", key)).toEqual(lines[1]);
    expect(reordered.find("type", key)).toBeUndefined();
    expect(index(base, returns).find("use", key)).toBeUndefined();
    expect(index(base, returns).forLink(pair, key)).toEqual([]);
  });

  it("does not infer either row of a file import, even from a matching label", () => {
    const row = { sourceId: "use", targetId: "type" };
    const scan = index({ kind: "import", to: "type", typeOnly: true, label: "Item" },
      { ...base, from: "old" }, { ...base, toSymbol: "old" });
    expect(scan.forLink(row)).toEqual([{ from: "use", to: "type", typeOnly: true, label: "Item", kind: "import" }]);
    expect(scan.forLink(pair)).toEqual([]);
    expect(scan.forLink({ ...row, sourceSymbol: "Combine" })).toEqual([]);
    expect(scan.forLink({ ...row, targetSymbol: "Item" })).toEqual([]);
  });

  it("keeps absent files, self references and document links out of the choices", () => {
    const scan = index(...["constructor", "use", "notes", undefined].map(to => ({ kind: "import" as const, to, label: "Item" })));
    for (const targetId of ["constructor", "use", "notes"]) {
      expect(scan.forLink({ sourceId: "use", targetId })).toEqual([]);
    }
    for (const sourceId of ["missing", "notes"]) expect(scan.forLink({ ...pair, sourceId })).toEqual([]);
  });

  it("delegates WireLine formatting and resolution to address referenceOf / resolveReference", () => {
    const overloadedUse: GraphFile = {
      ...file("use", "Combine", [base, extra, returns, { kind: "import", to: "type", label: "Item" }]),
      symbols: [
        { name: "Combine (method overload 1)", slug: "combine", kind: "method", owner: "Ops", reducedParameters: "(Item)", flags: [], references: [], sections: [] },
        { name: "Combine (method overload 2)", slug: "combine-2", kind: "method", owner: "Ops", reducedParameters: "(string)", flags: [], references: [], sections: [] }
      ]
    };
    const graph = {
      files: {
        use: overloadedUse,
        type: file("type", "Item"),
        notes: { ...file("notes", "Notes", [base]), archetype: "document" as const }
      }
    };

    const lines = referenceIndex(graph).forLink({ sourceId: "use", targetId: "type", sourceSymbol: "Combine (method overload 1)", targetSymbol: "Item" });
    expect(lines).toHaveLength(3);

    const refBase = referenceOfLine(graph, lines[0])!;
    const refExtra = referenceOfLine(graph, lines[1])!;
    const refReturns = referenceOfLine(graph, lines[2])!;
    expect(formatHeld(refBase)).toBe("use#Combine(Item) -> type#Item -> parameter base");
    expect(formatHeld(refExtra)).toBe("use#Combine(Item) -> type#Item -> parameter extra");
    expect(formatHeld(refReturns)).toBe("use#Combine(Item) -> type#Item -> returns");

    // Round-trip back to the exact WireLine and canonical Reference under strict link asking.
    for (const [line, ref] of [[lines[0], refBase], [lines[1], refExtra], [lines[2], refReturns]] as const) {
      expect(resolveReferenceLine(graph, ref)).toEqual({ outcome: "one", line, reference: ref });
    }

    // Omitting the parameter label resolves to both parameter candidates.
    const bothParams = parseReference("use#Combine(Item) -> type#Item -> parameter");
    expect(bothParams.ok && resolveReferenceLine(graph, bothParams.value)).toEqual({
      outcome: "several",
      candidates: [
        { line: lines[0], reference: refBase },
        { line: lines[1], reference: refExtra }
      ]
    });

    // Strict link asking (default) rejects heading/anchor handles; typed asking accepts them.
    const byHeading = parseReference("use#Combine (method overload 1) -> type#item -> returns");
    expect(byHeading.ok && resolveReferenceLine(graph, byHeading.value)).toEqual({ outcome: "not in this scan" });
    expect(byHeading.ok && resolveReferenceLine(graph, byHeading.value, "typed")).toEqual({
      outcome: "one",
      line: lines[2],
      reference: refReturns
    });

    // File-level import resolves via both file and internals near ends.
    const imp = referenceIndex(graph).forLink({ sourceId: "use", targetId: "type" })[0];
    const refImp = referenceOfLine(graph, imp)!;
    expect(formatHeld(refImp)).toBe("use -> type");
    expect(resolveReferenceLine(graph, refImp)).toEqual({ outcome: "one", line: imp, reference: refImp });
    const viaInternals = parseReference("internals:use -> type");
    expect(viaInternals.ok && resolveReferenceLine(graph, viaInternals.value)).toEqual({ outcome: "one", line: imp, reference: refImp });

    // Document archetypes, self-references, and absent files are excluded in both directions.
    expect(referenceOfLine(graph, { from: "notes", to: "type", label: "Item", kind: "parameter", parameter: "base", fromSymbol: "combine", toSymbol: "item" })).toBeUndefined();
    expect(referenceOfLine(graph, { from: "use", to: "use", label: "Combine", kind: "import" })).toBeUndefined();
    const docRef = parseReference("notes#Notes -> type#Item");
    expect(docRef.ok && resolveReferenceLine(graph, docRef.value)).toEqual({ outcome: "not in this scan" });
  });
});
