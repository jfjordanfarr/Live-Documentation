/** Following one value by its name: which names are one, how far it goes, and what it passes over. */
import { describe, expect, it } from "vitest";

import { graphOf, type GraphFile, type StoredPart, type StoredSymbol } from "@live-documentation/stored-form";

import { plainName, sameNameFrom } from "./sameName";

const symbol = (name: string, parts: StoredPart[] = []): StoredSymbol => ({ name, slug: `symbol-${name.toLowerCase()}`, kind: "class", flags: [], references: [], sections: [], documentation: [], parts });
/** A file: what it declares, and the files it uses. */
const graphWith = (files: Record<string, { has?: StoredSymbol[]; uses?: string[]; archetype?: string }>) => graphOf({
  head: { root: ".", scanner: "test" },
  files: Object.entries(files).sort(([a], [b]) => a < b ? -1 : 1).map(([path, { has = [], uses = [], archetype = "implementation" }]) => ({ codePath: path, archetype, symbols: has, dependencies: uses.map((to) => ({ label: to, to, qualifiers: [] })), entries: [], authored: "" }))
} as never);
const from = (graph: { files: Record<string, GraphFile> }, path: string, name: string, part: string) => {
  const row = graph.files[path].symbols.find((each) => each.name === name)!;
  return sameNameFrom(graph, { path, row, way: [row.parts!.find((each) => each.name === part)!] });
};
const said = (all: ReturnType<typeof sameNameFrom>): string[] => all.map(({ path, row, way, from: before, through }) => `${path}#${row.name}/${way.map((part) => part.name).join("/")}${before === undefined ? "" : ` after ${before}`}${through.length ? ` through ${through.join(" ")}` : ""}`);

const payment = {
  "contract.cs": { has: [symbol("Request", [{ name: "Amount", type: "decimal" }, { name: "Id", type: "int" }])] },
  "service.cs": { has: [symbol("Service", [{ name: "Post", role: "does" as const }])], uses: ["contract.cs", "context.cs"] },
  "context.cs": { has: [symbol("PostPayment", [{ name: "amount", type: "decimal", role: "takes" as const }, { name: "", type: "Amount", role: "gives" as const }])], uses: ["post.sql"] },
  "post.sql": { has: [symbol("usp_Post", [{ name: "@Amount", type: "DECIMAL(18,2)", role: "takes" as const }])], uses: ["table.sql"] },
  "table.sql": { has: [symbol("Payment", [{ name: "AMOUNT_", type: "DECIMAL(18,2)" }])] }
};

describe("the same name along the uses between files", () => {
  it("takes the spellings of several languages for one name", () => {
    expect(["AccountNumber", "accountNumber", "account_number", "@AccountNumber", "account-number"].map(plainName)).toEqual(Array(5).fill("accountnumber"));
    expect(plainName("Größe_2")).toBe("größe2");
  });

  it("follows a value from the contract to the column, each place come to from the one before", () => {
    expect(said(from(graphWith(payment), "contract.cs", "Request", "Amount"))).toEqual([
      "context.cs#PostPayment/amount through service.cs", "post.sql#usp_Post/@Amount after 0", "table.sql#Payment/AMOUNT_ after 1"
    ]);
    // And the other way, since a use can be read from either end.
    expect(said(from(graphWith(payment), "table.sql", "Payment", "AMOUNT_"))).toEqual([
      "post.sql#usp_Post/@Amount", "context.cs#PostPayment/amount after 0", "contract.cs#Request/Amount after 1 through service.cs"
    ]);
  });

  it("stops where three files in a row do not have the name, and never leaps to one that nothing joins", () => {
    const chain = (files: number) => graphWith({ "a.ts": { has: [symbol("A", [{ name: "total" }])], uses: ["m1.ts"] },
      ...Object.fromEntries(Array.from({ length: files }, (_, index) => [`m${index + 1}.ts`, { uses: [index + 1 < files ? `m${index + 2}.ts` : "z.ts"] }])),
      "z.ts": { has: [symbol("Z", [{ name: "total" }])] }, "alone.ts": { has: [symbol("Alone", [{ name: "total" }])] } });
    expect(said(from(chain(2), "a.ts", "A", "total"))).toEqual(["z.ts#Z/total through m1.ts m2.ts"]);
    expect(from(chain(3), "a.ts", "A", "total")).toEqual([]);
  });

  it("leads through no document and no test", () => {
    for (const archetype of ["document", "test"]) {
      const graph = graphWith({ "a.ts": { has: [symbol("A", [{ name: "total" }])] }, "between": { archetype, uses: ["a.ts", "z.ts"], has: [symbol("T", [{ name: "total" }])] }, "z.ts": { has: [symbol("Z", [{ name: "total" }])] } });
      expect(from(graph, "a.ts", "A", "total"), archetype).toEqual([]);
    }
  });

  it("finds a name inside a type written on the spot, and another in the same file", () => {
    const graph = graphWith({ "a.ts": { has: [symbol("A", [{ name: "city" }]), symbol("B", [{ name: "address", type: "{}", parts: [{ name: "city", type: "string" }] }])] } });
    expect(said(from(graph, "a.ts", "A", "city"))).toEqual(["a.ts#B/address/city"]);
  });

  it("follows no name of one letter, and takes a method's or a choice's name for none", () => {
    const graph = graphWith({ "a.ts": { has: [symbol("A", [{ name: "e" }, { name: "open" }])], uses: ["b.ts"] }, "b.ts": { has: [symbol("B", [{ name: "e" }, { name: "open", role: "does" }, { name: "open", role: "choice" }])] } });
    expect(from(graph, "a.ts", "A", "e")).toEqual([]);
    expect(from(graph, "a.ts", "A", "open")).toEqual([]);
  });
});
