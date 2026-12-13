/**
 * A file pair survives moving a settings check from one action to another. The scan must distinguish the two
 * callers. Roslyn bound the seven estate reads before and after the swap (2026-12-13, Research/csharp-members).
 */
import * as fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, expect, it } from "vitest";

import { generateLiveDocs } from "@live-documentation/generator/generator";
import { graphOf, readScan } from "@live-documentation/stored-form";

import { explorerGraphOf } from "../../../packages/explorer/src/shared/graph";
import { copyFixture } from "../../../scripts/oracle/fixture";

const estate = path.resolve(__dirname, "../programs/csharp/estate");
let root: string;
afterEach(() => {
  fs.rmSync(root, { recursive: true, force: true });
});

async function scan(cache = false) {
  const result = await generateLiveDocs({ workspaceRoot: root, cache, logger: { info() {}, warn() {}, error() {} } });
  expect(result.failed).toEqual([]);
  const decoded = await readScan(result.storedFormBytes);
  if (!decoded.ok) throw new Error(decoded.reason);
  const { links } = explorerGraphOf(graphOf(decoded.value));
  const between = (from: string, to: string) => links.filter(link => link.source === from && link.target === to)
    .map(link => [link.sourceSymbol, link.targetSymbol]).sort();
  return { between, bytes: result.storedFormBytes, hits: result.cacheStats?.hits };
}

it("follows the payment check from Post to Get without changing Page_Load or the four Gateway reads", async () => {
  root = copyFixture(estate, "payments-");
  const controller = "Portal/Controllers/PaymentsController.cs";
  const globals = "Portal/App_Code/Globals.cs";
  const file = path.join(root, controller);
  const source = fs.readFileSync(file, "utf8");
  const start = source.indexOf("            if (!Globals.PaymentsEnabled)");
  const post = source.indexOf("            PaymentResultModel", start);
  const get = source.indexOf("            PaymentResultModel", post + 1);
  expect(start >= 0 && start < post && post < get).toBe(true);

  // Exchange the check with blank lines, keeping both declaration lines and the file's size fixed.
  const check = source.slice(start, post);
  const space = check.replace(/[^\r\n]/gu, "");
  fs.writeFileSync(file, source.slice(0, get) + space + source.slice(get));
  const before = await scan();
  fs.writeFileSync(file, source.slice(0, start) + space + source.slice(post, get) + check + source.slice(get));
  const after = await scan();
  for (const [result, caller] of [[before, "Post"], [after, "Get"]] as const) {
    // A field initializer still names Globals.GatewayBaseUrl outside either method.
    expect(result.between(controller, globals)).toEqual([[undefined, "Globals"], [caller, "PaymentsEnabled"]]);
    expect(result.between("Portal/Pages/Default.aspx.cs", globals)).toEqual([
      ["Page_Load", "GatewayBaseUrl"], ["Page_Load", "PaymentsEnabled"]
    ]);
    expect(result.between("Gateway/Controllers/PaymentsController.cs", "Gateway/GatewaySettings.cs")).toEqual([
      ["Get", "Environment"], ["Get", "Workload"], ["Post", "Environment"], ["Post", "Workload"]
    ]);
  }
  expect(before.bytes).not.toEqual(after.bytes);
});

it("keeps same-line overloads distinct and only attributes direct reads in their own method body", async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "member-"));
  fs.writeFileSync(path.join(root, "Switch.cs"), `public static class Switch {
    public static bool Enabled { get; set; }
    public static bool Locked => false;
    public static bool SetOnly { set {} }
    public static bool Field;
}
`);
  fs.writeFileSync(path.join(root, "Reader.cs"), `using Alias = Switch;
class Reader {
    public bool Read() => Switch.Enabled; public bool Read(int id) => Switch.Locked;
    internal bool Again() => Alias.Enabled && Switch.Enabled;
    public void Disable() { Switch.Enabled = false; }
    public string Name() => nameof(Switch.Enabled);
    public bool Missing() => Unknown.Enabled;
    public bool Nested() { bool Local() => Switch.Enabled; return Local(); }
    public void Deferred() { System.Func<bool> lambda = () => Switch.Enabled; }
    public bool Shadow(Other Switch) => Switch.Enabled;
    public bool Wrong() => Switch.Field;
    public bool NoGetter() => Switch.SetOnly;
    public bool Generic<Switch>() => Switch.Enabled;
}
class Other { public bool Enabled { get; set; } }
`);
  fs.writeFileSync(path.join(root, "Base.cs"), "class Base { protected Other Switch { get; set; } }");
  fs.writeFileSync(path.join(root, "Inherited.cs"), "class Inherited : Base { public bool Read() => Switch.Enabled; }");
  const { between } = await scan();
  // Roslyn sees four reads, including two of the same property by Again.
  expect(between("Reader.cs", "Switch.cs").filter(([from]) => from)).toEqual([
    ["Again", "Enabled"], ["Read (method overload 1)", "Enabled"], ["Read (method overload 2)", "Locked"]
  ]);
  expect(between("Inherited.cs", "Switch.cs")).toEqual([]);
});

