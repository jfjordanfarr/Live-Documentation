/**
 * How `inspect` finds the file a person names, held to how a person on
 * Windows names one: in any case, with backslashes, or by its doc's path.
 * The cold run of 2026-11-19 found `--from public/Get-DbaDbView.ps1` answered
 * and `--from PUBLIC/get-dbadbview.ps1` refused.
 */
import path from "node:path";
import { describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import type { LiveDocGraph } from "@live-documentation/engine/live-docs/graph";

import { UsageError } from "../cli";
import { addressText, filesOf, readThing, resolveArtifactIdentifier, type Thing } from "./resolve";

const workspaceRoot = path.resolve("/work/dbatools");
const config = normalizeLiveDocumentationConfig({});

/** A graph of the files named, each with its doc under the default root; nothing else of a graph is read here. */
function graphOf(...codePaths: string[]): LiveDocGraph {
  const files = Object.fromEntries(codePaths.map((codePath) => [codePath, { codePath, symbols: [] }]));
  return { files } as unknown as LiveDocGraph;
}

describe("resolveArtifactIdentifier", () => {
  const graph = graphOf("public/Get-DbaDbView.ps1", "private/Stop-Function.ps1", "source/helper.ts");

  it("finds a file by its path as written or with backslashes, and does not strip source/ or .md", () => {
    expect(resolveArtifactIdentifier("public/Get-DbaDbView.ps1", workspaceRoot, config, graph)).toBe("public/Get-DbaDbView.ps1");
    expect(resolveArtifactIdentifier("public\\Get-DbaDbView.ps1", workspaceRoot, config, graph)).toBe("public/Get-DbaDbView.ps1");
    expect(resolveArtifactIdentifier("source/helper.ts", workspaceRoot, config, graph)).toBe("source/helper.ts");
    expect(resolveArtifactIdentifier("source/public/Get-DbaDbView.ps1", workspaceRoot, config, graph)).toBeUndefined();
    expect(resolveArtifactIdentifier("public/Get-DbaDbView.ps1.md", workspaceRoot, config, graph)).toBeUndefined();
  });

  it("finds a file named in another case", () => {
    expect(resolveArtifactIdentifier("PUBLIC/get-dbadbview.ps1", workspaceRoot, config, graph)).toBe("public/Get-DbaDbView.ps1");
    expect(resolveArtifactIdentifier("Private\\STOP-FUNCTION.PS1", workspaceRoot, config, graph)).toBe("private/Stop-Function.ps1");
    graph.files["public/Get-DbaDbView.ps1"].symbols.push(row("Get-DbaDbView", "symbol-get-dbadbview"));
    expect(readThing("public/get-dbadbview.ps1#Get-DbaDbView", workspaceRoot, config, graph)).toMatchObject({ kind: "row", path: "public/Get-DbaDbView.ps1", row: { name: "Get-DbaDbView" } });
  });

  it("prefers the file named exactly, and refuses a name two files answer to in different cases", () => {
    const twins = graphOf("src/Readme.ts", "src/readme.ts");
    expect(resolveArtifactIdentifier("src/readme.ts", workspaceRoot, config, twins)).toBe("src/readme.ts");
    expect(() => resolveArtifactIdentifier("src/README.ts", workspaceRoot, config, twins)).toThrow(UsageError);
    expect(() => resolveArtifactIdentifier("src/README.ts", workspaceRoot, config, twins)).toThrow("src/README.ts names 2 files that differ only in case: src/Readme.ts, src/readme.ts; give one as it is spelled.");
  });

  it("finds nothing for a file the graph does not hold", () => {
    expect(resolveArtifactIdentifier("public/Get-DbaDbViews.ps1", workspaceRoot, config, graph)).toBeUndefined();
  });
});

function row(name: string, slug: string, kind = "function", more: { owner?: string; reducedParameters?: string } = {}) {
  return { name, slug, kind, flags: [], references: [], sections: [], ...more };
}

/** The heading of the row a typed name resolves to; nothing when it is no row. */
const heading = (thing: Thing | undefined): string | undefined => (thing?.kind === "row" ? thing.row.name : undefined);

describe("readThing, for a row named as this scan heads or anchors it", () => {
  const graph = graphOf("src/run.ts");
  graph.files["src/run.ts"].symbols.push(
    row("Gateway.Environment", "symbol-gatewayenvironment"),
    row("Walk (interface)", "symbol-walk-interface"), row("Walk (function)", "symbol-walk-function"),
    row("part", "symbol-part"), row("part", "symbol-part-1"),
    row("run", "symbol-run"), row("Run", "symbol-run-1"), row("symbol-run", "symbol-symbol-run")
  );
  const resolve = (name: string) => heading(readThing(`src/run.ts#${name}`, workspaceRoot, config, graph));

  it("resolves displayed names, stored slugs and unique case variants to a full heading", () => {
    for (const name of ["Gateway.Environment", "symbol-gatewayenvironment", "gateway.environment"]) {
      expect(resolve(name)).toBe("Gateway.Environment");
    }
    expect(resolve("symbol-walk-function")).toBe("Walk (function)");
    expect(resolve("run")).toBe("run");
    expect(resolve("symbol-symbol-run")).toBe("symbol-run");
    expect(resolve("Run")).toBe("Run");
    // A row's name is its address: the row named symbol-run is that row, though the text is also the anchor of the row run.
    expect(resolve("symbol-run")).toBe("symbol-run");
  });

  it("does not guess an overload, a folded name or one of two rows of one name", () => {
    for (const name of ["Walk", "RUN", "part"]) expect(() => resolve(name)).toThrow(UsageError);
    expect(() => resolve("missing")).toThrow(/exposes no symbol missing/u);
  });

  it("takes each of two rows under one heading by its own anchor, since a walk no longer carries a row as its heading", () => {
    const [first, second] = graph.files["src/run.ts"].symbols.filter((symbol) => symbol.name === "part");
    expect(readThing("src/run.ts#symbol-part", workspaceRoot, config, graph)).toMatchObject({ kind: "row", row: first });
    expect(readThing("src/run.ts#symbol-part-1", workspaceRoot, config, graph)).toMatchObject({ kind: "row", row: second });
    // Neither has an address of its own, so each is written as its group's.
    expect(addressText(readThing("src/run.ts#symbol-part-1", workspaceRoot, config, graph)!)).toBe("src/run.ts#part");
  });
});

describe("a row named by its address", () => {
  const graph = graphOf("src/Orders.cs", "docs/C#/it's 100%.md", "docs/C%23/notes.md", "docs/C#/notes.md");
  graph.files["src/Orders.cs"].symbols.push(
    row("Order (class)", "symbol-order-class", "class"),
    row("Order (constructor)", "symbol-order-constructor", "constructor", { owner: "Order", reducedParameters: "()" }),
    row("Get (method overload 1)", "symbol-get-method-overload-1", "method", { owner: "Orders", reducedParameters: "(int)" }),
    row("Get (method overload 2)", "symbol-get-method-overload-2", "method", { owner: "Orders", reducedParameters: "(string)" }),
    row("Get (method overload 3)", "symbol-get-method-overload-3", "method", { owner: "Lines", reducedParameters: "(int)" }),
    row("Sum (function overload 1)", "symbol-sum-function-overload-1"),
    row("Sum (function overload 2)", "symbol-sum-function-overload-2"),
    row("it's 50% off", "symbol-its-50-off", "section")
  );
  graph.files["docs/C#/it's 100%.md"].symbols.push(row("Why", "symbol-why", "section"));
  const end = (typed: string) => readThing(typed, workspaceRoot, config, graph);
  const refusal = (typed: string): string => {
    try {
      end(typed);
    } catch (error) {
      if (error instanceof UsageError) return error.message;
      throw error;
    }
    throw new Error(`${typed} was not refused`);
  };

  it("gives the heading of the one row an address names, whatever its place among the rows of its name", () => {
    expect(heading(end("src/Orders.cs#Get(string)"))).toBe("Get (method overload 2)");
    expect(heading(end("src/Orders.cs#Lines.Get"))).toBe("Get (method overload 3)");
    expect(heading(end("src/Orders.cs#Orders.Get(int)"))).toBe("Get (method overload 1)");
    expect(heading(end("src/Orders.cs#Order~class"))).toBe("Order (class)");
    expect(end("SRC\\orders.cs#Order~constructor")).toMatchObject({ kind: "row", path: "src/Orders.cs", row: { name: "Order (constructor)" }, address: { row: "Order~constructor" } });
    // The heading and the anchor this scan gave a row are still taken, as that scan's own handle.
    expect(heading(end("src/Orders.cs#Get (method overload 3)"))).toBe("Get (method overload 3)");
    expect(heading(end("src/Orders.cs#symbol-get-method-overload-3"))).toBe("Get (method overload 3)");
  });

  it("names back the rows that share what was typed, each by the address that tells it from the others", () => {
    expect(refusal("src/Orders.cs#Get")).toBe("src/Orders.cs exposes 3 symbols named Get: Orders.Get(int), Orders.Get(string), Lines.Get; give one in full, as src/Orders.cs#Orders.Get(int).");
    expect(refusal("src/Orders.cs#Get(int)")).toBe("src/Orders.cs exposes 2 symbols named Get(int): Orders.Get(int), Lines.Get; give one in full, as src/Orders.cs#Orders.Get(int).");
    expect(refusal("src/Orders.cs#Order")).toBe("src/Orders.cs exposes 2 symbols named Order: Order~class, Order~constructor; give one in full, as src/Orders.cs#Order~class.");
    // Rows nothing tells apart have no address: they are named back by this scan's headings.
    expect(refusal("src/Orders.cs#Sum")).toBe("src/Orders.cs exposes 2 symbols named Sum: Sum (function overload 1), Sum (function overload 2); give one in full, as src/Orders.cs#Sum (function overload 1).");
    expect(refusal("src/Orders.cs#Get(bool)")).toMatch(/^src\/Orders\.cs exposes no symbol Get\(bool\); it exposes /u);
  });

  it("reads a name as typed and as a copied address escapes it, and names both where the two differ", () => {
    expect(heading(end("src/Orders.cs#it's 50%25 off"))).toBe("it's 50% off");
    expect(heading(end("src/Orders.cs#it%27s 50%25 off"))).toBe("it's 50% off");
    expect(heading(end("src/Orders.cs#it's 50% off"))).toBe("it's 50% off");
    expect(end("docs/C%23/it%27s 100%25.md#Why")).toMatchObject({ kind: "row", path: "docs/C#/it's 100%.md", row: { name: "Why" } });
    // Here a folder is named `C#` and another `C%23`. An address means what it says, so each has a spelling of its own.
    expect(end("docs/C%23/")).toMatchObject({ kind: "folder", path: "docs/C#" });
    expect(end("docs/C%2523/")).toMatchObject({ kind: "folder", path: "docs/C%23" });
    expect(end("docs/C%23/notes.md")).toEqual({ kind: "file", path: "docs/C#/notes.md" });
    expect(end("docs/C%2523/notes.md")).toEqual({ kind: "file", path: "docs/C%23/notes.md" });
    // A name typed as a person sees it is found as typed where it names nothing as an address.
    const plain = graphOf("docs/C%23/notes.md");
    expect(readThing("docs/C%23/notes.md", workspaceRoot, config, plain)).toEqual({ kind: "file", path: "docs/C%23/notes.md" });
  });
  it("reads a file, a folder and a file's internals, each as the thing it is, with the address that reads back to it", () => {
    expect(end("src/Orders.cs")).toEqual({ kind: "file", path: "src/Orders.cs" });
    expect(end("SRC\\")).toMatchObject({ kind: "folder", path: "src", files: ["src/Orders.cs"] });
    expect(filesOf(end(".")!)).toEqual(["docs/C#/it's 100%.md", "docs/C#/notes.md", "docs/C%23/notes.md", "src/Orders.cs"]);
    expect(end("internals:src/orders.cs")).toEqual({ kind: "internals", path: "src/Orders.cs" });
    expect(end("internals:docs/C%23/notes.md")).toEqual({ kind: "internals", path: "docs/C#/notes.md" });
    expect(refusal("internals:src")).toBe("src/ is a directory; internals: names references the scan cannot assign to a named row in a single file.");
    expect(end("internals:src/Missing.cs")).toBeUndefined();
    for (const typed of ["src/Orders.cs", "src/", ".", "internals:src/Orders.cs", "src/Orders.cs#Orders.Get(string)", "src/Orders.cs#Order~class", "docs/C%23/it%27s 100%25.md#Why", "internals:docs/C%23/it%27s 100%25.md"]) {
      expect(addressText(end(typed)!), typed).toBe(typed);
      expect(end(addressText(end(typed)!)), typed).toEqual(end(typed));
    }
    // A row with no address of its own is written as its group's, the bare name, which names them all.
    expect(addressText(end("src/Orders.cs#Sum (function overload 2)")!)).toBe("src/Orders.cs#Sum");
  });

  it("refuses the retired colon spelling with the spelling to use, and reads nothing else from a colon", () => {
    expect(refusal("src/Orders.cs:Total")).toBe("Use # to name a symbol: 'src/Orders.cs#Total'.");
    expect(refusal("SRC\\orders.cs:Get(string)")).toBe("Use # to name a symbol: 'src/Orders.cs#Get(string)'.");
    expect(refusal("docs/C%23/it%27s 100%25.md:Why")).toBe("Use # to name a symbol: 'docs/C%23/it%27s 100%25.md#Why'.");
    // No file stands before the colon: the name is simply not in the scan, for the caller to say so.
    expect(end("src/Missing.cs:Total")).toBeUndefined();
    expect(end("C:/elsewhere/Orders.cs")).toBeUndefined();
    expect(end("src:Orders")).toBeUndefined();
    // A thing of a board is no file: no command here takes one yet, and it is not read as a file named `door`.
    expect(refusal("door:gateway.POST api/payments")).toBe("door:gateway.POST api/payments names a door of a board; name a file, a directory or a file's symbol.");
    expect(refusal("system:gateway")).toMatch(/names a system of a board/u);
  });

  it("refuses a # with nothing after it, a folder given a row and a row its file does not expose, each with what to do", () => {
    expect(refusal("src/Orders.cs#")).toBe("src/Orders.cs# names no symbol after its #. Use the whole file, src/Orders.cs, or internals:src/Orders.cs for references the scan cannot assign to a named row in this file.");
    expect(refusal("src/#Get")).toBe("src/ is a directory and has no symbol Get; name a file of it.");
    expect(refusal("docs/C%23/notes.md#Why")).toBe("docs/C#/notes.md exposes no symbols. Use the whole file without #Why.");
  });
});
