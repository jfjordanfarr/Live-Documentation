/**
 * Integration tests for the CLI twins of the scanning page:
 * 1. `scripts/live-docs/leave-out.ts` (one-list leave-out preview, proposals, explanations, JSON & text output)
 * 2. `scripts/live-docs/generate.ts` (`--leave-out`, `--ignore-case`/`--case-sensitive`, `--stored-form`, `--stored-form-only`)
 * 3. `scripts/live-docs/visualize-static.ts` (`--from-stored-form` directly from an `.fpk` binary without markdown Live Docs)
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

import {
  createFileHostLeaveOutSource,
  createLeaveOutSession,
  formatLeaveOutSummary,
  type LeaveOutExplanation,
  type LeaveOutTotals
} from "@live-documentation/engine/tooling/leaveOutModel";
import { NODE_FILE_HOST } from "@live-documentation/engine/tooling/nodeHost";
import { graphOf, readScan } from "@live-documentation/stored-form";

const REPOSITORY = path.resolve(__dirname, "..", "..", "..");
const TSX_CLI = path.join(REPOSITORY, "node_modules", "tsx", "dist", "cli.mjs");
const TSCONFIG = path.join(REPOSITORY, "tsconfig.base.json");
const ESTATE_FIXTURE = path.join(REPOSITORY, "tests", "integration", "programs", "csharp", "estate");

const LEAVE_OUT_SCRIPT = path.join(REPOSITORY, "scripts", "live-docs", "leave-out.ts");
const GENERATE_SCRIPT = path.join(REPOSITORY, "scripts", "live-docs", "generate.ts");
const VISUALIZE_SCRIPT = path.join(REPOSITORY, "scripts", "live-docs", "visualize-static.ts");

interface CliRun {
  status: number;
  stdout: string;
  stderr: string;
}

function runScript(script: string, args: string[], cwd: string = REPOSITORY): CliRun {
  const result = spawnSync(
    process.execPath,
    [TSX_CLI, "--tsconfig", TSCONFIG, script, ...args],
    { cwd, encoding: "utf8" }
  );
  if (result.error) throw result.error;
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? ""
  };
}

function copyEstateWorkspace(prefix: string): string {
  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const workspace = path.join(tempRoot, "estate");
  fs.cpSync(ESTATE_FIXTURE, workspace, { recursive: true });
  return tempRoot;
}

interface LeaveOutJsonOutput {
  label: string;
  totals: LeaveOutTotals;
  list: string;
  ignoreCase: boolean;
  foundIgnoreFiles: Array<{ path: string; kind: ".gitignore" | ".tfignore" }>;
  proposals: Array<{ line: string; rule: string; folders: string[] }>;
  leftOutByRule: Array<{
    fixed?: string;
    line?: { number: number; text: string };
    leftOut: number;
    restCode: number;
    folders: Array<{ path: string; files: number | null; codeCount: number; restCode: number }>;
    files: string[];
    kinds: Record<string, number>;
  }>;
  keptFolders: Array<{ path: string; name: string; filesKept: number; looseKept: number }>;
  explain?: LeaveOutExplanation;
}

describe("CLI twins of the one-list leave-out and stored-form pipeline", () => {
  it("evaluates leave-out lists, case sensitivity, proposals, explanations, and summaries identically to leaveOutModel", async () => {
    const tempRoot = copyEstateWorkspace("cli-twin-leave-out-");
    const copy = path.join(tempRoot, "estate");
    const listFile = path.join(tempRoot, "leave-out.txt");
    const caseListFile = path.join(tempRoot, "case-leave-out.txt");
    const writtenListFile = path.join(tempRoot, "written", "saved-list.txt");

    try {
      const listText = [
        "### Build & fixtures",
        "obj/",
        "expected/",
        "Database/Oracle/",
        ""
      ].join("\n");
      fs.writeFileSync(listFile, listText, "utf8");

      // Expected evaluation directly from the shared engine model.
      const source = createFileHostLeaveOutSource(NODE_FILE_HOST, copy, { label: path.basename(copy) });
      const session = createLeaveOutSession({
        source,
        list: listText,
        ignoreCase: false,
        ownOutput: [".live-documentation"],
        yieldEveryMs: 0
      });
      const expectedEval = await session.evaluate({ yieldEveryMs: 0 });
      const expectedKeptExplain = session.explain("Gateway/Controllers/PaymentsController.cs");
      const expectedExcludedExplain = session.explain("Database/Oracle/CENTRAL.ACCOUNT.sql");
      session.dispose();

      // 1. JSON output + explain on a kept file.
      const keptRun = runScript(LEAVE_OUT_SCRIPT, [
        "--workspace", copy,
        "--leave-out", listFile,
        "--case-sensitive",
        "--explain", "Gateway/Controllers/PaymentsController.cs",
        "--json"
      ]);
      expect(keptRun.status, keptRun.stderr).toBe(0);
      const keptJson = JSON.parse(keptRun.stdout) as LeaveOutJsonOutput;
      expect(keptJson.totals).toEqual(expectedEval.totals);
      expect(keptJson.list).toBe(listText);
      expect(keptJson.ignoreCase).toBe(false);
      expect(keptJson.explain).toEqual(expectedKeptExplain);
      expect(keptJson.explain?.kept).toBe(true);
      expect(keptJson.keptFolders.map((folder) => folder.name)).toContain("Gateway");
      expect(keptJson.leftOutByRule.some((group) => group.line?.text === "obj/")).toBe(true);
      expect(keptJson.leftOutByRule.some((group) => group.line?.text === "Database/Oracle/")).toBe(true);

      // 2. JSON output + explain on a left-out file.
      const excludedRun = runScript(LEAVE_OUT_SCRIPT, [
        "--workspace", copy,
        "--leave-out", listFile,
        "--case-sensitive",
        "--explain", "Database/Oracle/CENTRAL.ACCOUNT.sql",
        "--json"
      ]);
      expect(excludedRun.status, excludedRun.stderr).toBe(0);
      const excludedJson = JSON.parse(excludedRun.stdout) as LeaveOutJsonOutput;
      expect(excludedJson.explain).toEqual(expectedExcludedExplain);
      expect(excludedJson.explain?.kept).toBe(false);
      expect(excludedJson.explain?.prunedAncestor).toBe("Database/Oracle");

      // 3. Respects --ignore-case vs --case-sensitive for differently-cased folder patterns.
      fs.writeFileSync(caseListFile, "database/oracle/\n", "utf8");
      const caseSensitiveRun = runScript(LEAVE_OUT_SCRIPT, [
        "--workspace", copy,
        "--leave-out", caseListFile,
        "--case-sensitive",
        "--explain", "Database/Oracle/CENTRAL.ACCOUNT.sql",
        "--json"
      ]);
      expect(caseSensitiveRun.status, caseSensitiveRun.stderr).toBe(0);
      const caseSensitiveJson = JSON.parse(caseSensitiveRun.stdout) as LeaveOutJsonOutput;
      expect(caseSensitiveJson.ignoreCase).toBe(false);
      expect(caseSensitiveJson.explain?.kept).toBe(true);

      const ignoreCaseRun = runScript(LEAVE_OUT_SCRIPT, [
        "--workspace", copy,
        "--leave-out", caseListFile,
        "--ignore-case",
        "--explain", "Database/Oracle/CENTRAL.ACCOUNT.sql",
        "--json"
      ]);
      expect(ignoreCaseRun.status, ignoreCaseRun.stderr).toBe(0);
      const ignoreCaseJson = JSON.parse(ignoreCaseRun.stdout) as LeaveOutJsonOutput;
      expect(ignoreCaseJson.ignoreCase).toBe(true);
      expect(ignoreCaseJson.explain?.kept).toBe(false);
      expect(ignoreCaseJson.explain?.prunedAncestor).toBe("Database/Oracle");

      // 4. Default text output matches formatLeaveOutSummary (modulo the variable timing line).
      const textRun = runScript(LEAVE_OUT_SCRIPT, [
        "--workspace", copy,
        "--leave-out", listFile,
        "--case-sensitive"
      ]);
      expect(textRun.status, textRun.stderr).toBe(0);
      const expectedSummaryWithoutTimings = formatLeaveOutSummary(expectedEval, { includeTimings: false });
      expect(textRun.stdout).toContain(expectedSummaryWithoutTimings);

      // 5. --propose + --write saves the evidence-based starting list (obj/ beside .csproj files).
      const proposeRun = runScript(LEAVE_OUT_SCRIPT, [
        "--workspace", copy,
        "--propose",
        "--write", writtenListFile,
        "--json"
      ]);
      expect(proposeRun.status, proposeRun.stderr).toBe(0);
      const proposeJson = JSON.parse(proposeRun.stdout) as LeaveOutJsonOutput;
      expect(proposeJson.list).toContain("obj/");
      expect(fs.readFileSync(writtenListFile, "utf8")).toBe(proposeJson.list);

      // 6. --use-gitignore and --own-output discover .gitignore and mark custom own-output folders.
      fs.writeFileSync(path.join(copy, ".gitignore"), "expected/\n", "utf8");
      fs.mkdirSync(path.join(copy, "custom-out"), { recursive: true });
      fs.writeFileSync(path.join(copy, "custom-out", "ignored.md"), "# out\n", "utf8");
      const gitignoreRun = runScript(LEAVE_OUT_SCRIPT, [
        "--workspace", copy,
        "--use-gitignore",
        "--own-output", "custom-out",
        "--explain", "custom-out/ignored.md",
        "--json"
      ]);
      expect(gitignoreRun.status, gitignoreRun.stderr).toBe(0);
      const gitignoreJson = JSON.parse(gitignoreRun.stdout) as LeaveOutJsonOutput;
      expect(gitignoreJson.foundIgnoreFiles).toEqual([{ path: ".gitignore", kind: ".gitignore" }]);
      expect(gitignoreJson.list).toContain("expected/");
      expect(gitignoreJson.explain?.kept).toBe(false);
      expect(gitignoreJson.explain?.fixed).toBe("own output");
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  }, 60_000);

  it("generates a stored-form .fpk without writing markdown docs and builds the static Explorer directly from it", async () => {
    const tempRoot = copyEstateWorkspace("cli-twin-stored-form-");
    const copy = path.join(tempRoot, "estate");
    const listFile = path.join(tempRoot, "leave-out.txt");
    const outFpk = path.join(tempRoot, "artifacts", "estate.fpk");
    const siteDir = path.join(tempRoot, "site");

    try {
      // Lowercase `database/oracle/` exercises --ignore-case in generate.ts as well.
      fs.writeFileSync(listFile, "obj/\nexpected/\ndatabase/oracle/\n", "utf8");

      // 1. generate.ts --leave-out --ignore-case --stored-form --stored-form-only
      const genRun = runScript(GENERATE_SCRIPT, [
        "--workspace", copy,
        "--leave-out", listFile,
        "--ignore-case",
        "--stored-form", outFpk,
        "--stored-form-only"
      ]);
      expect(genRun.status, genRun.stderr).toBe(0);
      expect(genRun.stdout).toContain(outFpk);

      // Zero markdown docs written into .mdmd or .live-documentation.
      expect(fs.existsSync(path.join(copy, ".mdmd"))).toBe(false);
      expect(fs.existsSync(path.join(copy, ".live-documentation"))).toBe(false);
      expect(fs.existsSync(outFpk)).toBe(true);

      // Parse the binary stored form and verify files + edges.
      const rawBytes = fs.readFileSync(outFpk);
      const read = await readScan(new Uint8Array(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength));
      expect(read.ok, read.ok ? "" : read.reason).toBe(true);
      if (!read.ok) throw new Error(read.reason);

      const scanGraph = graphOf(read.value);
      const keptPaths = Object.keys(scanGraph.files).sort();

      // Excluded paths from leave-out.txt must be absent.
      expect(keptPaths.some((filePath) => filePath.includes("/obj/"))).toBe(false);
      expect(keptPaths.some((filePath) => filePath.startsWith("expected/"))).toBe(false);
      expect(keptPaths).not.toContain("Database/Oracle/CENTRAL.ACCOUNT.sql");
      // Markdown prose documents are never documented as Live Docs.
      expect(keptPaths).not.toContain("README.md");
      expect(keptPaths).not.toContain("board.md");

      // Kept source files across the estate must be present.
      expect(keptPaths).toContain("Contracts/IPaymentHub.cs");
      expect(keptPaths).toContain("Gateway/Controllers/PaymentsController.cs");
      expect(keptPaths).toContain("Hub/PaymentHub.cs");
      expect(keptPaths).toContain("PaymentService/PaymentService.cs");
      expect(keptPaths).toContain("PaymentService/Data/PaymentsContext.cs");
      expect(keptPaths).toContain("Database/SqlServer/dbo.usp_PostPayment.sql");
      expect(keptPaths).toContain("Portal/Services/GatewayClient.cs");

      // Real resolved edges exist in the stored-form graph, and excluded targets are absent.
      const totalEdges = Object.values(scanGraph.files).reduce((sum, file) => sum + file.outbound.length, 0);
      expect(totalEdges).toBeGreaterThan(0);
      expect(scanGraph.files["Hub/PaymentHub.cs"].outbound).toContain("Contracts/IPaymentHub.cs");
      expect(scanGraph.files["PaymentService/Data/PaymentsContext.cs"].outbound).toContain("Database/SqlServer/dbo.usp_PostPayment.sql");
      expect(scanGraph.files["Database/SqlServer/dbo.usp_PostPayment.sql"].outbound).toContain("Database/SqlServer/dbo.Payment.sql");
      expect(scanGraph.files["Database/SqlServer/dbo.usp_PostPayment.sql"].outbound).not.toContain("Database/Oracle/CENTRAL.ACCOUNT.sql");

      // 2. visualize-static.ts --from-stored-form --output
      const vizRun = runScript(VISUALIZE_SCRIPT, [
        "--from-stored-form", outFpk,
        "--output", siteDir
      ]);
      expect(vizRun.status, vizRun.stderr).toBe(0);

      // Confirm explorer-data.json, index.html, and static assets exist with zero markdown docs on disk.
      expect(fs.existsSync(path.join(copy, ".mdmd"))).toBe(false);
      expect(fs.existsSync(path.join(copy, ".live-documentation"))).toBe(false);
      expect(fs.existsSync(path.join(siteDir, "index.html"))).toBe(true);
      expect(fs.existsSync(path.join(siteDir, "explorer-data.json"))).toBe(true);
      expect(fs.existsSync(path.join(siteDir, "static", "index.js"))).toBe(true);

      const explorerData = JSON.parse(
        fs.readFileSync(path.join(siteDir, "explorer-data.json"), "utf8")
      ) as { graph: { files: Record<string, unknown> } };
      expect(explorerData.graph.files).toEqual(JSON.parse(JSON.stringify(scanGraph.files)));
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  }, 60_000);

  it("refuses invalid flag combinations and corrupt stored-form inputs cleanly", () => {
    const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "cli-twin-errors-"));
    const badFpk = path.join(tempRoot, "corrupt.fpk");
    const outDir = path.join(tempRoot, "site");

    try {
      const onlyWithoutPath = runScript(GENERATE_SCRIPT, ["--stored-form-only"]);
      expect(onlyWithoutPath.status).toBe(1);
      expect(onlyWithoutPath.stderr).toContain("--stored-form-only requires --stored-form");

      const conflictingCase = runScript(GENERATE_SCRIPT, ["--ignore-case", "--case-sensitive"]);
      expect(conflictingCase.status).toBe(1);
      expect(conflictingCase.stderr).toContain("--ignore-case");

      const conflictingLeaveOutCase = runScript(LEAVE_OUT_SCRIPT, ["--ignore-case", "--case-sensitive"]);
      expect(conflictingLeaveOutCase.status).toBe(1);
      expect(conflictingLeaveOutCase.stderr).toContain("--ignore-case");

      fs.writeFileSync(badFpk, "not a stored-form binary", "utf8");
      const badStoredForm = runScript(VISUALIZE_SCRIPT, ["--from-stored-form", badFpk, "--output", outDir]);
      expect(badStoredForm.status).toBe(1);
      expect(badStoredForm.stderr).toContain("cannot read stored form");
    } finally {
      fs.rmSync(tempRoot, { recursive: true, force: true });
    }
  }, 60_000);
});
