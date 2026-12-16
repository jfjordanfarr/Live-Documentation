import { describe, expect, it } from "vitest";

import type { LocalEdge } from "./types";
import { NODE_HUB } from "./wire-gathering";
import { headText, listText, nameList, referencesOf, runWords, sentence, wireNames, wireReferences, wireWords } from "./wire-words";

const names: Record<string, string> = {
  "src/PaymentService.cs": "PaymentService.cs",
  "src/PaymentsContext.cs": "PaymentsContext.cs",
  "src/Refunds.cs": "Refunds.cs",
  "src/Ledger.cs": "Ledger.cs",
  "src/Audit.cs": "Audit.cs",
  "src/Report.cs": "Report.cs"
};
const nameOf = (id: string): string => names[id] ?? id;

/** A reference from the using file's symbol to the offering file's: in the model the user is the source. */
function reference(user: string, provider: string, usedSymbol?: string, extra: Partial<LocalEdge> = {}): LocalEdge {
  return { sourceId: `src/${user}`, targetId: `src/${provider}`, sourceSymbol: "Post", targetSymbol: usedSymbol, kind: "dependency", direction: "outbound", ...extra };
}

describe("what a wire says", () => {
  it("names both rows so the same import and a method's own reference sound different", () => {
    const words = wireWords([reference("PaymentService.cs", "PaymentsContext.cs", "Orders")], nameOf);
    expect(headText(words)).toBe("PaymentService.cs · Post uses PaymentsContext.cs");
    expect(listText(words.used)).toBe("Orders");
    expect(sentence(words)).toBe("PaymentService.cs · Post uses PaymentsContext.cs: Orders, 1 reference");
    const file = reference("PaymentService.cs", "PaymentsContext.cs", "Orders", { sourceSymbol: undefined });
    expect(sentence(wireWords([file], nameOf))).toBe("PaymentService.cs uses PaymentsContext.cs: Orders, 1 reference");
  });

  it("counts the references the scan found between a reference's two ends", () => {
    const words = wireWords([reference("PaymentService.cs", "PaymentsContext.cs", "Orders", { referenceCount: 4 })], nameOf);
    expect(words.references).toBe(4);
    expect(sentence(words)).toBe("PaymentService.cs · Post uses PaymentsContext.cs: Orders, 4 references");
  });

  it("can use something from Internals, but a whole file never offers Internals", () => {
    for (const end of [undefined, "__internals__"]) {
      const link = reference("PaymentService.cs", "PaymentsContext.cs", end, { sourceSymbol: end });
      expect(sentence(wireWords([link], nameOf))).toBe("PaymentService.cs uses PaymentsContext.cs, 1 reference");
      expect(sentence(runWords([link], nameOf))).toBe("PaymentsContext.cs is used by PaymentService.cs, 1 reference");
    }
  });

  it("says a pair line's offered symbols, a few and a count of the rest, and its links as references", () => {
    const line: LocalEdge = {
      ...reference("PaymentService.cs", "PaymentsContext.cs", NODE_HUB), sourceSymbol: NODE_HUB, gathered: 6,
      standsFor: ["Orders", "Payments", "Orders", "Refunds", "Ledger", undefined].map(targetSymbol => ({ sourceSymbol: "Post", targetSymbol }))
    };
    const words = wireWords([line], nameOf);
    expect(words.used).toEqual({ shown: ["Orders", "Payments", "Refunds"], more: 1 });
    expect(sentence(words)).toBe("PaymentService.cs uses PaymentsContext.cs: Orders, Payments, Refunds +1, 6 references");
  });

  it("says the overview band's gathered wire from all its members", () => {
    const members = [
      reference("PaymentService.cs", "PaymentsContext.cs", "Orders", { referenceCount: 2 }),
      reference("PaymentService.cs", "PaymentsContext.cs", "Payments")
    ];
    const words = wireWords(members, nameOf);
    expect(headText(words)).toBe("PaymentService.cs uses PaymentsContext.cs");
    expect(words.references).toBe(3);
  });

  it("leaves the symbols out where a wire carries none it can name, and says its references alone", () => {
    const hubs = reference("PaymentService.cs", "PaymentsContext.cs", NODE_HUB, { sourceSymbol: NODE_HUB });
    expect(sentence(wireWords([hubs], nameOf))).toBe("PaymentService.cs uses PaymentsContext.cs, 1 reference");
  });

  it("says a bundle's shared run as the offering and who uses it", () => {
    const members = ["PaymentService.cs", "Refunds.cs", "Ledger.cs", "Audit.cs", "Report.cs"]
      .map(user => reference(user, "PaymentsContext.cs", "Orders"));
    const words = runWords(members, nameOf);
    expect(headText(words)).toBe("PaymentsContext.cs is used by PaymentService.cs, Refunds.cs, Ledger.cs +2");
    expect(sentence(words)).toBe("PaymentsContext.cs is used by PaymentService.cs, Refunds.cs, Ledger.cs +2: Orders, 5 references");
  });

  it("names targeted headings or symbols on documentation wires while keeping file-level doc wires clean", () => {
    const docNames: Record<string, string> = { "docs/guide.md": "guide.md", "docs/api.md": "api.md", "src/app.ts": "app.ts" };
    const docNameOf = (id: string): string => docNames[id] ?? id;
    const anchorEdge: LocalEdge = {
      sourceId: "docs/guide.md",
      targetId: "docs/api.md",
      targetSymbol: "Error Handling (heading)",
      kind: "related-doc",
      direction: "outbound"
    };
    const fileLevelEdge: LocalEdge = {
      sourceId: "docs/guide.md",
      targetId: "src/app.ts",
      kind: "cited-by",
      direction: "outbound"
    };
    expect(sentence(wireWords([anchorEdge], docNameOf))).toBe("guide.md cites api.md: Error Handling (heading), 1 reference");
    expect(sentence(wireWords([fileLevelEdge], docNameOf))).toBe("guide.md cites app.ts, 1 reference");
  });
});