it("never lets a namesake choose the destination of an ambiguous, qualified or hidden setting", async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "receiver-"));
  for (const name of ["Alpha", "Beta", "Local.Alpha"]) {
    fs.writeFileSync(path.join(root, name + ".cs"), `namespace ${name} { public class Config { public static bool Flag => true; } }`);
  }
  fs.writeFileSync(path.join(root, "Thing.cs"), "class Thing { public LocalConfig Config { get; set; } } class LocalConfig { public bool Flag { get; set; } }");
  fs.writeFileSync(path.join(root, "Reader.cs"), `using Alpha;
using Beta;
class Reader {
    public bool Ambiguous() => Config.Flag;
    public bool Qualified() => Alpha.Config.Flag;
    public bool Shadow(Thing @Alpha) => Alpha.Config.Flag;
    public bool Pattern(object value) => value is Alpha.Config.Flag;
    public bool HasType() => typeof(Alpha.Config) != null;
}
`);
  fs.writeFileSync(path.join(root, "Global.cs"), "namespace Local { class Read { public bool Global() => global::Alpha.Config.Flag; } }");
  fs.writeFileSync(path.join(root, "Masked.cs"), `namespace One { using C = Alpha.Config; class Mask { public bool A() => C.Flag; } }
namespace Two { using C = Beta.Config; class Mask { public bool B() => C.Flag; } }`);
  const cold = await scan(true);
  const { between, bytes, hits } = await scan(true);
  expect(hits).toBeGreaterThanOrEqual(7);
  expect(bytes).toEqual(cold.bytes);
  // HasType names Config. Roslyn binds a property only for Qualified here.
  expect(between("Reader.cs", "Alpha.cs")).toEqual([[undefined, "Config"], ["Qualified", "Flag"]]);
  expect(between("Reader.cs", "Beta.cs")).toEqual([]);
  expect(between("Global.cs", "Alpha.cs")).toEqual([["Global", "Flag"]]);
  expect(between("Global.cs", "Local.Alpha.cs")).toEqual([]);
  // A file-wide lookup picked the last alias for both.
  expect(between("Masked.cs", "Alpha.cs")).toEqual([["A", "Flag"]]);
  expect(between("Masked.cs", "Beta.cs")).toEqual([["B", "Flag"]]);
});

it("reads properties named like members of the scanner's own JavaScript objects", async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "names-"));
  const names = ["__proto__", "constructor", "toString"];
  fs.writeFileSync(path.join(root, "Odd.cs"), `class Odd { ${names.map(name => `public static bool ${name} => true;`).join(" ")} }`);
  fs.writeFileSync(path.join(root, "OddUse.cs"), `class OddUse { public bool Read() => ${names.map(name => "Odd." + name).join(" && ")}; }`);
  const { between } = await scan();
  expect(between("OddUse.cs", "Odd.cs")).toEqual(names.map(name => ["Read", name]));
});

it("binds cached uses against the current declaration and keeps a type reference when a getter disappears", async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "cached-member-"));
  const target = path.join(root, "Settings.cs");
  fs.writeFileSync(path.join(root, "Caller.cs"), "class Caller { public bool Read() => Settings.Flag; }");
  fs.writeFileSync(target, "static class Settings { public static bool Flag => true; }");
  const first = await scan(true);
  const warm = await scan(true);
  expect(warm.hits).toBeGreaterThanOrEqual(2);
  expect(warm.bytes).toEqual(first.bytes);
  expect(warm.between("Caller.cs", "Settings.cs")).toEqual([["Read", "Flag"]]);
  fs.writeFileSync(target, "static class Settings { public static bool Flag; }");
  const changed = await scan(true);
  expect(changed.hits).toBeGreaterThanOrEqual(1);
  expect(changed.between("Caller.cs", "Settings.cs")).toEqual([[undefined, "Settings"]]);
  expect(changed.bytes).toEqual((await scan()).bytes);
});
