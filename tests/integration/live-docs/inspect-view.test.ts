import { compressToEncodedURIComponent } from "lz-string";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { packLink } from "../../../packages/explorer/src/client/persistence/link-format";

const REPO_ROOT = path.resolve(__dirname, "../../..");
const CLI_BUILD_SCRIPT = path.join(REPO_ROOT, "scripts", "build-cli.mjs");
const CLI_BINARY = path.join(REPO_ROOT, "dist", "cli", "live-documentation.cjs");
const ESTATE_ROOT = path.join(REPO_ROOT, "tests", "integration", "programs", "csharp", "estate");

function runBin(args: string[], input?: string): { status: number | null; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [CLI_BINARY, ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    input,
    env: Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !key.startsWith("npm_") && key !== "INIT_CWD")
    )
  });
  return {
    status: result.status,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? ""
  };
}

describe("inspect --view integration and link-to-inspect parity on the estate sample", () => {
  let tempDir: string;
  let estateScanPath: string;

  beforeAll(async () => {
    execFileSync(process.execPath, [CLI_BUILD_SCRIPT], { cwd: REPO_ROOT, stdio: "pipe" });
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "ld-inspect-view-"));
    estateScanPath = path.join(tempDir, "estate.fpk");
    const scan = runBin(["scan", "--workspace", ESTATE_ROOT, "--stored-form", estateScanPath]);
    expect(scan.status, scan.stderr).toBe(0);
  }, 60_000);

  afterAll(async () => {
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });

  it("matches link --json state identically when link --view-code is piped into inspect --view --json", () => {
    const linkArgs = [
      "link",
      "--from-stored-form",
      estateScanPath,
      "--pin",
      "Portal/App_Code/Globals.cs",
      "--pin",
      "Portal/Controllers/PaymentsController.cs#Post",
      "--pin",
      "Portal/Controllers/PaymentsController.cs#Get",
      "--to",
      "Portal/App_Code/Globals.cs",
      "--tests",
      "hidden"
    ];
    const linkJsonRun = runBin([...linkArgs, "--view-code", "--json"]);
    expect(linkJsonRun.status, linkJsonRun.stderr).toBe(0);
    const linkJson = JSON.parse(linkJsonRun.stdout);

    const viewCodeRun = runBin([...linkArgs, "--view-code"]);
    expect(viewCodeRun.status, viewCodeRun.stderr).toBe(0);
    const viewCode = viewCodeRun.stdout.trim();
    expect(viewCode).toBe(linkJson.address);

    // Pipe the emitted view code directly into `inspect --view --json`.
    const inspectRun = runBin(["inspect", "--from-stored-form", estateScanPath, "--view", "--json"], `${viewCode}\n`);
    expect(inspectRun.status, inspectRun.stderr).toBe(0);
    expect(inspectRun.stderr).toBe("");

    const inspectJson = JSON.parse(inspectRun.stdout);
    expect(inspectJson.kind).toBe("view");
    expect(inspectJson.format).toBe(4);
    expect(inspectJson.scanMatches).toBe(true);
    expect(inspectJson.state).toEqual(linkJson.state);
    expect(inspectJson.notFound).toEqual([]);
    expect(inspectJson.ambiguous).toEqual([]);
    expect(inspectJson.droppedSettings).toEqual([]);

    // Text mode prints matching scan line, summary, and held entries.
    const textRun = runBin(["inspect", "--from-stored-form", estateScanPath, "--view", viewCode]);
    expect(textRun.status, textRun.stderr).toBe(0);
    expect(textRun.stdout).toContain("(match)");
    expect(textRun.stdout).toContain("Portal/Controllers/PaymentsController.cs#Post");
    expect(textRun.stdout).toContain("Portal/App_Code/Globals.cs");
  });

  it("handles exit 0 (scan mismatch + retired setting), exit 5 (missing names & plain address), and exit 1 (v3 refusal)", () => {
    // Different scan tag + retired setting -> exit 0, calm stderr note, skipped setting listed
    const mismatched = compressToEncodedURIComponent(JSON.stringify({
      v: 4,
      scan: "00000000",
      ask: {
        subject: "Portal/App_Code/Globals.cs",
        held: ["Portal/App_Code/Globals.cs"]
      },
      start: { picture: "cards", arranged: "flow" },
      look: { settings: { localMap: { oldLever: 9 } } }
    }));
    const mismatchRun = runBin(["inspect", "--from-stored-form", estateScanPath, "--view", `ld:${mismatched}`]);
    expect(mismatchRun.status).toBe(0);
    expect(mismatchRun.stderr).toContain("00000000");
    expect(mismatchRun.stdout).toContain("(different scan)");
    expect(mismatchRun.stdout).toContain("Skipped settings (1): localMap.oldLever");

    // Valid Format 4 link with missing file -> exit 5 with full text & JSON on stdout
    const incomplete = packLink({
      ask: {
        subject: "Portal/App_Code/Globals.cs",
        held: ["Portal/App_Code/Globals.cs", "Portal/Removed.cs"]
      },
      start: { picture: "cards", arranged: "flow" }
    });
    const incompleteRun = runBin(["inspect", "--from-stored-form", estateScanPath, "--view", `ld:${incomplete}`, "--json"]);
    expect(incompleteRun.status).toBe(5);
    const incompleteJson = JSON.parse(incompleteRun.stdout);
    expect(incompleteJson.notFound).toEqual([{ field: "held", text: "Portal/Removed.cs", why: "not in this scan" }]);

    // Plain Explorer addresses work for both present (exit 0) and missing (exit 5) files
    const plainOk = runBin(["inspect", "--from-stored-form", estateScanPath, "--view", "/?view=local&node=Portal/App_Code/Globals.cs"]);
    expect(plainOk.status, plainOk.stderr).toBe(0);
    const plainMiss = runBin(["inspect", "--from-stored-form", estateScanPath, "--view", "/?view=local&node=Portal/Missing.cs"]);
    expect(plainMiss.status).toBe(5);

    // Format 3 link -> exit 1, empty stdout, strictly one line on stderr echoing nothing
    const v3 = compressToEncodedURIComponent(JSON.stringify({ v: 3, p: { i: ["secret-leak-check"] } }));
    const refused = runBin(["inspect", "--from-stored-form", estateScanPath, "--view", `ld:${v3}`]);
    expect(refused.status).toBe(1);
    expect(refused.stdout).toBe("");
    expect(refused.stderr.trim().split("\n")).toHaveLength(1);
    expect(refused.stderr.trim()).toBe("This link is in format 3. This version reads format 4.");
    expect(refused.stderr).not.toContain("secret-leak-check");
  });
});