describe("the parts of the words", () => {
  it("keeps unique names short and distinguishes two consumers both called index.ts", () => {
    const ids = ["a/client/index.ts", "a/client/views/worldMap/index.ts", "b/boardGraph.ts"];
    const cards = ids.map(id => ({ id, name: id.split("/").at(-1)! }));
    expect([...wireNames(cards).values()]).toEqual(["client/index.ts", "worldMap/index.ts", "boardGraph.ts"]);
  });

  it("keeps the first few distinct names in order and counts the others", () => {
    expect(nameList(["a", "b", "a", "c", "d"], 2)).toEqual({ shown: ["a", "b"], more: 2 });
    expect(nameList([])).toEqual({ shown: [], more: 0 });
  });

  it("weighs a wire as the layout does: a pair line by its links, a reference by its count, else one", () => {
    expect(referencesOf(reference("A", "B", "x", { gathered: 3, referenceCount: 9 }))).toBe(3);
    expect(referencesOf(reference("A", "B", "x", { referenceCount: 9 }))).toBe(9);
    expect(referencesOf(reference("A", "B", "x"))).toBe(1);
  });
});

describe("the references behind a wire", () => {
  const link = reference("Service.cs", "Request.cs", "Request");
  const line = { from: link.sourceId, to: link.targetId, kind: "parameter", label: "Request", parameter: "request" } as const;
  const file = { from: link.sourceId, to: link.targetId, kind: "import", label: "Request" } as const;

  it("keeps a file import and a parameter distinct under a single directory wire", () => {
    const group = { ...link, gathered: 2, sourceSymbol: NODE_HUB, targetSymbol: NODE_HUB,
      standsFor: [{ sourceSymbol: "__internals__", targetSymbol: "Request" }, link] };
    expect(wireReferences([group], row => row.sourceSymbol === undefined ? [file] : [line])).toEqual([[file], [line]]);
    expect(wireReferences([group], row => row.sourceSymbol === undefined ? [] : [line])).toEqual([]);
  });

  it("retains both parameters sharing a row, refusing an incomplete answer", () => {
    const pair = { ...link, referenceCount: 2 };
    const lines = [line, { ...line, parameter: "other" }];
    expect(wireReferences([pair], () => lines)).toEqual([lines]);
    expect(wireReferences([pair], () => [line])).toEqual([]);
  });

  it("never offers a citation as a dependency even alongside one", () => {
    for (const kind of ["cited-by", "related-doc"] as const) {
      expect(wireReferences([link, { ...link, kind }], () => [line])).toEqual([]);
    }
  });
});

it("retains distinct grouped references and refuses a missing, duplicated or mismatched occurrence", () => {
  const edge = reference("Use", "Offer", "X", { referenceCount: 2 });
  const group = { ...edge, gathered: 1, standsFor: [edge] };
  const a = { from: edge.sourceId, to: edge.targetId, label: "X", kind: "parameter", parameter: "a" } as const;
  const b = { ...a, parameter: "b" };
  expect(referencesOf(group)).toBe(2);
  expect(wireReferences([group], () => [a, b])).toEqual([[a, b]]);
  expect(wireReferences([group], () => [a])).toEqual([]);
  expect(wireReferences([group], () => [a, a])).toEqual([]);
  expect(wireReferences([group], () => [a, { ...b, to: "Other" }])).toEqual([]);
  expect(wireReferences([{ ...group, gathered: 2 }], () => [a, b])).toEqual([]);
});
