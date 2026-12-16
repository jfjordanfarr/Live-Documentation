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
    expect(post).toMatchObject({ status: 0, kind: "symbol-path", found: true, length: 1 });
    expect(post).not.toHaveProperty("notRead");
    const text = inspect(["--from", `${controller}#Post`, "--to", enabled]);
    expect(text.status).toBe(0);
    expect(text.stdout).not.toMatch(/unread|Not read/u);
  }, 60_000);

  it("reports on the two files of the route when looking a payment up is answered by files alone", () => {
    const get = asked(`${controller}#Get`, enabled);
    expect(get).toMatchObject({ status: 1, kind: "symbol-not-found", found: false, unproved: ["from"], filePath: { length: 1 },
      notRead: { examined: 2, ...nothing } });
    const text = inspect(["--from", `${controller}#Get`, "--to", enabled]);
    expect(text.status).toBe(1);
    expect(text.stdout).toContain("The references do not identify the requested starting row.");
    expect(text.stdout).toContain("Nothing reported unread on the 2 files of this route.");
  }, 60_000);

  it("names the staging address nothing answers when no path runs from the hub's configuration", () => {
    // Read Hub/App.config: its staging client names an address no file of this folder serves.
    const staging = "net.tcp://payments-staging.onprem.example:8732/PaymentService";
    expect(fs.readFileSync(path.join(estate, "Hub", "App.config"), "utf8")).toContain(staging);
    const miss = asked("Hub/App.config", "Portal/Scripts/portal.js", "--direction", "outbound");
    expect(miss).toMatchObject({ status: 1, kind: "not-found" });
    expect(miss.notRead.examined).toBe(miss.visited.length);
    expect(miss.notRead.unanswered).toEqual([{ file: "Hub/App.config", label: staging, basis: "configuration" }]);
    expect(miss.notRead).toMatchObject({ partlyRead: [], notRead: [], unsupported: [], leftOut: [] });
    const text = inspect(["--from", "Hub/App.config", "--to", "Portal/Scripts/portal.js", "--direction", "outbound"]);
    expect(text.status).toBe(1);
    expect(text.stdout).toContain(`Not read on the ${miss.visited.length} files a path could pass through:`);
    expect(text.stdout).toContain(`  Names nothing in the scan answers: 1 (${staging} (configuration) in Hub/App.config)`);
  }, 60_000);

  it("reports on the way that found nothing and stays silent on the way that found a path", () => {
    const both = asked("Portal/Scripts/portal.js", "Contracts/PaymentRequest.cs", "--direction", "both");
    expect(both).toMatchObject({ status: 0, kind: "dual-direction", forward: { found: true }, reverse: { found: false, notRead: { examined: 1, ...nothing } } });
    expect(both.forward).not.toHaveProperty("notRead");
  }, 60_000);
});
