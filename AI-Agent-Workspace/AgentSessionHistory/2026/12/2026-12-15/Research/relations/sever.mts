/** Change one claim at a time in temporary copies of the payment example. Only scan the sources. */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, dirname, relative } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const local = (name: string) => pathToFileURL(resolve(name)).href;
const { readStoredFormGraph } = await import(local("scripts/live-documentation/storedFormCli.ts"));
const { deriveBoardGraph } = await import(local("packages/engine/src/live-docs/boardGraph.ts"));
const { fileAt } = await import(local("packages/engine/src/live-docs/graph.ts"));
const { parseBoard } = await import(local("packages/engine/src/live-docs/board.ts"));
const { referenceIndex } = await import(local("packages/explorer/src/client/reference.ts"));
const sample = resolve("tests/integration/programs/csharp/estate");
const paths = execFileSync("git", ["ls-files", "-z", "--", relative(process.cwd(), sample)], {
  encoding: "utf8",
})
  .split("\0")
  .filter(Boolean);
const client = "Portal/Services/GatewayClient.cs";
const controller = "Gateway/Controllers/PaymentsController.cs";
const boardText = readFileSync(resolve(sample, "board.md"), "utf8");
const board = parseBoard(boardText);
const declaration = "- `portal` to `gateway.POST api/payments`";
const withDeclaration = parseBoard(
  boardText.replace("### Connections\n", "### Connections\n" + declaration + "\n"),
);
const original = JSON.parse(
  readFileSync(new URL("../navigation/connections.json", import.meta.url), "utf8"),
).facts;
let baseline: Buffer | undefined;
const test = async (scenario: string) => {
  const root = mkdtempSync(resolve(tmpdir(), "ld-post-"));
  try {
    for (const file of paths) {
      const target = resolve(root, relative(sample, file));
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(file, target);
    }
    const source = (name: string) => readFileSync(resolve(root, name), "utf8");
    const edit = (name: string, from: RegExp, to: string) => {
      const next = source(name).replace(from, to);
      assert.notEqual(next, source(name));
      writeFileSync(resolve(root, name), next);
    };
    if (scenario === "otherHost")
      edit("Portal/Web.config", /gateway\.cloud\.example/, "partner.cloud.example");
    if (scenario === "missingKey" || scenario.startsWith("environment"))
      edit("Portal/Web.config", / +<add key="Portal.GatewayBaseUrl".*\n/, "");
    if (scenario.startsWith("environment"))
      edit(
        "Portal/App_Code/Globals.cs",
        /ConfigurationManager\.AppSettings\[GatewayBaseUrlKey\]/,
        'System.Environment.GetEnvironmentVariable("PAYMENT_SERVICE")',
      );
    if (scenario === "literal")
      edit(
        client,
        /new Uri\(baseUrl, "api\/payments"\)/,
        'new Uri("https://partner.cloud.example/api/payments")',
      );
    if (scenario === "noUse")
      edit(
        client,
        /HttpResponseMessage response = await Http\.PostAsJsonAsync[^}]+;/,
        "throw new NotSupportedException();",
      );
    if (scenario === "twoClients") {
      const second = source(client)
        .replaceAll("GatewayClient", "SecondClient")
        .replace(/\s+public async Task<PaymentResultModel> GetPaymentAsync[^}]+}/, "");
      writeFileSync(resolve(root, "Portal/Services/SecondClient.cs"), second);
    }
    if (scenario === "noProvider")
      edit("Portal/Controllers/PaymentsController.cs", /Route\("api\/payments"\)/, 'Route("api/local")');
    if (["otherRoute", "noProvider", "environmentMoved"].includes(scenario))
      edit(controller, /Route\("api\/payments"\)/, 'Route("api/payments-v2")');
    if (scenario === "twoProviders")
      writeFileSync(
        resolve(root, "Gateway/Controllers/OtherController.cs"),
        source(controller)
          .replace("class PaymentsController", "class OtherController")
          .replace(/\s+\[HttpGet\][^]+$/, "\n    }\n}\n"),
      );
    const out = resolve(root, ".live-documentation/scan.fpk");
    execFileSync(
      process.execPath,
      [
        "node_modules/tsx/dist/cli.mjs",
        "--tsconfig",
        "tsconfig.base.json",
        "scripts/live-documentation/generate.ts",
        "--workspace",
        root,
        "--stored-form",
        out,
        "--no-cache",
      ],
      { stdio: "pipe" },
    );
    const bytes = readFileSync(out);
    if (scenario === "original") baseline = bytes;
    const { scan, graph } = await readStoredFormGraph(out);
    const { things, wires, issues } = deriveBoardGraph(board, graph, "board.md");
    const lookup = referenceIndex(graph);
    const gateway = things.find((t) => t.thing.name === "gateway")!;
    const portal = things.find((t) => t.thing.name === "portal")!;
    const served = gateway.doors.filter((d) => d.name.startsWith("POST "));
    const roads = wires.filter(
      (w) => w.from === "portal" && w.to === "gateway" && w.door?.name.startsWith("POST "),
    );
    const unmatched = portal.ghosts.filter((g) => g.files.includes(client));
    const postEdges = fileAt(graph.files, client)!.edges.filter((e) => e.basis && e.label.includes("POST "));
    const scriptEdges = fileAt(graph.files, "Portal/Scripts/portal.js")!.edges.filter(
      (e) => e.basis && e.label.includes("POST "),
    );
    const binding = source("Portal/App_Code/Globals.cs")
      .split("\n")
      .find((s) => s.includes("string GatewayBaseUrl "))!
      .trim();
    const hasConfigKey = source("Portal/Web.config").includes("Portal.GatewayBaseUrl");
    const declared =
      scenario === "environment"
        ? deriveBoardGraph(withDeclaration, graph, "board.md").wires.filter(
            (wire) =>
              wire.from === "portal" && wire.to === "gateway" && wire.door?.name === "POST api/payments",
          )
        : undefined;
    const mentions = source(client)
      .split("\n")
      .map((s) => s.trim())
      .filter((s) => s.includes("Http.PostAsJsonAsync("));
    const retained = Object.fromEntries(
      Object.entries(original).map(([key, ref]) => [key, !!lookup.find(ref.file, ref.key)]),
    );
    return {
      scenario,
      scan: scan.name,
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      equalsOriginal: bytes.equals(baseline!),
      mentions,
      binding,
      hasConfigKey,
      served,
      roads,
      unmatched,
      postEdges,
      scriptEdges,
      declared,
      retained,
      issues,
    };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};
