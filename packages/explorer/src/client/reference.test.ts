/** A wire may carry several distinct pieces of evidence even when the scan has no board. */
import { describe, expect, it } from "vitest";

import type { GraphEdge, GraphFile } from "@live-documentation/engine/live-docs/graph";

import { referenceIndex, referenceKey } from "./reference";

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
});
