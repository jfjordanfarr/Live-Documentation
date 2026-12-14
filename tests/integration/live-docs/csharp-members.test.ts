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

function workspace(files: Record<string, string>): void {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "receiver-"));
  for (const [file, source] of Object.entries(files)) fs.writeFileSync(path.join(root, file), source);
}

const settings = {
  "Config.cs": "namespace Features { public class Config { public static bool Active => true; } }",
  "Other.cs": "namespace Options { public class Config { public bool Active => false; } }"
};

it("checks an inherited property's type in its declaring file before accepting the same spelling as a static receiver", async () => {
  workspace({
    ...settings,
    "Base.cs": `using Features; public class Base { protected Config Config { get; } }`,
    "OtherBase.cs": `using Options; public class OtherBase { protected Config Config { get; } }`,
    "Reader.cs": `using Features; public class Reader : Base { public bool Run() => Config.Active; }`,
    "OtherReader.cs": `using Features; public class OtherReader : OtherBase { public bool Run() => Config.Active; }`,
    "Blocks.cs": `namespace Shared { using Features; public class Parent { protected Config Config { get; } } }
namespace Shared { using Options; public class Different { protected Config Config { get; } } }
namespace Shared { public class Unknown { protected Config Config { get; } } }
namespace Shared { using Config = Options.Config; public class Renamed { protected Config Config { get; } } }`,
    "Child.cs": `using Features;
public class Child : Shared.Parent { public bool Read() => Config.Active; }
public class NotChild : Shared.Different { public bool Wrong() => Config.Active; }
public class Missing : Shared.Unknown { public bool Bad() => Config.Active; }
public class Alternate : Shared.Renamed { public bool Alias() => Config.Active; }`
  });
  const { between } = await scan();
  expect(between("OtherReader.cs", "Config.cs")).toEqual([]);
  expect.soft(between("Reader.cs", "Config.cs")).toEqual([["Run", "Active"]]);
  // Roslyn binds only Read to the static property. Each repeated namespace has its own imports and aliases.
  expect(between("Child.cs", "Config.cs")).toEqual([["Read", "Active"]]);
  expect(between("Child.cs", "Other.cs")).toEqual([]);
});

it("allows an alias to use enclosing imports without borrowing sibling directives or overriding global::", async () => {
  workspace({
    ...settings,
    "Outer.cs": `using Features; namespace Test; using Defaults = Config; public class Outer { public bool Run() => Defaults.Active; }`,
    "Same.cs": `namespace App { using Features; using Defaults = Config; public class Same { public bool Run() => Defaults.Active; } }`,
    "Nearby.cs": `namespace Separated { using Features; }
namespace Separated.Test { using Defaults = Config; public class Nearby { public bool Run() => Defaults.Active; } }`,
    "Qualified.cs": `namespace Local { using Features; namespace Inside { using Defaults = global::Config; public class Qualified { public bool Run() => Defaults.Active; } } }`,
    "Closer.cs": `namespace First { using Features; namespace Next { using Defaults = Config; public class Closer { public bool Run() => Defaults.Active; } } }`,
    "Many.cs": `using Features; using Options; namespace Many; using Defaults = Config; public class Both { public bool Run() => Defaults.Active; }`
  });
  const cold = await scan(true);
  const { between, bytes, hits } = await scan(true);
  expect(hits).toBeGreaterThanOrEqual(8);
  expect(bytes).toEqual(cold.bytes);
  for (const file of ["Same.cs", "Nearby.cs", "Qualified.cs", "Many.cs"]) {
    expect(between(file, "Config.cs"), file).toEqual([]);
    expect(between(file, "Other.cs"), file).toEqual([]);
  }
  for (const file of ["Outer.cs", "Closer.cs"]) expect.soft(between(file, "Config.cs"), file).toEqual([["Run", "Active"]]);
});

it("an enclosing alias beats an import, but an alias in the same directive list is invisible", async () => {
  workspace({
    ...settings,
    "Override.cs": `namespace Custom { public class Config { public static bool Active => false; } }`,
    "OuterAlias.cs": `using Features; using Config = Custom.Config;
namespace Local { using Defaults = Config; public class Read { public bool Run() => Defaults.Active; } }`,
    "PeerAlias.cs": `using Features;
namespace Another { using Config = Custom.Config; using Defaults = Config; public class Read { public bool Run() => Defaults.Active; } }`
  });
  const { between } = await scan();
  expect(between("PeerAlias.cs", "Override.cs")).toEqual([]);
  expect(between("PeerAlias.cs", "Config.cs")).toEqual([["Run", "Active"]]);
  expect.soft(between("OuterAlias.cs", "Config.cs")).toEqual([]);
  expect(between("OuterAlias.cs", "Override.cs")).toEqual([["Run", "Active"]]);
});

it("keeps the two Plan aliases in Bitwarden's IPricingClient signatures distinct", async () => {
  workspace({
    "Store.cs": `namespace Bit.Core.Models.StaticStore; public abstract record Plan;`,
    "Premium.cs": `namespace Bit.Core.Billing.Pricing.Premium; public class Plan { }`,
    "IPricingClient.cs": `using Bit.Core.Models.StaticStore;
namespace Bit.Core.Billing.Pricing;
using OrganizationPlan = Plan;
using PremiumPlan = Premium.Plan;
public interface IPricingClient {
    Task<OrganizationPlan> GetPlanOrThrow();
    Task<PremiumPlan> GetAvailablePremiumPlan();
}`
  });
  const { between } = await scan();
  expect(between("IPricingClient.cs", "Premium.cs")).toEqual([[undefined, "Plan"], ["GetAvailablePremiumPlan", "Plan"]]);
  expect(between("IPricingClient.cs", "Store.cs")).toEqual([[undefined, "Plan"], ["GetPlanOrThrow", "Plan"]]);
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
