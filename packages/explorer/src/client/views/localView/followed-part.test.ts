import { describe, expect, it } from "vitest";

import type { GraphFile } from "@live-documentation/engine/live-docs/graph";

import type { ExplorerNodePayload } from "../../../shared/types";
import { asChain, followedPart, lineOfName, openLine, threadsHere, type AlikePart, type Picture } from "./followed-part";
import { sheetOf, type Sheet } from "./sheets";

/** A small shop as the scan has it, and as the page has it: a contract, what hands its amount on, and the table it ends in. */
interface Made { name: string; parts: Array<{ name: string; type?: string; role?: "takes" | "gives" | "does"; symbol?: string }>; own?: string[] }
const FILES: Record<string, { made: Made[]; uses: string[] }> = {
  "contract.cs": { made: [{ name: "Request", parts: [{ name: "Amount", type: "decimal", symbol: "amount" }, { name: "Post", role: "does" }] }, { name: "Amount", parts: [] }], uses: [] },
  "service.cs": { made: [], uses: ["contract.cs", "context.cs"] },
  "context.cs": { made: [{ name: "Pay", parts: [{ name: "amount", type: "decimal", role: "takes" }] }], uses: ["table.sql"] },
  "table.sql": { made: [{ name: "Payment", parts: [{ name: "Amount", type: "DECIMAL(18,2)" }] }], uses: [] }
};
const slug = (name: string): string => name.toLowerCase();
const files = Object.fromEntries(Object.entries(FILES).map(([path, { made, uses }]) => [path, { codePath: path, archetype: "implementation", outbound: uses, inbound: Object.entries(FILES).flatMap(([other, each]) => each.uses.includes(path) ? [other] : []),
  symbols: made.map(({ name, parts }) => ({ name, slug: slug(name), kind: "class", references: [], parts })) } as unknown as GraphFile]));
const nodes = new Map(Object.entries(FILES).map(([path, { made }]) => [path, { id: path, name: path, codePath: path, codeRelativePath: path, archetype: "implementation", dependencies: [], dependents: [], missingDependencies: [],
  publicSymbols: made.map(({ name }) => name), publicSymbolsExtended: made.map(({ name, parts }) => ({ name, anchor: slug(name), ...(parts.length ? { parts: parts.map(({ symbol, ...part }) => ({ ...part, ...(symbol ? { anchor: symbol } : {}) })) } : {}) })) } as unknown as ExplorerNodePayload]));
const fileOf = (id: string): ExplorerNodePayload | undefined => nodes.get(id);
const request = sheetOf("contract.cs#Request", fileOf)!, amount = followedPart(request, "contract.cs#Request/Amount", files, fileOf)!;

describe("a line of an open name, followed by its name", () => {
  it("says every place the engine finds, by the line that the page opens there", () => {
    expect(amount.alike.map(({ key, of, type, from }) => ({ key, of, type, from }))).toEqual([
      { key: "context.cs#Pay/amount", of: "Pay", type: "decimal", from: undefined },
      { key: "table.sql#Payment/Amount", of: "Payment", type: "DECIMAL(18,2)", from: 0 }
    ]);
  });

  it("follows no method, and no line that is not there", () => {
    expect(followedPart(request, "contract.cs#Request/Post", files, fileOf)).toBeNull();
    expect(followedPart(request, "contract.cs#Request/Gone", files, fileOf)).toBeNull();
  });

  it("finds the line of a name that is a part of another, such as a property of its class", () => {
    expect(lineOfName(nodes.get("contract.cs")!, "Amount", fileOf)?.key).toBe("contract.cs#Request/Amount");
    expect(lineOfName(nodes.get("contract.cs")!, "Request", fileOf)).toBeNull();
  });

  it("lists the places in the order one comes to them, each under the one before it", () => {
    const at = (name: string, from?: number): AlikePart => ({ name, of: "", file: name, key: name, ...(from !== undefined ? { from } : {}) });
    expect(asChain([at("a"), at("b"), at("a1", 0), at("b1", 1), at("a2", 2)]).map(({ part, depth }) => `${depth} ${part.name}`)).toEqual(["0 a", "1 a1", "2 a2", "0 b", "1 b1"]);
  });
});

describe("the threads of a picture", () => {
  const start = { thing: "contract.cs#Request", key: "contract.cs#Request/Amount" };
  const picture = (sheets: string[], cards: string[] = []): Picture => ({ sheets: new Map(sheets.map((key): [string, Sheet] => [key, sheetOf(key, fileOf)!])), places: new Map([...sheets, ...cards].map(id => [id, true])), nameAt: (_thing, _file, symbol) => symbol ?? null });

  it("tie each place to the one before it", () => {
    expect(threadsHere(amount, start, picture(["contract.cs#Request", "context.cs#Pay", "table.sql#Payment"]))).toEqual([
      [start, { thing: "context.cs#Pay", key: "context.cs#Pay/amount" }], [{ thing: "context.cs#Pay", key: "context.cs#Pay/amount" }, { thing: "table.sql#Payment", key: "table.sql#Payment/Amount" }]
    ]);
  });

  it("pass over a place that the picture does not have, and end at the name on a card whose sheet is closed", () => {
    expect(threadsHere(amount, start, picture(["contract.cs#Request"], ["table.sql"]))).toEqual([[start, { thing: "table.sql", key: "Payment" }]]);
    expect(threadsHere(amount, start, picture(["contract.cs#Request"]))).toEqual([]);
  });

  it("take a name for open whichever way it was opened", () => {
    const by = new Map([["elsewhere.cs#Order/payment", { ...sheetOf("table.sql#Payment", fileOf)!, key: "elsewhere.cs#Order/payment", parts: sheetOf("table.sql#Payment", fileOf)!.parts.map(part => ({ ...part, key: `elsewhere.cs#Order/payment/${part.part.name}` })) }]]);
    expect(openLine(amount.alike[1], { sheets: by })).toEqual({ thing: "elsewhere.cs#Order/payment", key: "elsewhere.cs#Order/payment/Amount" });
  });
});
