/**
 * The same folder scanned twice gives the same stored form, byte for byte, when no earlier doc says when a file last
 * changed: the command line's `--stored-form-only`, which writes no Markdown and reads none.
 *
 * Written 2026-12-03, before its mend. The page and `--stored-form-only` gave every file the clock of its reading, to
 * the millisecond, as its `generatedAt`. That time says nothing of the file, and it made two scans of one folder two
 * different files: tSQLt, dbatools and DNN differed in every pair compared, and only in that field
 * (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`). On the
 * Markdown road a file's time is its earlier doc's, kept until the doc changes, which this case does not touch.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

const REPOSITORY = path.resolve(__dirname, "..", "..", "..");
const TSX_CLI = path.join(REPOSITORY, "node_modules", "tsx", "dist", "cli.mjs");
const TSCONFIG = path.join(REPOSITORY, "tsconfig.base.json");
const GENERATE_SCRIPT = path.join(REPOSITORY, "scripts", "live-docs", "generate.ts");
const ESTATE_FIXTURE = path.join(REPOSITORY, "tests", "integration", "programs", "csharp", "estate");

function storedFormOnly(workspace: string, out: string): Buffer {
  const run = spawnSync(process.execPath, [TSX_CLI, "--tsconfig", TSCONFIG, GENERATE_SCRIPT, "--workspace", workspace, "--stored-form", out, "--stored-form-only"], { cwd: REPOSITORY, encoding: "utf8" });
  if (run.error) throw run.error;
  expect(run.status, run.stderr).toBe(0);
  return fs.readFileSync(out);
}

describe("a folder scanned twice with no earlier docs", () => {
  it("gives the same stored form, byte for byte", () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "same-bytes-"));
    try {
      const workspace = path.join(root, "estate");
      fs.cpSync(ESTATE_FIXTURE, workspace, { recursive: true });
      const first = storedFormOnly(workspace, path.join(root, "first.fpk"));
      const second = storedFormOnly(workspace, path.join(root, "second.fpk"));
      expect(first.byteLength).toBeGreaterThan(100);
      expect(Buffer.compare(first, second), `the two scans' stored forms differ (${first.byteLength} and ${second.byteLength} bytes)`).toBe(0);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }, 120_000);
});
