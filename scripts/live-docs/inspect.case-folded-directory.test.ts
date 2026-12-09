/**
 * A directory typed at the command line in a case that matches two directories, found by the engine review of
 * 2026-11-22. `inspect` takes a directory as an end "found in any case when not as spelled" (`resolveEnd`), and folds
 * every file's path to match it, so that `src/PAY` in a workspace holding both `src/Pay/` and `src/pay/` stands for the
 * files of both: two directories become one end, and the answer is a path from a file of a directory nobody named, told
 * as `src/PAY/`. Such a workspace is ordinary on Linux, where the scan reads names as written, and a person on Windows
 * may still inspect a scan generated on Linux. Writing the stored-form scan directly keeps both `src/Pay/p.ts` and
 * `src/pay/q.ts` apart on case-folding disks too. The answer must not be the union; the honest one says that the name
 * is ambiguous and names both.
 */
import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { DEFAULT_AUTHORED_BLOCK } from "@live-documentation/engine/live-docs/document";
import { writeScan, type StoredFile } from "@live-documentation/stored-form";

const repoRoot = path.resolve(__dirname, "..", "..");
const tsxCli = path.join(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
let workspace = "";

function inspect(args: string[]): { status: number; stdout: string; stderr: string } {
  const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", path.join(repoRoot, "tsconfig.base.json"), path.join(repoRoot, "scripts", "live-docs", "inspect.ts"), "--workspace", workspace, ...args],
    { cwd: workspace, encoding: "utf8" });
  return { status: result.status ?? 0, stdout: result.stdout, stderr: result.stderr };
}

function makeFile(codePath: string, symbol: string, dep?: { label: string; to: string }): StoredFile {
  return {
    codePath,
    layer: 4,
    archetype: "implementation",
    entries: [],
    authored: DEFAULT_AUTHORED_BLOCK,
    symbols: [{ name: symbol, kind: "const", flags: [], references: [], sections: [], documentation: [] }],
    dependencies: dep ? [{ label: dep.label, to: dep.to, qualifiers: [] }] : []
  };
}

beforeAll(async () => {
  workspace = fs.mkdtempSync(path.join(os.tmpdir(), "case-folded-"));
  const scan = await writeScan({
    head: {
      location: { root: ".live-documentation", baseLayer: "source", extension: ".md" },
      scanner: "case-folded-test",
      leftOut: []
    },
    files: [
      makeFile("src/Pay/p.ts", "p", { label: "../a", to: "src/a.ts" }),
      makeFile("src/PaymentService/s.ts", "s"),
      makeFile("src/a.ts", "a"),
      makeFile("src/pay/q.ts", "q", { label: "../PaymentService/s", to: "src/PaymentService/s.ts" })
    ]
  });
  if (!scan.ok) {
    throw new Error(`writeScan failed: ${scan.reason}`);
  }
  const scanFile = path.join(workspace, ".live-documentation", "scan.fpk");
  fs.mkdirSync(path.dirname(scanFile), { recursive: true });
  fs.writeFileSync(scanFile, scan.value);
});

afterAll(() => {
  fs.rmSync(workspace, { recursive: true, force: true });
});

describe("a directory typed in a case two directories share", () => {
  it("is not answered as the files of both: the command says the name is ambiguous, names both, and fails", () => {
    for (const typed of ["src/PAY", "src\\PAY"]) {
      const answer = inspect(["--from", typed, "--to", "src/PaymentService", "--json"]);
      // Seen 2026-11-22: exit 0 and { "kind": "path", ... "src/pay/q.ts" ... }, a path from a directory not named.
      expect(answer.status, typed).not.toBe(0);
      expect(answer.stderr, typed).toContain("src/Pay");
      expect(answer.stderr, typed).toContain("src/pay");
    }
  }, 60_000);

  it("is answered as the one directory when only one matches, as before", () => {
    const answer = inspect(["--from", "src/PAYMENTSERVICE", "--to", "src/pay", "--direction", "inbound", "--json"]);
    expect(answer.status).toBe(0);
    expect(JSON.parse(answer.stdout).kind).toBe("path");
  }, 60_000);
});
