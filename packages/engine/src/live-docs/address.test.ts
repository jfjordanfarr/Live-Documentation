import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

import type { GraphFile, GraphSymbol } from "@live-documentation/stored-form";

import {
  addressOfRow,
  formatAddress,
  formatReference,
  isReducedParameterList,
  MAX_ADDRESS_LENGTH,
  MAX_REDUCED_PARAMETERS,
  parseAddress,
  parseReference,
  reducedParameterList,
  resolveAddress,
  rowAddresses,
  rowsWithoutAddress,
  type Address
} from "./address";

/** A row with only what an address reads. */
function row(name: string, kind = "method", more: Partial<Pick<GraphSymbol, "owner" | "reducedParameters" | "openings" | "slug">> = {}): GraphSymbol {
  return { name, kind, flags: [], references: [], sections: [], ...more };
}

function file(codePath: string, symbols: GraphSymbol[]): Pick<GraphFile, "codePath" | "symbols"> {
  return { codePath, symbols };
}

const read = (text: string): Address => {
  const parsed = parseAddress(text);
  if (!parsed.ok) throw new Error(`${JSON.stringify(text)}: ${parsed.reason}`);
  return parsed.value;
};

describe("an address as text", () => {
  it("spells a file, a folder, the scanned folder itself, a row and each thing a board names", () => {
    expect(read("Gateway/Controllers/PaymentsController.cs")).toEqual({ kind: "file", path: "Gateway/Controllers/PaymentsController.cs" });
    expect(read("Gateway/Controllers/")).toEqual({ kind: "folder", path: "Gateway/Controllers" });
    expect(read(".")).toEqual({ kind: "folder", path: "" });
    expect(read("Gateway/Controllers/PaymentsController.cs#Post(PaymentRequest)")).toEqual({ kind: "row", path: "Gateway/Controllers/PaymentsController.cs", row: "Post(PaymentRequest)" });
    expect(read("system:gateway")).toEqual({ kind: "system", name: "gateway" });
    expect(read("door:gateway.POST api/payments")).toEqual({ kind: "door", name: "gateway.POST api/payments" });
    for (const kind of ["region", "token", "crossing"] as const) expect(read(`${kind}:north`)).toEqual({ kind, name: "north" });
    expect(read("internals:Gateway/Controllers/PaymentsController.cs")).toEqual({ kind: "internals", path: "Gateway/Controllers/PaymentsController.cs" });
  });

  it("spells what a file does that none of its rows names, and never takes it for a file, a row or a folder", () => {
    expect(formatAddress({ kind: "internals", path: "src/C#/it's.ts" })).toBe("internals:src/C%23/it%27s.ts");
    // A file whose own path begins with one of our words writes its colon another way, here as everywhere.
    expect(formatAddress({ kind: "file", path: "internals:odd name.md" })).toBe("internals%3Aodd name.md");
    expect(read("internals%3Aodd name.md")).toEqual({ kind: "file", path: "internals:odd name.md" });
    expect(formatAddress({ kind: "internals", path: "door:x.ts" })).toBe("internals:door%3Ax.ts");
    expect(read("internals:door%3Ax.ts")).toEqual({ kind: "internals", path: "door:x.ts" });
    for (const refused of ["internals:", "internals:src/a.ts#Row", "internals:src/", "internals:../a.ts", "internals:/etc/passwd", "internals:a\\b.ts"]) {
      expect(parseAddress(refused).ok, refused).toBe(false);
    }
  });

  it("writes every address in one way that reads back to itself", () => {
    const addresses: Address[] = [
      { kind: "file", path: "docs/How to build.md" },
      { kind: "file", path: "src/C#/100% done's.txt" },
      { kind: "folder", path: "C#" },
      { kind: "folder", path: "" },
      { kind: "file", path: "door:not a door" },
      { kind: "file", path: "notes/a -> b.md" },
      { kind: "row", path: "db/setup.sql", row: "dbo.#scratch" },
      { kind: "internals", path: "src/C#/100% done's.txt" },
      { kind: "internals", path: "notes/a -> b.md" },
      { kind: "file", path: "internals:not a word of ours.md" },
      { kind: "row", path: "src/ops.cpp", row: "Matrix.operator->" },
      { kind: "row", path: "src/Orders.cs", row: "Order.Get<T>(ref int,List<string>?)@GET api/orders/{id}" },
      { kind: "file", path: "odd/line\nbreak\u202eand override.txt" },
      { kind: "door", name: "gateway.It's 100% -> here" },
      { kind: "system", name: "hub" }
    ];
    for (const address of addresses) {
      const text = formatAddress(address);
      expect(read(text), text).toEqual(address);
      // Nothing a shell's single quotes or a terminal would act on.
      expect(text).not.toMatch(/['\p{Cc}\u2028\u2029\u202a-\u202e\u2066-\u2069]/u);
      expect(text.includes(" -> ")).toBe(false);
    }
    expect(formatAddress({ kind: "file", path: "src/C#/100% done's.txt" })).toBe("src/C%23/100%25 done%27s.txt");
    expect(formatAddress({ kind: "folder", path: "C#" })).toBe("C%23/");
    expect(formatAddress({ kind: "file", path: "door:not a door" })).toBe("door%3Anot a door");
    expect(formatAddress({ kind: "row", path: "db/setup.sql", row: "dbo.#scratch" })).toBe("db/setup.sql#dbo.#scratch");
    expect(formatAddress({ kind: "folder", path: "" })).toBe(".");
  });

  it("passes through a shell's single quotes unchanged, apostrophes and all", () => {
    const text = formatAddress({ kind: "row", path: "it's here/C#/a b.cs", row: "Get<T>(string)" });
    const echoed = spawnSync("bash", ["-c", `printf '%s' '${text}'`], { encoding: "utf8" });
    expect(echoed.status).toBe(0);
    expect(echoed.stdout).toBe(text);
    expect(read(echoed.stdout)).toEqual({ kind: "row", path: "it's here/C#/a b.cs", row: "Get<T>(string)" });
  });

  it("refuses whole what it cannot take for an address", () => {
    const refusedOf = (text: string): string => {
      const parsed = parseAddress(text);
      return parsed.ok ? "accepted" : parsed.reason;
    };
    expect(refusedOf("")).toMatch(/empty/u);
    expect(refusedOf("a".repeat(MAX_ADDRESS_LENGTH + 1))).toMatch(/longer than/u);
    expect(refusedOf("src/a\u0007b.ts")).toMatch(/written raw/u);
    expect(refusedOf("src/a\u202eb.ts")).toMatch(/written raw/u);
    expect(refusedOf("src/a\nb.ts")).toMatch(/written raw/u);
    expect(refusedOf("src/100%.txt")).toMatch(/begins no escape/u);
    expect(refusedOf("src/%zz.txt")).toMatch(/begins no escape/u);
    expect(refusedOf("src/%ff.txt")).toMatch(/not UTF-8/u);
    expect(refusedOf("/etc/passwd")).toMatch(/not a path/u);
    expect(refusedOf("../outside.ts")).toMatch(/not a path/u);
    expect(refusedOf("src\\a.ts")).toMatch(/not a path/u);
    expect(refusedOf("src//a.ts")).toMatch(/not a path/u);
    expect(refusedOf("src/#row")).toMatch(/folder has no rows/u);
    expect(refusedOf("src/a.ts#")).toMatch(/no row/u);
    expect(refusedOf("system:")).toMatch(/no name/u);
  });
});

describe("a reference as text", () => {
  it("joins two addresses with an arrow no address can hold, and says how where several join the same two", () => {
    const plain = { from: read("docs/How to build.md"), to: read("notes/a -> b.md".replace("->", "-%3E")) };
    expect(formatReference(plain)).toBe("docs/How to build.md -> notes/a -%3E b.md");
    const again = parseReference(formatReference(plain));
    expect(again.ok && again.value).toEqual(plain);

    const told = { from: read("Gateway/A.cs#Post"), to: read("Contracts/PaymentRequest.cs#PaymentRequest"), kind: "parameter", label: "request to as it's -> written" };
    const text = formatReference(told);
    expect(text).toBe("Gateway/A.cs#Post -> Contracts/PaymentRequest.cs#PaymentRequest -> parameter request to as it%27s -%3E written");
    const back = parseReference(text);
    expect(back.ok && back.value).toEqual(told);
    const bare = parseReference("a.ts -> b.ts -> import");
    expect(bare.ok && bare.value).toEqual({ from: read("a.ts"), to: read("b.ts"), kind: "import" });
  });

  it("refuses a text with no arrow, a refused end, or a kind that is no word", () => {
    expect(parseReference("a.ts to b.ts").ok).toBe(false);
    expect(parseReference("a.ts -> ../b.ts").ok).toBe(false);
    expect(parseReference("a.ts -> b.ts -> Not A Kind").ok).toBe(false);
    expect(() => formatReference({ from: read("a.ts"), to: read("b.ts"), kind: "two words" })).toThrow(/cannot write/u);
  });
});

describe("a reduced parameter list", () => {
  it("is type parameters, then each parameter's reduced type, or nothing", () => {
    expect(reducedParameterList(["string", "List<int>?"], ["T"])).toBe("<T>(string,List<int>?)");
    expect(reducedParameterList([])).toBe("()");
    expect(reducedParameterList(undefined, ["T", "U"])).toBe("<T,U>");
    expect(reducedParameterList(undefined)).toBeUndefined();
  });

  it("keeps nothing that is more than names and shape, and never shortens or hashes a long one", () => {
    for (const leak of ['import("../zzleftout/Canary").Declared', "region:\"internal-eu-prod\"", "timeoutMs=30000", "a/b", "[Route(\"api/x\")]int", "x: int", "it's", "a#b", "a@b", "a\u200cb"]) {
      expect(reducedParameterList([leak]), leak).toBeUndefined();
      expect(isReducedParameterList(`(${leak})`), leak).toBe(false);
    }
    const long = Array.from({ length: 60 }, () => "Dictionary<string,int>");
    expect(reducedParameterList(long)).toBeUndefined();
    expect(isReducedParameterList("x".repeat(MAX_REDUCED_PARAMETERS + 1))).toBe(false);
    expect(isReducedParameterList("")).toBe(false);
    expect(isReducedParameterList("<T>(ref int,const char*[],(A|B)[],{},...string?)")).toBe(true);
    // A dot stands only in the three of a variable tail. A qualified name spells a folder with other separators,
    // so a reader that hands one on gets no list, whichever reader it is.
    for (const qualified of ["com.acme.zzleftout.Canary", "List<Acme.Canary>", "Stripe.Customer", "a.b", "x..", "String....", ".", "crate.zzleftout.canary"]) {
      expect(reducedParameterList([qualified]), qualified).toBeUndefined();
      expect(isReducedParameterList(`(${qualified})`), qualified).toBe(false);
    }
    for (const tail of ["(String...)", "(...)", "(int,...)", "(...Record[])", "(String...,int...)"]) expect(isReducedParameterList(tail), tail).toBe(true);
  });
});

describe("the addresses of a file's rows", () => {
  const own = (rows: GraphSymbol[]): Array<string | undefined> => { const made = rowAddresses(rows); return rows.map((each) => made.own.get(each)); };

  it("is the name alone where no other row has it, with its case", () => {
    expect(own([row("Post"), row("Get")])).toEqual(["Post", "Get"]);
    // `Main` and `main` are two names, though their headings were numbered as one.
    expect(own([row("Main (function overload 1)", "function"), row("main (function overload 2)", "function")])).toEqual(["Main", "main"]);
  });

  it("adds the kind, then what holds the row, then its opening, then its parameters, each only where it differs", () => {
    expect(own([row("Widget (interface)", "interface"), row("Widget (const)", "const")])).toEqual(["Widget~interface", "Widget~const"]);
    expect(own([
      row("OrderId (property overload 1)", "property", { owner: "Order" }),
      row("OrderId (property overload 2)", "property", { owner: "OrderDetail" })
    ])).toEqual(["Order.OrderId", "OrderDetail.OrderId"]);
    expect(own([
      row("Post (method overload 1)", "method", { owner: "Payments", reducedParameters: "(PaymentRequest)", openings: [{ name: "POST api/payments", kind: "route" }] }),
      row("Post (method overload 2)", "method", { owner: "Payments", reducedParameters: "(PaymentRequest)", openings: [{ name: "POST api/v2/payments", kind: "route" }] })
    ])).toEqual(["Post@POST api/payments", "Post@POST api/v2/payments"]);
    expect(own([
      row("Get (method overload 1)", "method", { owner: "A", reducedParameters: "(int)" }),
      row("Get (method overload 2)", "method", { owner: "A", reducedParameters: "<T>(string)" }),
      row("Get (method overload 3)", "method", { owner: "B", reducedParameters: "(int)" }),
      row("Get (method overload 4)", "method", { owner: "B", reducedParameters: "(string)" })
    ])).toEqual(["A.Get(int)", "A.Get<T>(string)", "B.Get(int)", "B.Get(string)"]);
    // A class and its two constructors: the kind tells the class apart, the parameters the constructors.
    expect(own([
      row("Order (class)", "class"),
      row("Order (constructor overload 1)", "constructor", { owner: "Order", reducedParameters: "()" }),
      row("Order (constructor overload 2)", "constructor", { owner: "Order", reducedParameters: "(int)" })
    ])).toEqual(["Order~class", "Order~constructor()", "Order~constructor(int)"]);
  });

  it("writes the empty form for the one row that lacks what tells the others apart, so the bare name stays the group's", () => {
    expect(own([row("Store (class overload 1)", "class"), row("Store (class overload 2)", "class", { reducedParameters: "<T>" })])).toEqual(["Store<>", "Store<T>"]);
    expect(own([row("Find (function overload 1)", "function"), row("Find (function overload 2)", "function", { owner: "Invoke-Search" })])).toEqual([".Find", "Invoke-Search.Find"]);
  });

  it("gives no address to rows nothing separates, and says which", () => {
    const twice = [row("dbo.Make (procedure overload 1)", "procedure"), row("dbo.Make (procedure overload 2)", "procedure"), row("dbo.Other", "procedure")];
    expect(own(twice)).toEqual([undefined, undefined, "dbo.Other"]);
    expect(rowsWithoutAddress(file("db/setup.sql", twice))).toEqual(twice.slice(0, 2));
    expect(addressOfRow(file("db/setup.sql", twice), twice[2])).toEqual({ kind: "row", path: "db/setup.sql", row: "dbo.Other" });
  });

  it("names the same row by the same address whatever is added above it and whatever the order", () => {
    // Each overload is known here by its doc comment, as the contract's fixture knows it.
    const said = (comment: string, reducedParameters: string, position: number): GraphSymbol =>
      ({ ...row(`Get (method overload ${position})`, "method", { owner: "Orders", reducedParameters }), sections: [{ title: "Summary", body: [comment] }] });
    const addressesBy = (rows: GraphSymbol[]): Record<string, string | undefined> => {
      const made = rowAddresses(rows);
      return Object.fromEntries(rows.map((each) => [each.sections[0].body[0], made.own.get(each)]));
    };
    const before = addressesBy([said("by number", "(int)", 1), said("by name", "(string)", 2)]);
    const reordered = addressesBy([said("by name", "(string)", 1), said("by number", "(int)", 2)]);
    const added = addressesBy([said("by both", "(int,string)", 1), said("by number", "(int)", 2), said("by name", "(string)", 3)]);
    expect(before).toEqual({ "by number": "Get(int)", "by name": "Get(string)" });
    expect(reordered).toEqual(before);
    expect(added).toMatchObject(before);
  });

  it("writes more of a row's own qualifiers where its name reads as another row's qualified spelling", () => {
    const rows = [row("Order.Get", "section"), row("Get", "method", { owner: "Order" }), row("Get", "method", { owner: "Line" }), row("Total(int)", "section"), row("Total", "method", { reducedParameters: "(int)" }), row("Total", "method", { reducedParameters: "(string)" })];
    const { own, named } = rowAddresses(rows);
    expect(rows.map((each) => own.get(each))).toEqual(["Order.Get~section", "Order.Get~method", "Line.Get", "Total(int)~section", "Total~method(int)", "Total(string)"]);
    // The shared text names both rows it could be read as, never one of them.
    expect(named.get("Order.Get")).toEqual([rows[0], rows[1]]);
    expect(named.get("Total(int)")).toEqual([rows[3], rows[4]]);
    for (const each of rows) expect(named.get(own.get(each)!)).toEqual([each]);
  });
});

describe("what an address means in a scan", () => {
  const orders = file("src/Orders.cs", [
    row("Order (class)", "class", { slug: "symbol-order-class" }),
    row("Order (constructor)", "constructor", { owner: "Order", reducedParameters: "()", slug: "symbol-order-constructor" }),
    row("Get (method overload 1)", "method", { owner: "Orders", reducedParameters: "(int)", slug: "symbol-get-method-overload-1" }),
    row("Get (method overload 2)", "method", { owner: "Orders", reducedParameters: "(string)", slug: "symbol-get-method-overload-2" }),
    row("Total", "property", { slug: "symbol-total" })
  ]);
  const files: Record<string, Pick<GraphFile, "codePath" | "symbols">> = Object.assign(Object.create(null) as Record<string, never>, {
    "src/Orders.cs": orders,
    "src/util/text.ts": file("src/util/text.ts", [row("trim", "function")]),
    "README.md": file("README.md", [])
  });
  const ground = { files, board: { system: new Set(["gateway"]), door: new Set(["gateway.POST api/payments"]) } };
  const resolve = (text: string) => resolveAddress(ground, read(text));

  it("is one thing: a file, a folder with its files, a row with the address that names it alone", () => {
    expect(resolve("src/Orders.cs")).toEqual({ outcome: "one", thing: { kind: "file", path: "src/Orders.cs" } });
    expect(resolve("src/")).toEqual({ outcome: "one", thing: { kind: "folder", path: "src", files: ["src/Orders.cs", "src/util/text.ts"] } });
    expect(resolve(".")).toMatchObject({ outcome: "one", thing: { kind: "folder", path: "", files: ["README.md", "src/Orders.cs", "src/util/text.ts"] } });
    expect(resolve("src/Orders.cs#Total")).toEqual({ outcome: "one", thing: { kind: "row", path: "src/Orders.cs", row: orders.symbols[4], address: { kind: "row", path: "src/Orders.cs", row: "Total" } } });
    expect(resolve("src/Orders.cs#Get(string)")).toMatchObject({ outcome: "one", thing: { row: orders.symbols[3], address: { row: "Get(string)" } } });
    // Written with more than it needs, it is still the one row.
    expect(resolve("src/Orders.cs#Orders.Get~method(int)")).toMatchObject({ outcome: "one", thing: { row: orders.symbols[2], address: { row: "Get(int)" } } });
    expect(resolve("src/Orders.cs#Total~property")).toMatchObject({ outcome: "one", thing: { row: orders.symbols[4] } });
    expect(resolve("system:gateway")).toEqual({ outcome: "one", thing: { kind: "system", name: "gateway" } });
    expect(resolve("door:gateway.POST api/payments")).toEqual({ outcome: "one", thing: { kind: "door", name: "gateway.POST api/payments" } });
  });

  it("is several candidates where a name is shared, never the first", () => {
    const shared = resolve("src/Orders.cs#Get");
    expect(shared.outcome).toBe("several");
    expect(shared.outcome === "several" && shared.candidates.map((thing) => thing.kind === "row" && thing.address?.kind === "row" && thing.address.row)).toEqual(["Get(int)", "Get(string)"]);
    const named = resolve("src/Orders.cs#Order");
    expect(named.outcome === "several" && named.candidates.map((thing) => thing.kind === "row" && thing.address?.kind === "row" && thing.address.row)).toEqual(["Order~class", "Order~constructor"]);
    // A lone Post that gains a second: the address that named the one now offers both.
    const lone = file("src/Payments.cs", [row("Post", "method", { reducedParameters: "(int)" })]);
    expect(resolveAddress({ files: { "src/Payments.cs": lone } }, read("src/Payments.cs#Post"))).toMatchObject({ outcome: "one" });
    const two = file("src/Payments.cs", [row("Post (method overload 1)", "method", { reducedParameters: "(int)" }), row("Post (method overload 2)", "method", { reducedParameters: "(string)" })]);
    expect(resolveAddress({ files: { "src/Payments.cs": two } }, read("src/Payments.cs#Post"))).toMatchObject({ outcome: "several", candidates: [{}, {}] });
  });

  it("is not in this scan for a file, folder, row or board name the scan does not hold, a table's own members among them", () => {
    for (const text of ["src/Missing.cs", "src/Missing.cs#Get", "src/Orders.cs#Missing", "src/Orders.cs#Get(bool)", "lib/", "system:hub", "region:north", "__proto__", "constructor", "toString", "constructor#x"]) {
      expect(resolve(text), text).toEqual({ outcome: "not in this scan" });
    }
    expect(resolveAddress({ files: { "a.ts": file("a.ts", []) } }, read("constructor"))).toEqual({ outcome: "not in this scan" });
  });

  it("is not known at this precision for a row asked of a picture that kept only files", () => {
    const past = { paths: new Set(["src/Orders.cs"]) };
    expect(resolveAddress(past, read("src/Orders.cs"))).toEqual({ outcome: "one", thing: { kind: "file", path: "src/Orders.cs" } });
    expect(resolveAddress(past, read("src/Orders.cs#Get(int)"))).toEqual({ outcome: "not known at this precision", path: "src/Orders.cs" });
    expect(resolveAddress(past, read("src/Gone.cs#Get"))).toEqual({ outcome: "not in this scan" });
    expect(resolveAddress(past, read("src/"))).toMatchObject({ outcome: "one", thing: { kind: "folder", files: ["src/Orders.cs"] } });
  });

  it("takes a row's exact heading or anchor as this scan's own handle for it", () => {
    expect(resolve("src/Orders.cs#Get (method overload 2)")).toMatchObject({ outcome: "one", thing: { row: orders.symbols[3], address: { row: "Get(string)" } } });
    expect(resolve("src/Orders.cs#symbol-order-class")).toMatchObject({ outcome: "one", thing: { row: orders.symbols[0], address: { row: "Order~class" } } });
    // A handle is asked only of a text that spells no row: a row named as another row's anchor reads keeps its own address.
    const twice = file("src/run.ts", [row("run", "function", { slug: "symbol-run" }), row("symbol-run", "function", { slug: "symbol-symbol-run" })]);
    expect(resolveAddress({ files: { "src/run.ts": twice } }, read("src/run.ts#symbol-run"))).toMatchObject({ outcome: "one", thing: { row: twice.symbols[1] } });
    expect(resolveAddress({ files: { "src/run.ts": twice } }, read("src/run.ts#symbol-symbol-run"))).toMatchObject({ outcome: "one", thing: { row: twice.symbols[1] } });
    expect(resolveAddress({ files: { "src/run.ts": twice } }, read("src/run.ts#run"))).toMatchObject({ outcome: "one", thing: { row: twice.symbols[0] } });
  });

  it("is one thing for a file's internals, and not known at this precision where only files were kept", () => {
    expect(resolve("internals:src/Orders.cs")).toEqual({ outcome: "one", thing: { kind: "internals", path: "src/Orders.cs" } });
    expect(resolve("internals:src/Missing.cs")).toEqual({ outcome: "not in this scan" });
    expect(resolve("internals:constructor")).toEqual({ outcome: "not in this scan" });
    const past = { paths: new Set(["src/Orders.cs"]) };
    expect(resolveAddress(past, read("internals:src/Orders.cs"))).toEqual({ outcome: "not known at this precision", path: "src/Orders.cs" });
    expect(resolveAddress(past, read("internals:src/Gone.cs"))).toEqual({ outcome: "not in this scan" });
  });

  it("takes no heading and no anchor from a link, since both hold a position", () => {
    const asked = (text: string, asking?: "typed" | "link") => resolveAddress(ground, read(text), asking).outcome;
    // An address resolves the same whoever asks.
    for (const text of ["src/Orders.cs", "src/", "src/Orders.cs#Get(string)", "src/Orders.cs#Order~class", "src/Orders.cs#Total", "internals:src/Orders.cs", "system:gateway"]) {
      expect(asked(text, "link"), text).toBe("one");
      expect(asked(text), text).toBe("one");
    }
    expect(asked("src/Orders.cs#Get", "link")).toBe("several");
    // The heading and the anchor of the second overload: a person typing may use them, a link may not.
    for (const handle of ["src/Orders.cs#Get (method overload 2)", "src/Orders.cs#symbol-get-method-overload-2", "src/Orders.cs#symbol-total"]) {
      expect(asked(handle), handle).toBe("one");
      expect(asked(handle, "link"), handle).toBe("not in this scan");
    }
    // With its case, as everywhere: a link never finds `total` for `Total`.
    expect(asked("src/Orders.cs#total", "link")).toBe("not in this scan");
  });

  it("resolves rows that keep only a name, an anchor and a kind, as a history's rows at a commit do", () => {
    interface PastRow { name: string; slug: string; kind: string; flags: string[] }
    const rows: PastRow[] = [
      { name: "Widget (interface)", slug: "symbol-widget-interface", kind: "interface", flags: [] },
      { name: "Widget (function)", slug: "symbol-widget-function", kind: "function", flags: [] },
      { name: "Get (method overload 1)", slug: "symbol-get-method-overload-1", kind: "method", flags: [] },
      { name: "Get (method overload 2)", slug: "symbol-get-method-overload-2", kind: "method", flags: [] },
      { name: "alpha", slug: "symbol-alpha", kind: "function", flags: [] }
    ];
    const past = { files: { "src/a.ts": { codePath: "src/a.ts", symbols: rows } } };
    const found = resolveAddress(past, read("src/a.ts#Widget~function"));
    // The row comes back as the caller's own kind of row, not as a scan's.
    expect(found.outcome === "one" && found.thing.kind === "row" && found.thing.row.slug).toBe("symbol-widget-function");
    expect(resolveAddress(past, read("src/a.ts#alpha"))).toMatchObject({ outcome: "one", thing: { row: rows[4], address: { row: "alpha" } } });
    // That moment keeps nothing that tells the two overloads apart: a name with parameter types names neither.
    expect(resolveAddress(past, read("src/a.ts#Get"))).toMatchObject({ outcome: "several", candidates: [{ row: rows[2] }, { row: rows[3] }] });
    expect(resolveAddress(past, read("src/a.ts#Get(string)"))).toEqual({ outcome: "not in this scan" });
    expect(rowsWithoutAddress(past.files["src/a.ts"])).toEqual([rows[2], rows[3]]);
    expect(addressOfRow(past.files["src/a.ts"], rows[0])).toEqual({ kind: "row", path: "src/a.ts", row: "Widget~interface" });
  });

  it("brings every row's own address back to that row alone", () => {
    for (const held of [orders, file("src/run.ts", [row("run", "function", { slug: "symbol-run" }), row("symbol-run", "function", { slug: "symbol-symbol-run" }), row("Get (method)", "section", { slug: "symbol-get-method" }), row("Get (method)", "method", { slug: "symbol-get-method-1" }), row("Get (property)", "property", { slug: "symbol-get-property" })])]) {
      for (const symbol of held.symbols) {
        const address = addressOfRow(held, symbol);
        if (!address) continue;
        expect(resolveAddress({ files: { [held.codePath]: held } }, read(formatAddress(address))), formatAddress(address)).toMatchObject({ outcome: "one", thing: { row: symbol } });
      }
    }
  });
});
