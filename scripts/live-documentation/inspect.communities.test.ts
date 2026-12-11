/**
 * CLI parity tests for `live-documentation:inspect --communities`: verifies text and JSON output against the shared
 * deterministic Leiden engine (`@live-documentation/engine/live-docs/communities`), enforces zero 1-cell embryos and
 * coarsened recursive sub-communities, and rejects conflicting CLI flag combinations.
 */
import { spawnSync } from "node:child_process";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import { DEFAULT_MIN_MODULARITY, type GraphCommunitiesResult } from "@live-documentation/engine/live-docs/communities";

const repoRoot = path.resolve(__dirname, "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");

function runInspect(args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(
    process.execPath,
    [tsxCli, "--tsconfig", path.join(repoRoot, "tsconfig.base.json"), path.join(repoRoot, "scripts", "live-documentation", "inspect.ts"), "--workspace", repoRoot, ...args],
    { cwd: repoRoot, encoding: "utf8" }
  );
  return { status: result.status ?? 0, stdout: result.stdout, stderr: result.stderr };
}

describe("live-documentation:inspect --communities", () => {
  it("emits deterministic Leiden communities in JSON and text with zero 1-cell embryos and coarsened sub-communities", () => {
    const jsonRun = runInspect(["--communities", "--json"]);
    expect(jsonRun.status, jsonRun.stderr).toBe(0);
    const parsed = JSON.parse(jsonRun.stdout) as GraphCommunitiesResult & { kind: string };
    expect(parsed.kind).toBe("communities");
    expect(parsed.files).toBeGreaterThan(100);
    expect(parsed.mainComponent.partitioned).toBe(true);
    expect(parsed.mainComponent.modularity).toBeGreaterThanOrEqual(DEFAULT_MIN_MODULARITY);
    expect(parsed.mainComponent.communities.length).toBeGreaterThanOrEqual(2);
    expect(parsed.mainComponent.communities.length).toBeLessThanOrEqual(8);
    expect(parsed.crossLinks.length).toBeGreaterThan(0);

    for (const comm of parsed.mainComponent.communities) {
      expect(comm.files.length).toBeGreaterThanOrEqual(2);
      expect(comm.name).not.toMatch(/^cluster\d+/i);
      expect(comm.subCommunities.length).toBeLessThanOrEqual(10);
      for (const sub of comm.subCommunities) {
        expect(sub.files.length).toBeGreaterThanOrEqual(2);
      }
    }

    const textRun = runInspect(["--communities"]);
    expect(textRun.status, textRun.stderr).toBe(0);
    expect(textRun.stdout).toContain("emergent communities");
    expect(textRun.stdout).toContain(`Leiden modularity Q = ${parsed.mainComponent.modularity.toFixed(4)}`);
    expect(textRun.stdout).toContain(parsed.mainComponent.communities[0].name);
    expect(textRun.stdout).toContain("Cross-community reference bundles");
  }, 60_000);

  it("rejects conflicting flags alongside --communities", () => {
    const withGroups = runInspect(["--communities", "--groups"]);
    expect(withGroups.status).toBe(1);
    expect(withGroups.stderr).toContain("--communities");

    const withFrom = runInspect(["--communities", "--from", "packages/engine/src/live-docs/graph.ts"]);
    expect(withFrom.status).toBe(1);
    expect(withFrom.stderr).toContain("--communities");
  }, 30_000);
});
