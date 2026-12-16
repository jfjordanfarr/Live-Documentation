/**
 * What `inspect` says beside "no path found", held to the payments sample: which files a path could have passed
 * through and what the scan did not read on them. Posting a payment reads the `PaymentsEnabled` switch and looking
 * one up does not, in the same file. The first is a found path and says no more. The second is answered by files
 * alone, so it reports on the files of that route. A question nothing answers reports on every file the using end
 * reaches, where the hub's staging address is a name no file of the scan answers. Exit codes stay as they were.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { generateLiveDocs } from "../../packages/generator/src/generator";
import { NOT_FIXTURE } from "../oracle/fixture";
import { sanitizeTerminalText } from "./inspect/emit";

const repoRoot = path.resolve(__dirname, "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
let estate = "";

function inspect(args: string[]): { status: number; stdout: string } {
  const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", path.join(repoRoot, "tsconfig.base.json"), path.join(repoRoot, "scripts", "live-documentation", "inspect.ts"), "--workspace", estate, ...args],
    { cwd: estate, encoding: "utf8" });
  return { status: result.status ?? 0, stdout: result.stdout };
}

const asked = (from: string, to: string, ...options: string[]) => {
  const run = inspect(["--from", from, "--to", to, ...options, "--json"]);
  return { status: run.status, ...JSON.parse(run.stdout) };
};

beforeAll(async () => {
  estate = fs.mkdtempSync(path.join(os.tmpdir(), "not-read-"));
  fs.cpSync(path.join(repoRoot, "tests", "integration", "programs", "csharp", "estate"), estate, { recursive: true, filter: (from) => !NOT_FIXTURE.has(path.basename(from)) });
  await generateLiveDocs({ workspaceRoot: estate, logger: { info: () => undefined, warn: () => undefined, error: (message) => { throw new Error(message); } } });
}, 120_000);

afterAll(() => {
  fs.rmSync(estate, { recursive: true, force: true });
});

describe("what inspect says was not read", () => {
  const controller = "Portal/Controllers/PaymentsController.cs";
  const enabled = "Portal/App_Code/Globals.cs#PaymentsEnabled";
  const nothing = { partlyRead: [], notRead: [], unsupported: [], unanswered: [], leftUnlinked: [], leftOut: [] };

  it("says nothing more when posting a payment is found to read the switch", () => {
    const post = asked(`${controller}#Post`, enabled);
    expect(post).toMatchObject({ status: 0, kind: "symbol-path", verdict: "found-rows", found: true, length: 1 });
    expect(post).not.toHaveProperty("notRead");
    const text = inspect(["--from", `${controller}#Post`, "--to", enabled]);
    expect(text.status).toBe(0);
    expect(text.stdout).not.toMatch(/unread|Not read/u);
  }, 60_000);

  it("reports on the two files of the route with exit 2 when looking a payment up is answered by files alone", () => {
    const get = asked(`${controller}#Get`, enabled);
    expect(get).toMatchObject({ status: 2, kind: "symbol-not-found", verdict: "found-files", found: false, unconfirmed: ["from"], filePath: { length: 1 },
      notRead: { examined: 2, ...nothing } });
    expect(get).not.toHaveProperty("unproved");
    const text = inspect(["--from", `${controller}#Get`, "--to", enabled]);
    expect(text.status).toBe(2);
    expect(text.stdout).toContain("File path only from");
    expect(text.stdout).toContain("The references do not identify the requested starting row.");
    expect(text.stdout).toContain("Nothing reported unread on the 2 files of this route.");
  }, 60_000);

  it("names the staging address nothing answers and exits 4 when no path runs from the hub's configuration", () => {
    // Read Hub/App.config: its staging client names an address no file of this folder serves.
    const staging = "net.tcp://payments-staging.onprem.example:8732/PaymentService";
    expect(fs.readFileSync(path.join(estate, "Hub", "App.config"), "utf8")).toContain(staging);
    const miss = asked("Hub/App.config", "Portal/Scripts/portal.js", "--direction", "outbound");
    expect(miss).toMatchObject({ status: 4, kind: "not-found", verdict: "no-path" });
    expect(miss.notRead.examined).toBe(miss.visited.length);
    expect(miss.notRead.unanswered).toEqual([{ file: "Hub/App.config", label: staging, basis: "configuration" }]);
    expect(miss.notRead).toMatchObject({ partlyRead: [], notRead: [], unsupported: [], leftOut: [] });
    const text = inspect(["--from", "Hub/App.config", "--to", "Portal/Scripts/portal.js", "--direction", "outbound"]);
    expect(text.status).toBe(4);
    expect(text.stdout).toContain("No path found from Hub/App.config to Portal/Scripts/portal.js (outbound)");
    expect(text.stdout).toContain(`Not read on the ${miss.visited.length} files a path could pass through:`);
    expect(text.stdout).toContain(`  Names nothing in the scan answers: 1 (${staging} (configuration) in Hub/App.config)`);
  }, 60_000);

  it("reports on the way that found nothing and stays silent on the way that found a path", () => {
    const both = asked("Portal/Scripts/portal.js", "Contracts/PaymentRequest.cs", "--direction", "both");
    expect(both).toMatchObject({ status: 0, kind: "dual-direction", verdict: "found-files", forward: { found: true, verdict: "found-files" }, reverse: { found: false, verdict: "no-path", notRead: { examined: 1, ...nothing } } });
    expect(both.forward).not.toHaveProperty("notRead");
  }, 60_000);

  it("exposes unified reading stops via --stops and never emits banned verdict words across path outputs", () => {
    const banned = /\b(?:absent|proved|unproved|unused|safe|no connection|does not use)\b|No file of .+ uses/iu;
    const runs = [
      inspect(["--from", `${controller}#Post`, "--to", enabled]),
      inspect(["--from", `${controller}#Get`, "--to", enabled]),
      inspect(["--from", `${controller}#Get`, "--to", enabled, "--json"]),
      inspect(["--from", "Hub/App.config", "--to", "Portal/Scripts/portal.js", "--direction", "outbound"]),
      inspect(["--from", "PaymentService", "--to", "Contracts", "--direction", "both"]),
      inspect(["--from", "Estate.sln", "--to", "Hub/ServiceRouting.cs"])
    ];
    for (const run of runs) {
      expect(run.stdout, run.stdout).not.toMatch(banned);
    }

    const stops = inspect(["--stops", "--json"]);
    expect(stops.status).toBe(0);
    const payload = JSON.parse(stops.stdout) as { kind: string; examined: number; total: number; groups: Array<{ reason: string; label: string; count: number }> };
    expect(payload.kind).toBe("stops");
    expect(payload.examined).toBeGreaterThan(0);
    expect(payload.groups.some((group) => group.reason === "unanswered" && group.label === "Unanswered")).toBe(true);

    const scopedStops = inspect(["--stops", "--from", "Hub/App.config"]);
    expect(scopedStops.status).toBe(0);
    expect(scopedStops.stdout).toContain("Unanswered");
    expect(scopedStops.stdout).toContain("Hub/App.config");
  }, 60_000);

  it("escapes terminal control bytes and bidi overrides while keeping newlines intact", () => {
    const hostile = "src/\u001b[31mevil\u0007\u202e.ts\nline2\u2066\u000d\u007f";
    expect(sanitizeTerminalText(hostile)).toBe("src/\\u001b[31mevil\\u0007\\u202e.ts\nline2\\u2066\\u000d\\u007f");
  });
});
