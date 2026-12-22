/**
 * `inspect --made-of` over a scan the shipped generator writes: one order followed from TypeScript, C#, SQL and JSON
 * through the files that declare it to its last plain types, as text and as JSON, and what the command refuses.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { generateLiveDocs } from "../../../packages/generator/src/generator";

const repository = path.resolve(__dirname, "../../..");
const FILES: Record<string, string> = {
  "web/order.ts": [
    "import type { Money } from \"./money\";",
    "/** What a customer asked for. */",
    "export interface Order { id: number; lines: Line[]; state: \"open\" | \"paid\"; total?: Money }",
    "export interface Line { product: string; price: Money; order: Order }"
  ].join("\n"),
  "web/money.ts": "export interface Money { amount: number; currency: string }",
  "api/Order.cs": "namespace Shop;\npublic class Order { public int Id { get; set; } public List<Line> Lines { get; set; } }",
  "api/Line.cs": "namespace Shop;\npublic class Line { public string Product { get; set; } public decimal Price { get; set; } }",
  "db/Orders.sql": "CREATE TABLE dbo.Orders (Id INT NOT NULL, Total DECIMAL(18, 2) NULL);",
  "db/Lines.sql": "CREATE TABLE dbo.Lines (OrderId INT NOT NULL REFERENCES dbo.Orders (Id), Product NVARCHAR(50) NOT NULL);",
  "samples/orders.json": "[{ \"id\": 1, \"secret-note\": \"never shown\" }, { \"id\": 2, \"paid\": true }]"
};
let workspace = "";

const inspect = (...args: string[]): { status: number | null; stdout: string; stderr: string } =>
  spawnSync(process.execPath, [path.join(repository, "node_modules/tsx/dist/cli.mjs"), "--tsconfig", path.join(repository, "tsconfig.base.json"), path.join(repository, "scripts/live-documentation/inspect.ts"), "--workspace", workspace, ...args], { cwd: workspace, encoding: "utf8" });

beforeAll(async () => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "made-of-"));
  for (const [file, text] of Object.entries(FILES)) {
    fs.mkdirSync(path.join(workspace, path.dirname(file)), { recursive: true });
    fs.writeFileSync(path.join(workspace, file), text, "utf8");
  }
  await generateLiveDocs({ workspaceRoot: workspace, logger: { info() {}, warn() {}, error(message) { throw new Error(message); } } });
});

afterAll(() => fs.rmSync(workspace, { recursive: true, force: true }));

describe("inspect --made-of", () => {
  it("follows a symbol to its last plain types in each language, and shows no value", () => {
    const order = inspect("--made-of", "web/order.ts#Order");
    expect(order.stderr).toBe("");
    expect(order.stdout.trimEnd().split("\n")).toEqual([
      "web/order.ts#Order (interface)",
      "  id: number",
      "  lines: Line[] (many)  [web/order.ts#Line]",
      "    product: string",
      "    price: Money  [web/money.ts#Money, listed once in this answer]",
      "    order: Order  [web/order.ts#Order, listed once in this answer]",
      "  state: string",
      "    = open",
      "    = paid",
      "  total?: Money  [web/money.ts#Money]",
      "    amount: number",
      "    currency: string"
    ]);
    expect(inspect("--made-of", "api/Order.cs#Order").stdout.trimEnd().split("\n")).toEqual([
      "api/Order.cs#Order (class)",
      "  Id: int",
      "  Lines: List<Line> (many)  [api/Line.cs#Line]",
      "    Product: string",
      "    Price: decimal"
    ]);
    expect(inspect("--made-of", "db/Lines.sql").stdout.trimEnd().split("\n")).toEqual([
      "db/Lines.sql#dbo.Lines (table)",
      "  OrderId: INT  [db/Orders.sql#dbo.Orders]",
      "    Id: INT",
      "    Total?: DECIMAL(18,2)",
      "  Product: NVARCHAR(50)"
    ]);
    const json = inspect("--made-of", "samples/orders.json");
    expect(json.stdout.trimEnd().split("\n")).toEqual(["samples/orders.json#[] (list)", "  {}[] (many)", "    id: number", "    secret-note?: string", "    paid?: boolean"]);
  });

  it("gives the same as JSON, stops at --max-depth, and says so", () => {
    const answer = JSON.parse(inspect("--made-of", "web/order.ts#Order", "--max-depth", "1", "--json").stdout);
    expect(answer.kind).toBe("made-of");
    expect(answer.symbols).toHaveLength(1);
    expect(answer.symbols[0]).toMatchObject({ address: "web/order.ts#Order", symbolKind: "interface" });
    expect(answer.symbols[0].parts[1]).toMatchObject({ name: "lines", type: "Line[]", many: true, leadsTo: [{ address: "web/order.ts#Line", seen: "deeper" }] });
    expect(answer.symbols[0].parts[2]).toEqual({ name: "state", type: "string", parts: [{ name: "open", role: "choice" }, { name: "paid", role: "choice" }] });
  });

  it("refuses a directory, a name the scan does not hold, and the options of another question", () => {
    for (const [args, words] of [
      [["--made-of", "web/"], /takes a symbol \(path#Symbol\) or a file; web\/ names a directory/u],
      [["--made-of", "web/nowhere.ts"], /Unable to resolve --made-of 'web\/nowhere.ts'|nowhere/u],
      [["--made-of", "web/order.ts", "--from", "web/money.ts"], /--made-of lists what one symbol is made of/u]
    ] as [string[], RegExp][]) {
      const refused = inspect(...args);
      expect(refused.status, args.join(" ")).toBe(1);
      expect(refused.stderr).toMatch(words);
      expect(refused.stdout).toBe("");
    }
  });
});
