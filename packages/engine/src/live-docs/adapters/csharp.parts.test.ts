/** What a C# type and a method are said to be made of, and where each type in them leads. */
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { SymbolPart } from "../coreTypes";
import { csharpAdapter } from "./csharp";

let workspaceRoot: string;
beforeEach(async () => {
  workspaceRoot = await fs.mkdtemp(path.join(os.tmpdir(), "csharp-parts-"));
});
afterEach(async () => {
  await fs.rm(workspaceRoot, { recursive: true, force: true });
});

/** A part as one line: `=> file` for a type another file declares, `=> here` for one of this file's own, `#` where the part is a symbol too. */
function lines(parts: readonly SymbolPart[] | undefined, indent = ""): string[] {
  return (parts ?? []).flatMap((part) => {
    const leads = (part.references ?? []).flatMap((reference) => (reference.binding?.kind === "import" ? [reference.binding.specifier] : reference.binding ? [] : ["here"]));
    return [
      `${indent}${part.role ? `${part.role} ` : ""}${part.name}${part.optional ? "?" : ""}${part.type === undefined ? "" : `: ${part.type}`}${part.many ? " many" : ""}${leads.length ? ` => ${leads.join(" ")}` : ""}${part.symbol ? " #" : ""}${part.summary ? ` "${part.summary}"` : ""}`,
      ...lines(part.parts, `${indent}  `)
    ];
  });
}

async function partsOf(files: Record<string, string>, file: string): Promise<Record<string, string[]>> {
  for (const [name, source] of Object.entries(files)) await fs.writeFile(path.join(workspaceRoot, name), source);
  const result = await csharpAdapter.analyze({ absolutePath: path.join(workspaceRoot, file), workspaceRoot, fileIndex: new Set(Object.keys(files)) });
  return Object.fromEntries((result?.symbols ?? []).filter((symbol) => symbol.parts).map((symbol) => [`${symbol.kind} ${symbol.name}`, lines(symbol.parts)]));
}

describe("what a C# symbol is made of", () => {
  it("lists a payment's fields with their types, each leading to the file that declares it", async () => {
    const parts = await partsOf({
      "Payment.cs": `namespace Pay;
/// <summary>A payment.</summary>
public class Payment {
  /// <summary>Who pays.</summary>
  public Customer Payer { get; set; }
  public decimal? Amount { get; init; }
  public List<Line> Lines { get; } = new();
  public Dictionary<string, Line[]> ByCode;
  public Nullable<DateTime> Paid { get; set; }
  public (int Id, Customer Who) Pair;
  public Status State { get; set; }
  private string secret = "hunter2";
  public string this[string key] => "";
  public enum Status { /* first */ New,
    /// <summary>The money came.</summary>
    Paid = 7 }
}`,
      "Customer.cs": "namespace Pay; public class Customer { public string Name; }",
      "Line.cs": "namespace Pay; public record Line(string Code, int Count = 1);"
    }, "Payment.cs");
    expect(parts["class Payment"]).toEqual([
      "Payer: Customer => Customer.cs # \"Who pays.\"",
      "Amount?: decimal #",
      "Lines: List<Line> many => Line.cs #",
      "ByCode: Dictionary<string,Line[]> many => Line.cs #",
      "Paid?: DateTime #",
      "Pair: (int,Customer) #",
      "  Id: int",
      "  Who: Customer => Customer.cs",
      "State: Status => here #",
      "[key]: string many",
      "Status #"
    ]);
    expect(parts["enum Status"]).toEqual(["choice New", "choice Paid \"The money came.\""]);
    expect(JSON.stringify(parts)).not.toContain("hunter2");
  });

  it("says what a method takes and gives on the method's own symbol, and names the method on its class", async () => {
    const parts = await partsOf({
      "Hub.cs": `public interface IHub {
  /// <summary>Posts it.</summary>
  /// <param name="request">What to post.</param>
  /// <returns>What came of it.</returns>
  Task<Result> Post(Request request, bool dry = false, params string[] tags);
  bool TryGet(string id, out Result result);
  Task Close();
}`,
      "Types.cs": "public class Request { } public record struct Result(int Code);"
    }, "Hub.cs");
    expect(parts).toEqual({
      "interface IHub": ["does Post # \"Posts it.\"", "does TryGet #", "does Close #"],
      "method Post": ["takes request: Request => Types.cs \"What to post.\"", "takes dry?: bool", "takes tags?: string[] many", "gives : Task<Result> => Types.cs \"What came of it.\""],
      "method TryGet": ["takes id: string", "gives result: Result => Types.cs", "gives : bool"]
    });
  });

  it("takes a record's parameters for its fields, a class's for what it is made with, and a delegate for what it takes and gives", async () => {
    const parts = await partsOf({
      "A.cs": `public record Line(string Code, int Count = 1) { public bool Free { get; } }
public class Clerk(ILog log) { public void Run() { } }
public delegate bool Check(Line line);`
    }, "A.cs");
    expect(parts["record Line"]).toEqual(["Code: string", "Count?: int", "Free: bool #"]);
    expect(parts["class Clerk"]).toEqual(["takes log: ILog", "does Run #"]);
    expect(parts["delegate Check"]).toEqual(["takes line: Line => here", "gives : bool"]);
  });

  it("takes the workspace's own type under a collection's name for that type, not for many", async () => {
    const parts = await partsOf({ "A.cs": "public class Table<T> { public T Only; } public class Hall { public Table<string> One; public Queue<string> Line; }" }, "A.cs");
    expect(parts["class Hall"]).toEqual(["One: Table<string> => here #", "Line: Queue<string> many #"]);
  });
});
