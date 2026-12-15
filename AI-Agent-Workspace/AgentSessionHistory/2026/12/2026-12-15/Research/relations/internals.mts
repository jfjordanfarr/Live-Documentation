/**
 * Compare C# syntax with the public rows and links in the payment scan, without running the sample.
 * From the repository root, npx tsx <path>/internals.mts dist/Print/Estate.fpk > internals.json
 * Only this fixture. The call counts are counts of grammar nodes. The named checks are manual selections.
 * No name lookup, dispatch, execution order, remote binding, or environment inference.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Node } from "web-tree-sitter";

const local = (path: string) => pathToFileURL(resolve(path)).href;
const { registerNodeGrammars } = await import(local("packages/engine/src/tooling/nodeGrammars.ts"));
const { readTree, unreadLines } = await import(local("packages/engine/src/live-docs/adapters/treeSitter.ts"));
const { readStoredFormGraph } = await import(local("scripts/live-documentation/storedFormCli.ts"));
registerNodeGrammars();
const { graph, scan } = await readStoredFormGraph(process.argv[2]);
const fixture = "tests/integration/programs/csharp/estate/";
const expected = (file: string) => JSON.parse(readFileSync(fixture + "expected/" + file, "utf8"));
const roslyn = expected("csharp-compiler.json");
const scip = expected("compiler-edges.json");
const caller = "Portal/Services/GatewayClient.cs";
const portal = "Portal/Controllers/PaymentsController.cs";
const gateway = "Gateway/Controllers/PaymentsController.cs";
const proxy = "Gateway/Wcf/HubProxy.cs";
const hub = "Hub/PaymentHub.cs";
const routing = "Hub/ServiceRouting.cs";
const probes = new Map([
  [portal, ["gateway.PostPaymentAsync", "gateway.GetPaymentAsync"]],
  [caller, ["Http.PostAsJsonAsync", "Http.GetAsync"]],
  [gateway, ["hub.PostPayment", "hub.GetPayment"]],
  [proxy, ["Call", "hub.PostPayment", "hub.GetPayment", "operation"]],
  [hub, ["Forward", "service.Post", "service.Get", "ServiceRouting.EndpointNameFor", "operation"]],
]);

const field = (node: Node, key: string) => node.childForFieldName(key);
const named = (node: Node) => field(node, "name")?.text ?? null;
const privateMember = (node: Node) =>
  node.namedChildren.some((n) => n?.type === "modifier" && n.text === "private");
const argsOf = (node: Node) =>
  (field(node, "arguments")?.namedChildren ?? [])
    .filter((n) => n?.type === "argument")
    .map((n) => n!.namedChildren[0]!);
// Keep identifiers in selected positions. Omit literal values, nested expression text and callback bodies.
function shape(n: Node): string {
  if (n.type === "identifier") return n.text;
  if (n.type === "object_creation_expression" && field(n, "type")?.text === "Uri")
    return "new Uri(" + argsOf(n).map(shape).join(", ") + ")";
  return n.type;
}
function describe(call: Node) {
  const callee = field(call, "function")!;
  const receiver = field(callee, "expression");
  const context: string[] = [];
  for (let n = call.parent; n; n = n.parent) {
    if (n.type === "method_declaration") {
      context.unshift((privateMember(n) ? "private " : "") + named(n));
      break;
    }
    if (n.type === "lambda_expression" || n.type === "local_function_statement") context.unshift(n.type);
  }
  return {
    line: call.startPosition.row + 1,
    context,
    receiver: receiver && shape(receiver),
    name: named(callee) ?? shape(callee),
    args: argsOf(call).map(shape),
  };
}

const syntax = [];
let files = 0,
  methods = 0,
  explicitPrivate = 0,
  invocations = 0;
for (const file of Object.keys(roslyn.sources).filter((name) => name.endsWith(".cs"))) {
  const bytes = readFileSync(fixture + file);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), roslyn.sources[file], file);
  assert.equal(bytes.length, graph.files[file].fileBytes, file);
  const result = await readTree("c-sharp", bytes.toString(), (root: Node) => {
    assert.deepEqual(unreadLines(root), []);
    const rows = root.descendantsOfType("method_declaration");
    const calls = root.descendantsOfType("invocation_expression");
    files++;
    methods += rows.length;
    explicitPrivate += rows.filter(privateMember).length;
    invocations += calls.length;
    const names = probes.get(file);
    if (!names) return;
    const picked = calls.filter((c) => names.includes(field(c, "function")!.text));
    assert.deepEqual([...new Set(picked.map((c) => field(c, "function")!.text))].sort(), [...names].sort());
    return {
      file,
      storedMethodRows: graph.files[file].symbols.filter((s) => s.kind === "method").map((s) => s.name),
      selectedInvocations: picked.map(describe),
    };
  });
  if (result) syntax.push(result);
}

function pair(from: string, to: string) {
  const edges = graph.files[from].edges.filter((e) => e.to === to);
  assert.ok(edges.length);
  const compiler = roslyn.edges.find((e) => e.from === from && e.to === to);
  const index = scip.edges.find((e) => e.from === "../" + from && e.to === "../" + to);
  if (from !== caller) assert.ok(compiler && index);
  return {
    from,
    to,
    stored: edges.map((e) => ({ from: e.from ?? null, to: e.toSymbol, kind: e.kind, basis: e.basis })),
    roslynMembers: compiler?.member ?? null,
    scipSymbols: index?.symbols ?? null,
  };
}

// A name-shadowing example: matching text can describe calls on different receivers.
const example = `class Sample {
  HttpClient client;
  void Read() { client.GetStringAsync("orders"); }
  void Warm(ICache client) { client.GetStringAsync("orders"); }
}`;
const controls = await readTree("c-sharp", example, (root: Node) => {
  assert.deepEqual(unreadLines(root), []);
  const calls = root.descendantsOfType("invocation_expression");
  assert.equal(calls.length, 2);
  assert.equal(calls[0].text, calls[1].text);
  return calls.map(describe);
});

console.log(
  JSON.stringify(
    {
      scan: scan.name,
      syntaxCounts: { files, methods, explicitPrivate, invocations },
      checks: [roslyn.tool, scip.tool],
      syntax,
      evidence: [
        pair(portal, caller),
        pair(caller, gateway),
        pair(gateway, proxy),
        pair(hub, routing),
        pair(gateway, "Gateway/GatewaySettings.cs"),
      ],
      sameSyntaxWithFieldAndShadowingParameter: controls,
    },
    null,
    2,
  ),
);
