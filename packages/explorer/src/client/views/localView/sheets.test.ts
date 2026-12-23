import { describe, expect, it } from "vitest";

import type { ExplorerNodePayload, ExplorerPart, ExplorerPublicSymbol } from "../../../shared/types";
import { alreadyOpen, holdsOf, isUnder, nameOnCard, ownersIn, sheetFile, sheetKey, sheetOf, sheetsAbove, sheetSymbol, wayTo } from "./sheets";

const file = (id: string, ...publicSymbolsExtended: ExplorerPublicSymbol[]): ExplorerNodePayload => ({
  id, name: id.split("/").at(-1)!, codePath: id, codeRelativePath: id, archetype: "implementation",
  dependencies: [], dependents: [], missingDependencies: [], publicSymbols: publicSymbolsExtended.map(symbol => symbol.name), publicSymbolsExtended
});
const symbol = (name: string, parts: ExplorerPart[] = [], more: Partial<ExplorerPublicSymbol> = {}): ExplorerPublicSymbol => ({ name, anchor: name.toLowerCase(), ...(parts.length ? { parts } : {}), ...more });
const plain = (name: string, type = "string"): ExplorerPart => ({ name, type });
const typed = (name: string, type: string, targetId: string, more: Partial<ExplorerPart> = {}): ExplorerPart =>
  ({ name, type, targets: [{ name: type, targetId, targetAnchor: type.toLowerCase() }], ...more });
const among = (...nodes: ExplorerNodePayload[]) => (id: string): ExplorerNodePayload | undefined => nodes.find(node => node.id === id);

/** A payment that holds money, which holds a plain number and a currency, one of three. */
const payment = file("api/payment.cs", symbol("Payment", [typed("Amounts", "Money", "core/money.cs", { many: true, summary: "What is owed." }), plain("Note")]));
const money = file("core/money.cs", symbol("Money", [plain("Value", "decimal"), typed("Currency", "Currency", "core/currency.cs")]));
const currency = file("core/currency.cs", symbol("Currency", ["USD", "EUR", "GBP"].map(name => ({ name, role: "choice" as const }))));
const shop = among(payment, money, currency);

describe("a name opened into what it is made of", () => {
  it("goes from a payment to its money to its currency, down to the last plain words", () => {
    const first = sheetOf("api/payment.cs#Payment", shop)!;
    expect(first.parts.map(({ part, holds }) => [part.name, holds])).toEqual([["Amounts", 2], ["Note", 0]]);
    const second = sheetOf(first.parts[0].key, shop)!;
    expect([second.title, second.home.id, second.from]).toEqual(["Money", "core/money.cs", first.key]);
    const last = sheetOf("api/payment.cs#Payment/Amounts/Currency", shop)!;
    expect(last.parts.map(({ part, holds }) => [part.name, holds])).toEqual([["USD", 0], ["EUR", 0], ["GBP", 0]]);
    expect(sheetOf("api/payment.cs#Payment/Note", shop)).toBeNull();
  });

  it("says when what it opened is one of many, and what its author wrote about the part", () => {
    const sheet = sheetOf("api/payment.cs#Payment/Amounts", shop)!;
    expect([sheet.many, sheet.summary]).toEqual([true, "What is owed."]);
    expect(sheetOf("api/payment.cs#Payment", shop)!.many).toBe(false);
  });

  it("opens nothing for a way the scan does not hold", () => {
    for (const key of ["gone.cs#Payment", "api/payment.cs#Gone", "api/payment.cs#Payment/Gone", "api/payment.cs#Payment/Amounts/Value/deeper", "core/money.cs#"]) expect(sheetOf(key, shop), key).toBeNull();
  });

  it("opens a type written on the spot, and one that names several types", () => {
    const node = file("a.ts", symbol("Options", [{ name: "size", type: "{}", parts: [plain("width", "number")] },
      { name: "by", type: "Map<Id, Order>", targets: [{ name: "Id", targetId: "a.ts", targetAnchor: "id" }, { name: "Order", targetId: "a.ts", targetAnchor: "order" }] }]),
    symbol("Id"), symbol("Order", [plain("total", "number")]));
    const find = among(node);
    expect(sheetOf("a.ts#Options/size", find)!.parts.map(({ part }) => part.name)).toEqual(["width"]);
    expect(sheetOf("a.ts#Options/by", find)!.parts.map(({ part, holds }) => [part.type, holds])).toEqual([["Id", 0], ["Order", 1]]);
    expect(sheetOf("a.ts#Options/by/1", find)!.title).toBe("Order");
  });

  it("goes straight to what a function gives when that is all it has, and stops at a function that gives itself", () => {
    const gives = (type: string): ExplorerPart => typed("", type, "a.ts", { role: "gives" });
    const node = file("a.ts", symbol("Holder", [typed("load", "read", "a.ts"), typed("again", "loop", "a.ts")]),
      symbol("read", [gives("Order")]), symbol("Order", [plain("total", "number"), plain("note")]), symbol("loop", [gives("loop")]));
    expect(sheetOf("a.ts#Holder/load", among(node))!.parts.map(({ part }) => part.name)).toEqual(["total", "note"]);
    expect(sheetOf("a.ts#Holder/again", among(node))).not.toBeNull();
  });

  it("puts the types a type takes everything from before its own parts", () => {
    const node = file("a.ts", symbol("Card", [plain("number")], { typeReferences: [{ typeName: "Method", role: "extends", isResolved: true, targetId: "a.ts", targetAnchor: "method" }] }), symbol("Method", [plain("id")]));
    expect(sheetOf("a.ts#Card", among(node))!.parts.map(({ part, holds }) => [part.type, holds])).toEqual([["Method", 1], ["string", 0]]);
    expect(holdsOf(node.publicSymbolsExtended![0])).toBe(2);
  });

  it("leads a type that holds itself back to where it is open", () => {
    const tree = among(file("t.ts", symbol("Tree", [typed("children", "Tree", "t.ts", { many: true }), plain("name")])));
    expect(alreadyOpen("t.ts#Tree/children", tree)).toBe("t.ts#Tree");
    expect(alreadyOpen("t.ts#Tree", tree)).toBeNull();
    expect(alreadyOpen("api/payment.cs#Payment/Amounts", shop)).toBeNull();
  });
});