const findings = [];
for (const scenario of [
  "original",
  "noUse",
  "twoClients",
  "otherRoute",
  "noProvider",
  "twoProviders",
  "otherHost",
  "missingKey",
  "environment",
  "environmentMoved",
  "literal",
]) {
  const row = await test(scenario);
  assert.deepEqual(row.issues, []);
  assert.ok(row.retained.get && row.retained.query && row.retained.request);
  assert.equal(row.mentions.length, scenario === "noUse" ? 0 : 1);
  assert.equal(row.served.length, scenario === "twoProviders" ? 2 : 1);
  assert.equal(
    row.retained.post,
    !["noUse", "otherRoute", "noProvider", "environmentMoved"].includes(scenario),
  );
  assert.equal(row.roads.length, row.retained.post ? 1 : 0);
  const lines = row.roads.flatMap((road) => road.lines);
  assert.equal(lines.length, scenario.startsWith("two") ? 2 : row.retained.post ? 1 : 0);
  assert.equal(
    new Set(lines.map((line) => line.from)).size,
    scenario === "twoClients" ? 2 : row.roads.length,
  );
  assert.equal(
    new Set(lines.map((line) => line.to)).size,
    scenario === "twoProviders" ? 2 : row.roads.length,
  );
  if (scenario === "environment") {
    assert.ok(row.declared?.some((wire) => wire.basis === "declared" && wire.lines.length === 0));
    assert.ok(row.declared?.some((wire) => wire.basis === "contract" && wire.lines.length === 1));
  }
  if (scenario === "otherRoute" || scenario === "environmentMoved")
    assert.deepEqual(
      row.postEdges.map((edge) => edge.to),
      ["Portal/Controllers/PaymentsController.cs"],
    );
  if (scenario === "noProvider") assert.ok(row.unmatched.some((u) => u.label === "POST api/payments"));
  if (scenario !== "noProvider")
    assert.deepEqual(
      row.scriptEdges.map((e) => e.to),
      ["Portal/Controllers/PaymentsController.cs"],
    );
  if (["literal", "otherHost", "missingKey", "environment"].includes(scenario))
    assert.deepEqual(row.postEdges, findings[0].postEdges);
  findings.push(row);
  console.log(
    scenario,
    row.served,
    row.roads.map((r) => r.lines.map((l) => l.from)),
    row.unmatched,
    row.retained,
    row.issues,
  );
}
writeFileSync(new URL("sever.json", import.meta.url), JSON.stringify(findings, null, 2) + "\n");
