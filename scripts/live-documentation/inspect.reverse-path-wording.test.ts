/**
 * What the command line says when the reverse search of `inspect --direction both` finds no path, held to the estate
 * sample's graph; found by the engine review of 2026-11-22. The reverse search walks from `--from` along what depends
 * on it and looks for `--to` there, so finding none means that `--to` does not depend on `--from`. The answer says
 * something else: `Nothing that depends on "PaymentService" also depends on "Contracts".` In the estate sample
 * `Hub/App.config` uses `PaymentService/App.config` and `Contracts/IPaymentService.cs`, so the sentence is false. The
 * message predates the day's work (`emitDualDirectionResult` in `inspect/emit.ts`); the day's directories as ends made
 * it name a directory by its last segment.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { generateLiveDocs } from "../../packages/generator/src/generator";
import { NOT_FIXTURE } from "../oracle/fixture";

const repoRoot = path.resolve(__dirname, "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
let estate = "";

function inspect(args: string[]): { status: number; stdout: string } {
  const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", path.join(repoRoot, "tsconfig.base.json"), path.join(repoRoot, "scripts", "live-documentation", "inspect.ts"), "--workspace", estate, ...args],
    { cwd: estate, encoding: "utf8" });
  return { status: result.status ?? 0, stdout: result.stdout };
}

beforeAll(async () => {
  estate = fs.mkdtempSync(path.join(os.tmpdir(), "reverse-wording-"));
  fs.cpSync(path.join(repoRoot, "tests", "integration", "programs", "csharp", "estate"), estate, { recursive: true, filter: (from) => !NOT_FIXTURE.has(path.basename(from)) });
  await generateLiveDocs({ workspaceRoot: estate, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
}, 120_000);

afterAll(() => {
  fs.rmSync(estate, { recursive: true, force: true });
});

describe("the reverse search's answer when it finds no path", () => {
  it("does not claim that nothing depends on both ends where a file depends on both", () => {
    // The fact the sentence denies, by the command line's own neighbours of a file.
    const both = inspect(["--from", "Hub/App.config", "--direction", "outbound", "--json"]);
    const uses = (JSON.parse(both.stdout) as { neighbours: Array<{ files: Array<{ codePath: string }> }> }).neighbours[0].files.map((file) => file.codePath);
    expect(uses.some((file) => file.startsWith("PaymentService/"))).toBe(true);
    expect(uses.some((file) => file.startsWith("Contracts/"))).toBe(true);

    const answer = inspect(["--from", "PaymentService", "--to", "Contracts", "--direction", "both"]);
    expect(answer.stdout).toContain("REVERSE PATH (inbound): No path found.");
    // Seen 2026-11-22: `Nothing that depends on "PaymentService" also depends on "Contracts".`
    expect(answer.stdout).not.toContain('Nothing that depends on "PaymentService" also depends on "Contracts"');
  }, 60_000);
});

// Read the two .config files themselves. Gateway's client names the hub's served
// address. Gateway.Environment is an app setting, staging a different client
// endpoint in the hub. Neither declares the address on the PaymentHub client.
describe("the estate's named paths", () => {
  const gateway = "Gateway/Web.config";
  const hub = "Hub/App.config";
  const address = "net.tcp://hub.onprem.example:8731/PaymentHub";
  const query = (from: string, to: string, ...options: string[]) => {
    const run = inspect(["--from", from, "--to", to, ...options, "--json"]);
    return { status: run.status, ...JSON.parse(run.stdout) };
  };

  it("locates the same address by its displayed name or anchor, whichever way the question runs", () => {
    const target = `${hub}#${address}`;
    const client = gateway + "#PaymentHub";
    const byName = query(client, target);
    expect(byName).toMatchObject({ status: 0, kind: "symbol-path", direction: "outbound",
      from: { address: client, kind: "row", path: gateway }, to: { address: target, kind: "row", path: hub },
      hops: [{ from: { address: client, kind: "row", path: gateway }, to: { address: target, kind: "row", path: hub } }] });
    expect(query(client, `${hub}#symbol-nettcphubonpremexample8731paymenthub`).hops).toEqual(byName.hops);
    expect(query(target, client)).toMatchObject({ status: 0, kind: "symbol-path", direction: "inbound",
      hops: [{ from: byName.hops[0].to, to: byName.hops[0].from }] });
    expect(query(target, client, "--direction", "outbound")).toMatchObject({ status: 4, kind: "symbol-not-found", verdict: "no-path" });
  }, 60_000);

  it("keeps a file route separate from the setting or staging row it cannot confirm", () => {
    const setting = gateway + "#Gateway.Environment";
    const staging = hub + "#PaymentService.Consumer.Staging";
    for (const [from, to, unconfirmed] of [[setting, hub, "from"], [hub, setting, "to"], [gateway, staging, "to"], [staging, gateway, "from"]]) {
      expect(query(from, to)).toMatchObject({ status: 2, kind: "symbol-not-found", verdict: "found-files", unconfirmed: [unconfirmed], filePath: { length: 1 } });
    }
  }, 60_000);

  it("separates the Post parameter from the file import with the same label in either direction", () => {
    const controller = "Gateway/Controllers/PaymentsController.cs";
    const post = controller + "#Post";
    const request = "Contracts/PaymentRequest.cs#PaymentRequest";
    const both = query(controller, request);
    expect(both.hops[0].references.map((ref: { kind: string }) => ref.kind)).toEqual(["import", "parameter"]);
    const exact = query(post, request);
    expect(exact.hops[0].references).toMatchObject([{ from: "symbol-post", kind: "parameter", parameter: "request" }]);
    const backwards = query(request, post, "--direction", "both");
    expect(backwards).toMatchObject({ status: 0, kind: "dual-direction-symbol", verdict: "found-rows", forward: { found: false },
      reverse: { found: true, verdict: "found-rows", direction: "inbound", hops: [{ references: exact.hops[0].references }] } });
    expect(query(controller + "#Get", request)).toMatchObject({ status: 2, verdict: "found-files", unconfirmed: ["from"] });
  }, 60_000);

  it("follows the interface PaymentHub implements, and refuses to assign its file's other import to the class", () => {
    const payment = "Hub/PaymentHub.cs#PaymentHub";
    expect(query(payment, "Contracts/IPaymentHub.cs#IPaymentHub")).toMatchObject({ status: 0, kind: "symbol-path", verdict: "found-rows", length: 1 });
    expect(query(payment, "Contracts/IPaymentService.cs#IPaymentService")).toMatchObject({ status: 2, kind: "symbol-not-found",
      verdict: "found-files", unconfirmed: ["from"], filePath: { length: 1 } });
  }, 60_000);
});