describe("the way that names a sheet", () => {
  it("reads back the file and the name, whatever signs they hold", () => {
    for (const [path, name] of [["a.ts", "Plain"], ["c#/x.cs", "operator/"], ["a b/ü.ts", "100%"], ["x.json", "a/b#c"], ["y.json", "%2F"]]) {
      const key = sheetKey(path, name);
      expect([sheetFile(key), sheetSymbol(key)], key).toEqual([path, name]);
    }
  });

  it("tells parts apart that share a name, have none, or are numbers", () => {
    const parts = [plain("a"), plain("a"), plain(""), plain("0"), plain("x/y")];
    const keys = sheetOf("k.json#root", among(file("k.json", symbol("root", parts))))!.parts.map(({ key }) => key);
    expect(new Set(keys).size).toBe(parts.length);
    expect(keys.at(-1)).toBe("k.json#root/x%2Fy");
  });

  it("knows what is under a sheet, and not what only starts alike", () => {
    expect([isUnder("a#B/c", "a#B"), isUnder("a#B", "a#B"), isUnder("a#Bc", "a#B")]).toEqual([true, true, false]);
    expect(sheetsAbove("a#B/c/d")).toEqual(["a#B", "a#B/c"]);
  });
});

describe("a class once on its card", () => {
  const method = (name: string): ExplorerPart => ({ name, role: "does", anchor: `cart.${name}` });
  const cart = file("cart.ts", symbol("Cart", [plain("id"), method("add"), method("clear")]), symbol("Cart.add", [plain("item")], { anchor: "cart.add" }), symbol("Cart.clear", [], { anchor: "cart.clear" }), symbol("emptyCart"));

  it("finds a method under the class that lists it, and leaves the rest", () => {
    expect([...ownersIn(cart)]).toEqual([["Cart.add", "Cart"], ["Cart.clear", "Cart"]]);
    expect([nameOnCard(cart, "Cart.add"), nameOnCard(cart, "emptyCart")]).toEqual(["Cart", "emptyCart"]);
  });

  it("still leads search and links to the method's line", () => {
    expect(wayTo(cart, "Cart.clear", among(cart))).toBe("cart.ts#Cart/clear");
    expect(wayTo(cart, "emptyCart", among(cart))).toBeNull();
    expect(wayTo(cart, "gone", among(cart))).toBeNull();
  });

  it("goes through a class inside a class", () => {
    const nested = file("n.ts", symbol("Outer", [{ name: "Inner", anchor: "outer.inner" }]), symbol("Outer.Inner", [{ name: "run", anchor: "outer.inner.run" }], { anchor: "outer.inner" }), symbol("Outer.Inner.run", [], { anchor: "outer.inner.run" }));
    expect(nameOnCard(nested, "Outer.Inner.run")).toBe("Outer");
    expect(wayTo(nested, "Outer.Inner.run", among(nested))).toBe("n.ts#Outer/Inner/run");
  });

  it("loses neither of two names that each list the other", () => {
    const pair = file("p.ts", symbol("A", [{ name: "b", anchor: "b" }]), symbol("B", [{ name: "a", anchor: "a" }]));
    const hidden = ["A", "B"].filter(name => nameOnCard(pair, name) !== name);
    expect(hidden.length).toBeLessThan(2);
  });
});
