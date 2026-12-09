/**
 * The file index the generator hands every reader answers each path's archetype under the run's own configuration
 * (`archetypeOf`), so that a reader telling a test from working code reads the workspace's overrides and sample roots
 * as the scan's `archetype` fields do. The PowerShell reader's reach to the only definition of a name passes over a
 * test when the caller is not one; until the joining of 2026-11-21 it read the default configuration's conventions
 * alone.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

import { normalizeLiveDocumentationConfig } from "@live-documentation/engine/config/liveDocumentationConfig";
import { readLiveDocGraph } from "@live-documentation/engine/live-docs/graphFiles";

import { generateLiveDocs } from "./generator";

const folders: string[] = [];
afterAll(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

const quiet = { info: () => undefined, warn: () => undefined, error: () => undefined };

/** The outbound targets the generator records for `lib/Run.ps1`, which calls the one function `harness/Stubs.ps1` defines, under a configuration. */
async function runOutbound(overrides: Record<string, "test">): Promise<string[]> {
  const workspace = mkdtempSync(path.join(tmpdir(), "generator-archetype-"));
  folders.push(workspace);
  mkdirSync(path.join(workspace, "harness"));
  mkdirSync(path.join(workspace, "lib"));
  writeFileSync(path.join(workspace, "harness", "Stubs.ps1"), "function Get-External { }\n");
  writeFileSync(path.join(workspace, "lib", "Run.ps1"), "Get-External\n");
  const config = normalizeLiveDocumentationConfig({ archetypeOverrides: overrides });
  const result = await generateLiveDocs({ workspaceRoot: workspace, config, logger: quiet });
  expect(result.failed).toEqual([]);
  const graph = await readLiveDocGraph({ workspaceRoot: workspace, config });
  return graph.files["lib/Run.ps1"].outbound;
}

describe("the archetype the generator's file index answers", () => {
  it("is the workspace's own, overrides among it, for the reader that tells a test from working code", async () => {
    expect(await runOutbound({})).toContain("harness/Stubs.ps1");
    expect(await runOutbound({ "harness/*": "test" })).not.toContain("harness/Stubs.ps1");
  });
});
