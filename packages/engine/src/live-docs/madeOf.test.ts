/** Following what a symbol is made of through the files that declare it: where a part leads, what is listed once, and where it stops. */
import { describe, expect, it } from "vitest";

import { graphOf, type GraphFile, type StoredPart, type StoredReference, type StoredSymbol } from "@live-documentation/stored-form";

import { madeOf, placesOf, rowsHeldByNone, type MadeOfPart } from "./madeOf";

const symbol = (name: string, parts?: StoredPart[], references: StoredReference[] = []): StoredSymbol =>
  ({ name, slug: `symbol-${name.toLowerCase()}`, kind: "interface", flags: [], references, sections: [], documentation: [], ...(parts ? { parts } : {}) });
const to = (file: string, name: string) => ({ name, to: file, toSymbol: `symbol-${name.toLowerCase()}` });
const graphWith = (files: Record<string, StoredSymbol[]>) => graphOf({
  head: { root: ".", scanner: "test" },
  files: Object.entries(files).map(([path, symbols]) => ({ codePath: path, archetype: "code", symbols, dependencies: [], entries: [], authored: "" }))
} as never);
const at = (graph: { files: Record<string, GraphFile> }, path: string, name: string) => ({ path, row: graph.files[path].symbols.find((row) => row.name === name)! });

/** An answer as an outline: enough to read what stands under what. */
const outline = (parts: MadeOfPart[], indent = ""): string[] => parts.flatMap((part) => [
  `${indent}${[part.role, part.name, part.type].filter(Boolean).join(" ")}${part.many ? " *" : ""}${part.optional ? " ?" : ""}`,
  ...outline(part.parts ?? [], `${indent}  `),
  ...(part.leadsTo ?? []).flatMap((lead) => [`${indent}  -> ${lead.place.path}#${lead.place.row.name}${lead.seen ? ` (${lead.seen})` : ""}`, ...outline(lead.parts ?? [], `${indent}    `)])
]);

describe("madeOf", () => {
  const graph = graphWith({
    "order.ts": [
      symbol("Order", [
        { name: "id", type: "number" },
        { name: "lines", type: "Line[]", many: true, types: [to("line.ts", "Line")] },
        { name: "customer", type: "Customer", optional: true, types: [to("customer.ts", "Customer")] },
        { name: "note", type: "Gone", types: [to("gone.ts", "Gone")] }
      ])
    ],
    "line.ts": [
      symbol("Line", [
        { name: "product", type: "string" },
        { name: "price", type: "Money", types: [to("money.ts", "Money")] },
        { name: "order", type: "Order", types: [to("order.ts", "Order")] }
      ])
    ],
    "customer.ts": [
      symbol("Customer", [{ name: "address", type: "{}", parts: [{ name: "city", type: "string" }] }, { name: "credit", type: "Money", types: [to("money.ts", "Money")] }], [{ role: "Extends", types: [to("person.ts", "Person")] }] as never)
    ],
    "person.ts": [symbol("Person", [{ name: "name", type: "string" }])],
    "money.ts": [symbol("Money", [{ name: "amount", type: "number" }]), symbol("Plain")]
  });

  it("goes on through every file that declares a type, down to the last plain one, and lists each symbol once", () => {
    expect(outline(madeOf(graph, at(graph, "order.ts", "Order")))).toEqual([
      "id number",
      "lines Line[] *",
      "  -> line.ts#Line",
      "    product string",
      "    price Money",
      "      -> money.ts#Money",
      "        amount number",
      "    order Order",
      "      -> order.ts#Order (above)",
      "customer Customer ?",
      "  -> customer.ts#Customer",
      "    extends Person",
      "      -> person.ts#Person",
      "        name string",
      "    address {}",
      "      city string",
      "    credit Money",
      "      -> money.ts#Money (above)",
      "note Gone"
    ]);
  });

  it("stops where it is asked to, and says there is more", () => {
    expect(outline(madeOf(graph, at(graph, "order.ts", "Order"), 1))).toEqual([
      "id number",
      "lines Line[] *",
      "  -> line.ts#Line (deeper)",
      "customer Customer ?",
      "  -> customer.ts#Customer (deeper)",
      "note Gone"
    ]);
    // Every level is reached before the next: a symbol two parts hold stands at the shallower of the two.
    const two = graphWith({ "a.ts": [
      symbol("Top", [{ name: "deep", type: "Middle", types: [to("a.ts", "Middle")] }, { name: "near", type: "Shared", types: [to("a.ts", "Shared")] }]),
      symbol("Middle", [{ name: "shared", type: "Shared", types: [to("a.ts", "Shared")] }]),
      symbol("Shared", [{ name: "x", type: "number" }])
    ] });
    expect(outline(madeOf(two, at(two, "a.ts", "Top")))).toEqual([
      "deep Middle", "  -> a.ts#Middle", "    shared Shared", "      -> a.ts#Shared (above)",
      "near Shared", "  -> a.ts#Shared", "    x number"
    ]);
  });

  it("leads only to a symbol that is made of something", () => {
    expect(placesOf(graph, "x.ts", { types: [to("money.ts", "Plain"), to("money.ts", "Money"), to("money.ts", "Money"), { name: "Unbound" } as never] }).map((place) => place.row.name)).toEqual(["Money"]);
    expect(madeOf(graph, at(graph, "money.ts", "Plain"))).toEqual([]);
  });

  it("leads from a part that is a symbol of its own to that symbol, and leaves it out of the names nothing else holds", () => {
    const nested = graphWith({ "Shop.cs": [
      symbol("Shop", [{ name: "Open", role: "does", symbol: "symbol-open" }, { name: "Till", symbol: "symbol-till" }]),
      symbol("Open", [{ name: "at", role: "takes", type: "string" }]),
      symbol("Till", [{ name: "Cash", type: "decimal", symbol: "symbol-cash" }]),
      symbol("Cash"),
      symbol("Other")
    ] });
    expect(outline(madeOf(nested, at(nested, "Shop.cs", "Shop")))).toEqual([
      "does Open", "  -> Shop.cs#Open", "    takes at string",
      "Till", "  -> Shop.cs#Till", "    Cash decimal"
    ]);
    expect(rowsHeldByNone(nested.files["Shop.cs"].symbols).map((row) => row.name)).toEqual(["Shop", "Other"]);
  });
});
